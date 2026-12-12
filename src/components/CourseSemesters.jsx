import { useEffect, useEffectEvent, useState } from 'react';
import { Archive, BookOpen } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useTimer } from '../context/TimerContext';
import { studyWeek } from '../context/retry-safe';
import './course-semesters.css';

const sections = { courses: 'Courses', timetable: 'Timetable', tasks: 'Tasks' };

function Read({ load, label, children, fallbackAction }) {
  const [state, setState] = useState({});
  const [attempt, setAttempt] = useState(0);
  const read = useEffectEvent(load);
  useEffect(() => {
    let mounted = true;
    setState({});
    Promise.resolve().then(() => mounted && read()).then(
      value => { if (mounted) setState({ value }); },
      error => { if (mounted) setState({ error }); },
    );
    return () => { mounted = false; };
  }, [attempt]);
  if (state.error) return <div className="semester-actions" role="alert">Couldn’t load {label}. <button type="button" className="btn btn-secondary" onClick={() => setAttempt(n => n + 1)}>Retry</button>{fallbackAction}</div>;
  if (!('value' in state)) return <div className="semester-actions"><p role="status">Loading {label}…</p>{fallbackAction}</div>;
  return children(state.value);
}

function FirstSemester() {
  const { initializeSemester } = useData();
  const { hasUnsavedSession } = useTimer();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault();
    if (!name.trim() || busy || hasUnsavedSession) return;
    setBusy(true);
    setError('');
    try { await initializeSemester(name.trim()); }
    catch (err) { setError(err.message || 'Couldn’t set up your first semester. Please retry.'); }
    finally { setBusy(false); }
  }
  return <section className="db-panel semester-panel" aria-label="Semester setup">
    <div className="semester-bar"><h2>Semesters</h2>
      <button type="button" className="btn btn-secondary" aria-expanded={open} disabled={busy} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Set up semesters'}</button>
    </div>
    {open && <form onSubmit={save} className="semester-form">
      <label>First semester name<input className="form-input" value={name} required placeholder="e.g. Autumn 2026" onChange={e => setName(e.target.value)} /></label>
      <p>Your existing courses, timetable and tasks, including standalone custom tasks, will belong to this semester.</p>
      {hasUnsavedSession && <p role="status">Save or discard your timer session before setting up semesters.</p>}
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={busy || !name.trim() || hasUnsavedSession}>{busy ? 'Setting up semester…' : 'Create first semester'}</button>
    </form>}
  </section>;
}

