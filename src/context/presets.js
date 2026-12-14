export const PRESET_FORMAT = 'eureka-preset';
export const PRESET_VERSION = 1;
export const PRESET_TOKEN_PREFIX = 'ep1_';
export const MAX_PRESET_COURSES = 50;
export const MAX_PRESET_SLOTS = 200;

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const PRESET_SWATCHES = [
  '#EF0107',
  '#2563EB',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#06B6D4',
  '#EC4899',
  '#14B8A6',
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function encodeBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(token) {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function normalizeColor(color, index) {
  if (typeof color === 'string' && HEX_COLOR_RE.test(color.trim())) {
    return color.trim();
  }
  return PRESET_SWATCHES[index % PRESET_SWATCHES.length];
}

function normalizeDay(day) {
  if (typeof day === 'number' && Number.isInteger(day) && day >= 0 && day < DAYS_OF_WEEK.length) {
    return DAYS_OF_WEEK[day];
  }
  if (typeof day === 'string') {
    const trimmed = day.trim().toLowerCase();
    const match = DAYS_OF_WEEK.find(d => d.toLowerCase() === trimmed || d.slice(0, 3).toLowerCase() === trimmed);
    if (match) return match;
  }
  return null;
}

function sortTimetableSlots(slots) {
  return [...slots].sort((a, b) => {
    const dayDiff = DAYS_OF_WEEK.indexOf(a.day) - DAYS_OF_WEEK.indexOf(b.day);
    if (dayDiff !== 0) return dayDiff;
    const startDiff = a.startTime.localeCompare(b.startTime);
    if (startDiff !== 0) return startDiff;
    return a.courseIndex - b.courseIndex;
  });
}

export function validateAndNormalizePreset(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, error: 'Invalid preset data.' };
  }

  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 100) : '';
  if (!name) {
    return { ok: false, error: 'Preset must have a name.' };
  }

  const description = typeof input.description === 'string' ? input.description.trim().slice(0, 280) : '';

  if (!Array.isArray(input.courses) || input.courses.length === 0) {
    return { ok: false, error: 'Preset must include at least one course.' };
  }
  if (input.courses.length > MAX_PRESET_COURSES) {
    return { ok: false, error: `Preset cannot contain more than ${MAX_PRESET_COURSES} courses.` };
  }

  const courses = [];
  const nameToIndex = new Map();
  for (let i = 0; i < input.courses.length; i++) {
    const raw = input.courses[i];
    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: `Course #${i + 1} is invalid.` };
    }
    const courseName = typeof raw.name === 'string' ? raw.name.trim().slice(0, 120) : '';
    if (!courseName) {
      return { ok: false, error: `Course #${i + 1} is missing a name.` };
    }
    courses.push({
      name: courseName,
      color: normalizeColor(raw.color, i),
      generateTasks: raw.generateTasks !== false,
    });
    const key = courseName.toLowerCase();
    if (!nameToIndex.has(key)) nameToIndex.set(key, i);
  }

  const rawTimetable = input.timetable ?? [];
  if (!Array.isArray(rawTimetable)) {
    return { ok: false, error: 'Preset timetable must be a list of classes.' };
  }
  if (rawTimetable.length > MAX_PRESET_SLOTS) {
    return { ok: false, error: `Preset cannot contain more than ${MAX_PRESET_SLOTS} timetable entries.` };
  }

  const seenSlots = new Set();
  const timetable = [];
  for (let i = 0; i < rawTimetable.length; i++) {
    const slot = rawTimetable[i];
    if (!slot || typeof slot !== 'object') {
      return { ok: false, error: `Timetable entry #${i + 1} is invalid.` };
    }

    let courseIndex = -1;
    if (Number.isInteger(slot.courseIndex) && slot.courseIndex >= 0 && slot.courseIndex < courses.length) {
      courseIndex = slot.courseIndex;
    } else if (typeof slot.course === 'string') {
      const idx = nameToIndex.get(slot.course.trim().toLowerCase());
      if (idx !== undefined) courseIndex = idx;
    }
    if (courseIndex < 0) {
      return { ok: false, error: `Timetable entry #${i + 1} references an unknown course.` };
    }

    const day = normalizeDay(slot.day);
    if (!day) {
      return { ok: false, error: `Timetable entry #${i + 1} has an invalid day.` };
    }

    const startTime = typeof slot.startTime === 'string' ? slot.startTime.trim() : '';
    const endTime = typeof slot.endTime === 'string' ? slot.endTime.trim() : '';
    if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime) || endTime <= startTime) {
      return { ok: false, error: `Timetable entry #${i + 1} has an invalid time range.` };
    }

    const dedupeKey = `${courseIndex}|${day}|${startTime}|${endTime}`;
    if (seenSlots.has(dedupeKey)) continue;
    seenSlots.add(dedupeKey);

    timetable.push({ courseIndex, day, startTime, endTime });
  }

  return {
    ok: true,
    preset: {
      name,
      description,
      courses,
      timetable: sortTimetableSlots(timetable),
    },
  };
}

