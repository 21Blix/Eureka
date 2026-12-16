export const WALKTHROUGH_STORAGE_PREFIX = 'eureka-walkthrough-v1';

export const WALKTHROUGH_STEPS = [
  {
    id: 'welcome',
    route: '/',
    target: null,
    badge: 'Welcome',
    title: 'Welcome to Eureka',
    summary:
      'Eureka brings your courses, weekly timetable, tasks, focus timer, and study analytics into one calm workspace.',
    tips: [
      'Follow this quick 1-minute tour to see how everything connects.',
      'Recommended setup order: Courses → Timetable (or Presets) → Weekly Tasks → Study Timer.',
      'You can skip anytime and restart the tour whenever you want.',
    ],
  },
  {
    id: 'courses',
    route: '/courses',
    target: '[data-tour="nav-courses"]',
    badge: 'Step 1 · Foundation',
    title: 'Add Your Courses & Semesters',
    summary:
      'Start here! Every class slot, weekly task, and timed study session links back to a course.',
    tips: [
      'Give each course a name and color swatch so it stands out across your timetable and charts.',
      'Leave "Auto-generate weekly tasks" on to get automatic Lecture & Practice checklists each week.',
      'Use the Semesters tab when a term ends to archive old data and start a fresh semester cleanly.',
    ],
  },
  {
    id: 'timetable',
    route: '/timetable',
    target: '[data-tour="nav-timetable"]',
    badge: 'Step 2 · Schedule',
    title: 'Set Up Your Weekly Timetable',
    summary:
      'Map out your recurring classes by day and time so you always know what is coming up.',
    tips: [
      'Switch between Grid and List views depending on how you like to scan your week.',
      'Eureka automatically warns you if a new class overlaps an existing slot.',
      'Your Dashboard "Up Next" card uses this schedule to show live classes and countdowns.',
    ],
  },
  {
    id: 'presets',
    route: '/presets',
    target: '[data-tour="nav-presets"]',
    badge: 'Shortcut · Share & Import',
    title: 'Save Time with Presets',
    summary:
      'Sharing the same classes with friends? Import a full set of courses and timetable slots in seconds.',
    tips: [
      'Paste a shared preset link or upload a JSON file to preview before importing.',
      'Export your own schedule as a shareable link or file to help classmates get set up fast.',
    ],
  },
  {
    id: 'tasks',
    route: '/tasks',
    target: '[data-tour="nav-tasks"]',
    badge: 'Step 3 · Weekly Plan',
    title: 'Track Weekly Tasks & Backlog',
    summary:
      'Stay on top of lectures, practice work, and custom to-dos week by week.',
    tips: [
      'Check off Lecture and Practice items and add quick notes right on each card.',
      'Unfinished tasks from earlier weeks automatically appear in your Backlog so nothing slips.',
      'Use the week arrows at the top to plan ahead or review previous weeks.',
    ],
  },
  {
    id: 'timer',
    route: '/timer',
    target: '[data-tour="nav-timer"]',
    badge: 'Step 4 · Deep Focus',
    title: 'Log Sessions with the Study Timer',
    summary:
      'Pick a course, choose Continuous mode or a time goal (15m to 2h or custom), and hit Start.',
    tips: [
      'Pause and click Save Session (minimum 1 minute) to record your focus time.',
      'If you visit another page while the timer is active, a floating mini-timer bar stays at the bottom.',
    ],
  },
  {
    id: 'analytics',
    route: '/analytics',
    target: '[data-tour="nav-analytics"]',
    badge: 'Step 5 · Insights',
    title: 'See Your Progress in Analytics',
    summary:
      'Every saved study session automatically updates your charts and per-course time breakdown.',
    tips: [
      'Spot which courses are getting the most attention and which ones need a boost.',
      'Track your daily and weekly study consistency over the semester.',
    ],
  },
  {
    id: 'done',
    route: '/',
    target: '[data-tour="restart-tour"]',
    badge: 'All Set',
    title: 'You’re Ready to Study!',
    summary:
      'Head to Courses to add your first subject, or explore your Dashboard whenever you are ready.',
    tips: [
      'Need a refresher later? Click "App Tour" in the sidebar (or the compass icon on mobile) to restart this walkthrough anytime.',
      'You can also restart it from Info → Account & Data.',
    ],
  },
];

export function walkthroughStorageKey(uid) {
  return uid ? `${WALKTHROUGH_STORAGE_PREFIX}:${uid}` : WALKTHROUGH_STORAGE_PREFIX;
}

export function hasCompletedWalkthrough(uid, storage = globalThis.localStorage) {
  if (!storage) return false;
  try {
    return storage.getItem(walkthroughStorageKey(uid)) === 'done';
  } catch {
    return false;
  }
}

export function markWalkthroughCompleted(uid, storage = globalThis.localStorage) {
  if (!storage) return;
  try {
    storage.setItem(walkthroughStorageKey(uid), 'done');
  } catch {
    // Ignore storage write errors (e.g. private browsing quota)
  }
}

export function clearWalkthroughState(uid, storage = globalThis.localStorage) {
  if (!storage) return;
  try {
    storage.removeItem(walkthroughStorageKey(uid));
  } catch {
    // Ignore storage cleanup errors
  }
}

export function clampStepIndex(index, total = WALKTHROUGH_STEPS.length) {
  if (total <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(Math.trunc(index), total - 1));
}
