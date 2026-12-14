import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Share2,
  Copy,
  Check,
  Download,
  Upload,
  Plus,
  Trash2,
  Edit2,
  Sparkles,
  BookOpen,
  Calendar,
  Clock,
  FolderInput,
  Save,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePlanningScreen, PlanningError } from '../context/DataContext';
import {
  DAYS_OF_WEEK,
  PRESET_SWATCHES,
  buildPresetFromPlanner,
  buildPresetShareUrl,
  deletePresetFromLibrary,
  loadSavedPresets,
  parsePresetInput,
  planPresetImport,
  presetDownloadFilename,
  savePresetToLibrary,
  serializePresetToJson,
  validateAndNormalizePreset,
} from '../context/presets';
import PageHeader from './PageHeader';
import StateCard from './StateCard';
import ConfirmModal from './ConfirmModal';
import './presets.css';

function groupSlotsByDay(preset) {
  const grouped = new Map();
  for (const day of DAYS_OF_WEEK) grouped.set(day, []);
  for (const slot of preset.timetable) {
    const course = preset.courses[slot.courseIndex];
    grouped.get(slot.day)?.push({
      ...slot,
      courseName: course?.name ?? 'Unknown',
      color: course?.color ?? '#6b7280',
    });
  }
  return DAYS_OF_WEEK.filter(d => grouped.get(d).length > 0).map(day => ({
    day,
    slots: grouped.get(day),
  }));
}

function downloadJsonFile(preset) {
  const json = serializePresetToJson(preset);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = presetDownloadFilename(preset.name);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  textarea.remove();
}

