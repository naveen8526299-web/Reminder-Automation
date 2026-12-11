import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Home,
  LayoutList,
  LogOut,
  Plus,
  Settings as SettingsIcon,
  Trophy,
  Users,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { BuddyNudgeSection } from './components/BuddyNudgeSection';
import { CalendarListView } from './components/CalendarListView';
import { ClassManager } from './components/ClassManager';
import { FeedView } from './components/FeedView';
import { LeaderboardView } from './components/LeaderboardView';
import { NotFoundView } from './components/NotFoundView';
import { PostTaskModal } from './components/PostTaskModal';
import { ProofUploadSection } from './components/ProofUploadSection';
import { DangerAlarmModal, ReminderBanner } from './components/ReminderBannerAndAlarm';
import { SettingsView } from './components/SettingsView';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TodayView } from './components/TodayView';
import { enableNotificationsAndPush, showBrowserNotification } from './lib/fcm';
import {
  awardConfirmedPostXp,
  awardHonestConfirmXp,
  getLevelForXp,
} from './lib/gamification';
import { applySnooze, evaluateClassReminders } from './lib/reminderEngine';
import { playReminderSound, stopReminderSound } from './lib/soundEngine';
import { store, type AppSnapshot } from './services/dataService';
import type { TaskItem } from './types/models';

type NavTab = 'today' | 'feed' | 'calendar' | 'machi' | 'classes' | 'settings';

