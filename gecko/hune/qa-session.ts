// SPDX-License-Identifier: MPL-2.0
//
// The session smoke test (hune/session-smoke.ts: first start on a fresh
// profile, a local page, the settings, the console, a clean quit) as a QA
// check, so it can be repeated on the CI to measure how often it fails
// (`qa_only=session-smoke` with `repeat`, gecko/docs/ci-rules.md). It runs
// only when named: every Windows test and portable run has its own session
// smoke step already.

import * as path from "@std/path";
import { type Finding, finding, ROOT } from "./qa-core.ts";

export async function checkSessionSmoke(
  bin: string,
  d: Record<string, unknown>,
  f: Finding[],
): Promise<void> {
  const out = await new Deno.Command(Deno.execPath(), {
    args: [
      "run",
      "-A",
      path.join(ROOT, "hune", "session-smoke.ts"),
      "--target",
      Deno.build.os === "windows" ? "windows" : "linux",
      "--bin",
      bin,
    ],
    cwd: ROOT,
    stdout: "piped",
    stderr: "piped",
  }).output();
  let result: Record<string, unknown> = {};
  try {
    result = JSON.parse(Deno.readTextFileSync(
      path.join(ROOT, "_dist", "hune-session-smoke", "result.json"),
    ));
  } catch { /* reported below */ }
  d.result = { ...result, otherErrors: undefined };
  if (!out.success) {
    const text = new TextDecoder().decode(out.stdout) +
      new TextDecoder().decode(out.stderr);
    f.push(finding(
      "session-smoke",
      `session smoke failed: ${result.failure || "see the output"}`,
      text.split("\n").filter((l) => l.trim()).slice(-25).join("\n"),
      "blocks daily use",
      "hune/session-smoke.ts",
    ));
  }
}
