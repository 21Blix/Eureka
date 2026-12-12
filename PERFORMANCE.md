# Study Manager performance and Firestore usage

Baseline: commit `65f2df8`. First release: on-demand Analytics and session history, with guards for unchanged edits. The application uses React, Vite, Firebase Authentication and Cloud Firestore.

## Decision and measured impact

Keep the current stack. A Rust frontend or backend issuing these queries would read the same number of documents. Moving chart code and historical records off the startup path addresses both transfer size and Firestore demand. TypeScript could help maintain query shapes without changing the read count. Reconsider a native or WebAssembly component only if a device profile identifies a costly calculation after the input size and algorithm have been improved.

| Cold-start metric | Baseline | First release | Difference |
| --- | ---: | ---: | ---: |
| Initial JavaScript, uncompressed bytes | 1,282,411 | 900,722 | −381,689 |
| Initial JavaScript, gzip bytes | 368,383 | 260,284 | −108,099 (29.3%) |
| JavaScript deferred until Analytics, gzip bytes | 0 | 108,423 | +108,423 |
| Shared authenticated startup queries | 4 | 3 | −1 |
| Example account, documents requested before opening Analytics | 868 | 268 | −600 (69.1%) |
| Same cold visit including first Analytics open | 868 | 868 | 0 |
| Additional session-history reads on repeat navigation within the mounted account | 0 | 0 | 0 |

The build comparison uses production JavaScript assets and Node's default `gzipSync`, summing the entry and its eagerly imported JS chunks. Decimal kB and unrounded byte counts avoid confusion between compressor settings. CSS and HTML are excluded. Total compressed JavaScript after Analytics opens is 368,707 bytes, 324 bytes above baseline. The gain comes from deferral. Transfer compression, HTTP caching, device speed and network conditions determine the actual load-time improvement.

The read fixture has 8 courses, 20 timetable entries, 240 tasks and 600 sessions for one user. These counts describe a successful server-backed load with one fetch per query. They exclude security-rule lookups, retries and index-entry charges. Vite development Strict Mode can replay effects. Production billing and elapsed startup time require deployed measurements.

## Current data flow

Firebase Auth resolves the user before mounting the providers. The shared data provider reads courses, timetable and tasks in parallel with a user-ID equality filter, then checks weekly generation before releasing the common loading state. A route change normally reuses these arrays. Edits update local state directly. Dashboard uses courses, today's classes and current-week tasks. Timetable shows all recurring classes. Weekly Tasks offers a historical week picker and an incomplete backlog. Timer requires courses and saves completed sessions. Analytics alone consumes past sessions.

The Analytics route now dynamically imports the chart code. Its first mount requests the account's history, with separate loading, error and retry states. Concurrent opens share the request. A successful empty result is cached. Account changes discard the cache. A session saved before, during or after that read is retained once by document ID. Reloading resets the in-memory cache. Cross-device changes become visible on a fresh load.