export default function Presets() {
  const { currentUser } = useAuth();
  const uid = currentUser?.uid;
  const {
    courses,
    timetable,
    semester,
    loading,
    error,
    retry,
    importPreset,
  } = usePlanningScreen('presets');

  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef(null);

  const [savedPresets, setSavedPresets] = useState(() => loadSavedPresets(uid));
  const [statusBanner, setStatusBanner] = useState(null); // { type: 'success' | 'error', message: string }
  const [copiedKey, setCopiedKey] = useState('');

  // Incoming / previewed preset state
  const [previewPreset, setPreviewPreset] = useState(null);
  const [previewSource, setPreviewSource] = useState(''); // 'link' | 'import' | 'saved'
  const [importMode, setImportMode] = useState('merge'); // 'merge' | 'replace'
  const [importing, setImporting] = useState(false);

  // Paste/file import input
  const [rawImport, setRawImport] = useState('');
  const [importParseError, setImportParseError] = useState('');

  // Preset builder / editor state
  const [editingPresetId, setEditingPresetId] = useState(null);
  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftCourses, setDraftCourses] = useState([]);
  const [draftTimetable, setDraftTimetable] = useState([]);
  const [builderError, setBuilderError] = useState('');

  // Quick-add course/slot inside builder
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseColor, setNewCourseColor] = useState(PRESET_SWATCHES[0]);
  const [newSlot, setNewSlot] = useState({
    courseIndex: 0,
    day: 'Monday',
    startTime: '09:00',
    endTime: '10:00',
  });

  // Confirmation modal for destructive actions (replace import or delete saved preset)
  const [confirmState, setConfirmState] = useState(null); // { type: 'replace' | 'delete', preset?: object }

  useEffect(() => {
    setSavedPresets(loadSavedPresets(uid));
  }, [uid]);

  // Parse shared preset from URL (?p=...)
  const urlToken = searchParams.get('p');
  useEffect(() => {
    if (!urlToken) return;
    const parsed = parsePresetInput(urlToken);
    if (parsed.ok) {
      setPreviewPreset(parsed.preset);
      setPreviewSource('link');
      setImportMode('merge');
      setStatusBanner(null);
    } else {
      setStatusBanner({ type: 'error', message: parsed.error });
    }
  }, [urlToken]);

  const liveCourses = useMemo(() => courses.filter(c => !c.deleting), [courses]);
  const hasExistingData = liveCourses.length > 0 || timetable.length > 0;

  const mergePlan = useMemo(
    () => (previewPreset ? planPresetImport(previewPreset, liveCourses, timetable, 'merge') : null),
    [previewPreset, liveCourses, timetable]
  );

  const replacePlan = useMemo(
    () => (previewPreset ? planPresetImport(previewPreset, liveCourses, timetable, 'replace') : null),
    [previewPreset, liveCourses, timetable]
  );

  const previewDays = useMemo(
    () => (previewPreset ? groupSlotsByDay(previewPreset) : []),
    [previewPreset]
  );

  function markCopied(key) {
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(prev => (prev === key ? '' : prev));
    }, 2200);
  }

  async function handleCopyShareLink(preset, key) {
    try {
      const url = buildPresetShareUrl(preset);
      await copyText(url);
      markCopied(key);
      setStatusBanner({
        type: 'success',
        message: `Share link for “${preset.name}” copied to clipboard.`,
      });
    } catch (err) {
      console.error(err);
      setStatusBanner({
        type: 'error',
        message: 'Could not copy link automatically. You can download the JSON file instead.',
      });
    }
  }

  function handleDownloadJson(preset) {
    try {
      downloadJsonFile(preset);
      setStatusBanner({
        type: 'success',
        message: `Downloaded “${preset.name}” as a JSON preset file.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: err.message || 'Could not export JSON file.' });
    }
  }

  // ── Builder helpers ──
  function handleLoadFromCurrentSemester() {
    setBuilderError('');
    if (liveCourses.length === 0) {
      setBuilderError('Your current semester has no courses yet. Add courses below or create them in Courses.');
      return;
    }
    const built = buildPresetFromPlanner({
      name: draftName.trim() || (semester ? `${semester.name} Preset` : 'My Study Preset'),
      description: draftDescription.trim(),
      courses: liveCourses,
      timetable,
    });
    if (!built.ok) {
      setBuilderError(built.error);
      return;
    }
    setDraftName(built.preset.name);
    setDraftCourses(built.preset.courses);
    setDraftTimetable(built.preset.timetable);
    setNewSlot(prev => ({ ...prev, courseIndex: 0 }));
  }

  function handleAddDraftCourse() {
    const trimmed = newCourseName.trim();
    if (!trimmed) return;
    setBuilderError('');
    const nextCourses = [
      ...draftCourses,
      { name: trimmed, color: newCourseColor, generateTasks: true },
    ];
    setDraftCourses(nextCourses);
    setNewCourseName('');
    setNewCourseColor(PRESET_SWATCHES[nextCourses.length % PRESET_SWATCHES.length]);
    if (draftCourses.length === 0) {
      setNewSlot(prev => ({ ...prev, courseIndex: 0 }));
    }
  }

  function handleRemoveDraftCourse(index) {
    const nextCourses = draftCourses.filter((_, i) => i !== index);
    const nextTimetable = draftTimetable
      .filter(s => s.courseIndex !== index)
      .map(s => ({
        ...s,
        courseIndex: s.courseIndex > index ? s.courseIndex - 1 : s.courseIndex,
      }));
    setDraftCourses(nextCourses);
    setDraftTimetable(nextTimetable);
    setNewSlot(prev => ({
      ...prev,
      courseIndex: Math.min(prev.courseIndex, Math.max(0, nextCourses.length - 1)),
    }));
  }

  function handleToggleDraftCourseTasks(index) {
    setDraftCourses(prev =>
      prev.map((c, i) => (i === index ? { ...c, generateTasks: !c.generateTasks } : c))
    );
  }

  function handleAddDraftSlot() {
    setBuilderError('');
    if (draftCourses.length === 0) {
      setBuilderError('Add at least one course before scheduling classes.');
      return;
    }
    if (!newSlot.startTime || !newSlot.endTime || newSlot.endTime <= newSlot.startTime) {
      setBuilderError('Class end time must be after start time.');
      return;
    }
    const idx = Number(newSlot.courseIndex);
    const duplicate = draftTimetable.some(
      s =>
        s.courseIndex === idx &&
        s.day === newSlot.day &&
        s.startTime === newSlot.startTime &&
        s.endTime === newSlot.endTime
    );
    if (duplicate) {
      setBuilderError('That exact class slot is already in this preset.');
      return;
    }
    setDraftTimetable(prev => [
      ...prev,
      {
        courseIndex: idx,
        day: newSlot.day,
        startTime: newSlot.startTime,
        endTime: newSlot.endTime,
      },
    ]);
  }

  function handleRemoveDraftSlot(slotIndex) {
    setDraftTimetable(prev => prev.filter((_, i) => i !== slotIndex));
  }

  function validateDraft() {
    const result = validateAndNormalizePreset({
      name: draftName,
      description: draftDescription,
      courses: draftCourses,
      timetable: draftTimetable,
    });
    if (!result.ok) {
      setBuilderError(result.error);
      return null;
    }
    setBuilderError('');
    return result.preset;
  }

  function handleSaveDraft(e) {
    e.preventDefault();
    const valid = validateDraft();
    if (!valid) return;
    try {
      const { saved, list } = savePresetToLibrary(uid, {
        ...valid,
        id: editingPresetId || undefined,
      });
      setSavedPresets(list);
      setEditingPresetId(null);
      setDraftName('');
      setDraftDescription('');
      setDraftCourses([]);
      setDraftTimetable([]);
      setStatusBanner({
        type: 'success',
        message: editingPresetId
          ? `Updated preset “${saved.name}”.`
          : `Saved preset “${saved.name}” to My Presets.`,
      });
    } catch (err) {
      setBuilderError(err.message || 'Could not save preset.');
    }
  }

  function handleStartEditSaved(preset) {
    setEditingPresetId(preset.id);
    setDraftName(preset.name);
    setDraftDescription(preset.description || '');
    setDraftCourses(preset.courses.map(c => ({ ...c })));
    setDraftTimetable(preset.timetable.map(t => ({ ...t })));
    setNewSlot(prev => ({ ...prev, courseIndex: 0 }));
    setBuilderError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancelEdit() {
    setEditingPresetId(null);
    setDraftName('');
    setDraftDescription('');
    setDraftCourses([]);
    setDraftTimetable([]);
    setBuilderError('');
  }

  // ── Import parsing helpers ──
  function handleParseRawImport(e) {
    e.preventDefault();
    setImportParseError('');
    const result = parsePresetInput(rawImport);
    if (!result.ok) {
      setImportParseError(result.error);
      return;
    }
    setPreviewPreset(result.preset);
    setPreviewSource('import');
    setImportMode('merge');
    setRawImport('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportParseError('');
    try {
      const text = await file.text();
      const result = parsePresetInput(text);
      if (!result.ok) {
        setImportParseError(result.error);
        return;
      }
      setPreviewPreset(result.preset);
      setPreviewSource('import');
      setImportMode('merge');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setImportParseError('Could not read the selected file.');
    }
  }

  function dismissPreview() {
    setPreviewPreset(null);
    setPreviewSource('');
    if (urlToken) {
      const next = new URLSearchParams(searchParams);
      next.delete('p');
      setSearchParams(next, { replace: true });
    }
  }

  function handleBookmarkPreview() {
    if (!previewPreset) return;
    try {
      const { saved, list } = savePresetToLibrary(uid, previewPreset);
      setSavedPresets(list);
      setStatusBanner({
        type: 'success',
        message: `Saved “${saved.name}” to My Presets.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', message: err.message || 'Could not save preset.' });
    }
  }

  async function executeImport(mode) {
    if (!previewPreset || importing) return;
    setImporting(true);
    setStatusBanner(null);
    try {
      const result = await importPreset(previewPreset, mode);
      const scope = semester ? ` into “${semester.name}”` : '';
      const parts = [];
      if (result.coursesCreated > 0) {
        parts.push(`${result.coursesCreated} ${result.coursesCreated === 1 ? 'course' : 'courses'} added`);
      }
      if (result.coursesReused > 0) {
        parts.push(`${result.coursesReused} existing ${result.coursesReused === 1 ? 'course' : 'courses'} reused`);
      }
      parts.push(`${result.slotsCreated} ${result.slotsCreated === 1 ? 'class' : 'classes'} scheduled`);
      if (result.slotsSkipped > 0) {
        parts.push(`${result.slotsSkipped} duplicate ${result.slotsSkipped === 1 ? 'slot' : 'slots'} skipped`);
      }
      setStatusBanner({
        type: 'success',
        message: `Imported “${previewPreset.name}”${scope}: ${parts.join(', ')}.`,
      });
      dismissPreview();
    } catch (err) {
      console.error(err);
      setStatusBanner({
        type: 'error',
        message: err.message || 'Preset import did not finish. Please check your connection and retry.',
      });
    } finally {
      setImporting(false);
      setConfirmState(null);
    }
  }

  function handleTriggerImport() {
    if (!previewPreset) return;
    const effectiveMode = hasExistingData ? importMode : 'merge';
    if (effectiveMode === 'replace' && hasExistingData) {
      setConfirmState({ type: 'replace', preset: previewPreset });
    } else {
      executeImport('merge');
    }
  }

  function handleConfirmModalAction() {
    if (!confirmState) return;
    if (confirmState.type === 'replace') {
      executeImport('replace');
    } else if (confirmState.type === 'delete') {
      const next = deletePresetFromLibrary(uid, confirmState.preset.id);
      setSavedPresets(next);
      if (editingPresetId === confirmState.preset.id) {
        handleCancelEdit();
      }
      setStatusBanner({
        type: 'success',
        message: `Deleted preset “${confirmState.preset.name}”.`,
      });
      setConfirmState(null);
    }
  }

  if (error) return <PlanningError retry={retry} />;

  const scopeLabel = semester ? `“${semester.name}”` : 'your current planner';

  return (
    <div className="animate-fade-in page-shell">
      <PageHeader
        title="Course Presets"
        subtitle="Package courses and timetables into shareable links or JSON files for instant setup"
        actions={
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/courses" className="btn btn-secondary btn-sm">
              <BookOpen size={14} /> Courses
            </Link>
            <Link to="/timetable" className="btn btn-secondary btn-sm">
              <Calendar size={14} /> Timetable
            </Link>
          </div>
        }
      />

      {statusBanner && (
        <div
          className={`status-banner ${statusBanner.type === 'error' ? 'status-banner-error' : 'status-banner-success'}`}
          role={statusBanner.type === 'error' ? 'alert' : 'status'}
        >
          <span>{statusBanner.message}</span>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setStatusBanner(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Incoming / Previewed Preset Card ── */}
      {previewPreset && (
        <section className="db-panel preset-preview-panel" aria-label="Preset import preview">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)', flexShrink: 0 }} />
              <span className="db-panel-title">
                {previewSource === 'link' ? 'Shared Preset Ready to Import' : 'Preset Preview'}
              </span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={dismissPreview}
              aria-label="Close preview"
              title="Close preview"
            >
              <X size={15} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                {previewPreset.name}
              </h2>
              {previewPreset.description && (
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '0.25rem', lineHeight: 1.45 }}>
                  {previewPreset.description}
                </p>
              )}
              <div className="preset-meta-pills">
                <span className="preset-pill">
                  <BookOpen size={12} /> {previewPreset.courses.length} {previewPreset.courses.length === 1 ? 'course' : 'courses'}
                </span>
                <span className="preset-pill">
                  <Clock size={12} /> {previewPreset.timetable.length} {previewPreset.timetable.length === 1 ? 'class' : 'classes'} / week
                </span>
                <span className="preset-pill">
                  Target: {scopeLabel}
                </span>
              </div>
            </div>

            <div>
              <span className="form-label">Included Courses</span>
              <div className="preset-course-chips">
                {previewPreset.courses.map((c, idx) => (
                  <span key={`${c.name}-${idx}`} className="preset-course-chip">
                    <span className="preset-course-dot" style={{ backgroundColor: c.color }} />
                    <span>{c.name}</span>
                    {c.generateTasks === false && (
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                        (no weekly tasks)
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="form-label">Included Timetable</span>
              {previewDays.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  No timetable slots included in this preset.
                </p>
              ) : (
                <div className="preset-timetable-preview">
                  {previewDays.map(({ day, slots }) => (
                    <div key={day} className="preset-day-card">
                      <span className="preset-day-title">{day}</span>
                      {slots.map((slot, idx) => (
                        <div
                          key={`${slot.courseIndex}-${slot.startTime}-${idx}`}
                          className="preset-slot-row"
                          style={{ borderLeft: `3px solid ${slot.color}` }}
                        >
                          <span className="preset-slot-name">{slot.courseName}</span>
                          <span className="preset-slot-time">{slot.startTime}–{slot.endTime}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {hasExistingData && mergePlan && replacePlan && (
              <div>
                <span className="form-label">How should this preset be applied to {scopeLabel}?</span>
                <div className="preset-mode-grid">
                  <label className={`preset-mode-option ${importMode === 'merge' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="preset-import-mode"
                      value="merge"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                        Add to current semester
                      </div>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.2rem', lineHeight: 1.4 }}>
                        Keeps your existing courses. Adds {mergePlan.coursesToCreate.length} new{' '}
                        {mergePlan.coursesToCreate.length === 1 ? 'course' : 'courses'}
                        {mergePlan.coursesReused.length > 0 ? ` (${mergePlan.coursesReused.length} matched by name)` : ''}{' '}
                        and {mergePlan.slotsToCreate.length} {mergePlan.slotsToCreate.length === 1 ? 'class' : 'classes'}.
                      </p>
                    </div>
                  </label>

                  <label className={`preset-mode-option danger ${importMode === 'replace' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="preset-import-mode"
                      value="replace"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--danger)' }}>
                        Replace current courses &amp; timetable
                      </div>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.2rem', lineHeight: 1.4 }}>
                        Removes {replacePlan.coursesToRemove.length} existing{' '}
                        {replacePlan.coursesToRemove.length === 1 ? 'course' : 'courses'} (and their tasks &amp; schedule), then imports this preset cleanly.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
              <button
                type="button"
                className={`btn ${hasExistingData && importMode === 'replace' ? 'btn-danger' : 'btn-primary'}`}
                disabled={importing || loading}
                onClick={handleTriggerImport}
              >
                <Sparkles size={15} />
                {importing
                  ? 'Importing Preset…'
                  : hasExistingData && importMode === 'replace'
                    ? 'Replace & Import Preset'
                    : 'Import Preset'}
              </button>
              {previewSource !== 'saved' && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={importing}
                  onClick={handleBookmarkPreview}
                >
                  <Save size={15} /> Save to My Presets
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                disabled={importing}
                onClick={dismissPreview}
              >
                Cancel
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="split-layout">
        {/* ── Create / Edit Preset Panel ── */}
        <section className="db-panel" aria-label="Create or edit preset">
          <div className="db-panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--accent-primary)' }} />
              <span className="db-panel-title">
                {editingPresetId ? 'Edit Preset' : 'Create Preset'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={loading}
              onClick={handleLoadFromCurrentSemester}
              title="Fill courses and timetable from your active semester"
            >
              <FolderInput size={14} /> Use Current Semester
            </button>
          </div>

          <form onSubmit={handleSaveDraft} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {builderError && (
              <div className="status-banner status-banner-error" role="alert" style={{ marginBottom: 0 }}>
                <span>{builderError}</span>
              </div>
            )}

            <div>
              <label htmlFor="preset-name" className="form-label">Preset name</label>
              <input
                id="preset-name"
                type="text"
                className="form-input"
                placeholder="e.g. CS Semester 3 · Core Track"
                value={draftName}
                onChange={e => setDraftName(e.target.value)}
                maxLength={100}
                required
              />
            </div>

            <div>
              <label htmlFor="preset-desc" className="form-label">Description (optional)</label>
              <input
                id="preset-desc"
                type="text"
                className="form-input"
                placeholder="Short note for students using this preset"
                value={draftDescription}
                onChange={e => setDraftDescription(e.target.value)}
                maxLength={280}
              />
            </div>

            {/* Draft Courses */}
            <div className="preset-section-block">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="form-label" style={{ marginBottom: 0 }}>
                  Courses ({draftCourses.length})
                </span>
              </div>

              {draftCourses.length > 0 && (
                <div className="preset-inline-list">
                  {draftCourses.map((course, idx) => (
                    <div
                      key={`${course.name}-${idx}`}
                      className="preset-inline-row"
                      style={{ borderLeft: `3px solid ${course.color}` }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {course.name}
                        </div>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.73rem', color: 'var(--text-secondary)', cursor: 'pointer', marginTop: '0.15rem' }}>
                          <input
                            type="checkbox"
                            checked={course.generateTasks !== false}
                            onChange={() => handleToggleDraftCourseTasks(idx)}
                            style={{ accentColor: 'var(--accent-primary)' }}
                          />
                          Weekly tasks
                        </label>
                      </div>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        style={{ width: 28, height: 28 }}
                        onClick={() => handleRemoveDraftCourse(idx)}
                        aria-label={`Remove ${course.name} from preset`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="preset-add-row">
                <input
                  type="text"
                  className="form-input"
                  aria-label="Add course to preset"
                  placeholder="Add a course…"
                  value={newCourseName}
                  onChange={e => setNewCourseName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddDraftCourse();
                    }
                  }}
                  style={{ padding: '0.45rem 0.65rem', fontSize: '0.85rem' }}
                />
                <input
                  type="color"
                  aria-label="Course colour"
                  value={newCourseColor}
                  onChange={e => setNewCourseColor(e.target.value)}
                  style={{ width: 32, height: 32, padding: 0, border: 'none', background: 'transparent', borderRadius: 6, cursor: 'pointer' }}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleAddDraftCourse}
                >
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>

            {/* Draft Timetable */}
            <div className="preset-section-block">
              <span className="form-label" style={{ marginBottom: 0 }}>
                Timetable ({draftTimetable.length} {draftTimetable.length === 1 ? 'class' : 'classes'})
              </span>

              {draftTimetable.length > 0 && (
                <div className="preset-inline-list">
                  {draftTimetable.map((slot, idx) => {
                    const c = draftCourses[slot.courseIndex];
                    return (
                      <div
                        key={`${slot.courseIndex}-${slot.day}-${slot.startTime}-${idx}`}
                        className="preset-inline-row"
                        style={{ borderLeft: `3px solid ${c?.color || '#6b7280'}` }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c?.name || 'Course'}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                            {slot.day} · {slot.startTime}–{slot.endTime}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          style={{ width: 28, height: 28 }}
                          onClick={() => handleRemoveDraftSlot(idx)}
                          aria-label="Remove class from preset"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {draftCourses.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <div className="preset-slot-add-grid">
                    <select
                      className="form-select"
                      aria-label="Class course"
                      value={newSlot.courseIndex}
                      onChange={e => setNewSlot({ ...newSlot, courseIndex: Number(e.target.value) })}
                      style={{ padding: '0.45rem 0.65rem', fontSize: '0.84rem' }}
                    >
                      {draftCourses.map((c, idx) => (
                        <option key={`${c.name}-${idx}`} value={idx}>{c.name}</option>
                      ))}
                    </select>
                    <select
                      className="form-select"
                      aria-label="Class day"
                      value={newSlot.day}
                      onChange={e => setNewSlot({ ...newSlot, day: e.target.value })}
                      style={{ padding: '0.45rem 0.65rem', fontSize: '0.84rem' }}
                    >
                      {DAYS_OF_WEEK.map(day => (
                        <option key={day} value={day}>{day}</option>
                      ))}
                    </select>
                    <input
                      type="time"
                      className="form-input"
                      aria-label="Class start time"
                      value={newSlot.startTime}
                      onChange={e => setNewSlot({ ...newSlot, startTime: e.target.value })}
                      style={{ padding: '0.45rem 0.65rem', fontSize: '0.84rem' }}
                    />
                    <input
                      type="time"
                      className="form-input"
                      aria-label="Class end time"
                      value={newSlot.endTime}
                      onChange={e => setNewSlot({ ...newSlot, endTime: e.target.value })}
                      style={{ padding: '0.45rem 0.65rem', fontSize: '0.84rem' }}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm w-full"
                    onClick={handleAddDraftSlot}
                  >
                    <Plus size={14} /> Add Class to Preset
                  </button>
                </div>
              ) : (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Add courses above (or click “Use Current Semester”) to attach timetable slots.
                </p>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  <Save size={15} /> {editingPresetId ? 'Save Changes' : 'Save Preset'}
                </button>
                {editingPresetId && (
                  <button type="button" className="btn btn-secondary" onClick={handleCancelEdit}>
                    Cancel
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const valid = validateDraft();
                    if (valid) handleCopyShareLink(valid, 'draft');
                  }}
                >
                  {copiedKey === 'draft' ? <Check size={14} /> : <Share2 size={14} />}
                  {copiedKey === 'draft' ? 'Link Copied' : 'Copy Share Link'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const valid = validateDraft();
                    if (valid) handleDownloadJson(valid);
                  }}
                >
                  <Download size={14} /> Download JSON
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* ── Right Column: Import + My Saved Presets ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Import Panel */}
          <section className="db-panel" aria-label="Import a preset" style={{ minHeight: 'unset' }}>
            <div className="db-panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: 'var(--success)' }} />
                <span className="db-panel-title">Import a Preset</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} /> Upload .json
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
            </div>

            <form onSubmit={handleParseRawImport} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {importParseError && (
                <div className="status-banner status-banner-error" role="alert" style={{ marginBottom: 0 }}>
                  <span>{importParseError}</span>
                </div>
              )}
              <div>
                <label htmlFor="preset-import-input" className="form-label">
                  Paste a share link, preset code, or JSON
                </label>
                <textarea
                  id="preset-import-input"
                  className="form-input"
                  rows={3}
                  placeholder="https://…/presets?p=ep1_… or paste JSON here"
                  value={rawImport}
                  onChange={e => {
                    setRawImport(e.target.value);
                    if (importParseError) setImportParseError('');
                  }}
                  style={{ resize: 'vertical', fontFamily: 'inherit' }}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={!rawImport.trim()}>
                <Sparkles size={14} /> Preview &amp; Import
              </button>
            </form>
          </section>

          {/* Saved Presets Library */}
          <section className="db-panel" aria-label="My saved presets">
            <div className="db-panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#2563EB' }} />
                <span className="db-panel-title">My Presets ({savedPresets.length})</span>
              </div>
            </div>

            {savedPresets.length === 0 ? (
              <StateCard
                variant="empty"
                compact
                icon={<Share2 size={22} />}
                title="No saved presets yet"
                message="Use “Use Current Semester” on the left to package your courses and timetable into a reusable preset."
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {savedPresets.map(preset => (
                  <div key={preset.id} className="preset-saved-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontFamily: "'Outfit', sans-serif", fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>
                          {preset.name}
                        </h3>
                        {preset.description && (
                          <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.18rem' }}>
                            {preset.description}
                          </p>
                        )}
                      </div>
                      <span style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {preset.courses.length} {preset.courses.length === 1 ? 'course' : 'courses'} · {preset.timetable.length} {preset.timetable.length === 1 ? 'class' : 'classes'}
                      </span>
                    </div>

                    <div className="preset-course-chips">
                      {preset.courses.slice(0, 6).map((c, idx) => (
                        <span key={`${c.name}-${idx}`} className="preset-course-chip" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>
                          <span className="preset-course-dot" style={{ backgroundColor: c.color, width: 7, height: 7 }} />
                          {c.name}
                        </span>
                      ))}
                      {preset.courses.length > 6 && (
                        <span className="preset-pill">+{preset.courses.length - 6} more</span>
                      )}
                    </div>

                    <div className="preset-card-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleCopyShareLink(preset, preset.id)}
                      >
                        {copiedKey === preset.id ? <Check size={13} /> : <Copy size={13} />}
                        {copiedKey === preset.id ? 'Copied!' : 'Copy Link'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleDownloadJson(preset)}
                      >
                        <Download size={13} /> JSON
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setPreviewPreset(preset);
                          setPreviewSource('saved');
                          setImportMode('merge');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <Sparkles size={13} /> Import
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleStartEditSaved(preset)}
                        title="Edit preset"
                        aria-label={`Edit ${preset.name}`}
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => setConfirmState({ type: 'delete', preset })}
                        title="Delete preset"
                        aria-label={`Delete ${preset.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmModal
        open={!!confirmState}
        title={
          confirmState?.type === 'replace'
            ? `Replace courses & timetable in ${scopeLabel}?`
            : `Delete preset “${confirmState?.preset?.name}”?`
        }
        message={
          confirmState?.type === 'replace'
            ? `This will permanently remove your ${liveCourses.length} existing ${liveCourses.length === 1 ? 'course' : 'courses'}, their weekly tasks, and timetable entries in ${scopeLabel}, then import “${confirmState.preset.name}”.`
            : 'This removes the preset from your saved list on this device. Any links you already shared will continue to work.'
        }
        confirmLabel={confirmState?.type === 'replace' ? 'Replace & Import' : 'Delete Preset'}
        busy={importing}
        onCancel={() => setConfirmState(null)}
        onConfirm={handleConfirmModalAction}
      />
    </div>
  );
}
