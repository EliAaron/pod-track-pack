# PodTrackPack

A personal Windows desktop app that gathers new podcast episodes from YouTube, Podcast Addict, and Apple Podcasts as tagged MP3 files for a simple MP3 player.

## Key documents
- `docs/SPEC.md` - what the app does (requirements). Source of truth for behavior.
- `docs/PLAN.md` - build plan with checkboxes: numbered steps, built in order.
- `docs/DECISIONS.md` - log of design decisions and why they were made.
- `docs/guides/` - explanations for the owner, written only when the owner asks.

Read the relevant parts of these before starting a task.

## Relation to Breather
- Breather (`C:\EEA\My Dev\Apps\BreatherApp\breather`) is the owner's other app, on the same stack. This project's setup, rules, and look were carried over from it; its `CLAUDE.md` explains the patterns in more depth.
- Generic building blocks are copied from Breather when first needed and trimmed to what this app uses, not written again: tables and tiles (`src/renderer/components/data-table`, `tile-grid`), settings rows, cards, and pages, tooltips (`with-tooltip.tsx`, with its lint rule), pickers and drop-down lists, JSON file storage (`src/main/storage`), settings sections described by Zod schemas (`src/shared/settings`, `src/main/settings`), the tray, updates, and the release tool.
- Breather is read-only from here: never change its files.

## Tech stack
- Electron + React + TypeScript, built with electron-vite; packaged with electron-builder
- Version limits (as in Breather): Vite stays on 7 (electron-vite 5 doesn't support Vite 8 yet); TypeScript stays on 6.0 (typescript-eslint doesn't support TypeScript 7 yet)
- Tailwind CSS 4 + shadcn/ui for styling and components. Add components with `npx shadcn@latest add <name>` or copy Breather's; they land in `src/renderer/components/ui/`, use the `cn` package for class names, and rely on `shadcn/tailwind.css` (imported in `globals.css`)
- Zustand for renderer state and Zod for schemas (settings, IPC messages, stored files), each added when first needed
- Vitest for unit tests (see Testing)
- ESLint + Prettier for linting and formatting; knip for unused code
- Local data stored as JSON in Electron's `userData` folder
- Helper programs run by the main process, fetched by the app into its data folder (`src/main/helper-programs`): yt-dlp lists and downloads from YouTube; ffmpeg converts to MP3 and writes the tags

