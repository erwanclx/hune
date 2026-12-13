# CI rules

Every failed workflow run sends Thomas an e-mail. The goal is not fewer
e-mails by turning anything off: it is fewer runs that fail for an
avoidable reason, and a faster CI, without skipping or loosening a single
check. This page is the why (the failures of 10 to 12 December 2026), the
rules for people and agents, and what the workflows now enforce.
Day-to-day commands: `dev-loop.md`.

## The rules (people and agents)

1. Before every push, from `gecko/`: `deno task check:fast` while editing,
   then `deno run -A hune/check.ts` and `deno task test:host`. A push whose
   lint, format, types or unit tests fail is a red run for nothing.
2. Push a feature branch only when the checks you are working on pass
   locally. The automatic `Hune Gecko: checks` run on your push (about four
   minutes) must be green before you start any Windows run.
3. Test on Windows with the targeted run first:
   `gh workflow run hune-gecko-test.yml --ref <branch> -f qa_only=<checks>`
   or `-f qa_preset=<area>`. One full run at the end (`-f qa_only=` empty,
   `-f visual=true` if the interface changed), and read the whole report:
   failures, flaky checks, the slowest.
4. Never rerun a failing check hoping it passes. Every check is already
   retried once, alone, automatically; a second failure is a bug, in Hune
   or in the check. A check that passes on its retry is listed as flaky:
   if it is not already in an issue labelled `ci`, open one.
5. Never use `qa_only` or `qa_preset` to leave out an area that fails. It
   is for speed while working on one area, not for getting a green run.
6. Never merge on a red tip, and never merge with a flaky check you
   introduced.
7. One task, one worktree, one branch. Agent branches live for the task:
   merged, then deleted (`git push origin --delete <branch>`).
8. Measure a flake before and after a fix (below). A fix counts when the
   repeated run is green.
9. Never fix a flake by loosening an assertion, raising a tolerance or a
   timeout without a measured reason, or skipping the check. Fix the race:
   wait for the state the check needs, not for a time.

## What the workflows enforce

