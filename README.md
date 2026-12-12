<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-night.webp">
    <img src=".github/assets/banner-day.webp" alt="Hune: the wordmark behind a desert dune at dusk">
  </picture>
</p>

# Hune

Hune (/yn/, the top of the mast) is an open-source desktop browser built on
Gecko, the engine behind Firefox, with an interface of its own: vertical tabs,
spaces with their own colours, folders, a compact mode, day and night themes,
and tracking blocked by default. It aims to be light, private, and good enough
to be your main browser.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/window-night.webp">
    <img src="docs/media/window-day.webp" alt="The Hune window: a tab list on the left, the new tab page on the right" width="860">
  </picture>
</p>

<p align="center"><sub>The real browser, day and night (captures from the Windows test run).</sub></p>

## Status

**Version 1.0.0.** Hune is ready for daily use and passes the project's
checks on Windows (more than 190 automated checks, run in a real window on
CI). Download the installer from the
[latest release](https://github.com/hune-browser/hune/releases/latest).

**This first build is not code-signed yet.** Windows SmartScreen will warn:
choose *More info*, then *Run anyway*. Each release lists the SHA-256 of the
installer so you can check it. A signed build comes with the next release.
Hune updates itself afterwards: a small card tells you when a new version is
ready, and only the changed files are downloaded.

- Windows 10 and 11 (x86_64) is the main platform.
- Linux builds for development and is not supported. macOS is not set up.
- Known gaps are listed in [`gecko/HANDOFF.md`](gecko/HANDOFF.md).

## What it looks like

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/welcome-night.webp">
    <img src="docs/media/welcome-day.webp" alt="The welcome tour: choose day, night or the system theme" width="640">
  </picture>
</p>

The welcome tour picks the theme and language, imports from another browser,
chooses a search engine, offers uBlock Origin and sets up the first spaces.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/space-editor-night.webp">
    <img src="docs/media/space-editor-day.webp" alt="The space editor: a name, an icon, a colour and a gradient" width="640">
  </picture>
</p>

Each space has a name, an icon, a colour (or a gradient) and a glow. The
sidebar and the page frame take its colour.

<table>
  <tr>
    <td width="50%"><img src="docs/media/spaces.gif" alt="Switching from the Personal space to the Work space: the sidebar and the page frame change colour"><br><sub>Spaces: each has its own colour, tabs and cookies.</sub></td>
    <td width="50%"><img src="docs/media/folders.gif" alt="A folder of two tabs folding and unfolding in the sidebar"><br><sub>Folders: fold a group, and its tabs sleep.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/compact.gif" alt="Compact mode: the sidebar and top bar hide, the page takes the window"><br><sub>Compact mode: the page takes the whole window.</sub></td>
    <td width="50%"><img src="docs/media/icons.gif" alt="The sidebar folding to icons only and back"><br><sub>Icons only: the tab list folds to a narrow column.</sub></td>
  </tr>
</table>

<sub>These clips are frames of the real browser, recorded by the project's Windows test run (<code>gecko/hune/qa-media.ts</code>). The pages in them are test pages written for the run.</sub>

## Features

The full list is in [`gecko/FEATURES.md`](gecko/FEATURES.md).

- **Tabs.** Vertical tabs in a list with an inset page card. Folders that
  sleep when folded. Pinned Essentials shared by every space. Hidden tabs are
  throttled and inactive tabs sleep, giving their memory back.
- **Spaces.** One per part of your life, each with its own colour, tabs and,
  if you want, its own cookies and sign-ins.
- **Layouts.** Day, night, or follow Windows. Icons only, or compact mode on
  Ctrl+B with the list sliding back over the page. Split view (2 to 4 panes)
  and Glance, to peek at a link in a card.
- **Quick access.** A launcher (Ctrl+T), a command palette (Ctrl+K) and
  Ctrl+Tab with page previews. Shortcuts are in
  [`gecko/docs/shortcuts.md`](gecko/docs/shortcuts.md).
- **Privacy.** Strict tracking protection, no telemetry, uBlock Origin offered
  on first start, a site panel (the shield) with a switch for tracking
  protection, "Forget this site". `hune://memory` shows what each tab and
  extension costs.
- **Switching.** One-shot import of bookmarks, history, cookies, passwords and
  open tabs from Firefox-family browsers, and of bookmarks, history and
  passwords from Chromium browsers.
- **Extensions and mods.** Firefox extensions run as they are. Mods (CSS for
  the interface or for sites) are managed in settings.
- **Languages.** 12. Ten are machine drafts that need a native review.

## What it does not have

- A public build yet (see Status), and automatic updates: releases are signed
  and installed by hand for now.
- Sync between devices. No sync service is planned.
- User scripts. Mods (CSS) exist; scripts come later.
- Google Safe Browsing is off, so Hune does not warn about dangerous sites the
  way Firefox does.
- Widevine (DRM) is off by default and downloaded only if you turn it on.
- macOS, and a supported Linux build.

## Install

Once `v1.0.0` is out, download the signed installer from the
[releases page](https://github.com/hune-browser/hune/releases) and run it. It
installs for the current user and needs no administrator rights. A portable
zip is published next to it.

## Performance

Measured on one PC (Core i7-10700K, Windows 11), the browser already run once,
medians of five rounds, release candidate 11:

| | Hune | Zen | Firefox 133 | Chrome | Edge |
|---|---|---|---|---|---|
| Memory, idle | 287 MB | 329 MB | 219 MB | 104 MB | 119 MB |
| Memory, 10 tabs | 337 MB | 368 MB | 288 MB | 231 MB | 235 MB |

Hune is ahead of Zen. It is behind Firefox 133, Chrome and Edge on memory, and
it starts more slowly than Chrome and Edge. It uses fewer processes with ten
tabs and loads a heavy page faster. The method, all the figures and what they
do not show are on the [compare page](https://hunebrowser.app/compare) and in
[`gecko/docs/bench-browsers.md`](gecko/docs/bench-browsers.md). They will be
redone on the final build.

## Privacy

Hune sends nothing to a Hune server. An empty profile talks to a handful of
hosts, all listed with their reason in
[`gecko/docs/connections.md`](gecko/docs/connections.md). Import code runs on
your computer, keeps secrets on the device and never logs them. Report a
security problem privately, as described in [`SECURITY.md`](SECURITY.md).

## Build

Hune does not compile Gecko. It downloads a prebuilt runtime (pinned and
checksummed), builds the interface with Deno, and applies Hune's branding,
settings and theme.

```powershell
cd gecko
deno install
deno run -A hune/package.ts --target windows
```

Requirements, the installer, checks and CI are in
[`docs/building.md`](docs/building.md). Before a commit, run
`deno run -A hune/check.ts` and `deno task test:host` in `gecko/`.

## Repository layout

- [`gecko/`](gecko): the source tree Hune is built on. Hune's own code is in
  [`gecko/hune/`](gecko/hune); the files changed in the upstream tree are
  listed in [`gecko/hune/TOUCHED.md`](gecko/hune/TOUCHED.md).
- [`.da/`](.da/README.md): design tokens, logo and brand sheet.
- [`design/`](design): interface mock-ups.
- [`site/`](site): the website, [hunebrowser.app](https://hunebrowser.app).
- [`AGENTS.md`](AGENTS.md): product scope, architecture and working rules.

## Contributing

Issues and pull requests are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md)
first, and open an issue before anything larger than a small fix. The project
follows a [code of conduct](CODE_OF_CONDUCT.md).

## License

Hune is licensed under the [Mozilla Public License 2.0](LICENSE). The
components in a build are listed in
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).

## Credits

Hune is a fork of [Floorp](https://floorp.app) and runs on the Mozilla Firefox
runtime and the Gecko engine, with their licenses kept. It is not affiliated
with or endorsed by Mozilla or Floorp.
