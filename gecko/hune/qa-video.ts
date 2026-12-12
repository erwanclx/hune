// SPDX-License-Identifier: MPL-2.0
//
// QA module of hune/qa.ts: video of the real window for the README (docs-video).
//   docs-video  runs only with --only docs-video, on the Windows CI runner. The
//               real window is recorded with ffmpeg's gdigrab at 30 fps while
//               Marionette drives it, one clip per feature, written to
//               shots/docs-media/v-<scene>.mp4:
//                 tour     new tabs on pages, a folder, fold, unfold, a space switch
//                 spaces   the space card, each colour picked, Save
//                 compact  full, icons only, compact, back
//                 panel    the shield's site panel and its protection switch
//                 theme    day, night, day
//               Pages are served on notes.test (network.dns.localDomains); the
//               "Not secure" text is turned off. Nothing here judges the
//               browser: it never fails a run.

/// <reference path="../libs/@types/gecko/index.d.ts" />

import * as path from "@std/path";
import { type Finding, quit, sleep, start } from "./qa-core.ts";
import { activate } from "./qa-rc14.ts";
import { chrome, DIR, handler, QUIET } from "./qa-media.ts";

async function ffmpegExe(): Promise<string> {
  const find = async () => {
    const out = await new Deno.Command("where", {
      args: ["ffmpeg"],
      stdout: "piped",
      stderr: "null",
    }).output();
    return out.success
      ? new TextDecoder().decode(out.stdout).split(/\r?\n/)[0].trim()
      : "";
  };
  let exe = await find();
  if (!exe) {
    await new Deno.Command("choco", {
      args: ["install", "ffmpeg", "-y", "--no-progress"],
      stdout: "null",
      stderr: "null",
    }).output();
    exe = await find();
  }
  if (!exe) throw new Error("no ffmpeg on this runner");
  return exe;
}

type Step = [number, string];

/** A certificate for notes.test, trusted through the Windows root store (the CI runner only). */
async function localTls(): Promise<{ cert: string; key: string } | null> {
  try {
    const dir = Deno.makeTempDirSync({ prefix: "hune-tls-" });
    const certFile = path.join(dir, "cert.pem");
    const keyFile = path.join(dir, "key.pem");
    const find = await new Deno.Command("where", {
      args: ["openssl"],
      stdout: "piped",
      stderr: "null",
    }).output();
    const openssl = find.success
      ? new TextDecoder().decode(find.stdout).split("\n")[0].trim()
      : "C:\\Program Files\\Git\\usr\\bin\\openssl.exe";
    const made = await new Deno.Command(openssl, {
      args: [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-keyout",
        keyFile,
        "-out",
        certFile,
        "-days",
        "2",
        "-subj",
        "/CN=notes.test",
        "-addext",
        "subjectAltName=DNS:notes.test",
        "-addext",
        "basicConstraints=critical,CA:TRUE",
        "-addext",
        "keyUsage=critical,keyCertSign,digitalSignature,keyEncipherment",
        "-addext",
        "extendedKeyUsage=serverAuth",
      ],
      stdout: "null",
      stderr: "null",
    }).output();
    if (!made.success) return null;
    const added = await new Deno.Command("certutil", {
      args: ["-addstore", "-f", "Root", certFile],
      stdout: "null",
      stderr: "null",
    }).output();
    if (!added.success) return null;
    return {
      cert: Deno.readTextFileSync(certFile),
      key: Deno.readTextFileSync(keyFile),
    };
  } catch {
    return null;
  }
}