| Rule | Where |
| --- | --- |
| A push to a branch other than `main` or `release/*` starts no Windows workflow | `hune-gecko-windows.yml` (push: main, release/**), `hune-gecko-test.yml` (dispatch, call), `hune-bench.yml` (dispatch only), `release.yml` (tags) |
| Every push to `main` (each merge) that touches `gecko/` builds the package and the installer, starts Hune (smoke, session smoke) and installs, upgrades and uninstalls it: a release needs it green | `hune-gecko-windows.yml` (push: main, release/**, paths gecko/**), checked by `workflows_test.ts` |
| Windows passes on a pull request only when asked, never on a draft | `hune-gecko-pr-qa.yml`: labels `qa:smoke`, `qa:full` |
| The cheap gate runs on every push to any branch that touches `gecko/` or `.github/` | `hune-gecko-checks.yml`: check.ts and host tests on Windows and Linux, actionlint (about 4 min) |
| A newer run on the same branch cancels the older one | `concurrency` in checks, Windows portable, Windows test |
| A format, lint or type error stops a Windows test run in its first minutes | build job, "Format, lint and types first" (`check.ts --only format,lint,types`) |
| Every workflow parses and holds together | `hune/workflows_test.ts` (in check.ts): YAML parse, `": "` or `" #"` in a plain `run:` line, a job reading an artifact's folder it never downloads, `needs` unknown or in a cycle, outputs read from a job or step that does not set them, unsafe caches, the triggers above |
| A failed job never saves a cache | Deno's cache: `actions/cache/restore`, then `actions/cache/save` with `success()`; setup-deno's own cache (saved even by a failed job) is refused by the test |
| A flaky check is retried once, alone, and reported | QA checks (`qa.ts`), the installer, HKCU and session steps (`qa.ts step --retry`, now also in the Windows portable): a warning on the run page and a line in the summary |
| A check flaky in 3 of the last 20 runs gets an issue | `ci-flaky-ledger.yml` (daily, and `gh workflow run ci-flaky-ledger.yml`): `hune/flaky-ledger.ts`, table in the job summary, counts in the `flaky-ledger` artifact, one issue per check (label `ci`) updated while it stays flaky |

## Measuring a flake

```
gh workflow run hune-gecko-test.yml --ref <branch> \
  -f qa_only=<check>[,<check>...] -f repeat=8 -f times=3 -f retry=false
```

`repeat` runs the chosen checks on that many parallel runners (at most 8),
`times` runs them again in each, `retry=false` keeps first failures (the
real rate). Every result is kept as `<check>@r<runner>.<n>` in the
`hune-qa` report; count them with
`jq '[.checks[]|select(.check|startswith("<check>@"))|.ok]|group_by(.)|map({(tostring): length})' qa-report.json`.
`session-smoke` is a QA check for this purpose only (it runs when named).
Run it before the fix and after, with the same inputs.

## The failures of 10 to 12 December 2026 (data)

From `gh run list` (500 runs, 6 to 13 December) and the `hune-qa`
reports of every failed run; run ids in the second table.

| Workflow | Runs | Failed | Cancelled |
| --- | --- | --- | --- |
| Hune Gecko: Windows test | 98 | 60 | 6 |
| Hune Gecko: Windows portable | 36 | 8 | 9 |
| Release | 8 | 3 | 0 |
| Hune Gecko: checks | 32 | 0 | 2 |
| Everything else (PR review, bench, upstream, nightly) | 38 | 0 | 1 |

All 60 failed Windows test runs were dispatched by hand, 54 of them on
agent feature branches (`rc13` to `rc19-fix`, `update-popup`,
`media-shots`, `media-v2`); none came from a push.

| Cause | Failed runs | Avoidable how |
| --- | --- | --- |
| A check being written or a bug being fixed on its own branch, run again after each attempt (`rc17-site-panel`, `zoom-pan-select`, `folder-whole`, `rc18-*`, `update-popup`, ...) | 40 Windows test | Work locally until the targeted check passes, then one targeted CI run (rules 2 and 3); expected, but each attempt was a full red run |
| Lint, format or unit test error pushed (`check.ts` red): `media-shots` dispatched 5 times with the same unused variable, `rc17-urlbar` and `rc18-fix`/`rc19-fix` unit tests | 8 Windows test alone, 3 more with other failures | check.ts before the push (rule 1); now caught by the checks on every push and in the first minutes of the build job |
| Known flaky checks only, on branches that did not touch them: `rc14-import-icons` (7 runs: "click of null", "getComputedStyle: Argument 1 is not an object"), `onboarding-spaces` (3), `engines-brands` (3, plus `onboarding` "the search step lists no engine"), `urlbar-typed` (2, fullscreen sidebar click), `rc18-fades` (2, under load), `logo-plates`, `import-extensions` (1 each) | 11 Windows test | Root cause below (first-run welcome tab); the retry (since 12 December, 15:00) turns a pass on retry green |
| Installer and HKCU steps (a 93-line HKCU diff) | 1 Windows test alone, 4 more mixed | Retried since 12 December; not seen failing twice since |
| Session smoke "Browsing context has been discarded" (5) and "Read timeout (30000ms)" (1) | 5 Windows portable, 1 Release dry run | Root cause below; the step is now retried once like the QA steps |
| Installer smoke of the portable | 1 Windows portable | Retried in the test pass; not seen again |
| `@chakra-ui/react` unresolved by Vite in "Build UI and package", first two runs on `main` (49001876854, 49002358970); the third run of the same commit passed with the same cache | 2 Windows portable | The first run restored another job's partial cache (`checks`, 7 MB, through setup-deno's prefix fallback) and saved its own cache although it failed. Now: a job restores only its own cache and saves it only when green (tested). The exact Vite failure did not recur in 6 later runs on main; if it does, the cache cannot be the carrier any more |
| Workflow file error: `": "` in a plain `run:` line of `release.yml` on `release-semiauto` (49032712485, red in 0 s, no job) | 1 Release | `hune/workflows_test.ts` (YAML parse and the plain-scalar check) in the checks of every push |
| The release job read `_dist/notes/tag-message.txt` without downloading the `release-notes` artifact (first real release, 49024248536, "Sign the manifest") | 1 Release | Fixed in 585adb50; `hune/workflows_test.ts` now finds a job reading an artifact's folder it never downloads (checked against the old file) |
| Five QA shards writing the same `qa-real-folders.json` (torn JSON, 48909046749) | mixed with others | Fixed before (one file per shard) |

### Root causes fixed here

- **The first-run welcome tab** (session smoke, and the onboarding and
  import checks that were flaky). On a profile whose tour was never done,
  Hune loads `about:welcome` by itself 1.5 to 6.5 s after the window
  starts (hune-theme, `openWelcome`), into the first tab, and selects it.
  The session smoke navigated that very tab at the same moment: its
  browsing context was swapped to another process, "Browsing context has
  been discarded". The QA checks that open the welcome page themselves on
  such a profile (`rc14-import-icons`, `engines-brands`,
  `onboarding-spaces`, `logo-plates`, `import-extensions`, and the other
  import checks) had their own tab sent to the background when the
  automatic one opened after it: focus lost (`focusBack: false`), timers
  throttled, lists still empty when read. Fix: wait for the state, not for
  a time. `session-smoke.ts` waits until the welcome page has loaded and
  then works in a new tab of its own; `openWelcome()` (qa-onboarding.ts)
  lets the automatic welcome tab open first (or returns at once when the
  tour is done or the window is older than 12 s). `rc14-import-icons`
  waits for the planted browser's whole list (its bookmarks row and the
  Icons row) instead of any row. No assertion changed.
- **Read timeout (30000ms)** on the first command after the session
  started (1 run of 6): not reproduced; covered by the step's single
  retry, which records it as flaky.

Measured on the CI (same inputs before and after, `repeat=8 times=3
retry=false`): see "Results" at the end.

## Speed

Before (runs of 12 December): a full Windows test 19 min (build 4.1 min,
then the slowest of 8 QA shards 14.2 min; visual bench 4 more runners);
a targeted run 10 min (build 3.8 min, then the test job 6.3 min, of
which `check.ts` 2.4 min); a Windows portable 7 to 10 min.

| Change | Effect |
| --- | --- |
| `check.ts` in its own Windows job next to the build, out of the test job | a targeted run is bounded by build + install steps, not by check.ts |
| Format, lint and types first in the build job | a run with such an error is red in about 2 minutes instead of 10 to 14 |
| Visual bench only when asked (dispatch default `false`; the nightly and `qa:full` ask) | 4 Windows runners and about 9 minutes less per ordinary run |
| No Windows run on pushes to feature branches (portable, bench) | fewer queued runners: GitHub gives 20 Windows runners to the whole repository |

Measured durations after: see "Results".

## Repository settings (recommendations; not changed by any script)

- Ruleset on `main`: require "checks (windows)", "checks (linux)" and
  "actionlint" from "Hune Gecko: checks". They now run on every push, so a
  pull request always has them.
- Do not require "Hune Gecko: Windows test": it runs on demand.
- Settings, Actions, General: "Fork pull request workflows from outside
  collaborators: require approval for all outside collaborators".
- Settings, General: "Automatically delete head branches" on, so merged
  agent branches go away by themselves (rule 7).
- Notifications stay as they are (Thomas's choice): the rules above are
  what makes them rarer.

## Results

(Filled in from the CI runs of the `ci-stability` branch.)