function SwitchForm({ semester, past, preview, restoreId, onCancel, onDone }) {
  const { archiveSemester } = useData();
  const { hasUnsavedSession } = useTimer();
  const [target, setTarget] = useState(restoreId || '');
  const [name, setName] = useState('');
  const [week, setWeek] = useState(studyWeek);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (busy || hasUnsavedSession) return;
    setBusy(true);
    setError('');
    try {
      await archiveSemester(target ? { restoreId: target, resumeWeek: week } : { name: name.trim() });
      onDone();
    } catch (err) { setError(err.message || 'Couldn’t archive the semester. Please retry.'); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="semester-form">
    <h3>Archive {semester.name}?</h3>
    <p>{preview.courses} courses, {preview.tasks} unfinished tasks and {preview.timetable} recurring classes will move to Past semesters. You can restore this semester later.</p>
    <label>Next active semester<select className="form-select" value={target} onChange={e => setTarget(e.target.value)} disabled={busy}>
      <option value="">Create a new semester</option>
      {past.map(term => <option key={term.id} value={term.id}>Restore {term.name}</option>)}
    </select></label>
    {target ? <>
      <label>Restart weekly tasks on<input type="date" className="form-input" required min="1970-01-05" step="7" value={week} onChange={e => setWeek(e.target.value)} disabled={busy} /></label>
      <p>Choose the Monday when weekly task generation should resume.</p>
    </> : <label>New semester name<input className="form-input" required value={name} onChange={e => setName(e.target.value)} disabled={busy} /></label>}
    {hasUnsavedSession && <p role="status">Save or discard your timer session before archiving this semester.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="semester-actions">
      <button className="btn btn-primary" disabled={busy || hasUnsavedSession || (target ? !week : !name.trim())}>{busy ? 'Switching semester…' : 'Confirm archive and switch'}</button>
      <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
    </div>
  </form>;
}

function ArchivedCourse({ row, activeName }) {
  const { carryCourse } = useData();
  const [state, setState] = useState('');
  async function carry() {
    setState('saving');
    try { await carryCourse(row.id); setState('done'); }
    catch { setState('error'); }
  }
  return <><div><strong>{row.name}</strong><p>Weekly tasks {row.generateTasks === false ? 'disabled' : 'enabled'}</p></div>
    <button type="button" className="btn btn-secondary" aria-label={`Carry ${row.name} forward to ${activeName}`} disabled={state === 'saving' || state === 'done'} onClick={carry}>{state === 'done' ? 'Carried forward' : state === 'saving' ? 'Copying…' : 'Carry course forward'}</button>
    {state === 'error' && <p role="alert">Couldn’t copy this course. Please retry.</p>}
  </>;
}

function ArchiveRows({ section, termId, activeName }) {
  const { loadArchivePage } = useData();
  const [cursors, setCursors] = useState([null]);
  const page = cursors.length;
  return <Read key={page} label={sections[section].toLowerCase()} load={() => loadArchivePage(termId, section, cursors[page - 1])}>
    {({ rows, last, more }) => <>
      {rows.length === 0 ? <p>No archived {sections[section].toLowerCase()}{section === 'timetable' ? ' entries' : ''}.</p> :
        <ul className="semester-list">{rows.map(row => <li key={row.id}>
          {section === 'courses' ? <ArchivedCourse row={row} activeName={activeName} /> : section === 'timetable' ?
            <div><strong>{row.courseName || row.name || 'Archived course'}</strong><p>{row.day} · {row.startTime}–{row.endTime}</p></div> :
            <div><strong>{row.courseName || 'Archived task'}</strong>
              <p>Week of {row.weekStart} · {row.completed ? 'Completed' : 'Unfinished'}</p>
              {!row.isCustom && <p>Topic {row.topicStudied ? 'studied' : 'pending'} · Notebook {row.writtenToNotebook ? 'complete' : 'pending'}</p>}
              {row.notes && <p className="semester-notes">{row.notes}</p>}
            </div>}
        </li>)}</ul>}
      {(page > 1 || more) && <div className="semester-actions">
        <button className="btn btn-secondary" disabled={page === 1} onClick={() => setCursors(cursors.slice(0, -1))}>Previous page</button>
        <span>Page {page}</span>
        <button className="btn btn-secondary" disabled={!more} onClick={() => setCursors([...cursors, last])}>Next page</button>
      </div>}
    </>}
  </Read>;
}

function PastSemesters({ past, activeName, onRestore }) {
  const { loadArchiveStats } = useData();
  const [selected, setSelected] = useState(past[0]?.id || '');
  const [section, setSection] = useState('courses');
  if (!past.length) return <p>No past semesters yet. Archived semesters will appear here.</p>;
  return <>
    <div className="semester-bar">
      <label>Past semester<select className="form-select" value={selected} onChange={e => setSelected(e.target.value)}>
        {past.map(term => <option key={term.id} value={term.id}>{term.name}</option>)}
      </select></label>
      <button className="btn btn-secondary" onClick={() => onRestore(selected)}>Restore semester</button>
    </div>
    <Read key={selected} label="study totals" load={() => loadArchiveStats(selected)}>
      {({ seconds, sessions }) => <p><strong>{Math.floor(seconds / 3600)}h {Math.floor(seconds % 3600 / 60)}m</strong> studied across {sessions} {sessions === 1 ? 'session' : 'sessions'}</p>}
    </Read>
    <div className="semester-actions" role="group" aria-label="Archive contents">{Object.entries(sections).map(([key, title]) =>
      <button key={key} aria-pressed={section === key} className={'btn ' + (section === key ? 'btn-primary' : 'btn-secondary')} onClick={() => setSection(key)}>{title}</button>)}</div>
    <ArchiveRows key={selected + section} termId={selected} section={section} activeName={activeName} />
  </>;
}

export default function CourseSemesters({ semester, view, onView }) {
  const { loadPastSemesters, loadSemesterPreview } = useData();
  const [restoreId, setRestoreId] = useState('');
  if (!semester) return <FirstSemester />;
  function startArchive(id) { setRestoreId(id); onView('archive'); }
  return <section className="db-panel semester-panel" aria-label="Semesters">
    <div className="semester-bar">
      <div><p>Active semester</p><h2>{semester.name}</h2></div>
      {view !== 'archive' && <div className="semester-actions">
        <button className="btn btn-secondary" onClick={() => onView(view === 'past' ? 'active' : 'past')}><BookOpen size={16}/>{view === 'past' ? 'Active courses' : 'Past semesters'}</button>
        <button className="btn btn-secondary" onClick={() => startArchive('')}><Archive size={16}/> Archive semester</button>
      </div>}
    </div>
    {view === 'past' && <Read label="past semesters" load={loadPastSemesters}>{past => <PastSemesters past={past} activeName={semester.name} onRestore={startArchive} />}</Read>}
    {view === 'archive' &&
      <Read label="archive preview" fallbackAction={<button className="btn btn-secondary" onClick={() => onView('active')}>Cancel</button>} load={() => Promise.all([loadSemesterPreview(semester.id), loadPastSemesters()])}>
        {([preview, past]) => <SwitchForm semester={semester} preview={preview} past={past} restoreId={restoreId} onCancel={() => onView(restoreId ? 'past' : 'active')} onDone={() => onView('active')} />}
      </Read>}
  </section>;

}
