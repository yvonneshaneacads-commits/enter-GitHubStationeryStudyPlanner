# Pudding Planner

A personal, English-language digital stationery planner, multi-link resource hub and smart syllabus engine, styled as a Japanese two-page notebook with kawaii pudding stationery details.

Everything runs in the browser. There is no server, no account and no external database, so the same build works when published straight from a GitHub repository to GitHub Pages.

## What is inside

- **Monthly spread** — dated Mon–Sun grid with syllabus deadlines, crunch heat, notes, study-block minutes and stickers, beside a margin page with a checklist, mini schedule, goal tracker and memo.
- **Weekly spread** — day rows with auto-scheduled study blocks, manual blocks and evening recall quizzes, paired with a scrapbook page for pinned multi-link cards and stickers.
- **Syllabus command spread** — prerequisite dependency tree, four-stage topic mastery, remediation blocks, deliverables, cross-course crunch heatmap and what-if grade math.
- **Smart study engine** — the scheduler compares estimated hours with your weekly open hours and labels each deliverable On track / Start soon / Time deficit, front-loading prep for 48-hour crunch windows.
- **Evening recall** — five-question quizzes generated from a topic's objectives. 80%+ advances mastery, below 60% steps back and adds a 45-minute remediation block.
- **Multi-link hub** — cards hold any number of labelled links (Notion, Coursera, Camu/LMS, GitHub, live app, RemNote, Drive, custom), with user-defined groups and status pills, card frames, uploaded images, search, grid/list views and weekly pinning.
- **Sticker & photo layer** — drag, resize, rotate and layering on monthly and weekly pages, with keyboard controls and compressed uploads.
- **Paper & palette** — 5 mm grid, dot grid, lined or blank paper per spread, and five pastel accents over the caramel/cream/brown-ink palette.
- **JSON backup/restore** — one click to export everything, validated import with a readable error instead of a silent overwrite.

Sample courses, cards and planner pages load on first run so the app is not empty. The banner explains they are demo data, and one action clears them for a real workspace.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the printed local URL. A static export can be generated with:

```bash
pnpm build        # static export in dist/
pnpm preview      # serves dist/ locally
```

`pnpm build:prod` is the production-mode build used by the Pages workflow. It needs a public origin (`ENTER_SITE_ORIGIN`) or `site.origin` in `seo.config.json`, because production builds refuse to publish a sitemap and canonical URLs without one. The Enter publish build supplies it automatically; the GitHub workflow sets the account origin.

The PDF reader uses `public/pdf.worker.min.mjs`. If you upgrade `pdfjs-dist`, copy the matching worker again:

```bash
cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdf.worker.min.mjs
```

## Deploy to GitHub Pages

1. Push this repository to GitHub with `main` as the default branch.
2. Open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually). `.github/workflows/deploy-pages.yml` installs dependencies, builds the static export and publishes `dist/`.

The workflow works out the sub-path automatically: a project site at `https://<user>.github.io/<repo>/` builds with `basePath: "/<repo>"`, while a user/organisation site (`<user>.github.io`) builds with no base path. It writes that value to `github-pages.config.json` before the build; the committed default is empty so Enter previews are unaffected. If you publish behind a custom domain, set `"basePath": ""` in that file.

All planner data stays in the visitor's browser, so deploying the site never uploads coursework or notes.

Metadata note: canonical and sitemap URLs are built from the account origin (`https://<user>.github.io`). A project site served from `/<repo>/` therefore advertises the account root as its canonical URL. If that matters, publish from a `<user>.github.io` repository or a custom domain, and set `site.origin` in `seo.config.json` to that domain (with an empty `basePath`).

## Data, privacy and limits

- Planner state is stored under the `pudding-planner:v1` key in `localStorage`.
- Use **Backup** to download `pudding-planner-YYYY-MM-DD.json` and **Restore** to import it on another device or browser.
- Uploaded photos are downscaled and compressed before storage. If the browser storage quota fills, the app shows a message and asks you to export and remove a large image instead of failing silently.
- Clearing site data, using private windows or switching browsers removes the planner unless you have a backup.
- All URLs in cards must be `http(s)`; the app does not embed or scrape external services.

## Syllabus parsing

Import accepts pasted text or a text-based PDF. Parsing is deterministic and local: it recognises week/module headings, bullet objectives, dated deliverables with weights and hour estimates. A review screen lets you edit or exclude anything before saving. Scanned or photographed PDFs have no text layer and are reported honestly, with a request to paste the text instead.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
```

`pnpm test` covers scheduler states, crunch detection, what-if grade math, mastery gating, syllabus parsing and quiz generation.

## Deliberate exclusions

No login or cloud sync, no AI parsing or quiz generation, no live LMS/Notion/GitHub API calls, no calendar sync or notifications, no print/PDF export, and English only.
