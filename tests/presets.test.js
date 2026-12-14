import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPresetFromPlanner,
  buildPresetShareUrl,
  decodePresetToken,
  deletePresetFromLibrary,
  encodePresetToken,
  loadSavedPresets,
  parsePresetInput,
  planPresetImport,
  presetDownloadFilename,
  savePresetToLibrary,
  serializePresetToJson,
  validateAndNormalizePreset,
} from '../src/context/presets.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key),
  };
}

test('builds, encodes, and round-trips preset with unicode names and timetable slots', () => {
  const built = buildPresetFromPlanner({
    name: 'CS Semester 3 · Fall',
    description: 'Core lectures & labs — café edition',
    courses: [
      { id: 'c1', name: 'Algorithms', color: '#2563EB', generateTasks: true },
      { id: 'c2', name: 'Linear Algebra', color: '#10B981', generateTasks: false },
      { id: 'c3', name: 'Deleting Course', color: '#EF0107', deleting: true },
    ],
    timetable: [
      { id: 't1', courseId: 'c2', day: 'Wednesday', startTime: '14:00', endTime: '15:30' },
      { id: 't2', courseId: 'c1', day: 'Monday', startTime: '09:00', endTime: '10:30' },
      { id: 't3', courseId: 'c3', day: 'Friday', startTime: '11:00', endTime: '12:00' },
      { id: 't4', courseId: 'c1', day: 'Monday', startTime: '09:00', endTime: '10:30' }, // duplicate
    ],
  });

  assert.equal(built.ok, true);
  assert.equal(built.preset.courses.length, 2);
  assert.equal(built.preset.timetable.length, 2);
  assert.equal(built.preset.timetable[0].day, 'Monday');
  assert.equal(built.preset.timetable[1].day, 'Wednesday');

  // Share URL round-trip
  const shareUrl = buildPresetShareUrl(built.preset, 'https://eureka.example.com');
  assert.match(shareUrl, /^https:\/\/eureka\.example\.com\/presets\?p=ep1_/);

  const fromUrl = parsePresetInput(shareUrl);
  assert.equal(fromUrl.ok, true);
  assert.deepEqual(fromUrl.preset, built.preset);

  // Bare token round-trip
  const token = encodePresetToken(built.preset);
  const fromToken = decodePresetToken(token);
  assert.equal(fromToken.ok, true);
  assert.deepEqual(fromToken.preset, built.preset);

  // JSON export & import round-trip
  const json = serializePresetToJson(built.preset);
  const fromJson = parsePresetInput(json);
  assert.equal(fromJson.ok, true);
  assert.deepEqual(fromJson.preset, built.preset);
});

test('resolves hand-edited JSON timetable slots by course name and short day names', () => {
  const raw = JSON.stringify({
    format: 'eureka-preset',
    version: 1,
    name: 'Handcrafted',
    courses: [{ name: 'Physics', color: 'invalid-color' }],
    timetable: [{ course: 'physics', day: 'Tue', startTime: '08:30', endTime: '10:00' }],
  });

  const parsed = parsePresetInput(raw);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.preset.courses[0].color, '#EF0107');
  assert.equal(parsed.preset.courses[0].generateTasks, true);
  assert.deepEqual(parsed.preset.timetable, [
    { courseIndex: 0, day: 'Tuesday', startTime: '08:30', endTime: '10:00' },
  ]);
});

test('rejects invalid presets and malformed tokens', () => {
  assert.equal(validateAndNormalizePreset({ name: '', courses: [{ name: 'Math' }] }).ok, false);
  assert.equal(validateAndNormalizePreset({ name: 'Empty', courses: [] }).ok, false);
  assert.equal(
    validateAndNormalizePreset({
      name: 'Bad Time',
      courses: [{ name: 'Math' }],
      timetable: [{ courseIndex: 0, day: 'Monday', startTime: '11:00', endTime: '10:00' }],
    }).ok,
    false
  );
  assert.equal(parsePresetInput('ep1_not_valid_base64!!!').ok, false);
  assert.equal(parsePresetInput('{"format":"other-app","name":"X","courses":[{"name":"A"}]}').ok, false);
});

test('plans merge and replace imports accurately', () => {
  const preset = validateAndNormalizePreset({
    name: 'CS Track',
    courses: [
      { name: 'Algorithms', color: '#2563EB', generateTasks: true },
      { name: 'Operating Systems', color: '#10B981', generateTasks: true },
    ],
    timetable: [
      { courseIndex: 0, day: 'Monday', startTime: '09:00', endTime: '10:00' },
      { courseIndex: 0, day: 'Wednesday', startTime: '09:00', endTime: '10:00' },
      { courseIndex: 1, day: 'Tuesday', startTime: '11:00', endTime: '12:30' },
    ],
  }).preset;

  const existingCourses = [
    { id: 'existing-alg', name: 'algorithms', color: '#EF0107' },
    { id: 'existing-hist', name: 'History', color: '#F59E0B' },
  ];
  const existingTimetable = [
    { id: 'slot-1', courseId: 'existing-alg', day: 'Monday', startTime: '09:00', endTime: '10:00' },
  ];

  const mergePlan = planPresetImport(preset, existingCourses, existingTimetable, 'merge');
  assert.equal(mergePlan.coursesToRemove.length, 0);
  assert.equal(mergePlan.coursesReused.length, 1);
  assert.equal(mergePlan.coursesReused[0].existingCourse.id, 'existing-alg');
  assert.equal(mergePlan.coursesToCreate.length, 1);
  assert.equal(mergePlan.coursesToCreate[0].name, 'Operating Systems');
  assert.equal(mergePlan.slotsSkipped, 1);
  assert.equal(mergePlan.slotsToCreate.length, 2);

  const replacePlan = planPresetImport(preset, existingCourses, existingTimetable, 'replace');
  assert.equal(replacePlan.coursesToRemove.length, 2);
  assert.equal(replacePlan.coursesToCreate.length, 2);
  assert.equal(replacePlan.coursesReused.length, 0);
  assert.equal(replacePlan.slotsToCreate.length, 3);
  assert.equal(replacePlan.slotsSkipped, 0);
});

test('saves, edits, lists, and deletes presets in per-user storage', () => {
  const storage = createMemoryStorage();
  const { saved } = savePresetToLibrary(
    'user-1',
    {
      name: 'First Preset',
      courses: [{ name: 'Math', color: '#2563EB', generateTasks: true }],
      timetable: [{ courseIndex: 0, day: 'Monday', startTime: '09:00', endTime: '10:00' }],
    },
    storage
  );

  assert.equal(loadSavedPresets('user-1', storage).length, 1);
  assert.equal(loadSavedPresets('user-2', storage).length, 0);

  // Edit existing preset
  savePresetToLibrary(
    'user-1',
    {
      id: saved.id,
      name: 'First Preset Updated',
      courses: [{ name: 'Math', color: '#2563EB', generateTasks: true }],
      timetable: [],
    },
    storage
  );

  const afterEdit = loadSavedPresets('user-1', storage);
  assert.equal(afterEdit.length, 1);
  assert.equal(afterEdit[0].name, 'First Preset Updated');

  const afterDelete = deletePresetFromLibrary('user-1', saved.id, storage);
  assert.equal(afterDelete.length, 0);
  assert.equal(presetDownloadFilename('CS Sem 3 / Fall!'), 'cs-sem-3-fall.eureka-preset.json');
});
