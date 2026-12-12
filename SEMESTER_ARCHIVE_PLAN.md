# Semester course archives

## Student experience

Add a semester selector to Courses and an **Archive semester** action. A student finishing a term can review its courses and outstanding work, archive it, and choose or create the next active term. The dashboard, weekly backlog, timetable and timer course picker then show the active term. A **Past semesters** view retains courses, the last saved timetable, completed and unfinished tasks, notes and study totals. Archive is reversible. Permanent deletion remains a separate action.

Start with explicit, manual archiving. Suggested semester dates can prefill a form, but the student decides when to close a term. For a repeated subject, **Carry course forward** copies its name, colour and task preference into a new course in the active term. The previous course keeps its own history.

## Delivery order

| Phase | Deliverable | Acceptance check |
| --- | --- | --- |
| 1. Introduce semesters | Add user-owned semester records and an active-semester preference. Store stable semester and course IDs on new course-linked records, including timer drafts and saved sessions. Keep course names on sessions for display. | Two semesters can each have a course named Physics. Their new sessions appear in the right term after a rename. |
| 2. Migrate existing accounts | Offer an initial semester for existing courses. Migrate in bounded, resumable batches before switching that account to semester-filtered queries. Link tasks and timetable entries through existing course IDs. Let students place standalone custom tasks. | An interrupted migration can resume without duplicate records. Name-only sessions with ambiguous matches stay in an explicit unassigned history group. All-time totals reconcile before and after. |
| 3. Archive and switch | Preview affected courses, outstanding tasks and recurring classes. Atomically archive the old term and switch the active preference. Resolve an unsaved timer for that term before committing. | Archived classes disappear from today's dashboard, archived tasks leave the active backlog, and the next weekly reconciliation creates zero tasks for archived courses. A retry has the same result. |
| 4. Browse, restore and carry forward | Load the archive on demand. Provide a semester summary, historical task weeks, notes and study totals. Offer restore with an explicit active-term choice. Carry-forward creates a fresh course identity. | Opening a past semester does not generate work. Restoring preserves notes and checkpoints. Generation resumes from the chosen restart week without filling the archived interval. |

## Firestore and rollout

- Make semester status authoritative on the semester document. Closing a term should normally update that document and the active preference. Rewriting every historic task or session on each archive would undo the read/write savings from earlier releases.
- Scope routine queries by owner and active semester. Include semester in in-memory cache keys and clear the active view on a switch. Keep archive pages lazy and paginate history. Add the necessary composites before switching production queries.
- Recheck the semester inside the task-generation transaction. Enforce ownership and valid semester/course relationships on writes in Firestore rules, including writes arriving from another tab after an archive. Preserve owner access to historical reads. Account for any additional rule-dependent reads in measurements.
- Keep archive read-only by default. Scope **Wipe Old Data** to the selected active semester and show its scope in the confirmation. Audit existing course-delete cascades before exposing them inside an archive.
- Ship the data model and backward-compatible reads first, then the migration and filtered screens, then the archive action. Check old-client writes and interrupted migrations before enabling archive on an account.
- Verify in the emulator with two users, two tabs, duplicate course names, a running timer, prior-semester backlog and legacy sessions. Repeat the cold Dashboard benchmark after adding 1,000 archived tasks and 1,000 archived sessions. Its returned-document count should remain constant for the same active term.

The proposed first release assumes one active semester per student. Simultaneously active terms would need a different dashboard filter and switching flow.

## Shipped behavior and read costs

Semester setup is opt-in under **Courses → Set up semesters**. The student chooses the first semester for their existing courses, timetable and tasks, including standalone custom tasks. Setup saves its cursor after each migration page. A student who closes the app can resume setup on return. Name-only sessions match a course only when the name has one match. Other sessions remain in **Unassigned history** and count toward all-time study time.

Use **Courses → Archive semester** to preview the term and choose its successor. **Past semesters** shows archived courses, tasks, notes, timetable entries and study totals. Restore chooses the Monday on which weekly work resumes. Carrying a course forward copies its course settings into the active semester with a separate identity.

The emulator benchmark used one active course, its current weekly task and no classes that day. The cold Dashboard returned **2 documents across 3 list queries**, both before and after adding **1,000 archived tasks and 1,000 archived sessions**. An enrolled account also listens to its preference and fetches its active semester. The benchmark measures documents returned by planner list queries. It excludes those metadata reads, transaction and security-rule reads, index charges and network latency. Archive pages fetch up to 25 display rows plus one pagination lookahead. Opening Analytics still loads all-time history on demand.

The five additional composite indexes cover semester-scoped weekly, backlog and course-task queries and the archived study-time aggregate. Publish the indexes, verify their readiness, deploy the backward-compatible rules, then publish the frontend. The emulator regression coverage is in [semester lifecycle tests](tests/semester-emulator.test.js) and the [dashboard and restore benchmark](tests/semester-planning.test.js).
On December 12, 2026, the production index inventory reported all five semester indexes READY and Firestore released the emulator-tested rules. The 25-test suite passed. A headless Edge check exercised setup, the unsaved-timer guard, archive browsing, carry-forward, and restore across refreshes against the local emulator.
