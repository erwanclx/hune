// SPDX-License-Identifier: MPL-2.0
//
// Prepares the real update test of .github/workflows/update-real.yml: a
// published release (N-1) and a release build (N), both given a throwaway
// Ed25519 key in place of the release key (outside the environment
// "release" nothing can sign with it), and the update server's tree for N
// signed with that key. Everything else of both builds is left as built,
// runtimes included. Also signs a manifest for a later version (--next)
// that serves N's own files, to prove the updated Hune finds the next one.
//
//   deno run -A hune/ci/update-real-prep.ts --old <N-1 Hune folder>
//       --zip <N portable zip> --body <N's manifest body.json>
//       --out <tree folder> --next <next manifest file> [--next-version 1.0.99]

import * as path from "@std/path";
import { copySync } from "@std/fs";
import { encodeBase64 } from "@std/encoding/base64";
import {
  describe,
  type ReleaseBody,
  sign,
  stampSeq,
  writeFileSet,
} from "../release.ts";
import { setBuild } from "../qa-update.ts";

function arg(name: string, fallback?: string): string {
  const i = Deno.args.indexOf(name);
  const value = i >= 0 ? Deno.args[i + 1] : fallback;
  if (value === undefined) throw new Error(`missing ${name}`);
  return value;
}

const oldDir = path.resolve(arg("--old"));
const zip = path.resolve(arg("--zip"));
const body = JSON.parse(Deno.readTextFileSync(arg("--body"))) as ReleaseBody;
const out = path.resolve(arg("--out"));
const nextFile = path.resolve(arg("--next"));
const nextVersion = arg("--next-version", "1.0.99");
const TAR = path.join(
  Deno.env.get("SystemRoot") ?? "C:\\Windows",
  "System32",
  "tar.exe",
);

function tar(args: string[]): void {
  const r = new Deno.Command(TAR, { args }).outputSync();
  if (!r.success) {
    throw new Error(
      `tar ${args.join(" ")}: ${new TextDecoder().decode(r.stderr)}`,
    );
  }
}

function buildVersion(root: string): string {
  const line = Deno.readTextFileSync(path.join(root, "HUNE-BUILD.txt"))
    .split("\n")[0];
  const m = /^Hune (\S+) /.exec(line);
  if (!m) throw new Error(`HUNE-BUILD.txt not understood: ${line}`);
  return m[1];
}

const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
  "sign",
  "verify",
]) as CryptoKeyPair;
const pkcs8 = new Uint8Array(
  await crypto.subtle.exportKey("pkcs8", pair.privateKey),
);
const key = encodeBase64(
  new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)),
);

setBuild(oldDir, buildVersion(oldDir), key);

const unpacked = Deno.makeTempDirSync({ prefix: "hune-update-real-" });
tar(["-xf", zip, "-C", unpacked]);
const app = path.join(unpacked, "Hune");
const version = buildVersion(app);
if (version !== body.version) {
  throw new Error(`the zip is ${version}, the body ${body.version}`);
}
setBuild(app, version, key);

Deno.mkdirSync(out, { recursive: true });
const zipName = path.basename(zip);
const newZip = path.join(out, zipName);
tar(["--format", "zip", "-c", "-f", newZip, "-C", unpacked, "Hune"]);
const { index } = await writeFileSet(version, app, out);
const manifest: ReleaseBody = {
  product: "hune",
  version,
  date: new Date().toISOString(),
  files: [await describe(newZip), await describe(index)],
};
if (body.rollout !== undefined) manifest.rollout = body.rollout;
Deno.writeTextFileSync(
  path.join(out, "hune-release.json"),
  JSON.stringify(await sign(stampSeq(manifest), pkcs8), null, 2),
);

// The next release: N's files under a later version (signed later, so
// with a higher seq).
const next = path.join(out, zipName.replace(version, nextVersion));
copySync(newZip, next, { overwrite: true });
const nextIndex = (await writeFileSet(nextVersion, app, out)).index;
await new Promise((r) => setTimeout(r, 20));
Deno.writeTextFileSync(
  nextFile,
  JSON.stringify(
    await sign(
      stampSeq({
        product: "hune",
        version: nextVersion,
        date: new Date().toISOString(),
        files: [await describe(next), await describe(nextIndex)],
      }),
      pkcs8,
    ),
    null,
    2,
  ),
);
Deno.removeSync(unpacked, { recursive: true });
console.log(`N-1 ${buildVersion(oldDir)} and N ${version} carry key ${key}`);