export function buildPresetFromPlanner({ name, description = '', courses = [], timetable = [], selectedCourseIds = null }) {
  const allowedIds = selectedCourseIds ? new Set(selectedCourseIds) : null;
  const activeCourses = courses.filter(c => !c.deleting && (!allowedIds || allowedIds.has(c.id)));
  const idToIndex = new Map();
  const presetCourses = activeCourses.map((c, idx) => {
    idToIndex.set(c.id, idx);
    return {
      name: c.name,
      color: c.color,
      generateTasks: c.generateTasks !== false,
    };
  });

  const presetTimetable = [];
  for (const slot of timetable) {
    const courseIndex = idToIndex.get(slot.courseId);
    if (courseIndex === undefined) continue;
    presetTimetable.push({
      courseIndex,
      day: slot.day,
      startTime: slot.startTime,
      endTime: slot.endTime,
    });
  }

  return validateAndNormalizePreset({
    name,
    description,
    courses: presetCourses,
    timetable: presetTimetable,
  });
}

export function serializePresetToJson(preset) {
  const validated = validateAndNormalizePreset(preset);
  if (!validated.ok) throw new Error(validated.error);
  const p = validated.preset;
  return JSON.stringify(
    {
      format: PRESET_FORMAT,
      version: PRESET_VERSION,
      name: p.name,
      description: p.description,
      courses: p.courses,
      timetable: p.timetable.map(slot => ({
        course: p.courses[slot.courseIndex]?.name ?? '',
        courseIndex: slot.courseIndex,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
      })),
    },
    null,
    2
  );
}

export function encodePresetToken(preset) {
  const validated = validateAndNormalizePreset(preset);
  if (!validated.ok) throw new Error(validated.error);
  const p = validated.preset;
  const compact = [
    PRESET_VERSION,
    p.name,
    p.description,
    p.courses.map(c => [c.name, c.color, c.generateTasks ? 1 : 0]),
    p.timetable.map(slot => [
      slot.courseIndex,
      DAYS_OF_WEEK.indexOf(slot.day),
      slot.startTime,
      slot.endTime,
    ]),
  ];
  return PRESET_TOKEN_PREFIX + encodeBase64Url(JSON.stringify(compact));
}

export function decodePresetToken(token) {
  if (typeof token !== 'string') {
    return { ok: false, error: 'Preset code must be a string.' };
  }
  const trimmed = token.trim();
  if (!trimmed.startsWith(PRESET_TOKEN_PREFIX)) {
    return { ok: false, error: 'Unrecognized preset code format.' };
  }
  try {
    const json = decodeBase64Url(trimmed.slice(PRESET_TOKEN_PREFIX.length));
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed) || parsed.length < 5) {
      return { ok: false, error: 'Preset code is corrupted or incomplete.' };
    }
    const [version, name, description, rawCourses, rawTimetable] = parsed;
    if (version !== PRESET_VERSION) {
      return { ok: false, error: `Unsupported preset version (${version}).` };
    }
    if (!Array.isArray(rawCourses) || !Array.isArray(rawTimetable)) {
      return { ok: false, error: 'Preset code is malformed.' };
    }
    return validateAndNormalizePreset({
      name,
      description,
      courses: rawCourses.map(c =>
        Array.isArray(c) ? { name: c[0], color: c[1], generateTasks: c[2] !== 0 } : null
      ),
      timetable: rawTimetable.map(t =>
        Array.isArray(t) ? { courseIndex: t[0], day: t[1], startTime: t[2], endTime: t[3] } : null
      ),
    });
  } catch {
    return { ok: false, error: 'Could not decode preset link. Check that the full link was copied.' };
  }
}

