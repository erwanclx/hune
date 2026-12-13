// SPDX-License-Identifier: MPL-2.0
//
// The flakiness ledger (gecko/docs/ci-rules.md): how often each QA check
// was flaky (failed, then passed when run again alone) or red in
// the last runs of the Windows test pass, read from their hune-qa
// artifacts. A check flaky in `--threshold` runs or more of the window gets
// one open GitHub issue (label `ci`) with its first failures and the runs,
// updated while it stays flaky: a flake is fixed, not lived with.
//
//   deno run -A hune/flaky-ledger.ts [--repo owner/name] [--runs 20]
//       [--threshold 3] [--out _dist/flaky-ledger] [--issues]
//
// Writes ledger.json and ledger.md in --out, the table to the job summary
// (GITHUB_STEP_SUMMARY), and with --issues opens or updates the issues
// (gh, GH_TOKEN with issues: write). Needs gh and actions: read.

import * as path from "@std/path";
import { unzipSync } from "fflate";

/** One run's report, as qa.ts writes it (the fields read here). */
export interface RunReport {
  run: number;
  branch: string;
  created: string;
  checks: Array<{
    check: string;
    ok: boolean;
    skipped?: string;
    flaky?: boolean;
    retried?: boolean;
    findings?: Array<{ what: string; error?: string }>;
    details?: {
      firstRun?: { findings?: Array<{ what: string; error?: string }> };
    };
  }>;
}

export interface Seen {
  run: number;
  branch: string;
  created: string;
  what: string;
  error: string;
}

export interface Entry {
  check: string;
  runs: number;
  flaky: number;
  failed: number;
  flakes: Seen[];
}

/**
 * Counts per check over the runs: a run counts once per check, flaky when
 * one of its results of that check was flaky (a measuring run holds several,
 * `<check>@<tag>`), red when one of them failed (after its retry, if any).
 */
export function tally(reports: RunReport[]): Entry[] {
  const by = new Map<string, Entry>();
  for (const r of reports) {
    const seen = new Map<string, { flaky?: Seen; failed: boolean }>();
    for (const c of r.checks) {
      if (c.skipped) continue;
      const name = c.check.split("@")[0];
      const s = seen.get(name) ?? { failed: false };
      if (c.flaky && !s.flaky) {
        const first = c.details?.firstRun?.findings?.[0];
        s.flaky = {
          run: r.run,
          branch: r.branch,
          created: r.created,
          what: first?.what ?? "",
          error: (first?.error ?? "").split("\n").slice(0, 6).join("\n"),
        };
      }
      if (!c.ok) s.failed = true;
      seen.set(name, s);
    }
    for (const [name, s] of seen) {
      const e = by.get(name) ??
        { check: name, runs: 0, flaky: 0, failed: 0, flakes: [] };
      e.runs++;
      if (s.flaky) {
        e.flaky++;
        e.flakes.push(s.flaky);
      }
      if (s.failed) e.failed++;
      by.set(name, e);
    }
  }
  return [...by.values()].sort((a, b) =>
    b.flaky - a.flaky || b.failed - a.failed || a.check.localeCompare(b.check)
  );
}

/** The checks that need an issue: flaky in `threshold` runs or more. */
export function due(ledger: Entry[], threshold: number): Entry[] {
  return ledger.filter((e) => e.flaky >= threshold);
}

const cell = (s: string) =>
  s.replace(/\r?\n/g, " ").replace(/\|/g, "\\|").slice(0, 160);

export function ledgerMarkdown(
  ledger: Entry[],
  runs: number,
  threshold: number,
  repo: string,
): string {
  const shown = ledger.filter((e) => e.flaky || e.failed);
  const out = [
    `### Flakiness ledger: last ${runs} Windows test run(s)`,
    "",
    `A check flaky in ${threshold} runs or more gets an issue (label \`ci\`).`,
    "",
  ];
  if (!shown.length) {
    out.push("No check was flaky or red.");
    return out.join("\n");
  }
  out.push(
    "| Check | Flaky | Red | Runs | Last flaky |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const e of shown) {
    const last = e.flakes[0];
    out.push(
      `| \`${e.check}\`${
        e.flaky >= threshold ? " (issue)" : ""
      } | ${e.flaky} | ${e.failed} | ${e.runs} | ${
        last
          ? `[${last.run}](https://github.com/${repo}/actions/runs/${last.run}) ${
            cell(last.what)
          }`
          : ""
      } |`,
    );
  }
  return out.join("\n");
}

export function issueTitle(check: string): string {
  return `ci: flaky check ${check}`;
}

export function issueBody(
  e: Entry,
  runs: number,
  threshold: number,
  repo: string,
): string {
  return [
    `\`${e.check}\` was flaky (failed, then passed when run again alone) in ` +
    `${e.flaky} of the last ${runs} Windows test runs that ran it ` +
    `(${e.runs}); it was red in ${e.failed}. The rule ` +
    `(gecko/docs/ci-rules.md): ${threshold} flaky runs in the window open ` +
    "this issue; fix the race in the check or the bug in Hune, never loosen " +
    "the assertion.",
    "",
    "Measure it before and after a fix:",
    "",
    "```",
    `gh workflow run hune-gecko-test.yml --ref <branch> -f qa_only=${e.check} -f repeat=5 -f retry=false`,
    "```",
    "",
    "| Run | Branch | When | First failure |",
    "| --- | --- | --- | --- |",
    ...e.flakes.map((s) =>
      `| [${s.run}](https://github.com/${repo}/actions/runs/${s.run}) | ${
        cell(s.branch)
      } | ${s.created} | ${cell(s.what)} |`
    ),
    "",
    "Logs of the latest first failures:",
    "",
    ...e.flakes.slice(0, 3).flatMap((s) => [
      `Run ${s.run}: ${s.what}`,
      "",
      "```",
      s.error.slice(0, 1500),
      "```",
      "",
    ]),
    "<!-- flaky-ledger -->",
  ].join("\n");
}

