// SPDX-License-Identifier: MPL-2.0
import { assert, assertEquals } from "@std/assert";
import {
  due,
  issueBody,
  issueTitle,
  ledgerMarkdown,
  type RunReport,
  tally,
} from "./flaky-ledger.ts";

const flaky = (check: string, what = "list empty") => ({
  check,
  ok: true,
  flaky: true,
  details: { firstRun: { findings: [{ what, error: "line 1\nline 2" }] } },
});
const run = (n: number, checks: RunReport["checks"]): RunReport => ({
  run: n,
  branch: "main",
  created: `2026-12-1${n}T00:00:00Z`,
  checks,
});

Deno.test("ledger: a run counts once per check, tagged results included", () => {
  const ledger = tally([
    run(1, [flaky("a@r0.1"), flaky("a@r0.2"), { check: "b", ok: true }]),
    run(2, [{ check: "a", ok: false, retried: true }, flaky("b")]),
    run(3, [{ check: "a", ok: true }, { check: "c", ok: true, skipped: "x" }]),
  ]);
  const a = ledger.find((e) => e.check === "a")!;
  assertEquals([a.runs, a.flaky, a.failed], [3, 1, 1]);
  assertEquals(a.flakes[0].run, 1);
  const b = ledger.find((e) => e.check === "b")!;
  assertEquals([b.runs, b.flaky, b.failed], [2, 1, 0]);
  assert(!ledger.some((e) => e.check === "c"), "skipped checks are not seen");
});

Deno.test("ledger: three flaky runs of the window open an issue, two do not", () => {
  const ledger = tally([
    run(1, [flaky("a"), flaky("b")]),
    run(2, [flaky("a"), flaky("b")]),
    run(3, [flaky("a"), { check: "b", ok: true }]),
  ]);
  assertEquals(due(ledger, 3).map((e) => e.check), ["a"]);
  const md = ledgerMarkdown(ledger, 3, 3, "o/r");
  assert(md.includes("| `a` (issue) | 3 | 0 | 3 |"), md);
  assert(md.includes("| `b` | 2 |"), md);
  const body = issueBody(due(ledger, 3)[0], 3, 3, "o/r");
  assert(body.includes("qa_only=a -f repeat=5 -f retry=false"));
  assert(body.includes("https://github.com/o/r/actions/runs/1"));
  assert(body.includes("line 1"));
  assertEquals(issueTitle("a"), "ci: flaky check a");
});

Deno.test("ledger: nothing flaky says so", () => {
  const md = ledgerMarkdown(
    tally([run(1, [{ check: "a", ok: true }])]),
    1,
    3,
    "o/r",
  );
  assert(md.includes("No check was flaky"));
});
