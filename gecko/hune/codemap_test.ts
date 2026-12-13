// SPDX-License-Identifier: MPL-2.0
//
// The code map on a small hand-made tree: a feature sets an attribute and
// calls a module, the module reads a pref and calls its core, a style sheet
// styles the attribute, a test reads the module, a QA check reaches the
// feature's id, a Floorp file from TOUCHED.md loads the module.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import * as path from "@std/path";
import { buildMap, functionsOf, renderVault, writeVault } from "./codemap.ts";
import {
  analyse,
  healthInputs,
  inLoop,
  renderHealth,
  spanOf,
  touchedPatterns,
} from "./codemap-health.ts";

// Built paths, so the code map of the real tree does not read them as
// mentions of its own files.
const G = ["gecko", ""].join("/");
const TREE: Record<string, string> = {
  [`${G}deno.json`]: JSON.stringify({
    imports: { "#features-chrome/": "./browser-features/chrome/" },
  }),
  [`${G}hune/TOUCHED.md`]: [
    "| File | Why | Milestone |",
    "| --- | --- | --- |",
    "| `browser-features/modules/modules/Startup.sys.mts` | Loads Hune's foo module | G1 |",
  ].join("\n"),
  [`${G}browser-features/modules/modules/Startup.sys.mts`]:
    'ChromeUtils.importESModule("resource://hune-modules/HuneFoo.sys.mjs");\n',
  [`${G}hune/chrome/hune.manifest`]: [
    "content hune theme/ contentaccessible=yes",
    "content hune-pages pages/ contentaccessible=yes",
    "resource hune-modules modules/",
  ].join("\n"),
  [`${G}hune/chrome/modules/HuneFooCore.mjs`]: [
    "// SPDX-License-Identifier: MPL-2.0",
    "//",
    "// Pure logic of the foo feature.",
    "",
    "/** Doubles a number. */",
    "export function twice(n) {",
    "  return n * 2;",
    "}",
    "",
  ].join("\n"),
  [`${G}hune/chrome/modules/HuneFoo.sys.mjs`]: [
    "// SPDX-License-Identifier: MPL-2.0",
    "//",
    "// The foo module: reads hune.foo.on.",
    "",
    "const { twice } = ChromeUtils.importESModule(",
    '  "resource://hune-modules/HuneFooCore.mjs",',
    ");",
    'const PREF = "hune.foo.on";',
    "",
    "export const HuneFoo = {",
    "  run(n) {",
    "    if (!Services.prefs.getBoolPref(PREF, true)) return 0;",
    "    return twice(n);",
    "  },",
    "};",
    "",
  ].join("\n"),
  [`${G}hune/prefs/hune.js`]: [
    "// Hune default preferences.",
    "",
    "// Foo on by default (the test fixture's reason).",
    'pref("hune.foo.on", true);',
    "",
  ].join("\n"),
  [`${G}hune/chrome/theme/foo.css`]: [
    "/* Foo's look. */",
    ":root { --hune-foo: red; }",
    "#hune-foo-button[hune-foo] { color: var(--hune-foo); }",
    "",
  ].join("\n"),
  [`${G}browser-features/chrome/common/hune-foo/index.ts`]: [
    "// The foo feature: a button.",
    "",
    'import { HuneFoo } from "resource://hune-modules/HuneFoo.sys.mjs";',
    'import { BUTTON_ID } from "./types.ts";',
    "",
    "export function init(doc: Document): number {",
    '  const b = doc.createElement("button");',
    "  b.id = BUTTON_ID;",
    '  b.setAttribute("hune-foo", "");',
    "  return HuneFoo.run(2);",
    "}",
    "",
  ].join("\n"),
  [`${G}browser-features/chrome/common/hune-foo/types.ts`]:
    'export const BUTTON_ID = "hune-foo-button";\n',
  [`${G}hune/foo_test.ts`]: [
    'const t = Deno.readTextFileSync("hune/chrome/modules/HuneFoo.sys.mjs");',
    "",
  ].join("\n"),
  [`${G}hune/check.ts`]: [
    "const STEPS = [",
    '  ["foo tests", ["test", "-A", "hune/foo_test.ts"]],',
    "];",
    "",
  ].join("\n"),
  [`${G}hune/qa-foo.ts`]: [
    "export async function checkFoo(bin: string): Promise<void> {",
    "  await run(bin, \"document.getElementById('hune-foo-button')\");",
    '  await pref("hune.foo.on");',
    "}",
    "",
  ].join("\n"),
  [`${G}hune/qa.ts`]: [
    'import { checkFoo } from "./qa-foo.ts";',
    'await go("foo", (d, f) => checkFoo(bin, d, f));',
    "",
  ].join("\n"),
  [`.github/workflows/qa.yml`]: [
    "name: QA",
    "jobs:",
    "  qa:",
    "    steps:",
    "      - run: deno run -A hune/qa.ts --only foo",
    "",
  ].join("\n"),
};