function flag(name: string, fallback: string): string {
  const i = Deno.args.indexOf(name);
  return i >= 0 ? Deno.args[i + 1] : fallback;
}

async function gh(args: string[], input?: string): Promise<Uint8Array> {
  const p = new Deno.Command("gh", {
    args,
    stdin: input === undefined ? "null" : "piped",
    stdout: "piped",
    stderr: "piped",
  }).spawn();
  if (input !== undefined) {
    const w = p.stdin.getWriter();
    await w.write(new TextEncoder().encode(input));
    await w.close();
  }
  const out = await p.output();
  if (!out.success) {
    throw new Error(
      `gh ${args.slice(0, 3).join(" ")}: ${
        new TextDecoder().decode(out.stderr)
      }`,
    );
  }
  return out.stdout;
}

const text = (b: Uint8Array) => new TextDecoder().decode(b);

/** The newest `runs` runs with a hune-qa artifact, newest first. */
async function latestReports(repo: string, runs: number): Promise<RunReport[]> {
  type Artifact = {
    id: number;
    expired: boolean;
    created_at: string;
    workflow_run: { id: number; head_branch: string };
  };
  const picked: Artifact[] = [];
  const ids = new Set<number>();
  for (let page = 1; page <= 5 && picked.length < runs; page++) {
    const list = JSON.parse(text(
      await gh([
        "api",
        `repos/${repo}/actions/artifacts?name=hune-qa&per_page=100&page=${page}`,
      ]),
    )).artifacts as Artifact[];
    if (!list.length) break;
    for (const a of list) {
      if (a.expired || ids.has(a.workflow_run.id)) continue;
      ids.add(a.workflow_run.id);
      picked.push(a);
      if (picked.length === runs) break;
    }
  }
  const reports: RunReport[] = [];
  for (const a of picked) {
    try {
      const zip = await gh([
        "api",
        `repos/${repo}/actions/artifacts/${a.id}/zip`,
      ]);
      const files = unzipSync(zip, {
        filter: (f) => f.name === "qa-report.json",
      });
      const json = files["qa-report.json"];
      if (!json) continue;
      reports.push({
        run: a.workflow_run.id,
        branch: a.workflow_run.head_branch,
        created: a.created_at,
        checks: JSON.parse(text(json)).checks ?? [],
      });
    } catch (e) {
      console.warn(`[ledger] run ${a.workflow_run.id}: ${e}`);
    }
  }
  return reports;
}

async function fileIssues(
  repo: string,
  entries: Entry[],
  runs: number,
  threshold: number,
): Promise<void> {
  const open = JSON.parse(text(
    await gh([
      "issue",
      "list",
      "--repo",
      repo,
      "--label",
      "ci",
      "--state",
      "open",
      "--limit",
      "200",
      "--json",
      "number,title",
    ]),
  )) as Array<{ number: number; title: string }>;
  for (const e of entries) {
    const title = issueTitle(e.check);
    const body = issueBody(e, runs, threshold, repo);
    const found = open.find((i) => i.title === title);
    if (found) {
      await gh([
        "issue",
        "edit",
        String(found.number),
        "--repo",
        repo,
        "--body-file",
        "-",
      ], body);
      console.log(`[ledger] updated #${found.number}: ${title}`);
    } else {
      const url = text(
        await gh([
          "issue",
          "create",
          "--repo",
          repo,
          "--title",
          title,
          "--label",
          "ci",
          "--body-file",
          "-",
        ], body),
      ).trim();
      console.log(`[ledger] opened ${url}: ${title}`);
    }
  }
}

if (import.meta.main) {
  const repo = flag(
    "--repo",
    Deno.env.get("GITHUB_REPOSITORY") ?? "hune-browser/hune",
  );
  const runs = Number(flag("--runs", "20"));
  const threshold = Number(flag("--threshold", "3"));
  const out = path.resolve(flag("--out", "_dist/flaky-ledger"));
  const reports = await latestReports(repo, runs);
  const ledger = tally(reports);
  const md = ledgerMarkdown(ledger, reports.length, threshold, repo);
  Deno.mkdirSync(out, { recursive: true });
  Deno.writeTextFileSync(
    path.join(out, "ledger.json"),
    JSON.stringify(
      {
        generated: new Date().toISOString(),
        runs: reports.map((r) => r.run),
        threshold,
        checks: ledger,
      },
      null,
      2,
    ),
  );
  Deno.writeTextFileSync(path.join(out, "ledger.md"), md + "\n");
  console.log(md);
  const summary = Deno.env.get("GITHUB_STEP_SUMMARY");
  if (summary) Deno.writeTextFileSync(summary, md + "\n", { append: true });
  const need = due(ledger, threshold);
  if (Deno.args.includes("--issues")) {
    await fileIssues(repo, need, reports.length, threshold);
  } else if (need.length) {
    console.log(
      `[ledger] would open or update: ${need.map((e) => e.check).join(", ")}`,
    );
  }
}
