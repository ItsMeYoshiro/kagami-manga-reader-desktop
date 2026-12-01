# Kagami

A manga reader for Windows, built on Mihon's extension ecosystem.

Mihon's extensions are Android APKs (DEX bytecode).
[Suwayomi-Server](https://github.com/Suwayomi/Suwayomi-Server) converts them to
JVM bytecode and runs them against a layer that emulates the `android.*` APIs,
which is what makes Mihon's own sources work off Android. Kagami is the client:
an Electron UI that starts and supervises that server and talks to it over
GraphQL. You install one `.exe` and never have to know there is a JVM inside.

## Download

**[Get the installer](https://github.com/ItsMeYoshiro/kagami-manga-reader-desktop/releases/latest)**
— Windows 10/11, 64-bit. Nothing else to install.
Screenshots and the short version are on the
[project page](https://itsmeyoshiro.github.io/kagami-manga-reader-desktop/).

**Arabic fork:** [Preview installers on the fork's Releases page](https://github.com/nopoh28102/kagami-manga-reader-desktop/releases).
Pushing the `feature/arabic-endless-reader-site-verification` branch builds an
unsigned Windows installer on GitHub Actions, publishes a uniquely tagged
**pre-release**, and attaches the `.exe`. The preview is for testing and is
not the upstream stable release.

The installer is **not signed**, so SmartScreen will show *"Windows protected
your PC"* the first time. Click **More info** then **Run anyway**. Signing needs
a certificate that costs a few hundred dollars a year, and no free tier exists;
until then the warning is unavoidable for any independent build.

What *is* within reach is provenance. Every release is built by
[the release workflow](.github/workflows/release.yml) on GitHub's runners and
carries a signed statement of where it came from:

```bash
gh attestation verify Kagami-0.1.5-x64.exe \
  --repo ItsMeYoshiro/kagami-manga-reader-desktop
```

A signature would say Windows trusts the publisher. This says something
narrower and checkable: the file you hold is exactly what this repository, at a
named commit, builds into.

## Running it locally

You need **Node.js 20+** and the Suwayomi-Server bundle. The bundle is a
~500 MB release artifact, so it is not in the repository — download it next to
the clone:

```bash
git clone https://github.com/ItsMeYoshiro/kagami-manga-reader-desktop.git
cd kagami-manga-reader-desktop

curl -L -o s.zip https://github.com/Suwayomi/Suwayomi-Server/releases/download/v2.3.2243/Suwayomi-Server-v2.3.2243-windows-x64.zip
unzip s.zip -d ../server && rm s.zip

npm install
npm run dev
```

The server has to end up as a **sibling of the repository** — that is where both
the app and the packaging step look for it:

```
your-folder/
├─ kagami-manga-reader-desktop/   ← this repository
└─ server/
   └─ Suwayomi-Server-v2.3.2243-windows-x64/
```

The versioned folder name does not matter; one level of nesting is accepted.

The server starts with no sources, but the app handles that: it registers the
**Keiyoushi** repository on first run, so you only have to open the
**Extensions** tab and install what you want.

## Arabic UI, extension repositories, and site verification

- Select **العربية** from the language menu (or let Kagami detect the system's
  Arabic locale). Kagami's controls and navigation use right-to-left layout.
  Manga descriptions and titles remain in the language supplied by the source.
- In **Extensions**, paste a trusted repository's HTTPS **index file URL**
  (`index.pb`, `index.json`, `index.min.json` or `repo.json`). GitHub `blob` and
  `raw` links to these files are converted to direct download URLs. You can
  remove custom repositories without uninstalling already installed extensions.
  Keiyoushi uses its current `repo/index.pb` catalog.
- On a source's Browse screen, click **Verify site**. The **Suwayomi WebView**
  opens a browser controlled by the backend for manual sign-in or a human
  challenge; it preloads the source address when supported (also copied to the
  clipboard as a fallback). The optional separate
  browser maintains persistent cookies and a stable, per-site desktop/mobile
  user-agent setting, **but it does not share those cookies with Suwayomi**.
- The official **Windows x64 installer bundles FlareSolverr v3.5.2**, starts it
  hidden alongside Kagami and checks its readiness on `127.0.0.1:8191`. If a
  compatible service is already running, Kagami attaches to it and never
  terminates it; the bundled child stops when Kagami quits. It checks health
  periodically and retries after an unexpected exit. The **Kagami-managed**
  Suwayomi server is configured to use this local service **once** on the first
  successful startup. Turning the integration off afterward or choosing another
  endpoint is respected. Custom or external Suwayomi servers are not modified.
  The local service is not installed system-wide and does not run while Kagami
  is closed. Source-site policies still apply; no solver guarantees access.
- The bundled solver is distributed under the MIT license; its original
  copyright and notice are included in `third_party/FLARESOLVERR_LICENSE`.
  The installer is larger because it contains the upstream solver and browser.

## Endless reading and automatic progress

The manga detail screen has a floating **Start reading / Continue** button.
It opens the vertical reader from the most recently unfinished chapter (or
the first unread one). When the next chapter approaches, Kagami loads it into
the **same scrolling view**, with an explicit title divider between chapters.
The current chapter/page and read status are saved to Suwayomi. A chapter is
marked read after scrolling through its end; returning to the manga detail
lets you continue from saved progress. The **Endless scroll** reading mode is
also available from the reader's mode selector. These progress markers are
not automatic offline downloads; use the download button for that.

As of v0.1.7, the long-strip reader **restores the initial scroll anchor only
once**. Subsequent progress writes (including moving into the next chapter)
cannot pull the reader back to an earlier page. Lazy images are observed for
height changes, with scroll offset compensation when an already passed image
expands or shrinks. This prevents artwork from jumping during background loads.

When Kagami is **maximized**, reader controls automatically fade away so
chapter pages fill the window. Move the pointer near the top edge to show
the toolbar or the bottom edge to show chapter navigation. Press **F11** (or
the toolbar's fullscreen button) for actual fullscreen without the Windows
title bar or taskbar; **Esc** leaves fullscreen first.

**Testing note:** The TypeScript build and translation checks can be run on
any development machine. End-to-end source login, KCEF WebView, and
FlareSolverr support require a running Suwayomi bundle on the user's platform;
some Cloudflare challenges explicitly reject embedded browsers.

## Working on it

```bash
npm run dev        # Vite + Electron with hot reload
npm run check      # types + GraphQL documents + dictionaries
npm run test:unit  # repository URL and resume-position logic (no server needed)
npm run build      # compile Electron + renderer, no server needed
npm run codegen    # regenerate GraphQL types (needs the server up)
npm run dist       # build dist/Kagami-<version>-x64.exe
```

`ServerManager` attaches to a server already running on port 4567 instead of
starting a second one, so you can leave it up in another terminal and restart
the app freely. To open straight onto a screen:

```bash
KAGAMI_ROUTE=/manga/1 npm run dev
```

When testing anything that persists, close the app through its window. A
`Stop-Process -Force` kills Chromium before it flushes `localStorage` to disk,
and the preference you just set is gone — which reads exactly like a bug in the
code that saved it.

### Layout

```
src/
  main/        Electron main process: spawns and supervises the JVM
  preload/     the only bridge to the renderer
  shared/      types shared by both sides
  renderer/src/
    routes/       one file per screen
    components/   shared UI, `ui/` holds the primitives
    lib/
      gql/        client, subscriptions and the GraphQL documents
      i18n/       dictionaries and the language catalog
      reader/     reader settings, preloading and progress
    platform/     the boundary that keeps `electron` out of the UI
```

The generated GraphQL types in `lib/gql/generated/` are committed on purpose, so
a fresh clone compiles without a running server.

### Adding a language

**One new file and one line** — copy `en.ts`, translate it, and register it in
`catalog.ts`. A missing key breaks `npm run typecheck` rather than shipping as
the wrong language. Full guide:
[`src/renderer/src/lib/i18n/README.md`](src/renderer/src/lib/i18n/README.md).

### Releasing

`.github/workflows/release.yml` runs the same `npm run dist` on a Windows
runner, attests the installer and attaches it to the release. Trigger it by
pushing a `v*` tag, or from the Actions tab against an existing tag.

## Licences

Kagami is MPL-2.0; the full text is in [LICENSE](LICENSE). Mihon is Apache-2.0
and Suwayomi-Server is MPL-2.0 — both independent projects, merely consumed
here. "Mihon" and its logo belong to the Mihon project and are not used in this
app.
