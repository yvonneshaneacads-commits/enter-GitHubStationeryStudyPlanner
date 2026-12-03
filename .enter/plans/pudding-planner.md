# Pudding Planner — kawaii stationery planner, link hub & syllabus engine

## Outcome

One English-language, single-page planner app styled as a Japanese two-page notebook with kawaii pudding stationery details. It holds coursework, personal builds and daily routines together: a smart syllabus/study engine, a customizable multi-link resource hub, and monthly/weekly/scrapbook spreads with stickers.

It runs entirely in the browser with **no server and no account**, so the same build can be pushed to a GitHub repository and published straight to GitHub Pages. Data lives in `localStorage` with one-click JSON backup/restore.

## Scope

### A. Syllabus & study engine
- [ ] Add a course by pasting syllabus text or uploading a text-based PDF; extract course name, term, weekly topics, learning objectives, deliverables with due dates, estimated hours and grading weights.
- [ ] Review-before-save screen: every parsed row is editable, toggleable (`include`), and nothing is stored until the user confirms. Unparseable text is shown as-is, not silently dropped.
- [ ] Scanned/image-only PDFs report that text could not be extracted and offer paste-in instead of pretending to parse.
- [ ] Auto-scheduler compares each deliverable's remaining estimated hours against open weekly study slots and labels it Green / Yellow / Red (On Track / Start Soon / Time Deficit) with a stated reason; blocks are laid backward from due dates and reflow when availability or hours change.
- [ ] Crunch-week detection across all courses: weeks where two or more items fall within 48 hours are flagged, and prep blocks are front-loaded one to two weeks early.
- [ ] Topic dependency tree per course, layered by depth, with prerequisites; topics behind an unmastered prerequisite are marked At-Risk / Blocked with a one-click remediation block.
- [ ] Multi-stage topic mastery per topic: Lecture/Reading → Notes → Practice/Output → Review, with a mastery percentage and per-topic next action.
- [ ] What-if grade math: weighted categories, current standing, required score on remaining weight for a target grade, per-deliverable needed score, and an honest "not reachable" result.
- [ ] Evening recall quiz generated from a topic's stored objectives: five deterministic questions (cloze, objective-to-topic, ordering/true-false), scheduled after its study block; accuracy updates mastery and schedules remediation below 60%.

### B. Multi-link hub
- [ ] Cards hold unlimited labeled links, each with label, URL and platform icon (Notion, Coursera, Camu/LMS, GitHub, Live App, RemNote, Drive, Custom).
- [ ] User-defined groups (create, rename, reorder, color) and status pills (Active, In Progress, Shipped, Reference, Archived); grid and list views, search and group/status filters.
- [ ] Uploaded card image with selectable frame (Polaroid, Mini Phone, Sticky Note, Washi Badge, Clean Thumbnail).
- [ ] Bind a card to a syllabus course, so course, LMS, Notion, flashcards and repo live on one card.
- [ ] Pin a card or a single link onto a weekly spread or a specific day next to study blocks.

### C. Planner, stickers & portability
- [ ] Monthly spread: left margin with Checklist, Mini Schedule, Goal Tracker and Memo, beside a Mon–Sun grid with syllabus deadlines, crunch heat, notes, stickers and photos.
- [ ] Weekly & scrapbook spread: day rows with study blocks and evening quizzes, paired with a log/collage page for pinned cards, stickers and notes.
- [ ] Sticker & photo layer per page: place SVG stickers (stars, clovers, pudding cups, washi, speech bubbles) and uploaded cutouts, with drag, resize and rotate, plus a keyboard/button alternative for each transform.
- [ ] Paper backgrounds per spread (5 mm grid, dot grid, lined, blank) and five pastel accent swatches (butter, matcha, strawberry, sky, lavender) over the caramel/cream/brown-ink palette.
- [ ] Bookmark tabs (Monthly, Weekly, Syllabus, Hub, Goals, Stickers) on desktop edges and as a thumb-friendly mobile strip; the active tab is reflected in the URL hash so refresh keeps the spread.
- [ ] Full JSON export and validated import (schema-versioned), with a confirm step before replacing local data; imported data and uploaded images round-trip.
- [ ] On first run a clearly labeled sample course, cards and planner week appear so the app is not empty; one action clears sample data and starts a real workspace.

## Data, storage & GitHub operation

- **Local-only data.** Planner entries, syllabi, graph, quizzes, results, cards, groups, images, sticker placements and theme choices persist in versioned `localStorage` keys. No account, no sync, no server calls.
- **GitHub Pages ready.** Include `.github/workflows/deploy-pages.yml` that installs with pnpm, runs the project's static export build, and publishes the exported `dist` output to Pages, plus README steps for enabling Pages and for the repo-name sub-path. A committed `github-pages.config.json` (default empty base path) lets a project-site deployment set `/<repo-name>` without touching app code.
- **No secrets, no spending, no external services.** Nothing to authorize; the app must stay fully usable offline after first load.
- Uploads are downscaled and compressed before storage; approaching the browser storage quota shows a clear message and suggests exporting, never a silent failure.
- Import rejects malformed files with a readable error and leaves existing data untouched.

## Design direction

- Palette: caramel trim `#C69C72`, cream paper `#FDFBF7`, brown ink `#5C4938`, pastels for butter/matcha/strawberry/sky/lavender.
- Paper grid drawn with CSS; washi strips, stitched borders, tab shapes and stickers as inline SVG so nothing depends on remote assets.
- Typography: rounded friendly display face, clean sans body, handwritten face only for accents; committed licensed WOFF2 files loaded through the project's local-font setup (no runtime font fetching).
- Desktop: two-page book spread with cover trim, stitched center seam and die-cut tabs. Mobile: single page with a spread toggle and persistent bookmark strip, minimum 44 px targets.
- Readable contrast, visible focus states, `prefers-reduced-motion` respected; decorative layers excluded from the accessibility tree.

## Explicit exclusions

- No login, accounts, cloud sync or multi-device sync. Cross-device movement is by JSON export/import only.
- No AI/LLM parsing, quiz generation or recommendations; the parser and quiz generator are local deterministic rules, labeled as such. AI would require a backend and break GitHub-only hosting.
- No live integration with Camu/LMS, Notion, Coursera, RemNote or GitHub APIs; those are saved links only.
- No scraping behind a login, calendar sync, push notifications or email reminders.
- No print/PDF export of spreads, and no additional languages (English only).
- Existing template shell (header, footer, SEO, analytics wiring) stays; no backend or payment setup.

## Assumptions

- "Fully operated in GitHub" means the whole app works from a static GitHub Pages deployment of the repo, with all data in the browser; the included workflow + README cover it.
- The single route stays `/`; spreads are tabs inside it, deep-linkable by hash. SEO copy is a normal title/description for the app; the app content itself is private-by-nature local data.
- Sample content is explicitly a demo and removable.

## Delivery

First preview: the notebook shell with working Monthly spread, Weekly spread, and Hub (grouping, multi-link cards, add/edit) plus tabs and sample data. Then the syllabus intake/parser review, scheduler states, crunch heatmap, dependency tree, mastery, quiz, what-if math, stickers/photos, Hub pinning, export/import and the GitHub workflow, followed by the project's checks.

## Verification

- Project lint, typecheck and unit tests covering scheduler statuses, crunch collisions, what-if grades, mastery gating and parser date/weight extraction.
- Production static export build through the project's own checks; generated page keeps a real title and description.
- GitHub workflow file present with a documented Pages setup path; actual Actions execution is outside this sandbox and reported as untested.