## Architecture rules
- **Folder layout:** `src/main` (Electron main process), `src/preload` (preload script), `src/renderer` (React UI), `src/shared` (types and IPC contracts used by more than one process).
- **One module per feature** for the preload API, the platform layer, IPC channel names, and settings store sections. New features add files rather than editing shared ones. The pattern end to end is the app-info feature: `src/shared/app-info/app-info-ipc.ts` (channel names and the API's type), `src/main/app-info/` (answers the requests), `src/preload/app-info-api.ts` (forwards them), `src/renderer/platform/app-info.ts` (what the React code calls).
- **No import cycles between folders:** a folder never imports from one that imports from it.
- **Each window's page starts through `startPage`** (`src/renderer/start-page.tsx`): the app's colors and motion set handed to the CSS, then the root component drawn.
- **Kinds of MP3 library** (a folder, My Google Drive, Shared with me) are modules behind one interface, `src/main/mp3-library/library-kind.ts`, a folder per kind beside it, made in `src/main/wiring/mp3-library-kinds.ts`. A kind says itself what can't be done with its libraries (its `abilities`), so nothing else asks which kind a library is.
- **Google Drive** (`src/main/google-drive`: signing in, the requests, uploads that go on after a break) knows nothing of MP3 libraries. What Google gave at the registration is built into the app from `google-registration/` (not in git; read by `tools/google-registration.mts`): never put those files, or what is in them, anywhere else. Without them the app is built without Google Drive, and a release stops. To try the development app without Google, set `PODTRACKPACK_GOOGLE_STAND_IN_URL` to the address of a program that answers in its place (`.dev-data/google-drive-test/pretend-google.mjs`, not in git). Tests on the owner's own Google Drive need their approval each time.
- **All native access goes through `src/renderer/platform/`.** React components never call Electron, Node, or `window.api` directly. The preload script exposes a minimal, typed API; the platform modules wrap it.
- Security defaults: `contextIsolation: true`, `nodeIntegration: false`, sandboxed renderers; a window can't open other windows or leave the app's own pages.
- **The work happens in the main process:** asking the sources, downloading, running the helper programs, tagging, and copying to the MP3 library. The pages show state and send requests.
- **Pure logic is plain TypeScript** with no Electron, React, or DOM dependencies, and is unit-tested: the filters, what counts as new, matching the same episode across sources, reading what the sources write (dates, lengths), file names, what Organize changes, and rewriting MP3 tags in place. It lives in `src/shared` where a page needs it too (e.g. to show at once which episodes pass a filter being edited).
- **The main window has no Windows title bar:** its top row is the title bar (dragging it moves the window), and Windows draws the window's buttons over the row's right end (height in `src/shared/main-window/title-bar.ts`), so nothing clickable may sit there.
- **Network:** this computer's network filter (Netspark) replaces HTTPS certificates, and everything the app fetches goes through it as a browser's requests do. In the main process use Electron's `net.fetch` (Chromium's network, which trusts the Windows certificate store); helper programs are told to use the Windows certificate store (yt-dlp: `--compat-options no-certifi`). Never switch certificate checking off or route around the filter; what the filter blocks is reported as a plain failure.
- The app's name is written once: `APP_NAME` (`src/shared/app-info/app-name.ts`).
- One PodTrackPack at a time (Electron's single-instance lock): a second start brings the running one's window to the front and quits.
- **Updates** (`src/main/app-updates/`, `src/renderer/app-updates/`, copied from Breather and trimmed): the installed app updates itself through `electron-updater` from the GitHub releases that `npm run release` publishes. `AppUpdateController` looks 10 seconds after start and every 4 hours (unless the setting is off), downloads at once or when asked, and installs on quit or on "Restart now"; the development app and the portable exe never update. Where the releases are is in `update-source.ts` and `electron-builder.yml` (`publish`), which must agree. The repository is public, so no access token is kept (Breather's token parts would be copied if it became private). Trying updates without publishing: start the installed app with `PODTRACKPACK_UPDATE_FEED_URL` set to the web address of a folder holding `latest.yml`, the installer and its block map, and with `--user-data-dir=<a test folder>`.

## Owner and communication
- The owner has 15 years of experience in C/C++ embedded and C# WinForms/WPF desktop development, plus some Python, and no web experience (JavaScript/TypeScript, React, Node, HTML, CSS).
- Agents write the code. The owner does not read it and follows the project at the level of behavior, modules, and structure.
- **Answer first, act on a go-ahead.** A description or a question from the owner (also "can we start?") gets an answer: a short proposal and the decisions needed from them. Changes are made only after the owner approves named steps, and then exactly those.
- When reporting to the owner:
  - Describe changes in terms of behavior and which modules changed, not low-level code details.
  - Don't use web jargon without a one-line explanation. Where it helps, relate new concepts to C#/WPF equivalents (e.g. React component ≈ UserControl, props ≈ constructor parameters, Zustand store ≈ shared ViewModel, npm/`package.json` ≈ NuGet/`.csproj`).
  - Use analogies from the owner's experience: WinForms/WPF (one process, windows call each other directly), layered apps where the app tier uses a hardware tier as a library API, and a PC app talking to an embedded device over a protocol (the best analogy for IPC). The owner has not worked with IPC, named pipes, WCF, or user/kernel mode, so don't use those as analogies.
  - React and TypeScript patterns are explained only when the owner asks (Breather's standing explanations, in summaries and code comments, are not carried over).
- Tutorials and code walkthroughs only when the owner asks. Save lasting ones under `docs/guides/`.

## Code style
The owner is strict about clean, modular code.
- **Priorities, in this order:** readable, modular, maintainable, and easily changed and extended code (SOLID, clean code); then bug fixes; then bad or inconsistent user experience; then speed; then look and smoothness; last memory and processor use. Write the simple way first. Optimize only a measured, noticeable problem, prefer a library to hand-written code, keep an optimization inside one module, and never work around React or Electron for it.
- **Names** are self-explanatory, simple, and unambiguous, with C#-level descriptiveness. Prefer commonly used names from professional codebases for the context. No cryptic abbreviations or "clever" names: a longer clear name beats an ambiguous short one, but avoid overly long names. Only widely known abbreviations (e.g. `id`, `url`, `json`). Include units in names of quantities (e.g. `lengthMinutes`).
- **Casing** follows TypeScript conventions: `camelCase` for variables and functions, `PascalCase` for types, classes, and React components, `UPPER_SNAKE_CASE` for constants. No `I` prefix on interfaces. File and folder names are `kebab-case` (e.g. `settings-store.ts`, `app.tsx`).
- **Long functions** are broken into sub-functions with a clear, sensible responsibility. The top-level function calls them in turn, so it reads almost entirely through function names, step by step.
- **Extracted functions** are made generic and self-contained when there is no reason to tie them to their caller: named and designed for what they do, not for where they came from. Don't over-generalize.
- **React components** stay small. Split large components into child components and move logic into custom hooks (`use...` functions).
- **Modularity:** self-contained functions, classes, and modules; configurable and easy to replace. Depend on interfaces, not concrete implementations. Each kind of source (YouTube, Podcast Addict, Apple Podcasts, a podcast feed) is a module behind one common interface (`src/main/sources/source-kind.ts`, a folder per kind beside it), so a new kind is a new module. The main process's parts are made and connected in one place, `src/main/wiring`.
- **Not tied to one use** (the owner's rule): build a feature for the general case wherever that costs little and doesn't make the owner's own use harder, rather than for exactly how the owner uses it today. E.g. the MP3 library is any folder the files are sent to (an MP3 player, a memory card, a folder on the computer), and a choice that could reasonably differ is a setting, not a fixed value. Don't over-generalize: no options nobody asked for that complicate the screens.
- **Documentation:** every exported function, class, type, and component has a short `/** ... */` doc comment, to the point. No design-decision history in docs (that goes in `docs/DECISIONS.md`).
- **Exports** only where another file uses them (a component's `Props` type too); a module's deliberate surface that nothing uses yet is marked `@public` in its doc comment. The unused-code check (Testing) finds the rest.
- **Comments** only where they help readability: short titles (e.g. the purpose of a loop or block). Longer comments only for genuinely complex or confusing code.
- Strict TypeScript; no `any` without a comment explaining why. Prefer clear code over clever code.
- ESLint and Prettier enforce what can be automated; the rest is on the author.
- **Hebrew inside an English line** is kept apart (`<bdi>`, or `isolateDirection` for plain text), so it doesn't pull the words around it out of order. A file's name reads left to right also with Hebrew in it (`dir="ltr"`, or `isolateLeftToRight` for plain text), as the lists show it.
- **UI:** every visual change is smooth: fades and easing, no abrupt jumps. Durations and the easing curve come from the motion set (`src/shared/motion/`: quick, standard, slow, automatic; `duration-quick` and the others in classes, the curve by default), never written again.
- **The app's dark** is `APP_DARK_COLOR` (`src/shared/styles/app-colors.ts`), never written again; the CSS reads it as `--app-dark` (set by `startPage`).
- **Text on the screens** is compact and professional (the owner's rule): short labels and the usual terms of professional apps ("Max bitrate", "Embed cover art", "Time: 0:12 / 0:20"), no chatty sentences, no explaining what the label already says. A note under a setting says only what isn't obvious, in one short line where possible.
- **Tooltips** go through `WithTooltip` (`src/renderer/components/with-tooltip.tsx`, with its lint rule), never the `title` attribute, which Windows draws in its own style.

## Testing
- Unit tests only for the pure logic where bugs are subtle and hard to see (see Architecture rules). No tests elsewhere unless the owner asks.
- A change is done when type-check, lint, the unused-code check (`npm run knip`), and build pass, plus the unit tests when that logic changed.
- A change to what a window shows is also checked in the running app (see Commands).

## Workflow
- **Never commit, push, merge, or rebase without the owner's explicit permission.** The owner does the commits. At a sensible commit point, suggest a short one-line commit message; add a body only for important details.
- Claude Code hooks (`.claude/settings.json`) keep the computer awake while an agent works, through `tools/keep-awake/keep-awake.mjs`; the screen may still turn off.
- Work on one PLAN item at a time. Run the checks from the Testing section before calling something done.
- Install packages as `devDependencies`: all code is bundled at build time, so nothing needs to ship separately. Only packages that cannot be bundled (e.g. native modules) go in `dependencies`.
- In development, app data lives in `.dev-data/` inside the project folder (not in git), so development never touches the installed app's data.
- Breather's agents measure on this same screen and computer. Before running the app or a long build, check `node "C:\EEA\My Dev\Apps\BreatherApp\app-run-lock.mjs" status`; while it is held, wait.
- When a design decision is made or changed, add an entry to `docs/DECISIONS.md` and update `docs/SPEC.md` if behavior changes.

## Commands
- `npm run dev` - run the app with live reload
- `npm run build` - type-check and build into `out/`
- `npm run preview` - build and run the production build
- `npm run package` - build the Windows installer into `dist/` (`package:portable` for a single portable exe, `package:unpacked` for an unpacked folder); none of them publishes. Behind the network filter set `NODE_OPTIONS=--use-system-ca` first. The app's icon is `build/icon.svg`; `build/icon.ico` is made from it with `npx electron tools/icons/svg-to-ico.mjs build/icon.svg build/icon.ico` (unset `ELECTRON_RUN_AS_NODE` first).
- `npm run release` - publish a new version (`tools/release.mjs`, copied from Breather): raises the version, commits and tags it, pushes, builds the installer, and uploads it as a GitHub release, where the installed apps find it. Needs `GH_TOKEN`, a GitHub access token that may write this repository's contents. Usage: `npm run release -- [patch | minor | major | <version>] [--notes "<text>"]`. Only the owner runs it.
- `npm run typecheck` - type-check only
- `npm run lint` - ESLint
- `npm run knip` - unused files, exports, and types (the shadcn/ui components keep their full surface)
- `npm run format` / `npm run format:check` - Prettier (Markdown files are not formatted)
- `npm test` / `npm run test:watch` - Vitest
- Debugging: VS Code Run and Debug → "Debug All" (F5) debugs the main process and the renderer (`.vscode/launch.json`). The renderer can also be debugged with DevTools (Ctrl+Shift+I or F12 in the app window).
- Checking the window without a person: start with a debugging port (`node node_modules\electron-vite\bin\electron-vite.js dev --remoteDebuggingPort 9333`, or the built app with `node_modules\electron\dist\electron.exe . --remote-debugging-port=9333`), then read the page through it (`http://127.0.0.1:9333/json`, then Chrome's debugging protocol over the page's WebSocket: `Runtime.evaluate` for its text, `Page.captureScreenshot` for a picture of it). Stop the app by its process id afterwards.

## Machine setup notes
- PowerShell blocks `npm`/`npx` scripts by default. Fix once per user: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` (or call `npm.cmd` instead).
- This machine's network filter (Netspark) replaces HTTPS certificates. Node only trusts it with the Windows certificate store, so npm/npx commands that download need `NODE_OPTIONS=--use-system-ca` (PowerShell: `$env:NODE_OPTIONS='--use-system-ca'`). VS Code removes `NODE_OPTIONS` from its terminals, so it has to be set again there.
- Agents running inside VS Code may inherit `ELECTRON_RUN_AS_NODE=1`, which makes Electron start as plain Node (`electron.app` is undefined). Remove it before launching the app (PowerShell: `Remove-Item Env:ELECTRON_RUN_AS_NODE`).
- npm doesn't fetch Electron's own program. After a fresh `npm install`, run `node node_modules\electron\install.js` (with `NODE_OPTIONS=--use-system-ca`).
- npm warns that the install scripts of esbuild and electron-winstaller were not run; the app builds and runs without them.