export default function App() {
  const [snap, setSnap] = useState<AppSnapshot>(() => store.getSnapshot());
  const [tab, setTab] = useState<NavTab>('today');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [showPostModal, setShowPostModal] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [recentPostTimestamps, setRecentPostTimestamps] = useState<number[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dismissedBannerIds, setDismissedBannerIds] = useState<Set<string>>(new Set());
  const [dismissedAlarmTaskId, setDismissedAlarmTaskId] = useState<string | null>(null);
  const [alertsSentToday, setAlertsSentToday] = useState(0);
  const [notifStatusNote, setNotifStatusNote] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const soundedAlarmsRef = useRef<Set<string>>(new Set());

  const pendingJoinCode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('join')?.trim().toUpperCase() || null;
  }, []);

  useEffect(() => {
    const unsubStore = store.subscribe(setSnap);
    const unsubAuth = store.initAuthListener();
    const timer = window.setInterval(() => setClockTick(Date.now()), 60_000);
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => {
      unsubStore();
      unsubAuth();
      window.clearInterval(timer);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  useEffect(() => {
    const theme = snap.user?.settings.theme ?? 'light';
    document.documentElement.setAttribute('data-theme', theme);
  }, [snap.user?.settings.theme]);

  const activeClass = useMemo(() => {
    if (snap.classes.length === 0) return null;
    return snap.classes.find((c) => c.id === selectedClassId) ?? snap.classes[0];
  }, [snap.classes, selectedClassId]);

  const classTasks = useMemo(() => {
    if (!activeClass) return [];
    return snap.tasks.filter((t) => t.classId === activeClass.id);
  }, [snap.tasks, activeClass]);

  const completedTaskIds = useMemo(() => {
    if (!snap.user) return new Set<string>();
    const ids = new Set<string>();
    for (const c of snap.completions) {
      if (c.uid === snap.user.uid) ids.add(c.taskId);
    }
    for (const [taskId, st] of Object.entries(snap.taskStates)) {
      if (st.completed) ids.add(taskId);
    }
    return ids;
  }, [snap.completions, snap.taskStates, snap.user]);

  const activeReminders = useMemo(() => {
    if (!snap.user) return [];
    const now = new Date(clockTick);
    const enrichedStates = { ...snap.taskStates };
    for (const id of completedTaskIds) {
      enrichedStates[id] = {
        ...(enrichedStates[id] ?? { taskId: id, snoozesUsed: 0 }),
        completed: true,
      };
    }
    return evaluateClassReminders({
      tasks: classTasks,
      taskStates: enrichedStates,
      settings: snap.user.settings,
      alertsSentToday,
      now,
    });
  }, [snap.user, snap.taskStates, classTasks, completedTaskIds, alertsSentToday, clockTick]);

  const visibleBannerReminders = useMemo(
    () => activeReminders.filter((r) => !dismissedBannerIds.has(r.task.id)),
    [activeReminders, dismissedBannerIds],
  );

  const activeDangerAlarm = useMemo(
    () =>
      activeReminders.find(
        (r) => r.decision.mode === 'alarm' && r.task.id !== dismissedAlarmTaskId,
      ) ?? null,
    [activeReminders, dismissedAlarmTaskId],
  );

  useEffect(() => {
    if (!activeDangerAlarm || !snap.user) return;
    const key = `${activeDangerAlarm.task.id}:${Math.floor(clockTick / 60000)}`;
    if (!soundedAlarmsRef.current.has(key)) {
      soundedAlarmsRef.current.add(key);
      playReminderSound(snap.user.settings.soundId, snap.user.settings.customSoundDataUrl).catch(
        () => undefined,
      );
      showBrowserNotification(
        `Danger: ${activeDangerAlarm.task.title}`,
        `${activeDangerAlarm.task.subject} is due very soon!`,
        `danger-${activeDangerAlarm.task.id}`,
      ).catch(() => undefined);
    }
  }, [activeDangerAlarm, snap.user, clockTick]);

  const myNudges = useMemo(() => {
    if (!snap.user || !snap.user.settings.buddyNudgeConsent) return [];
    return snap.nudges.filter((n) => n.toUid === snap.user!.uid);
  }, [snap.nudges, snap.user]);

  const activeTask = useMemo(
    () => classTasks.find((t) => t.id === activeTaskId) ?? null,
    [classTasks, activeTaskId],
  );

  const isKnownRoute = pathname === '/' || pathname === '/index.html';
  if (!isKnownRoute) {
    return (
      <NotFoundView
        onGoHome={() => {
          window.history.pushState({}, '', '/');
          setPathname('/');
        }}
      />
    );
  }

  if (!snap.user) {
    return <AuthScreen pendingJoinCode={pendingJoinCode} />;
  }

  const currentUser = snap.user;
  const currentRole = activeClass ? activeClass.members[currentUser.uid] : undefined;

  async function handleOpenTask(task: TaskItem) {
    setActiveTaskId(task.id);
    await store.updateTaskState(task.id, {
      openedAt: snap.taskStates[task.id]?.openedAt ?? new Date().toISOString(),
    });
  }

  async function handleConfirmTask(task: TaskItem) {
    setActionError(null);
    try {
      await store.confirmTask(task, async (posterUid, actorUid) => {
        const prev = currentUser.stats;
        let nextXp = prev.xp;
        let nextCoins = prev.coins;
        let postedConfirmed = prev.tasksPostedConfirmed;
        let honestConfirms = prev.honestConfirmations;

        if (actorUid === currentUser.uid && posterUid !== currentUser.uid) {
          const helpReward = awardHonestConfirmXp();
          nextXp += helpReward.xp;
          nextCoins += helpReward.coins;
          honestConfirms += 1;
        }
        if (posterUid === currentUser.uid) {
          const postReward = awardConfirmedPostXp();
          nextXp += postReward.xp;
          nextCoins += postReward.coins;
          postedConfirmed += 1;
        }
        if (nextXp !== prev.xp) {
          await store.updateStats({
            ...prev,
            xp: nextXp,
            level: getLevelForXp(nextXp).level,
            coins: nextCoins,
            tasksPostedConfirmed: postedConfirmed,
            honestConfirmations: honestConfirms,
          });
        }
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not confirm task');
    }
  }

  async function handleRejectTask(task: TaskItem) {
    setActionError(null);
    try {
      await store.rejectTask(task);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not reject task');
    }
  }

  async function handleEnableNotifications() {
    const res = await enableNotificationsAndPush();
    setNotifStatusNote(res.note);
  }

  async function handleDoingItNow(taskId: string) {
    stopReminderSound();
    await store.updateTaskState(taskId, { response: 'doing_it_now' });
    setAlertsSentToday((n) => n + 1);
  }

  async function handleNeedHelp(taskId: string) {
    stopReminderSound();
    await store.updateTaskState(taskId, { response: 'need_help' });
    setAlertsSentToday((n) => n + 1);
  }

  async function handleSnooze(taskId: string) {
    stopReminderSound();
    const prev = snap.taskStates[taskId] ?? { taskId, snoozesUsed: 0 };
    const { allowed, nextState } = applySnooze(prev, currentUser.settings, new Date(), 15);
    if (allowed) {
      await store.updateTaskState(taskId, nextState);
      setAlertsSentToday((n) => n + 1);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--cm-bg)] text-[var(--cm-ink)] pb-20 sm:pb-8">
      <header className="sticky top-0 z-30 border-b border-[var(--cm-border)] bg-[var(--cm-surface)]/95 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shrink-0"
              style={{ backgroundColor: '#14213D' }}
            >
              CM
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold truncate">College Machi</h1>
                {snap.mode === 'demo' && (
                  <span
                    className="px-2 py-0.5 rounded-md bg-[var(--cm-amber-soft)] text-[var(--cm-amber)] text-[10px] font-extrabold uppercase tracking-wider"
                    title="Sample data only — not live class data"
                  >
                    DEMO · Sample Data
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--cm-ink-muted)] truncate">
                Your class remembers together
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {snap.classes.length > 0 && (
              <select
                aria-label="Active class"
                value={activeClass?.id ?? ''}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="max-w-[145px] sm:max-w-[230px] px-2.5 py-2 rounded-xl border border-[var(--cm-border)] bg-[var(--cm-bg)] text-xs font-semibold truncate"
              >
                {snap.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {activeClass && (
              <button
                type="button"
                onClick={() => setShowPostModal(true)}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[var(--cm-teal-bright)] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Post Task</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => store.signOutUser()}
              aria-label="Sign out"
              className="min-h-[40px] min-w-[40px] p-2 rounded-xl border border-[var(--cm-border)] hover:bg-[var(--cm-surface-2)] inline-flex items-center justify-center cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Primary navigation"
        className="max-w-5xl mx-auto px-4 pt-4 flex flex-wrap gap-2"
      >
        {(
          [
            { id: 'today', label: 'Today', Icon: Home },
            { id: 'feed', label: 'Feed', Icon: LayoutList },
            { id: 'calendar', label: 'Calendar', Icon: CalendarDays },
            { id: 'machi', label: 'Machi & Rank', Icon: Trophy },
            { id: 'classes', label: 'Classes', Icon: Users },
            { id: 'settings', label: 'Settings', Icon: SettingsIcon },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === id
                ? 'bg-[var(--cm-navy)] text-white'
                : 'bg-[var(--cm-surface)] border border-[var(--cm-border)] text-[var(--cm-ink-muted)]'
            }`}
            style={tab === id ? { backgroundColor: '#14213D' } : undefined}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      <main className="max-w-5xl mx-auto px-4 py-5 space-y-4">
        {actionError && (
          <div role="alert" className="rounded-xl p-3 bg-[var(--cm-danger-soft)] text-[var(--cm-danger)] text-sm font-medium">
            {actionError}
          </div>
        )}

        {activeClass && tab !== 'settings' && (
          <ReminderBanner
            reminders={visibleBannerReminders}
            nudges={myNudges}
            notifStatusNote={notifStatusNote}
            onEnableNotifications={handleEnableNotifications}
            onOpenTask={handleOpenTask}
            onDismissBanner={(taskId) => {
              setDismissedBannerIds((prev) => new Set([...prev, taskId]));
              setAlertsSentToday((n) => n + 1);
            }}
          />
        )}

        {!activeClass && tab !== 'classes' && tab !== 'settings' ? (
          <ClassManager
            user={currentUser}
            classes={snap.classes}
            activeClassId={null}
            onSelectClass={(id) => {
              setSelectedClassId(id);
              setTab('today');
            }}
            initialJoinCode={pendingJoinCode}
          />
        ) : (
          <>
            {tab === 'today' && (
              <TodayView
                tasks={classTasks}
                completedTaskIds={completedTaskIds}
                currentUid={currentUser.uid}
                currentRole={currentRole}
                onOpenTask={handleOpenTask}
                onConfirmTask={handleConfirmTask}
                onRejectTask={handleRejectTask}
              />
            )}
            {tab === 'feed' && (
              <FeedView
                tasks={classTasks}
                completedTaskIds={completedTaskIds}
                currentUid={currentUser.uid}
                currentRole={currentRole}
                onOpenTask={handleOpenTask}
                onConfirmTask={handleConfirmTask}
                onRejectTask={handleRejectTask}
              />
            )}
            {tab === 'calendar' && (
              <CalendarListView
                tasks={classTasks}
                completedTaskIds={completedTaskIds}
                onOpenTask={handleOpenTask}
              />
            )}
            {tab === 'machi' && (
              <LeaderboardView
                user={currentUser}
                activeClass={activeClass}
                tasks={classTasks}
                completedTaskIds={completedTaskIds}
              />
            )}
            {tab === 'classes' && (
              <ClassManager
                user={currentUser}
                classes={snap.classes}
                activeClassId={activeClass?.id ?? null}
                onSelectClass={(id) => setSelectedClassId(id)}
                initialJoinCode={pendingJoinCode}
              />
            )}
            {tab === 'settings' && <SettingsView user={currentUser} mode={snap.mode} />}
          </>
        )}
      </main>

      {showPostModal && activeClass && (
        <PostTaskModal
          classId={activeClass.id}
          recentPostTimestamps={recentPostTimestamps}
          onPostedTimestamp={(ts) => setRecentPostTimestamps((prev) => [...prev, ts])}
          onClose={() => setShowPostModal(false)}
        />
      )}

      {activeTask && activeClass && (
        <TaskDetailModal
          task={activeTask}
          completed={completedTaskIds.has(activeTask.id)}
          currentUid={currentUser.uid}
          currentRole={currentRole}
          onConfirm={handleConfirmTask}
          onClose={() => setActiveTaskId(null)}
          extraSections={
            <div className="space-y-3">
              <ProofUploadSection
                task={activeTask}
                user={currentUser}
                role={currentRole}
                completions={snap.completions}
              />
              <BuddyNudgeSection
                classGroup={activeClass}
                task={activeTask}
                currentUid={currentUser.uid}
              />
            </div>
          }
        />
      )}

      {activeDangerAlarm && (
        <DangerAlarmModal
          item={activeDangerAlarm}
          onDoingItNow={handleDoingItNow}
          onNeedHelp={handleNeedHelp}
          onSnooze={handleSnooze}
          onReplaySound={() =>
            playReminderSound(currentUser.settings.soundId, currentUser.settings.customSoundDataUrl)
          }
          onClose={() => {
            stopReminderSound();
            setDismissedAlarmTaskId(activeDangerAlarm.task.id);
          }}
        />
      )}
    </div>
  );
}
