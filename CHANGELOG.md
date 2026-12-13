# Changelog

What changed in each Hune release, newest first. Written by
`deno task release` (gecko/hune/release-cut.ts) from the commit subjects and
the merged pull requests, then reworded by hand where it helps people. The
GitHub release and the site's release notes are made from the same text.

## 1.0.1 (2026-12-13)

Hune 1.0.1 moves Hune to Firefox 162.0 and Floorp 12.21.5. Nothing else changes: same interface, same settings, same profile.

- Firefox 162.0 carries Mozilla's security fixes since Firefox 161.0: https://www.mozilla.org/security/known-vulnerabilities/firefox/#firefox162
- Floorp 12.21.5: its runtime fixes on top of Firefox 162 (split view, containers, workspaces).
- Language packs follow Firefox 162.0.

note: Firefox 162 security fixes
note.fr: Correctifs de sécurité de Firefox 162

Built on Firefox 162.0 (was 161.0), with its security fixes: https://www.mozilla.org/security/known-vulnerabilities/firefox/

### Other changes

- Firefox 162.0 and Floorp 12.21.5 (runtime daily-1220, language packs, split-view gap)
- QA docs-video: pages on localhost, shorter scenes
- QA docs-video: the demo certificate is a CA with key usages
- QA docs-video: drop an unused import
- QA docs-video: HTTPS on notes.test through a trusted local certificate, one Field notes tab
- QA docs-video: the real window recorded with gdigrab, one clip per feature
- CI bench: a warm and a first-start job, one runner each
- Release.yml: the approve step's run is a block scalar (a colon in a plain scalar made the file invalid)
- QA docs-matrix: tabs of each space kept apart
- QA docs-matrix: close the space card before the spaces states
- QA docs-matrix: the real space card with each colour picked
- QA docs-matrix: a .test host (.app is on the HSTS preload list)
- QA docs-matrix: a matrix of real window states (tabs, spaces, sidebar, colours) with click rectangles
- QA docs-media: frames by screenshot loop, icons-only scene

### Behind the scenes

- ci: Browser bench workflow on a Windows runner (latest Firefox and Zen, Chrome, Edge, a Hune release)
- docs: V1.0.0 is published (AGENTS.md status, HANDOFF)
- qa: Docs-media check, frames of the real browser for the README and the site
- readme: A short set of real video-recorded GIFs (one per feature), rounded corners, no duplicates
- readme: Performance of Hune 1.0.0 against Firefox 162, Zen 1.26b, Chrome and Edge 158, measured on a GitHub Windows runner
- readme: Full-width captures and animated GIFs of the real browser, version 1 status; CONTRIBUTING and SECURITY no longer say pre-alpha
- release: Stable download links (dl.hunebrowser.app/Hune-setup.exe and Hune-portable.zip), release-latest workflow, verify checks the link
- release: Patch releases need no approval click, minor, major and security releases keep one

### Pull requests

- upstream: Floorp v12.21.5 and Firefox 162.0 for 1.0.1 (#128)

## 1.0.0 (2026-12-12)

Hune 1.0.0 is the first public release: a Gecko browser with its own interface, vertical tabs, spaces with their own colours, folders, compact modes, day and night themes, tracking blocked by default, and an import from other browsers.

**This build is not code-signed yet.** Windows SmartScreen will warn: choose "More info", then "Run anyway". Check the SHA-256 in `SHA256SUMS` if you want to be sure of the file. A signed build comes with the next release.

- Runs on Firefox 161.0 (162 comes in 1.0.1).
- The command palette is on F2.
- Hune updates itself: a card tells you when a new version is ready, and only the changed files are downloaded.
- Known limit: the history count of a Chromium import is approximate.

Built on Firefox 161.0, with its security fixes: https://www.mozilla.org/security/known-vulnerabilities/firefox/

The first public release of Hune.
