import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, googleProvider, isFirebaseConfigured, storage } from '../lib/firebase';
import { createDemoSeedState, DEFAULT_SETTINGS, DEFAULT_STATS } from '../lib/demoSeed';
import { demoCheckProof, demoExtractTask } from '../lib/demoExtractor';
import { applyTaskConfirmation, rejectTask } from '../lib/taskConfirmation';
import { compressImageUnderLimit, readFileAsEncoded } from '../lib/imageUtils';
import type {
  AiCheckResult,
  BuddyNudge,
  ClassGroup,
  CompletionItem,
  CompletionStatus,
  ExtractedTaskDraft,
  TaskItem,
  TaskSource,
  UserProfile,
  UserRole,
  UserSettings,
  UserStats,
  UserTaskState,
} from '../types/models';

const DEMO_STORAGE_KEY = 'college_machi_demo_state_v1';

export interface AppSnapshot {
  mode: 'firebase' | 'demo';
  user: UserProfile | null;
  classes: ClassGroup[];
  tasks: TaskItem[];
  completions: CompletionItem[];
  taskStates: Record<string, UserTaskState>;
  nudges: BuddyNudge[];
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function loadDemoSnapshot(): AppSnapshot {
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.getItem === 'function') {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppSnapshot;
        if (parsed && parsed.mode === 'demo' && parsed.user) return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const seed = createDemoSeedState();
  return {
    mode: 'demo',
    user: seed.user,
    classes: seed.classes,
    tasks: seed.tasks,
    completions: seed.completions,
    taskStates: seed.taskStates,
    nudges: seed.nudges,
  };
}

function saveDemoSnapshot(snap: AppSnapshot): void {
  if (!snap.user) return;
  try {
    if (typeof localStorage !== 'undefined' && typeof localStorage.setItem === 'function') {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(snap));
    }
  } catch {
    // ignore quota errors in restricted browsers
  }
}

export class CollegeMachiStore {
  private listeners = new Set<(snap: AppSnapshot) => void>();
  private unsubscribes: Array<() => void> = [];
  private snapshot: AppSnapshot = {
    mode: isFirebaseConfigured ? 'firebase' : 'demo',
    user: null,
    classes: [],
    tasks: [],
    completions: [],
    taskStates: {},
    nudges: [],
  };

  subscribe(listener: (snap: AppSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    if (this.snapshot.mode === 'demo') {
      saveDemoSnapshot(this.snapshot);
    }
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  getSnapshot(): AppSnapshot {
    return this.snapshot;
  }

  initAuthListener(): () => void {
    if (!isFirebaseConfigured || !auth) {
      this.snapshot = { ...this.snapshot, mode: 'demo' };
      this.emit();
      return () => undefined;
    }

    return onAuthStateChanged(auth, async (fbUser) => {
      this.clearDataListeners();
      if (!fbUser) {
        if (this.snapshot.mode !== 'demo') {
          this.snapshot = {
            mode: 'firebase',
            user: null,
            classes: [],
            tasks: [],
            completions: [],
            taskStates: {},
            nudges: [],
          };
          this.emit();
        }
        return;
      }

      const profile = await this.ensureFirebaseUserProfile(fbUser);
      this.snapshot = {
        ...this.snapshot,
        mode: 'firebase',
        user: profile,
      };
      this.emit();
      this.attachFirebaseListeners(fbUser.uid);
    });
  }

  private clearDataListeners(): void {
    for (const unsub of this.unsubscribes) unsub();
    this.unsubscribes = [];
  }

  private async ensureFirebaseUserProfile(fbUser: User): Promise<UserProfile> {
    if (!db) throw new Error('Firestore not initialized');
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);
    const now = new Date().toISOString();

    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return {
        ...data,
        uid: fbUser.uid,
        settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
        stats: { ...DEFAULT_STATS, ...(data.stats ?? {}) },
      };
    }

    const created: UserProfile = {
      uid: fbUser.uid,
      name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Student',
      email: fbUser.email ?? undefined,
      photoURL: fbUser.photoURL ?? '',
      settings: { ...DEFAULT_SETTINGS },
      stats: { ...DEFAULT_STATS },
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(userRef, created);
    return created;
  }

  private attachFirebaseListeners(uid: string): void {
    if (!db) return;
    const userRef = doc(db, 'users', uid);
    this.unsubscribes.push(
      onSnapshot(userRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          this.snapshot = {
            ...this.snapshot,
            user: {
              ...data,
              uid,
              settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
              stats: { ...DEFAULT_STATS, ...(data.stats ?? {}) },
            },
          };
          this.emit();
        }
      }),
    );

