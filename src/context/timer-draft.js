export function hasTimerDraft(draft) {
  return draft.startTimestamp != null || draft.accumulatedSeconds > 0 || draft.goalMinutes > 0;
}

export function resolveTimerCourse(draft, semesterId, courses) {
  const inProgress = hasTimerDraft(draft);
  if ((draft.semesterId ?? null) !== semesterId) {
    return inProgress ? { issue: 'This timer belongs to a previous semester or was started before semesters were set up. Discard the draft to start a session in this semester.' } : {};
  }
  if (draft.courseId) {
    const course = courses?.find(row => row.id === draft.courseId && !row.deleting);
    if (course) return { course };
    if (!courses) return { course: { id: draft.courseId, name: draft.selectedCourse, color: draft.selectedCourseColor } };
    return inProgress ? { issue: 'The course for this timer is no longer available. Discard the draft to start a new session.' } : {};
  }
  if (inProgress && !semesterId && !Object.hasOwn(draft, 'courseId') && draft.selectedCourse) {
    const matches = courses?.filter(row => row.name === draft.selectedCourse && !row.deleting);
    if (matches?.length === 1) return { course: matches[0] };
  }
  return {};
}