async function fixture(tree = TREE): Promise<string> {
  const root = await Deno.makeTempDir({ prefix: "hune-codemap-" });
  for (const [p, t] of Object.entries(tree)) {
    await Deno.mkdir(path.dirname(path.join(root, p)), { recursive: true });
    await Deno.writeTextFile(path.join(root, p), t);
  }
  return root;
}

const ISSUES = [{
  number: 7,
  title: "Foo button is wrong",
  body: "See hune/chrome/modules/HuneFoo.sys.mjs and hune.foo.on.",
}];

Deno.test("code map: links, prefs, calls, tests, QA, Floorp stubs", async () => {
  const root = await fixture();
  try {
    const map = await buildMap(root, { issues: ISSUES });
    const notes = renderVault(map);
    const mod = notes.get(
      "files/gecko-hune-chrome-modules-HuneFoo.sys.mjs.md",
    )!;
    assertStringIncludes(mod, "kind: module");
    assertStringIncludes(mod, "The foo module: reads hune.foo.on.");
    assertStringIncludes(
      mod,
      "[[gecko-hune-chrome-modules-HuneFooCore.mjs|hune/chrome/modules/HuneFooCore.mjs]] (calls, loads)",
    );
    assertStringIncludes(
      mod,
      "calls: [[gecko-hune-chrome-modules-HuneFooCore.mjs#twice|",
    );
    assertStringIncludes(mod, "- reads: [[pref-hune.foo.on|hune.foo.on]]");
    assertStringIncludes(mod, '(check.ts step "foo tests")');
    assertStringIncludes(mod, "- #7 Foo button is wrong");
    assertStringIncludes(
      mod,
      "[[gecko-browser-features-modules-modules-Startup.sys.mts|",
    );

    const feat = notes.get(
      "files/gecko-browser-features-chrome-common-hune-foo-index.ts.md",
    )!;
    assertStringIncludes(feat, "kind: feature");
    assertStringIncludes(feat, "calls: [[gecko-hune-chrome-modules-HuneFoo");
    assertStringIncludes(
      feat,
      "theme-foo.css|hune/chrome/theme/foo.css]] (styles)",
    );

    const css = notes.get("files/gecko-hune-chrome-theme-foo.css.md")!;
    assertStringIncludes(css, "`[hune-foo]`");
    assertStringIncludes(css, "`#hune-foo-button`");

    const pref = notes.get("prefs/pref-hune.foo.on.md")!;
    assertStringIncludes(pref, "default `true` in [[gecko-hune-prefs-hune.js|");
    assertStringIncludes(pref, "Foo on by default");
    assertStringIncludes(pref, "Read by: [[gecko-hune-chrome-modules-HuneFoo");
    assertStringIncludes(pref, "QA checks: [[qa-foo|foo]]");
    assertStringIncludes(pref, "Issues: #7");

    const qa = notes.get("qa/qa-foo.md")!;
    assertStringIncludes(qa, "[[gecko-hune-qa-foo.ts#checkFoo|");
    assertStringIncludes(qa, "hune-foo-types.ts|");
    assertStringIncludes(qa, "theme-foo.css|");
    assertStringIncludes(qa, "Named in");

    const stub = notes.get(
      "files/gecko-browser-features-modules-modules-Startup.sys.mts.md",
    )!;
    assertStringIncludes(stub, "kind: floorp");
    assertStringIncludes(stub, "Loads Hune's foo module");

    assert(notes.has("00-index.md"));
    assert(notes.has("areas/area-prefs.md"));

    // Deterministic: the same tree gives the same vault.
    const again = renderVault(await buildMap(root, { issues: ISSUES }));
    assertEquals([...again], [...notes]);

    const out = path.join(root, "vault");
    const s = await writeVault(out, map);
    assertEquals(s.notes, notes.size);
    assert(s.links > 20);
    const graph = JSON.parse(
      await Deno.readTextFile(path.join(out, "graph.json")),
    );
    assertEquals(
      graph.files["gecko/hune/chrome/modules/HuneFoo.sys.mjs"].issues,
      [7],
    );
    assert(
      (await Deno.stat(path.join(out, ".obsidian", "graph.json"))).isFile,
    );
  } finally {
    await Deno.remove(root, { recursive: true });
  }
});

Deno.test("code map: functions with multi-line parameters keep their body", () => {
  const fns = functionsOf([
    "export async function a(",
    "  x: string,",
    "): Promise<void> {",
    "  b();",
    "}",
    "const b = () => {",
    "  return 1;",
    "};",
    "",
  ].join("\n"));
  assertEquals(fns.map((f) => f.name), ["a", "b"]);
  assertStringIncludes(fns[0].body, "b();");
});