    const taskStatesRef = collection(db, 'users', uid, 'taskStates');
    this.unsubscribes.push(
      onSnapshot(taskStatesRef, (snap) => {
        const nextStates: Record<string, UserTaskState> = {};
        snap.forEach((d) => {
          nextStates[d.id] = d.data() as UserTaskState;
        });
        this.snapshot = { ...this.snapshot, taskStates: nextStates };
        this.emit();
      }),
    );

    // Subscribe to classes where user is a member
    const classesQ = query(collection(db, 'classes'), where(`members.${uid}`, 'in', ['student', 'captain', 'teacher']));
    let classSubUnsubs: Array<() => void> = [];

    const unsubClasses = onSnapshot(classesQ, (snap) => {
      const classes: ClassGroup[] = [];
      snap.forEach((d) => {
        classes.push({ id: d.id, ...(d.data() as Omit<ClassGroup, 'id'>) });
      });
      this.snapshot = { ...this.snapshot, classes };
      this.emit();

      for (const u of classSubUnsubs) u();
      classSubUnsubs = [];

      const classIds = classes.map((c) => c.id).slice(0, 10);
      if (classIds.length === 0 || !db) {
        this.snapshot = { ...this.snapshot, tasks: [], completions: [], nudges: [] };
        this.emit();
        return;
      }

      const tasksQ = query(collection(db, 'tasks'), where('classId', 'in', classIds));
      classSubUnsubs.push(
        onSnapshot(tasksQ, (tSnap) => {
          const tasks: TaskItem[] = [];
          tSnap.forEach((d) => tasks.push({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) }));
          this.snapshot = { ...this.snapshot, tasks };
          this.emit();
        }),
      );

      const compQ = query(collection(db, 'completions'), where('classId', 'in', classIds));
      classSubUnsubs.push(
        onSnapshot(compQ, (cSnap) => {
          const completions: CompletionItem[] = [];
          cSnap.forEach((d) =>
            completions.push({ id: d.id, ...(d.data() as Omit<CompletionItem, 'id'>) }),
          );
          this.snapshot = { ...this.snapshot, completions };
          this.emit();
        }),
      );

      for (const cid of classIds) {
        classSubUnsubs.push(
          onSnapshot(collection(db, 'classes', cid, 'nudges'), (nSnap) => {
            const incoming: BuddyNudge[] = [];
            nSnap.forEach((d) =>
              incoming.push({ id: d.id, ...(d.data() as Omit<BuddyNudge, 'id'>) }),
            );
            const others = this.snapshot.nudges.filter((n) => n.classId !== cid);
            this.snapshot = { ...this.snapshot, nudges: [...others, ...incoming] };
            this.emit();
          }),
          onSnapshot(collection(db, 'classes', cid, 'roster'), (rSnap) => {
            const profiles: ClassGroup['memberProfiles'] = {};
            rSnap.forEach((d) => {
              const p = d.data() as ClassGroup['memberProfiles'][string];
              profiles[d.id] = p;
            });
            this.snapshot = {
              ...this.snapshot,
              classes: this.snapshot.classes.map((c) =>
                c.id === cid ? { ...c, memberProfiles: profiles } : c,
              ),
            };
            this.emit();
          }),
        );
      }
    });

    this.unsubscribes.push(unsubClasses, () => {
      for (const u of classSubUnsubs) u();
    });
  }

  enterDemoMode(customName?: string): void {
    this.clearDataListeners();
    const demo = loadDemoSnapshot();
    if (customName && demo.user) {
      demo.user = { ...demo.user, name: customName };
      demo.classes = demo.classes.map((c) => ({
        ...c,
        memberProfiles: {
          ...c.memberProfiles,
          [demo.user!.uid]: {
            ...(c.memberProfiles[demo.user!.uid] ?? {
              uid: demo.user!.uid,
              name: customName,
              photoURL: '',
              role: 'student',
              buddyNudgeConsent: demo.user!.settings.buddyNudgeConsent,
              leaderboardOptIn: demo.user!.settings.leaderboardOptIn,
              stats: demo.user!.stats,
            }),
            name: customName,
          },
        },
      }));
    }
    this.snapshot = demo;
    this.emit();
  }

  resetDemoData(): void {
    if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    }
    const seed = createDemoSeedState();
    this.snapshot = {
      mode: 'demo',
      user: seed.user,
      classes: seed.classes,
      tasks: seed.tasks,
      completions: seed.completions,
      taskStates: seed.taskStates,
      nudges: seed.nudges,
    };
    this.emit();
  }

  async signInWithGoogle(): Promise<void> {
    if (!auth) throw new Error('Firebase is not configured. Use DEMO mode or add .env keys.');
    this.snapshot = { ...this.snapshot, mode: 'firebase' };
    await signInWithPopup(auth, googleProvider);
  }

  async signInEmail(email: string, password: string): Promise<void> {
    if (!auth) throw new Error('Firebase is not configured. Use DEMO mode or add .env keys.');
    this.snapshot = { ...this.snapshot, mode: 'firebase' };
    await signInWithEmailAndPassword(auth, email, password);
  }

  async signUpEmail(name: string, email: string, password: string): Promise<void> {
    if (!auth) throw new Error('Firebase is not configured. Use DEMO mode or add .env keys.');
    this.snapshot = { ...this.snapshot, mode: 'firebase' };
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await this.ensureFirebaseUserProfile(cred.user);
  }

  async signOutUser(): Promise<void> {
    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        mode: isFirebaseConfigured ? 'firebase' : 'demo',
        user: null,
        classes: [],
        tasks: [],
        completions: [],
        taskStates: {},
        nudges: [],
      };
      this.emit();
      return;
    }
    if (auth) await signOut(auth);
  }

  async createClass(name: string, role: UserRole = 'captain'): Promise<ClassGroup> {
    const user = this.snapshot.user;
    if (!user) throw new Error('Please sign in first.');
    const now = new Date().toISOString();
    const inviteCode = makeInviteCode();
    const id = `class-${crypto.randomUUID().slice(0, 8)}`;

    const newClass: ClassGroup = {
      id,
      name: name.trim(),
      inviteCode,
      ownerId: user.uid,
      members: { [user.uid]: role === 'student' ? 'captain' : role },
      memberProfiles: {
        [user.uid]: {
          uid: user.uid,
          name: user.name,
          photoURL: user.photoURL,
          role: role === 'student' ? 'captain' : role,
          buddyNudgeConsent: user.settings.buddyNudgeConsent,
          leaderboardOptIn: user.settings.leaderboardOptIn,
          stats: user.stats,
        },
      },
      createdAt: now,
      updatedAt: now,
    };

    if (this.snapshot.mode === 'demo') {
      this.snapshot = { ...this.snapshot, classes: [...this.snapshot.classes, newClass] };
      this.emit();
      return newClass;
    }

    if (!db) throw new Error('Firestore unavailable');
    await setDoc(doc(db, 'classes', id), newClass);
    await setDoc(doc(db, 'invites', inviteCode), {
      classId: id,
      className: newClass.name,
      ownerId: user.uid,
    });
    await setDoc(doc(db, 'classes', id, 'roster', user.uid), newClass.memberProfiles[user.uid]);
    return newClass;
  }

  async joinClassByCode(rawCode: string): Promise<ClassGroup> {
    const user = this.snapshot.user;
    if (!user) throw new Error('Please sign in first.');
    const code = rawCode.trim().toUpperCase();
    if (!code) throw new Error('Enter an invite code.');

    if (this.snapshot.mode === 'demo') {
      const existing = this.snapshot.classes.find((c) => c.inviteCode.toUpperCase() === code);
      if (existing) {
        const updated: ClassGroup = {
          ...existing,
          members: { ...existing.members, [user.uid]: existing.members[user.uid] ?? 'student' },
          memberProfiles: {
            ...existing.memberProfiles,
            [user.uid]: {
              uid: user.uid,
              name: user.name,
              photoURL: user.photoURL,
              role: existing.members[user.uid] ?? 'student',
              buddyNudgeConsent: user.settings.buddyNudgeConsent,
              leaderboardOptIn: user.settings.leaderboardOptIn,
              stats: user.stats,
            },
          },
          updatedAt: new Date().toISOString(),
        };
        this.snapshot = {
          ...this.snapshot,
          classes: this.snapshot.classes.map((c) => (c.id === updated.id ? updated : c)),
        };
        this.emit();
        return updated;
      }

      // In DEMO mode, joining any 6-char external code also creates a joined demo study group
      const now = new Date().toISOString();
      const joined: ClassGroup = {
        id: `demo-joined-${code.toLowerCase()}`,
        name: `Study Squad ${code} (DEMO)`,
        inviteCode: code,
        ownerId: 'demo-cr-host',
        members: { 'demo-cr-host': 'captain', [user.uid]: 'student' },
        memberProfiles: {
          'demo-cr-host': {
            uid: 'demo-cr-host',
            name: 'Meenakshi (CR)',
            photoURL: '',
            role: 'captain',
            buddyNudgeConsent: true,
            leaderboardOptIn: true,
            stats: { ...DEFAULT_STATS, xp: 340, level: 'Silver', coins: 70, streak: 5, tasksCompletedOnTime: 4, tasksPostedConfirmed: 3, honestConfirmations: 5 },
          },
          [user.uid]: {
            uid: user.uid,
            name: user.name,
            photoURL: user.photoURL,
            role: 'student',
            buddyNudgeConsent: user.settings.buddyNudgeConsent,
            leaderboardOptIn: user.settings.leaderboardOptIn,
            stats: user.stats,
          },
        },
        createdAt: now,
        updatedAt: now,
      };
      this.snapshot = { ...this.snapshot, classes: [...this.snapshot.classes, joined] };
      this.emit();
      return joined;
    }

    if (!db) throw new Error('Firestore unavailable');
    const inviteSnap = await getDoc(doc(db, 'invites', code));
    if (!inviteSnap.exists()) {
      throw new Error('Invite code not found. Check with your classmate or CR.');
    }
    const { classId } = inviteSnap.data() as { classId: string };
    const classRef = doc(db, 'classes', classId);
    await updateDoc(classRef, {
      [`members.${user.uid}`]: 'student',
      updatedAt: new Date().toISOString(),
    });
    const memberSummary = {
      uid: user.uid,
      name: user.name,
      photoURL: user.photoURL,
      role: 'student' as UserRole,
      buddyNudgeConsent: user.settings.buddyNudgeConsent,
      leaderboardOptIn: user.settings.leaderboardOptIn,
      stats: user.stats,
    };
    await setDoc(doc(db, 'classes', classId, 'roster', user.uid), memberSummary);
    const updatedClassSnap = await getDoc(classRef);
    return { id: updatedClassSnap.id, ...(updatedClassSnap.data() as Omit<ClassGroup, 'id'>) };
  }

  async updateMemberRole(classId: string, targetUid: string, role: UserRole): Promise<void> {
    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        classes: this.snapshot.classes.map((c) => {
          if (c.id !== classId) return c;
          const profile = c.memberProfiles[targetUid];
          return {
            ...c,
            members: { ...c.members, [targetUid]: role },
            memberProfiles: profile
              ? { ...c.memberProfiles, [targetUid]: { ...profile, role } }
              : c.memberProfiles,
            updatedAt: new Date().toISOString(),
          };
        }),
      };
      this.emit();
      return;
    }
    if (!db) return;
    await updateDoc(doc(db, 'classes', classId), {
      [`members.${targetUid}`]: role,
      [`memberProfiles.${targetUid}.role`]: role,
      updatedAt: new Date().toISOString(),
    });
    await updateDoc(doc(db, 'classes', classId, 'roster', targetUid), { role });
  }

  async removeMember(classId: string, targetUid: string): Promise<void> {
    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        classes: this.snapshot.classes.map((c) => {
          if (c.id !== classId) return c;
          const nextMembers = { ...c.members };
          delete nextMembers[targetUid];
          const nextProfiles = { ...c.memberProfiles };
          delete nextProfiles[targetUid];
          return { ...c, members: nextMembers, memberProfiles: nextProfiles };
        }),
      };
      this.emit();
      return;
    }
    if (!db) return;
    await updateDoc(doc(db, 'classes', classId), {
      [`members.${targetUid}`]: deleteField(),
      [`memberProfiles.${targetUid}`]: deleteField(),
      updatedAt: new Date().toISOString(),
    });
    await deleteDoc(doc(db, 'classes', classId, 'roster', targetUid)).catch(() => undefined);
  }

  async extractTaskWithAi(params: {
    source: TaskSource;
    text?: string;
    file?: File;
  }): Promise<ExtractedTaskDraft> {
    if (this.snapshot.mode === 'demo') {
      const fallbackText =
        params.text?.trim() ||
        (params.file ? `Notice from whiteboard photo ${params.file.name}` : 'Class assignment');
      return demoExtractTask(fallbackText);
    }

    const fbUser = auth?.currentUser;
    if (!fbUser) throw new Error('Not signed in.');
    const token = await fbUser.getIdToken();

    let imageBase64: string | undefined;
    let imageMimeType: string | undefined;
    if (params.file) {
      const encoded = await compressImageUnderLimit(params.file, 1_500_000);
      imageBase64 = encoded.base64;
      imageMimeType = encoded.mimeType;
    }

    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        source: params.source,
        text: params.text,
        imageBase64,
        imageMimeType,
        referenceIso: new Date().toISOString(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'AI extraction failed');
    }
    return data.task as ExtractedTaskDraft;
  }

  async createTask(params: {
    classId: string;
    draft: ExtractedTaskDraft;
    source: TaskSource;
    rawText: string;
  }): Promise<TaskItem> {
    const user = this.snapshot.user;
    if (!user) throw new Error('Sign in required.');
    const id = `task-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    const task: TaskItem = {
      id,
      classId: params.classId,
      title: params.draft.title.trim(),
      type: params.draft.type,
      subject: params.draft.subject.trim(),
      dueAt: params.draft.dueAt,
      effortHours: params.draft.effortHours,
      createdBy: user.uid,
      createdByName: user.name,
      source: params.source,
      rawText: params.rawText.trim(),
      status: 'pending',
      confirmations: [],
      confirmationNames: {},
      createdAt: now,
    };

    if (this.snapshot.mode === 'demo') {
      this.snapshot = { ...this.snapshot, tasks: [task, ...this.snapshot.tasks] };
      this.emit();
      return task;
    }

    if (!db) throw new Error('Firestore unavailable');
    await setDoc(doc(db, 'tasks', id), task);
    return task;
  }

  async confirmTask(task: TaskItem, onConfirmedReward?: (posterUid: string, actorUid: string) => void): Promise<TaskItem> {
    const user = this.snapshot.user;
    if (!user) throw new Error('Sign in required.');
    const cls = this.snapshot.classes.find((c) => c.id === task.classId);
    const role = cls?.members[user.uid];

    const updated = applyTaskConfirmation(task, user.uid, user.name, role);

    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        tasks: this.snapshot.tasks.map((t) => (t.id === updated.id ? updated : t)),
      };
      this.emit();
      if (updated.status === 'confirmed' && onConfirmedReward) {
        onConfirmedReward(task.createdBy, user.uid);
      }
      return updated;
    }

    if (!db) throw new Error('Firestore unavailable');
    await updateDoc(doc(db, 'tasks', task.id), {
      status: updated.status,
      confirmations: updated.confirmations,
      confirmationNames: updated.confirmationNames ?? {},
    });
    if (updated.status === 'confirmed' && onConfirmedReward) {
      onConfirmedReward(task.createdBy, user.uid);
    }
    return updated;
  }

  async rejectTask(task: TaskItem): Promise<TaskItem> {
    const user = this.snapshot.user;
    if (!user) throw new Error('Sign in required.');
    const cls = this.snapshot.classes.find((c) => c.id === task.classId);
    const role = cls?.members[user.uid];
    const updated = rejectTask(task, user.uid, role);

    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        tasks: this.snapshot.tasks.map((t) => (t.id === updated.id ? updated : t)),
      };
      this.emit();
      return updated;
    }

    if (!db) throw new Error('Firestore unavailable');
    await updateDoc(doc(db, 'tasks', task.id), { status: 'rejected' });
    return updated;
  }

  async updateTaskState(taskId: string, patch: Partial<UserTaskState>): Promise<void> {
    const user = this.snapshot.user;
    if (!user) return;
    const prev = this.snapshot.taskStates[taskId] ?? { taskId, snoozesUsed: 0 };
    const next: UserTaskState = { ...prev, ...patch, taskId };

    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        taskStates: { ...this.snapshot.taskStates, [taskId]: next },
      };
      this.emit();
      return;
    }

    if (!db) return;
    await setDoc(doc(db, 'users', user.uid, 'taskStates', taskId), next, { merge: true });
  }

  async submitCompletionProof(params: {
    task: TaskItem;
    file: File;
  }): Promise<{ completion: CompletionItem; usedFirestoreFallback: boolean }> {
    const user = this.snapshot.user;
    if (!user) throw new Error('Sign in required.');

    let encoded;
    if (params.file.type.startsWith('image/')) {
      encoded = await compressImageUnderLimit(params.file);
    } else if (params.file.type === 'application/pdf') {
      encoded = await readFileAsEncoded(params.file, 2_500_000);
    } else {
      throw new Error('Only photo (JPEG/PNG/WebP) or PDF proofs are supported.');
    }

    let aiCheck: AiCheckResult;
    let recommendedStatus: CompletionStatus;

    if (this.snapshot.mode === 'demo') {
      aiCheck = demoCheckProof(params.file.name, encoded.mimeType, params.task.title);
      recommendedStatus = aiCheck.relevant && aiCheck.confidence >= 0.7 ? 'submitted' : 'needs_review';
    } else {
      const fbUser = auth?.currentUser;
      if (!fbUser) throw new Error('Not signed in.');
      const token = await fbUser.getIdToken();
      const res = await fetch('/api/proof', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          taskTitle: params.task.title,
          taskSubject: params.task.subject,
          taskRawText: params.task.rawText,
          fileBase64: encoded.base64,
          mimeType: encoded.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Proof check failed');
      aiCheck = data.aiCheck as AiCheckResult;
      recommendedStatus = data.recommendedStatus as CompletionStatus;
    }

    let proofUrl = encoded.dataUrl;
    let usedFirestoreFallback = true;

    if (this.snapshot.mode === 'firebase' && storage) {
      try {
        const path = `proofs/${params.task.classId}/${user.uid}/${Date.now()}-${params.file.name}`;
        const storageRef = ref(storage, path);
        const blob = await fetch(encoded.dataUrl).then((r) => r.blob());
        await uploadBytes(storageRef, blob, { contentType: encoded.mimeType });
        proofUrl = await getDownloadURL(storageRef);
        usedFirestoreFallback = false;
      } catch {
        // Storage unavailable or blocked: keep <300 KB compressed image dataUrl in Firestore
        if (encoded.mimeType === 'application/pdf' && encoded.sizeBytes > 300 * 1024) {
          throw new Error('Firebase Storage is unavailable and PDF exceeds 300 KB Firestore limit. Upload an image instead.');
        }
        usedFirestoreFallback = true;
      }
    }

    const id = `${params.task.id}_${user.uid}`;
    const completion: CompletionItem = {
      id,
      taskId: params.task.id,
      classId: params.task.classId,
      uid: user.uid,
      userName: user.name,
      proofUrl,
      proofMimeType: encoded.mimeType,
      proofFileName: params.file.name,
      aiCheck,
      status: recommendedStatus,
      createdAt: new Date().toISOString(),
    };

    if (this.snapshot.mode === 'demo') {
      const others = this.snapshot.completions.filter((c) => c.id !== id);
      this.snapshot = {
        ...this.snapshot,
        completions: [completion, ...others],
      };
      await this.updateTaskState(params.task.id, { completed: true });
      this.emit();
      return { completion, usedFirestoreFallback };
    }

    if (!db) throw new Error('Firestore unavailable');
    await setDoc(doc(db, 'completions', id), completion);
    await this.updateTaskState(params.task.id, { completed: true });
    return { completion, usedFirestoreFallback };
  }

  async reviewCompletion(completionId: string, status: 'approved' | 'needs_review'): Promise<void> {
    const user = this.snapshot.user;
    if (!user) return;
    const now = new Date().toISOString();

    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        completions: this.snapshot.completions.map((c) =>
          c.id === completionId ? { ...c, status, reviewedBy: user.uid, reviewedAt: now } : c,
        ),
      };
      this.emit();
      return;
    }

    if (!db) return;
    await updateDoc(doc(db, 'completions', completionId), {
      status,
      reviewedBy: user.uid,
      reviewedAt: now,
    });
  }

  async sendBuddyNudge(params: {
    classId: string;
    taskId: string;
    taskTitle: string;
    toUid: string;
    message: string;
  }): Promise<void> {
    const user = this.snapshot.user;
    if (!user) throw new Error('Sign in required.');
    const cls = this.snapshot.classes.find((c) => c.id === params.classId);
    const target = cls?.memberProfiles[params.toUid];
    if (!target?.buddyNudgeConsent) {
      throw new Error('This classmate has not consented to buddy nudges.');
    }

    const nudge: BuddyNudge = {
      id: `nudge-${crypto.randomUUID().slice(0, 8)}`,
      classId: params.classId,
      taskId: params.taskId,
      taskTitle: params.taskTitle,
      fromUid: user.uid,
      fromName: user.name,
      toUid: params.toUid,
      message: params.message.trim() || `Hey machi, don't forget "${params.taskTitle}"!`,
      createdAt: new Date().toISOString(),
    };

    if (this.snapshot.mode === 'demo') {
      this.snapshot = { ...this.snapshot, nudges: [nudge, ...this.snapshot.nudges] };
      this.emit();
      return;
    }

    if (!db) return;
    await setDoc(doc(db, 'classes', params.classId, 'nudges', nudge.id), nudge);
  }

  async updateSettings(patch: Partial<UserSettings>): Promise<void> {
    const user = this.snapshot.user;
    if (!user) return;
    const nextSettings: UserSettings = { ...user.settings, ...patch };
    const now = new Date().toISOString();

    if (this.snapshot.mode === 'demo') {
      const nextUser: UserProfile = { ...user, settings: nextSettings, updatedAt: now };
      this.snapshot = {
        ...this.snapshot,
        user: nextUser,
        classes: this.snapshot.classes.map((c) => {
          const mp = c.memberProfiles[user.uid];
          if (!mp) return c;
          return {
            ...c,
            memberProfiles: {
              ...c.memberProfiles,
              [user.uid]: {
                ...mp,
                buddyNudgeConsent: nextSettings.buddyNudgeConsent,
                leaderboardOptIn: nextSettings.leaderboardOptIn,
              },
            },
          };
        }),
      };
      this.emit();
      return;
    }

    if (!db) return;
    await updateDoc(doc(db, 'users', user.uid), {
      settings: nextSettings,
      updatedAt: now,
    });
    for (const c of this.snapshot.classes) {
      await updateDoc(doc(db, 'classes', c.id, 'roster', user.uid), {
        buddyNudgeConsent: nextSettings.buddyNudgeConsent,
        leaderboardOptIn: nextSettings.leaderboardOptIn,
      }).catch(() => undefined);
    }
  }

  async updateStats(nextStats: UserStats): Promise<void> {
    const user = this.snapshot.user;
    if (!user) return;
    const now = new Date().toISOString();

    if (this.snapshot.mode === 'demo') {
      this.snapshot = {
        ...this.snapshot,
        user: { ...user, stats: nextStats, updatedAt: now },
        classes: this.snapshot.classes.map((c) => {
          const mp = c.memberProfiles[user.uid];
          if (!mp) return c;
          return {
            ...c,
            memberProfiles: {
              ...c.memberProfiles,
              [user.uid]: { ...mp, stats: nextStats },
            },
          };
        }),
      };
      this.emit();
      return;
    }

    if (!db) return;
    await updateDoc(doc(db, 'users', user.uid), { stats: nextStats, updatedAt: now });
    for (const c of this.snapshot.classes) {
      await updateDoc(doc(db, 'classes', c.id, 'roster', user.uid), {
        stats: nextStats,
      }).catch(() => undefined);
    }
  }

  exportMyData(): string {
    const user = this.snapshot.user;
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: this.snapshot.mode,
      user,
      classes: this.snapshot.classes.map((c) => ({ id: c.id, name: c.name, role: user ? c.members[user.uid] : undefined })),
      authoredTasks: this.snapshot.tasks.filter((t) => t.createdBy === user?.uid),
      myCompletions: this.snapshot.completions.filter((c) => c.uid === user?.uid),
      taskStates: this.snapshot.taskStates,
    };
    return JSON.stringify(payload, null, 2);
  }

  async deleteMyData(): Promise<void> {
    const user = this.snapshot.user;
    if (!user) return;

    if (this.snapshot.mode === 'demo') {
      if (typeof localStorage !== 'undefined' && typeof localStorage.removeItem === 'function') {
        localStorage.removeItem(DEMO_STORAGE_KEY);
      }
      this.snapshot = {
        mode: isFirebaseConfigured ? 'firebase' : 'demo',
        user: null,
        classes: [],
        tasks: [],
        completions: [],
        taskStates: {},
        nudges: [],
      };
      this.emit();
      return;
    }

    if (!db || !auth) return;
    const uid = user.uid;

    // Delete user's completions
    const compQ = query(collection(db, 'completions'), where('uid', '==', uid));
    const compSnap = await getDocs(compQ);
    for (const d of compSnap.docs) {
      await deleteDoc(d.ref);
    }

    // Delete user's taskStates subcollection
    const tsSnap = await getDocs(collection(db, 'users', uid, 'taskStates'));
    for (const d of tsSnap.docs) {
      await deleteDoc(d.ref);
    }

    // Remove user from classes
    for (const c of this.snapshot.classes) {
      await this.removeMember(c.id, uid).catch(() => undefined);
    }

    // Delete user profile document
    await deleteDoc(doc(db, 'users', uid));

    // Delete Firebase Auth account if possible
    if (auth.currentUser) {
      await deleteUser(auth.currentUser).catch(() => signOut(auth!));
    }
  }
}

export const store = new CollegeMachiStore();
