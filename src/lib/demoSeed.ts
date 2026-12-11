import type {
  BuddyNudge,
  ClassGroup,
  CompletionItem,
  TaskItem,
  UserProfile,
  UserSettings,
  UserStats,
  UserTaskState,
} from '../types/models';

export const DEFAULT_SETTINGS: UserSettings = {
  quietStart: '22:00',
  quietEnd: '07:00',
  dailyAlertCap: 6,
  maxSnoozes: 2,
  soundId: 'temple-bell',
  buddyNudgeConsent: false,
  leaderboardOptIn: false,
  theme: 'light',
};

export const DEFAULT_STATS: UserStats = {
  xp: 0,
  level: 'Noob',
  coins: 0,
  streak: 0,
  tasksCompletedOnTime: 0,
  tasksPostedConfirmed: 0,
  honestConfirmations: 0,
};

export function createDemoSeedState(now: Date = new Date()): {
  user: UserProfile;
  classes: ClassGroup[];
  tasks: TaskItem[];
  completions: CompletionItem[];
  taskStates: Record<string, UserTaskState>;
  nudges: BuddyNudge[];
} {
  const inHours = (h: number) => new Date(now.getTime() + h * 3600000).toISOString();
  const agoHours = (h: number) => new Date(now.getTime() - h * 3600000).toISOString();

  const user: UserProfile = {
    uid: 'demo-karthik',
    name: 'Karthik Rajan',
    email: 'karthik.demo@collegemachi.in',
    photoURL: '',
    settings: {
      ...DEFAULT_SETTINGS,
      buddyNudgeConsent: true,
      leaderboardOptIn: true,
    },
    stats: {
      xp: 280,
      level: 'Silver',
      coins: 65,
      streak: 4,
      tasksCompletedOnTime: 5,
      tasksPostedConfirmed: 2,
      honestConfirmations: 6,
      lastCompletedDate: new Date(now.getTime() - 24 * 3600000).toISOString().slice(0, 10),
    },
    createdAt: agoHours(240),
    updatedAt: agoHours(1),
  };

  const c1Members = {
    'demo-prof': 'teacher' as const,
    'demo-divya': 'captain' as const,
    'demo-karthik': 'student' as const,
    'demo-priya': 'student' as const,
    'demo-arjun': 'student' as const,
  };

  const demoClass: ClassGroup = {
    id: 'demo-class-cseb',
    name: 'III CSE-B · Anna Univ (DEMO)',
    inviteCode: 'MACHI6',
    ownerId: 'demo-prof',
    members: c1Members,
    memberProfiles: {
      'demo-prof': {
        uid: 'demo-prof',
        name: 'Prof. Senthil Kumar',
        photoURL: '',
        role: 'teacher',
        buddyNudgeConsent: false,
        leaderboardOptIn: false,
        stats: { ...DEFAULT_STATS, xp: 950, level: 'Diamond', coins: 200, streak: 10, tasksCompletedOnTime: 12, tasksPostedConfirmed: 8, honestConfirmations: 15 },
      },
      'demo-divya': {
        uid: 'demo-divya',
        name: 'Divya Bharathi (CR)',
        photoURL: '',
        role: 'captain',
        buddyNudgeConsent: true,
        leaderboardOptIn: true,
        stats: { ...DEFAULT_STATS, xp: 640, level: 'Gold', coins: 140, streak: 8, tasksCompletedOnTime: 9, tasksPostedConfirmed: 6, honestConfirmations: 12 },
      },
      'demo-karthik': {
        uid: 'demo-karthik',
        name: user.name,
        photoURL: '',
        role: 'student',
        buddyNudgeConsent: user.settings.buddyNudgeConsent,
        leaderboardOptIn: user.settings.leaderboardOptIn,
        stats: user.stats,
      },
      'demo-priya': {
        uid: 'demo-priya',
        name: 'Priya Dharshini',
        photoURL: '',
        role: 'student',
        buddyNudgeConsent: true,
        leaderboardOptIn: true,
        stats: { ...DEFAULT_STATS, xp: 410, level: 'Silver', coins: 90, streak: 6, tasksCompletedOnTime: 7, tasksPostedConfirmed: 3, honestConfirmations: 8 },
      },
      'demo-arjun': {
        uid: 'demo-arjun',
        name: 'Arjun Venkatesh',
        photoURL: '',
        role: 'student',
        buddyNudgeConsent: false,
        leaderboardOptIn: true,
        stats: { ...DEFAULT_STATS, xp: 145, level: 'Bronze', coins: 35, streak: 2, tasksCompletedOnTime: 2, tasksPostedConfirmed: 1, honestConfirmations: 3 },
      },
    },
    createdAt: agoHours(240),
    updatedAt: agoHours(2),
  };

  const tasks: TaskItem[] = [
    {
      id: 'demo-task-danger',
      classId: demoClass.id,
      title: 'OS Semaphore Lab Observation Sign',
      type: 'assignment',
      subject: 'Operating Systems',
      dueAt: inHours(2),
      effortHours: 1.5,
      createdBy: 'demo-divya',
      createdByName: 'Divya Bharathi (CR)',
      source: 'text',
      rawText: 'Machi OS lab observation inniki 2 hours la sign vaanganum!',
      status: 'confirmed',
      confirmations: ['demo-divya', 'demo-priya'],
      confirmationNames: { 'demo-divya': 'Divya Bharathi (CR)', 'demo-priya': 'Priya Dharshini' },
      createdAt: agoHours(10),
    },
    {
      id: 'demo-task-alert',
      classId: demoClass.id,
      title: 'CN Unit-3 Internal Test',
      type: 'exam',
      subject: 'Computer Networks',
      dueAt: inHours(14),
      effortHours: 4,
      createdBy: 'demo-priya',
      createdByName: 'Priya Dharshini',
      source: 'photo',
      rawText: 'Whiteboard notice: CN Unit 3 internal test tomorrow 9:30 AM',
      status: 'confirmed',
      confirmations: ['demo-prof'],
      confirmationNames: { 'demo-prof': 'Prof. Senthil Kumar' },
      createdAt: agoHours(18),
    },
    {
      id: 'demo-task-calm',
      classId: demoClass.id,
      title: 'Smart India Hackathon Abstract PDF',
      type: 'hackathon',
      subject: 'Innovation Cell',
      dueAt: inHours(52),
      effortHours: 5,
      createdBy: 'demo-arjun',
      createdByName: 'Arjun Venkatesh',
      source: 'text',
      rawText: 'SIH team abstract PDF Friday evening 5pm kulla upload pannanum',
      status: 'confirmed',
      confirmations: ['demo-divya'],
      confirmationNames: { 'demo-divya': 'Divya Bharathi (CR)' },
      createdAt: agoHours(24),
    },
    {
      id: 'demo-task-pending',
      classId: demoClass.id,
      title: 'Bring Drafter & Record for Graphics Lab',
      type: 'bring',
      subject: 'Engineering Graphics',
      dueAt: inHours(20),
      effortHours: 0.5,
      createdBy: 'demo-priya',
      createdByName: 'Priya Dharshini',
      source: 'voice',
      rawText: 'Naalaiku kalaila graphics lab ku drafter and blue book kondu vaanga',
      status: 'pending',
      confirmations: ['demo-arjun'],
      confirmationNames: { 'demo-arjun': 'Arjun Venkatesh' },
      createdAt: agoHours(3),
    },
  ];

  const completions: CompletionItem[] = [];
  const taskStates: Record<string, UserTaskState> = {};
  const nudges: BuddyNudge[] = [
    {
      id: 'demo-nudge-1',
      classId: demoClass.id,
      taskId: 'demo-task-danger',
      taskTitle: 'OS Semaphore Lab Observation Sign',
      fromUid: 'demo-divya',
      fromName: 'Divya Bharathi (CR)',
      toUid: 'demo-karthik',
      message: 'Machi, lab sir room 204 la irukaanga, observation sign mudichidu!',
      createdAt: agoHours(0.5),
    },
  ];

  return { user, classes: [demoClass], tasks, completions, taskStates, nudges };
}