export async function checkDocsVideo(
  bin: string,
  d: Record<string, unknown>,
  _f: Finding[],
): Promise<void> {
  const ffmpeg = await ffmpegExe();
  let server: Deno.HttpServer;
  let base = "http://notes.test:8080";
  const tls = await localTls();
  d.tls = !!tls;
  const listen = (port: number) => {
    const opts = { hostname: "127.0.0.1", port, onListen() {} };
    return tls
      ? Deno.serve({ ...opts, cert: tls.cert, key: tls.key }, handler())
      : Deno.serve(opts, handler());
  };
  try {
    server = listen(tls ? 443 : 8080);
    base = tls ? "https://notes.test" : "http://notes.test:8080";
  } catch {
    server = listen(tls ? 8443 : 8081);
    base = (tls ? "https" : "http") + "://notes.test:" + (tls ? 8443 : 8081);
  }
  Deno.mkdirSync(DIR, { recursive: true });
  const s = await start(bin, {
    headed: true,
    prefs: {
      ...QUIET,
      "hune.theme.mode": "day",
      "intl.locale.requested": "en-US",
      "network.dns.localDomains": "notes.test",
      "security.enterprise_roots.enabled": true,
    },
  });
  const { m } = s;
  const g = (code: string) => chrome<unknown>(m, code);
  try {
    await sleep(3500);
    await activate();
    const win = await g(
      `window.moveTo(0, 0); window.resizeTo(Math.min(1280, screen.availWidth), Math.min(800, screen.availHeight));
       return new Promise((r) => setTimeout(() => { const k = window.devicePixelRatio; r({ x: Math.round(window.screenX * k), y: Math.round(window.screenY * k), w: Math.round(window.outerWidth * k) & ~1, h: Math.round(window.outerHeight * k) & ~1, sw: screen.width * k, sh: screen.height * k, k }); }, 800));`,
    ) as { x: number; y: number; w: number; h: number };
    d.window = win;
    await g(
      `window.dispatchEvent(new CustomEvent("hune-spaces-setup", { detail: JSON.stringify(["Personal", "Work"]) })); return true;`,
    );
    await sleep(3500);
    const tab = (p: string) =>
      `const t = gBrowser.addTrustedTab(${
        JSON.stringify(base + p)
      }); gBrowser.selectedTab = t; window.__t = window.__t || []; window.__t.push(t); return true;`;
    const dots = (i: number) =>
      `document.querySelectorAll("#hune-spaces .hune-spaces-dot")[${i}].click(); return true;`;
    const lx = (on: boolean) =>
      `return (async () => { const st = SidebarController.getUIState(); await SidebarController.updateUIState({ ...st, launcherExpanded: ${on} }); return true; })();`;
    const pref = (code: string) => `${code} return true;`;

    const scenes: Record<string, Step[]> = {
      tour: [
        [300, tab("/field-notes")],
        [1800, tab("/reading-list")],
        [3300, tab("/trail-map")],
        [4800, tab("/recipes")],
        [
          6300,
          `const t = window.__t; const grp = gBrowser.addTabGroup([t[1], t[2]], { label: "Reading", insertBefore: t[1] }); window.__g = grp; Services.prefs.setStringPref("hune.tabs.folders", JSON.stringify({ [grp.id]: { color: "#6d7f4a", icon: "star" } })); return true;`,
        ],
        [8000, `window.__g.collapsed = true; return true;`],
        [9500, `window.__g.collapsed = false; return true;`],
        [11000, dots(1)],
        [13200, dots(0)],
        [15000, `return true;`],
      ],
      spaces: [
        [
          300,
          `window.dispatchEvent(new CustomEvent("hune-space-theme-open")); return true;`,
        ],
        ...["dusk", "rose", "sage", "sky", "violet"].map((c, i): Step => [
          1800 + i * 1100,
          `document.querySelector('#hune-space-card .hsc-colors .hsc-color[data-key="${c}"]').click(); return true;`,
        ]),
        [
          7800,
          `document.querySelector("#hune-space-card .hsc-ok")?.click(); return true;`,
        ],
        [10000, `return true;`],
      ],
      compact: [
        [500, lx(false)],
        [2500, lx(true)],
        [
          4000,
          pref(
            `Services.prefs.setStringPref("hune.compact.mode", "full"); Services.prefs.setBoolPref("hune.compact.enabled", true);`,
          ),
        ],
        [
          6500,
          pref(`Services.prefs.setBoolPref("hune.compact.enabled", false);`),
        ],
        [8500, `return true;`],
      ],
      panel: [
        [
          600,
          `document.getElementById("trust-icon-container")?.click(); return true;`,
        ],
        [
          2400,
          `document.querySelector("#trustpanel-popup moz-toggle")?.click(); return true;`,
        ],
        [
          4200,
          `document.querySelector("#trustpanel-popup moz-toggle")?.click(); return true;`,
        ],
        [
          6000,
          `PanelMultiView.hidePopup(document.getElementById("trustpanel-popup")); return true;`,
        ],
        [7000, `return true;`],
      ],
      theme: [
        [
          800,
          pref(`Services.prefs.setStringPref("hune.theme.mode", "night");`),
        ],
        [
          3800,
          pref(`Services.prefs.setStringPref("hune.theme.mode", "day");`),
        ],
        [6800, `return true;`],
      ],
    };
    for (const [name, steps] of Object.entries(scenes)) {
      if (name !== "tour") {
        await g(
          `Services.prefs.clearUserPref("hune.spaces.looks"); Services.prefs.setBoolPref("hune.compact.enabled", false); Services.prefs.setStringPref("hune.theme.mode", "day"); return true;`,
        );
        await sleep(1200);
        await g(
          `const u = ${
            JSON.stringify(base + "/field-notes")
          }; const t = gBrowser.tabs.find((x) => x.linkedBrowser.currentURI.spec === u); gBrowser.selectedTab = t ?? gBrowser.addTrustedTab(u); return true;`,
        );
        await sleep(2500);
      }
      await activate();
      const file = path.join(DIR, `v-${name}.mp4`);
      const child = new Deno.Command(ffmpeg, {
        args: [
          "-y",
          "-f",
          "gdigrab",
          "-framerate",
          "30",
          "-draw_mouse",
          "0",
          "-offset_x",
          String(win.x),
          "-offset_y",
          String(win.y),
          "-video_size",
          `${win.w}x${win.h}`,
          "-i",
          "desktop",
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-crf",
          "16",
          "-pix_fmt",
          "yuv420p",
          file,
        ],
        stdin: "piped",
        stdout: "null",
        stderr: "null",
      }).spawn();
      await sleep(1000);
      const t0 = Date.now();
      for (const [at, code] of steps) {
        const wait = at - (Date.now() - t0);
        if (wait > 0) await sleep(wait);
        try {
          await g(code);
        } catch (e) {
          d[`${name}-error`] = String(e);
        }
      }
      await sleep(600);
      const w = child.stdin.getWriter();
      await w.write(new TextEncoder().encode("q"));
      await w.close();
      await child.status;
      try {
        d[name] = { bytes: Deno.statSync(file).size };
      } catch { /* no file */ }
    }
  } finally {
    await quit(s);
    await server.shutdown();
  }
}
