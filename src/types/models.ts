export type UserRole = 'student' | 'captain' | 'teacher';

export type TaskType =
  | 'homework'
  | 'assignment'
  | 'exam'
  | 'project'
  | 'event'
  | 'hackathon'
  | 'bring';

export type TaskSource = 'text' | 'voice' | 'photo';

export type TaskStatus = 'pending' | 'confirmed' | 'rejected';

export type PriorityBand = 'calm' | 'alert' | 'danger';

export type SoundId = 'temple-bell' | 'campus-chime' | 'urgent-pulse' | 'custom';

export type UserLevel = 'Noob' | 'Bronze' | 'Silver' | 'Gold' | 'Diamond' | 'Master';

export type ThemeMode = 'light' | 'dark';

export interface UserSettings {
  quietStart: string; // HH:mm 24h e.g. "22:00"
  quietEnd: string;   // HH:mm 24h e.g. "07:00"
  dailyAlertCap: number;
  maxSnoozes: number;
  soundId: SoundId;
  customSoundDataUrl?: string;
  customSoundName?: string;
  buddyNudgeConsent: boolean;
  leaderboardOptIn: boolean;
  theme: ThemeMode;
}

export interface UserStats {
  xp: number;
  level: UserLevel;
  coins: number;
  streak: number;
  tasksCompletedOnTime: number;
  tasksPostedConfirmed: number;
  honestConfirmations: number;
  lastCompletedDate?: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email?: string;
  photoURL: string;
  settings: UserSettings;
  stats: UserStats;
  createdAt: string;
  updatedAt: string;
}

export interface ClassMemberSummary {
  uid: string;
  name: string;
  photoURL: string;
  role: UserRole;
  buddyNudgeConsent: boolean;
  leaderboardOptIn: boolean;
  stats: UserStats;
}

export interface ClassGroup {
  id: string;
  name: string;
  inviteCode: string;
  ownerId: string;
  members: Record<string, UserRole>;
  memberProfiles: Record<string, ClassMemberSummary>;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  classId: string;
  title: string;
  type: TaskType;
  subject: string;
  dueAt: string; // ISO-8601
  effortHours: number;
  createdBy: string;
  createdByName?: string;
  source: TaskSource;
  rawText: string;
  status: TaskStatus;
  confirmations: string[];
  confirmationNames?: Record<string, string>;
  createdAt: string;
}

export type CompletionStatus = 'submitted' | 'approved' | 'needs_review';

export interface AiCheckResult {
  relevant: boolean;
  confidence: number;
  reason: string;
}

export interface CompletionItem {
  id: string;
  taskId: string;
  classId: string;
  uid: string;
  userName?: string;
  proofUrl: string;
  proofMimeType: string;
  proofFileName: string;
  aiCheck: AiCheckResult;
  status: CompletionStatus;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface UserTaskState {
  taskId: string;
  openedAt?: string;
  snoozesUsed: number;
  snoozedUntil?: string;
  response?: 'doing_it_now' | 'need_help';
  lastNotifiedAt?: string;
  lastDigestDate?: string;
  completed?: boolean;
}

export interface BuddyNudge {
  id: string;
  classId: string;
  taskId: string;
  taskTitle: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  message: string;
  createdAt: string;
}

export interface ExtractedTaskDraft {
  title: string;
  type: TaskType;
  subject: string;
  dueAt: string;
  effortHours: number;
}