// The health layer on the same tree plus one example of each problem: a
// pref set twice with two values and one without a reason, a module nothing
// loads (with a timer, an observer, sync IO and a log), a Floorp file that
// names Hune outside TOUCHED.md, a doc naming a missing file, a test no
// check.ts step runs, an undefined custom property, an import cycle and a
// copied block.
const copied = Array.from(
  { length: 16 },
  (_, i) => `export const v${i} = compute("value-${i}", ${i});`,
).join("\n");
const HEALTH_TREE: Record<string, string> = {
  ...TREE,
  [`${G}hune/prefs/sidebar.js`]: [
    "// Foo off in the sidebar file (appended later, so it wins).",
    'pref("hune.foo.on", false);',
    "",
    'pref("hune.bar.noreason", 1);',
    "",
  ].join("\n"),
  [`${G}hune/chrome/modules/HuneDead.sys.mjs`]: [
    "// Nothing loads this module.",
    "export function unusedThing(file) {",
    "  console.log(file.exists());",
    "  Services.obs.addObserver(unusedThing, 'quit-application');",
    "  setInterval(unusedThing, 250);",
    "}",
    "",
  ].join("\n"),
  [`${G}browser-features/chrome/common/other/index.ts`]: [
    "// Hune: changed by hand.",
    'export const x = "hune-thing";',
    "",
  ].join("\n"),
  [`${G}docs/foo.md`]:
    "# Foo\n\nHune reads `hune/chrome/modules/Gone.sys.mjs`.\n",
  [`${G}hune/orphan_test.ts`]: 'Deno.test("orphan", () => {});\n',
  [`${G}hune/chrome/theme/bar.css`]: "#x { color: var(--hune-missing); }\n",
  [`${G}hune/cyc-a.ts`]:
    'import { b } from "./cyc-b.ts";\nexport const a = () => b;\n',
  [`${G}hune/cyc-b.ts`]:
    'import { a } from "./cyc-a.ts";\nexport const b = () => a;\n',
  [`${G}hune/dup-a.ts`]: copied + "\n",
  [`${G}hune/dup-b.ts`]: copied + "\n",
};

Deno.test("code health: each analysis finds its example, deterministically", async () => {
  const root = await fixture(HEALTH_TREE);
  try {
    const map = await buildMap(root);
    const h = analyse(await healthInputs(root, map, false));
    const find = (analysis: string, part: string) =>
      h.findings.find((f) => f.analysis === analysis && f.title.includes(part));
    assertEquals(find("prefs", "hune.foo.on is set in 2 files")?.severity, "A");
    assertEquals(find("prefs", "without a reason")?.evidence[0].line, 4);
    assert(find("prefs", "set but read by no"));
    assert(find("dead-files", "HuneDead.sys.mjs"));
    assert(find("dead-exports", "HuneDead.sys.mjs"));
    assert(find("timers", "every 250 ms, never cleared"));
    assert(find("listeners", "Services.obs observer"));
    assert(find("sync-io", "HuneDead.sys.mjs"));
    assert(find("console", "HuneDead.sys.mjs"));
    assertEquals(find("drift", "other/index.ts")?.severity, "A");
    assert(!find("drift", "Startup.sys.mts"));
    assert(find("docs-drift", "docs/foo.md"));
    assertEquals(
      find("coverage", "check.ts never runs")?.evidence[0].path,
      `${G}hune/orphan_test.ts`,
    );
    assert(find("css-vars", "--hune-missing"));
    assert(find("cycles", "Cycle of 2 files"));
    assert(find("duplicates", "dup-a.ts"));

    const notes = renderHealth(map, h);
    const idx = notes.get("health/00-health.md")!;
    assertStringIncludes(idx, "| [[health-prefs\\|Prefs]] |");
    const a = h.findings.find((f) => f.severity === "A")!;
    assertStringIncludes(idx, `[[health-${a.id}|${a.id}]]`);
    assert(notes.has(`health/findings/health-${a.id}.md`));
    assertStringIncludes(
      notes.get("health/health-sync-io.md")!,
      "[[gecko-hune-chrome-modules-HuneDead.sys.mjs|hune/chrome/modules/HuneDead.sys.mjs:3]]",
    );
    const again = renderHealth(
      map,
      analyse(await healthInputs(root, map, false)),
    );
    assertEquals([...again], [...notes]);
  } finally {
    await Deno.remove(root, { recursive: true });
  }
});

Deno.test("code health: function spans, loops, TOUCHED globs", () => {
  assertEquals(
    spanOf("const f = () =>\n  g(1);\nconst h = 2;\n").split("\n").length,
    2,
  );
  assertEquals(
    spanOf("function f(a) {\n  if (a) {\n    b();\n  }\n}\nx();").split("\n")
      .length,
    5,
  );
  const lines = [
    "function f(xs) {",
    "  for (const x of xs) {",
    "    x.getBoundingClientRect();",
    "  }",
    "}",
  ];
  assert(inLoop(lines, 2));
  assert(!inLoop(lines, 1));
  const pats = touchedPatterns(
    "| `browser-features/**` | names |\n| `libs/{a,b}/*.ts` | x |",
  );
  assert(pats.some((p) => p.re.test("gecko/browser-features/chrome/x/y.ts")));
  assert(pats.some((p) => p.re.test("gecko/libs/b/c.ts")));
  assert(!pats.some((p) => p.re.test("gecko/libs/b/d/c.ts")));
});
