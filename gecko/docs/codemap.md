# Code map

`deno task map` (in `gecko/`) writes an Obsidian vault of Hune's code to
`.mission/map/` at the root of the repository (git ignores it; `--out <dir>`
writes elsewhere). It takes about two seconds and gives the same notes for
the same tree. The vault is never committed: rerun it after a pull.

Open the folder in Obsidian ("Open folder as vault"); the graph view
(Ctrl+G) colours notes by area, and each note's backlinks show who points at
it. Without Obsidian, the notes are plain Markdown and `graph.json` holds
the same graph for scripts.

## What is in it

- `files/`: one note per file, named by its path with `/` turned into `-`
  (`gecko-hune-chrome-modules-HuneUpdate.sys.mjs.md`). Front matter: path,
  kind (module, feature, page, css, pref, qa, test, workflow, script, data,
  doc, floorp), area, size. Sections: Purpose (the header comment), Depends
  on, Used by, Exports and functions (each function with the functions of
  other notes it calls, `calls: [[file#fn]]`), Prefs (sets, reads, writes),
  Tested by (tests with their `hune/check.ts` step, QA checks), Issues that
  mention it (open issues, through `gh`).
- `prefs/pref-<name>.md`: the default, its file and its reason, who reads and
  writes it, the QA checks that touch it.
- `qa/qa-<check>.md`: the function that runs a check of `hune/qa.ts` and the
  files its code reaches (pages, ids, attributes, prefs).
- `areas/area-<area>.md`: the files, prefs, QA checks and issues of an area.
- `00-index.md`: the legend and the limits.

Scope: `gecko/hune/**`, the `hune-*` features, `.github/workflows`,
`.github/review`, `gecko/docs/*.md` that speak of Hune, and the Floorp files
listed in `gecko/hune/TOUCHED.md` (stub notes, with the reason).

## Where is what

- Features of the window: `gecko/browser-features/chrome/common/hune-*/`
  (SolidJS, TypeScript), each with its `test/`.
- Modules and actors (privileged, one per process):
  `gecko/hune/chrome/modules/` (`resource://hune-modules/`) and
  `gecko/hune/chrome/actors/` (`resource://hune-actors/`); `*Core.mjs` files
  hold the logic the host tests import.
- Pages: `gecko/hune/chrome/pages/` (`chrome://hune-pages/content/`, served
  as `about:settings`, `about:newtab`, `about:welcome`...).
- Theme: `gecko/hune/chrome/theme/*.css` (`chrome://hune/content/`), tokens
  in `tokens.css`; mods in `gecko/hune/chrome/mods/`.
- Prefs: `gecko/hune/prefs/*.js`, each with its reason; policies in
  `gecko/hune/policies/policies.json`.
- Packaging, release, upstream: `gecko/hune/*.ts` (`package.ts`, `apply.ts`,
  `release*.ts`, `upstream.ts`); QA: `gecko/hune/qa*.ts`, `autotest*.ts`;
  host tests: `gecko/hune/*_test.ts`, run by `hune/check.ts`.
- CI: `.github/workflows/`.

Before changing a file, read its note: what loads it, what its CSS rules
match, which prefs and checks it touches.

## Writing an issue

Use the "Task" template (`.github/ISSUE_TEMPLATE/task.yml`). Every issue
states:

- Summary, and where it was found (version, screenshot path).
- Area, with its `area:*` label, and the milestone.
- Files and dependencies: paths checked against `main` (`git ls-files`),
  what depends on them; the code map note (`.mission/map/files/<note>.md`).
- What else it touches: features, prefs, QA checks.
- How to reproduce or verify on CI: a check that fails before the fix.
- Acceptance, and links to related issues.

Screenshots with personal data (emails, names, accounts) are never attached
or quoted: describe them. One issue per problem. An issue is closed only
with the evidence (a commit, a release or a check).

## Limits

The map reads files with regular expressions, not a parser. It follows
imports, `chrome://` and `resource://` URLs (through `hune.manifest`), the
`about:` and `hune://` pages, paths written in strings, calls to functions
of the same file, of imported bindings, of modules loaded with ChromeUtils
and of scripts loaded by the same page. It does not follow computed calls
(`obj[name]()`), callbacks passed as values, platform calls (`Services`,
DOM), code inside template strings (Marionette scripts), paths built with
`path.join`, or selectors of Firefox's own elements; each note counts the
call sites it left unresolved. CSS rules are matched to scripts by the ids,
attributes and `hune*` classes they set, with any file naming a `hune-*`
id as a fallback.
