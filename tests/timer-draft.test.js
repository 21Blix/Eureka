import test from 'node:test';
import assert from 'node:assert/strict';
import * as model from '../src/context/timer-draft.js';

const courses = [
  { id: 'a', name: 'Physics', color: 'red' },
  { id: 'b', name: 'Physics', color: 'blue' },
];

test('stable IDs survive a rename and a same-name semester switch cannot claim the draft', () => {
  const draft = { semesterId: 'first', courseId: 'a', selectedCourse: 'Astronomy', accumulatedSeconds: 60 };
  assert.equal(model.resolveTimerCourse(draft, 'first', courses).course.name, 'Physics');
  assert.ok(model.resolveTimerCourse(draft, 'second', courses).issue);
  assert.ok(model.resolveTimerCourse(draft, 'first', [courses[1]]).issue);
});

test('legacy drafts can match one legacy course but must never infer a semester', () => {
  const draft = { selectedCourse: 'Physics', accumulatedSeconds: 60 };
  assert.equal(model.resolveTimerCourse(draft, null, [courses[0]]).course.id, 'a');
  assert.equal(model.resolveTimerCourse(draft, null, courses).course, undefined);
  assert.ok(model.resolveTimerCourse(draft, 'first', [courses[0]]).issue);
});

test('an idle selection from another semester can be replaced without a discard prompt', () => {
  const draft = { courseId: 'a', semesterId: 'first', selectedCourse: 'Physics' };
  const { course, issue } = model.resolveTimerCourse(draft, 'second', courses);
  assert.equal(course, undefined);
  assert.equal(issue, undefined);
});

test('a deliberately unlinked draft never infers a new course from an obsolete name', () => {
  const draft = { courseId: null, semesterId: null, selectedCourse: 'Physics', goalMinutes: 25 };
  assert.equal(model.resolveTimerCourse(draft, null, [courses[0]]).course, undefined);
});