For successful online reads, let C, T, W and S denote courses, timetable entries, weekly/custom tasks and sessions. Baseline document reads were `max(1,C) + max(1,T) + max(1,W) + max(1,S)`. The new shared startup omits the last term. The first Analytics open pays it once. Even an empty account saves the minimum one read on visits that skip Analytics. For 60 cold opens with the fixture volume and no Analytics use, modeled demand falls from 52,080 to 16,080 reads. The eligible free database has 50,000 free document reads per day. Rates vary with location. [Firestore billing](https://firebase.google.com/docs/firestore/pricing)

## Writes and correctness

| Operation | Current behavior | Opportunity |
| --- | --- | --- |
| Timer tick, start or pause | Zero Firestore writes. Timestamp arithmetic and browser storage track elapsed time. | Preserve local ticking. Give saved timer state a user-scoped key, hydrate it once, and isolate ticking displays from the navigation layout. |
| Save session | One document per successful save call, no history lookup. | Persist a stable session ID and guard both save controls against concurrent submissions and retries. |
| Blur task notes | This release skips unchanged text, including empty legacy notes. A changed note writes once. Failed text stays available for retry. | Measure no-op frequency before estimating monthly savings. |
| Edit course | This release compares submitted fields against the cached course. An unchanged save issues zero writes. A changed save updates only the changed fields. | Sending fewer fields reduces overwrite risk. Each real update still costs one write. |
| Toggle task checkpoints | One update groups related flags. Completion can create another task. | Move generation outside the React state updater and trigger it on the relevant transition. |
| Add course | One course write followed by a generation check over all courses. | Check the added course directly and reconcile others separately. |
| Delete course or wipe | Deletes depend on complete task/timetable arrays. Wipe regenerates tasks for eligible courses. Course deletion retains historical sessions. | Enumerate scoped targets at execution time before introducing partial caches. Batch bounded groups and handle partial failures. Each document delete still counts. |

## Phases and acceptance criteria

### 1. Establish the baseline

Use a production build with the lockfile dependencies. Run `npm run build`, inspect the JS loaded by a cold non-Analytics route and gzip its initial assets with the same tool on both revisions. For reads, distinguish authentication, cold opens, route transitions, returned documents and billable operations. Compare client or emulator counts with the Firestore usage dashboard and billing records. Capture time to usable screen on a representative mobile device. [Monitor Firestore usage](https://firebase.google.com/docs/firestore/monitor-usage)

### 2. Defer Analytics and suppress unchanged writes

Implemented in this release. Verify zero history queries on cold Timer or Dashboard, one on first Analytics open, zero extra on a revisit and zero history queries when saving a timer. Verify existing and newly saved sessions appear once. Check a failed load can retry, empty results are cached, and account changes discard old data. Unchanged note blurs and course submissions should issue zero updates. Changed values should survive a reload.

### 3. Make weekly task and timer saves retry-safe

Generation currently scans a course's history for its latest task. An older incomplete task blocks advancement. A completed task advances one week at a time, up to the current week. A current-week-only query would lose this distinction. Random IDs and independent local existence checks also let two tabs create duplicates. Writes inside the React task state updater make this more fragile.

Implemented after the first release. The preceding paragraph describes the baseline. Dashboard, weekly task selection, and generation now share a Monday date key in Asia/Kolkata. Historical ISO values are mapped in memory to the nearest Monday date, accounting for the original device's Monday midnight across UTC offsets. Existing task IDs, notes and checkpoints remain usable. This calendar choice applies to task planning. Analytics charts retain their existing grouping.

The first eligible load seeds a course's `latestTaskId` from its existing history. Among duplicate legacy tasks for a week, unfinished work takes precedence. Subsequent list loads can skip reconciliation when the pointer already matches a blocked or current task. A generation transaction verifies the course and its latest task, reads the deterministic target and creates at most one new week, atomically moving the pointer. Completing a task invokes generation outside React's state updater. Deleting the pointed task repairs the pointer or clears it. Custom tasks retain independent IDs. Existing duplicate records remain available for manual reconciliation. Older clients can still generate random-ID tasks until they reload.

Timer drafts now carry a session ID in user-scoped browser storage. A signed-in browser with an existing unscoped draft adopts it on first use. Both save controls share a pending request. Firestore reads the session target and writes only if absent, so a replay returns the winning duration and date. A successful first save costs one document read and one write. A replay costs a read, plus possible transaction retries under contention. No session-history query is involved. When transactions fail offline, the draft remains available to retry. Weekly reconciliation waits for server-backed planning snapshots and retries failed work on reconnect or the next load. [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)

For verification, run `node --test tests/*.test.js` with `FIRESTORE_EMULATOR_HOST=127.0.0.1:PORT` and a running local Firestore emulator to include the two-client contention test. It uses the isolated project `demo-study-manager`. A headless Edge check also restored a legacy paused timer across reload and saved it through the timer page and a second tab's floating bar. Analytics showed one session. The current rules are versioned in [firestore.rules](firestore.rules). Run emulator tests with that file loaded to exercise signed-in transaction reads and course-pointer updates. The baseline and first-release measurements above refer to their original revisions.

### 4. Load bounded data per screen

Implemented after `fac7c9a`. The emulator measured the following document counts for successful cold loads. The eight fixture courses already point to their respective current-week tasks. The fixture has five classes today and eight tasks this week.

| Screen | Queries | Documents returned |
| --- | --- | ---: |
| Timer or course list | Course list | 8 |
| Timetable | Courses and recurring timetable | 28 |
| Dashboard | Courses, today's timetable and this week's tasks | 21 assuming 5 classes today and 8 tasks this week |
| Weekly Tasks | Selected week, plus paged earlier incomplete tasks when backlog is visible | Depends on selected week and page size |

Dashboard returned 21 documents before and after adding 1,000 historical completed tasks and 1,000 study sessions. For the original 268-document first-release fixture, 21 represents a 92.2% reduction. These are fixture document counts. Empty queries, rules and transaction retries can affect the bill. When a course lacks a usable current-week pointer, generation can add targeted latest-task queries, transaction reads and writes. Generation runs when a current-week task view opens or a relevant mutation occurs.

The account-scoped in-memory cache shares completed and in-flight queries. Dashboard reuses a full timetable already loaded by Timetable. Week and day keys update on a minute tick or return to the tab. Choosing any date loads its Monday week, including older task documents stored as ISO timestamps. The week query retrieves every task in the selected week. Backlog loads incomplete earlier tasks in descending order, 25 at a time, with a document cursor to handle equal timestamps. The emulator returned 25 and 5 distinct documents for a 30-item backlog. Hiding backlog or selecting a historical week skips the backlog query. [Firestore cursors](https://firebase.google.com/docs/firestore/query-data/query-cursors)

Course deletion and wipe query their user-scoped targets on the server and delete batches of up to 400 documents. An interrupted course deletion leaves the course marked for retry. New clients check that marker before creating a timetable item or generating tasks. Timetable creation consequently adds one course read. Session history survives either operation. Deleting a generated task looks up the preceding week on the server to repair the pointer even when that week has never been viewed.

**Production rollout.** Deployed [all four task indexes](firestore.indexes.json) to the default database in `eureka-51397`. The live Firestore index inventory reported `READY` for each exact field and sort-direction combination. On December 12, 2026, production ruleset `c402a6d3-6dab-462e-a21a-b035f772f1ba` was verified byte-for-byte against the emulator-tested rules. First and concurrent task/session creation succeeded locally, and ownership changes, unscoped lists and cross-user access were denied. A browser test against the emulator verified the historical date picker, paged backlog and course cascade through the UI.

Persistent IndexedDB can improve repeat loads on trusted devices. Define freshness intervals and distinguish complete server results from partial offline data before using a cache for generation. Ordinary online queries can still incur reads. Introduce scoped listeners only where immediate cross-device updates justify their ongoing read costs. [Offline persistence](https://firebase.google.com/docs/firestore/manage-data/enable-offline)

### 5. Scale Analytics when measured usage warrants it

Analytics now builds a week and course lookup in one pass when the session array changes. Selecting another week reuses its totals and ranked courses. The calculations retain seconds until display, including for course rankings and percentages. Week boundaries still follow local Monday midnight. The year in the week picker distinguishes the same month and day in different years.

A headless Edge comparison used production builds of `71d59ce` and phase five with 600 synthetic sessions spanning 40 weeks. Selecting an older week visited 1,800 raw session array elements in the previous build and zero in phase five. Both builds requested history once across the initial visit and week switch. This measures browser work. The first uncached Analytics visit still reads the user's sessions, and the change adds zero Firestore writes.

Keep summaries in browser memory for now. The project has no route-level measurement of uncached Analytics visits to justify a persistent summary write on every session save. The example below gives the decision criteria if that usage becomes available.

A separate cold login-page check in Edge with a 390 × 844 mobile viewport observed one Google Fonts stylesheet request and two font-file requests, all successful. This establishes the request count on that device profile. A field measurement of rendering delay would be needed to justify changing font delivery.

For occasional Analytics use, the current one-write-per-save design is economical. Read-time count/sum queries can support frequently viewed totals while bounded queries provide detail. Weekly summary documents can serve repeated trends and course breakdowns. For 600 sessions across 40 weeks, a full trend could drop from 600 session reads to 40 summary reads per uncached visit. Maintaining summaries generally adds one update per session plus migration costs. Compare reads saved times visit frequency with writes, backfill and regional rates. Make updates idempotent and reconcile summary totals against raw sessions before switching. [Firestore aggregation options](https://firebase.google.com/docs/firestore/solutions/aggregation)

## Verification and operational boundaries

For the before/after comparison, headless Edge opened the Timer route in production builds of both revisions with the same synthetic account and a local Firestore adapter. The adapter recorded every query, returned the fixture documents, and captured write payloads. The browser observed four startup queries returning 868 documents before the change and three returning 268 afterward. Opening Analytics displayed 600 sessions in both builds. Navigating away and back issued no extra query. An unchanged note blur issued one update before the change and zero afterward. In the new build, an edited note issued one update, an unchanged course submission issued zero, and renaming a course sent one update containing only its name. The browser used no production account or database.

Run `node --test tests/performance.test.js` for cache, retry, overlap and edit-diff regression checks. Run `npm run lint` and `npm run build` for static checks and production sizes. The repository's `test-firebase.js` performs an unfiltered timetable read, and `clear_data.js` deletes documents from two collections. Use an isolated fixture or emulator for measurements. Neither script is a performance test.

Relevant implementation files are [routing](src/App.jsx), [data loading and mutations](src/context/DataContext.jsx), [session cache](src/context/data-cache.js), [task notes](src/components/WeeklyTasks.jsx), [Analytics](src/components/Analytics.jsx) and [timer behavior](src/context/TimerContext.jsx).