export function extractTokenFromUrl(input) {
  const trimmed = typeof input === 'string' ? input.trim() : '';
  if (!trimmed) return null;
  if (trimmed.startsWith(PRESET_TOKEN_PREFIX)) return trimmed;
  try {
    const url = new URL(trimmed);
    const param = url.searchParams.get('p');
    if (param && param.startsWith(PRESET_TOKEN_PREFIX)) return param;
    if (url.hash && url.hash.includes('p=')) {
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
      const hashToken = hashParams.get('p');
      if (hashToken && hashToken.startsWith(PRESET_TOKEN_PREFIX)) return hashToken;
    }
  } catch {
    // Not a full URL; check query-like string
    const match = trimmed.match(/[?&#]p=(ep1_[A-Za-z0-9_-]+)/);
    if (match) return match[1];
  }
  return null;
}

export function parsePresetInput(rawInput) {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    return { ok: false, error: 'Paste a preset link, preset code, or JSON file contents.' };
  }
  const trimmed = rawInput.trim();

  const token = extractTokenFromUrl(trimmed);
  if (token) {
    return decodePresetToken(token);
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && parsed.format && parsed.format !== PRESET_FORMAT) {
      return { ok: false, error: 'This JSON file is not a Eureka course preset.' };
    }
    return validateAndNormalizePreset(parsed);
  } catch {
    return { ok: false, error: 'Could not read preset. Make sure you pasted a valid share link, preset code, or JSON file.' };
  }
}

export function buildPresetShareUrl(preset, origin) {
  const base = (origin || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');
  const token = encodePresetToken(preset);
  return `${base}/presets?p=${encodeURIComponent(token)}`;
}

export function presetDownloadFilename(name) {
  const slug = (name || 'preset')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${slug || 'eureka-preset'}.eureka-preset.json`;
}

export function planPresetImport(preset, existingCourses = [], existingTimetable = [], mode = 'merge') {
  const liveExisting = existingCourses.filter(c => !c.deleting);

  if (mode === 'replace') {
    return {
      mode: 'replace',
      coursesToRemove: liveExisting,
      coursesToCreate: preset.courses.map((course, index) => ({ ...course, presetIndex: index })),
      coursesReused: [],
      slotsToCreate: preset.timetable.map(slot => ({ ...slot, existingCourseId: null })),
      slotsSkipped: 0,
    };
  }

  const existingByName = new Map();
  for (const c of liveExisting) {
    const key = (c.name || '').trim().toLowerCase();
    if (key && !existingByName.has(key)) existingByName.set(key, c);
  }

  const coursesToCreate = [];
  const coursesReused = [];
  const presetIndexToExisting = new Map();

  preset.courses.forEach((course, index) => {
    const match = existingByName.get(course.name.trim().toLowerCase());
    if (match) {
      coursesReused.push({ presetCourse: course, existingCourse: match, presetIndex: index });
      presetIndexToExisting.set(index, match.id);
    } else {
      coursesToCreate.push({ ...course, presetIndex: index });
    }
  });

  const existingSlotKeys = new Set(
    existingTimetable.map(s => `${s.courseId}|${s.day}|${s.startTime}|${s.endTime}`)
  );

  const slotsToCreate = [];
  let slotsSkipped = 0;
  for (const slot of preset.timetable) {
    const existingCourseId = presetIndexToExisting.get(slot.courseIndex) ?? null;
    if (existingCourseId && existingSlotKeys.has(`${existingCourseId}|${slot.day}|${slot.startTime}|${slot.endTime}`)) {
      slotsSkipped++;
      continue;
    }
    slotsToCreate.push({ ...slot, existingCourseId });
  }

  return {
    mode: 'merge',
    coursesToRemove: [],
    coursesToCreate,
    coursesReused,
    slotsToCreate,
    slotsSkipped,
  };
}

// ─── Local Preset Library (per user in localStorage) ─────────────────────────

function libraryKey(uid) {
  return `eureka-presets:${uid || 'guest'}`;
}

function generateLocalId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `preset_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadSavedPresets(uid, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(libraryKey(uid));
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .map(item => {
        const res = validateAndNormalizePreset(item);
        if (!res.ok) return null;
        return {
          ...res.preset,
          id: typeof item.id === 'string' && item.id ? item.id : generateLocalId(),
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
          updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export function savePresetToLibrary(uid, presetInput, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const validated = validateAndNormalizePreset(presetInput);
  if (!validated.ok) throw new Error(validated.error);

  const now = new Date().toISOString();
  const existing = loadSavedPresets(uid, storage);
  const id = typeof presetInput.id === 'string' && presetInput.id ? presetInput.id : generateLocalId();
  const prev = existing.find(item => item.id === id);

  const saved = {
    ...validated.preset,
    id,
    createdAt: prev?.createdAt || now,
    updatedAt: now,
  };

  const next = [saved, ...existing.filter(item => item.id !== id)];
  if (storage) {
    storage.setItem(libraryKey(uid), JSON.stringify(next));
  }
  return { saved, list: next };
}

export function deletePresetFromLibrary(uid, presetId, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const existing = loadSavedPresets(uid, storage);
  const next = existing.filter(item => item.id !== presetId);
  if (storage) {
    storage.setItem(libraryKey(uid), JSON.stringify(next));
  }
  return next;
}
