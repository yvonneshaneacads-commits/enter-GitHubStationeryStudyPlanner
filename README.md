# Pudding Planner

A personal, English-language digital stationery planner, multi-link resource hub and smart syllabus engine, styled as a Japanese two-page notebook with kawaii pudding stationery details.

The notebook is local-first: it works in the browser without an account. Signing in with Google adds multi-device sync, an encrypted password bank and two-way Google Calendar integration through the project's Enter Cloud backend. The same static build can still be published from GitHub to GitHub Pages; Cloud features there require the hosted backend and an allow-listed OAuth redirect.

## What is inside

- **Monthly spread** — dated Mon–Sun grid with syllabus deadlines, crunch heat, notes, study-block minutes and stickers, beside a margin page with a checklist, mini schedule, goal tracker and memo.
- **Weekly spread** — day rows with auto-scheduled study blocks, manual blocks and evening recall quizzes, paired with a scrapbook page for pinned multi-link cards and stickers.
- **Syllabus command spread** — prerequisite dependency tree, four-stage topic mastery, remediation blocks, deliverables, cross-course crunch heatmap and what-if grade math.
- **Smart study engine** — the scheduler compares estimated hours with your weekly open hours and labels each deliverable On track / Start soon / Time deficit, front-loading prep for 48-hour crunch windows.
- **Evening recall** — five-question quizzes generated from a topic's objectives. 80%+ advances mastery, below 60% steps back and adds a 45-minute remediation block.
- **Multi-link hub** — cards hold any number of labelled links (Notion, Coursera, Camu/LMS, GitHub, live app, RemNote, Drive, custom), with user-defined groups and status pills, card frames, uploaded images, search, grid/list views and weekly pinning.
- **Sticker & photo layer** — drag, resize, rotate and layering on monthly and weekly pages, with keyboard controls and compressed uploads.
- **Paper & palette** — 5 mm grid, dot grid, lined or blank paper per spread, and five pastel accents over the caramel/cream/brown-ink palette.
- **Multi-device sync** — Google sign-in saves the planner document, card images and stickers to a private Enter Cloud row, with a revision-aware conflict prompt.
- **Encrypted password bank** — a passphrase you set encrypts saved logins in the browser with AES-256-GCM and PBKDF2-SHA256. Only salt, IV and ciphertext are uploaded; there is no recovery and no website autofill.
- **Google Calendar** — read selected Google calendars into the monthly and weekly spreads, then send deadlines and manual study blocks back to a chosen writable calendar. Planner-created events carry a marker so they are not duplicated.
- **JSON backup/restore** — one click to export everything, validated import with a readable error instead of a silent overwrite.

## Accounts, sync and security

Signing in with Google is the only account method. The first account to sign in becomes the planner owner; only the owner can use the connected Google Calendar. Planner, calendar preferences and event links are protected by per-user row access in Enter Cloud. The password bank is encrypted before upload and the passphrase is never sent to the server or stored in `localStorage`.

A second Google account needs a second workspace Google Calendar connection. This project currently exposes one connector connection, so the calendar panel lists the calendars of that one connected account; additional accounts are not silently simulated.

The password bank is not a browser password-manager replacement: it does not autofill websites, it cannot recover a forgotten passphrase, and copied passwords stay in the system clipboard until you clear it. Use a long, unique vault passphrase and lock the vault on shared devices.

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

Guest-mode planner data stays in the visitor's browser. When a visitor signs in and allows the app to sync, the planner document is uploaded to the project's Enter Cloud database so another device can load it. Deploying the Pages site does not by itself upload anything.

Metadata note: canonical and sitemap URLs are built from the account origin (`https://<user>.github.io`). A project site served from `/<repo>/` therefore advertises the account root as its canonical URL. If that matters, publish from a `<user>.github.io` repository or a custom domain, and set `site.origin` in `seo.config.json` to that domain (with an empty `basePath`).

## Data, privacy and limits

- Guest planner state is stored under the `pudding-planner:v1` key in `localStorage`.
- Signed-in planner state is also stored in a per-user `planner_snapshots` row in Enter Cloud. The app keeps a local mirror so the notebook still opens offline.
- The password bank stores only `salt`, `iv`, ciphertext, KDF settings and an entry count in `credential_vaults`. The passphrase exists only in the unlocked tab's memory; locking, signing out or closing the dialog discards it.
- Google Calendar calls run in the `google-calendar-6b487db1b3a7` backend function. The connector token stays server-side, and the function rejects any account that is not the owner.
- Use **Backup & restore** in Settings to download `pudding-planner-YYYY-MM-DD.json` and import it on another device or browser. The backup does not include the vault passphrase or decrypted passwords.
- Uploaded photos are downscaled and compressed before storage. The cloud snapshot has a 4 MB sync guard; remove very large photos or export a JSON backup if the notebook exceeds it.
- Clearing site data, using private windows or switching browsers removes the local mirror unless you have a backup or are signed in.
- All URLs in cards must be `http(s)`; the app does not embed or scrape external services.
- Two-way calendar sync writes only deadlines and manual study blocks. Auto-scheduled blocks are deliberately excluded because the scheduler keeps reflowing them. Removing a planner block does not silently delete the Google event; use the remove button in the calendar panel.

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

No AI parsing or quiz generation, no live LMS/Notion/GitHub API calls beyond user-saved links, no calendar push notifications or background polling, no email/password login, no password autofill or browser-extension integration, no print/PDF export, and English only. Calendar support is limited to the one connected workspace Google account until another connection is added.
