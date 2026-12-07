import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmod, copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("deployment reports safe diagnostics without printing raw SSH or SCP output", async () => {
  const dir = await mkdtemp(join(tmpdir(), "backend-privacy-"));
  try {
    const scripts = join(dir, "scripts");
    const dist = join(dir, "backend/dist/linux-amd64");
    await mkdir(scripts);
    await mkdir(dist, { recursive: true });
    for (const name of ["backend-artifact.mjs", "deploy-backend.mjs"])
      await copyFile(new URL(name, import.meta.url), join(scripts, name));
    const commit = "c".repeat(40);
    await writeFile(join(dist, "wechatai"), "binary");
    await writeFile(
      join(dist, "manifest.json"),
      JSON.stringify({
        format: 1,
        protocol: "wechatai-rpc-v1",
        commit,
        version: commit,
        dirty: false,
        arch: "amd64",
        os: "linux",
        binary: "wechatai",
        sha256: createHash("sha256").update("binary").digest("hex"),
      }),
    );
    const canary = randomUUID();
    const key = join(dir, "key");
    await writeFile(key, "fixture", { mode: 0o600 });
    for (const command of ["ssh", "scp"]) {
      const file = join(dir, command);
      await writeFile(
        file,
        [
          "#!/bin/sh",
          'echo "$CANARY" >&2',
          'case "$*" in *mktemp*) echo /tmp/wechatai-release.ABCDE12345; exit 0;; esac',
          'echo "$CANARY"',
          'if [ "$FAIL_STAGE" = "$(basename "$0")" ]; then printf "%s\\n" "$FAIL_DETAIL" >&2; exit 42; fi',
        ].join("\n"),
      );
      await chmod(file, 0o700);
    }
    const host = `host-${canary}.invalid`;
    const user = "private_test_user";
    for (const [args, failStage, detail, expected] of [
      [["--dry-run"], "", "", /Upload binary/],
      [[], "", "", /Backend release activated/],
      [[], "scp", `unexpected connection output for ${user}@${host}`, /No recognized SSH or SCP error/],
      [
        [],
        "scp",
        `Connection to ${host} timed out during banner exchange`,
        /SSH banner exchange timed out/,
      ],
      [
        [],
        "scp",
        `Connection reset by peer from ${host}\nscp: Connection closed`,
        /SSH connection reset by peer/,
      ],
      [
        [],
        "scp",
        "subsystem request failed on channel 0\nscp: Connection closed",
        /SSH server rejected the subsystem request/,
      ],
      [[], "scp", `scp: write remote "${key}": No space left on device`, /No space left on device/],
      [[], "scp", `${user}@${host}: Permission denied (publickey).`, /SSH authentication failed/],
      [[], "ssh", "Host key verification failed.", /SSH host key verification failed/],
    ]) {
      const result = spawnSync(process.execPath, [join(scripts, "deploy-backend.mjs"), ...args], {
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: dir + ":" + process.env.PATH,
          CANARY: canary,
          FAIL_STAGE: failStage,
          FAIL_DETAIL: detail,
          WECHATAI_BUILD_ARCH: "amd64",
          WECHATAI_VPS_HOST: host,
          WECHATAI_VPS_USER: user,
          WECHATAI_SSH_KEY_FILE: key,
          WECHATAI_SSH_KNOWN_HOSTS_FILE: key,
        },
      });
      const output = result.stdout + result.stderr;
      assert.equal(result.status, failStage ? 1 : 0);
      for (const value of [canary, user, host, key])
        assert.ok(!output.includes(value), "private output escaped");
      assert.match(output, expected);
      if (failStage === "scp")
        assert.match(output, /Upload backend artifact failed \(scp exit 42, \d+ ms\)/);
      if (failStage === "ssh") {
        assert.match(output, /Activate backend release failed \(ssh exit 42, \d+ ms\)/);
        assert.match(output, /Clean remote staging directory failed \(ssh exit 42, \d+ ms\)/);
      }
    }
  } finally {
    await rm(dir, { force: true, recursive: true });
  }
});
