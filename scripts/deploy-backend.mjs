import { spawnSync } from "node:child_process";
import { stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inspectArtifact } from "./backend-artifact.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const transportErrors = [
  [/timed out during banner exchange/i, "SSH banner exchange timed out"],
  [/host key verification failed|remote host identification has changed/i, "SSH host key verification failed"],
  [/permission denied \(publickey|authentication failed/i, "SSH authentication failed"],
  [/could not resolve hostname|temporary failure in name resolution/i, "SSH hostname lookup failed"],
  [/subsystem request failed/i, "SSH server rejected the subsystem request"],
  [/no space left on device/i, "No space left on device"],
  [/disk quota exceeded/i, "Disk quota exceeded"],
  [/permission denied/i, "Permission denied"],
  [/no such file or directory/i, "File or directory not found"],
  [/connection refused/i, "SSH connection refused"],
  [/no route to host|network is unreachable/i, "SSH host is unreachable"],
  [/connection timed out|operation timed out/i, "SSH connection timed out"],
  [/connection reset by peer/i, "SSH connection reset by peer"],
  [/broken pipe/i, "SSH connection interrupted (broken pipe)"],
  [/connection closed/i, "SSH connection closed"],
];

const run = (stage, command, args, capture = false) => {
  const started = performance.now();
  const result = spawnSync(command, args, {
    // SSH output can contain hostnames, credential paths, or remote account data.
    // Keep it private and report only fixed diagnostics.
    stdio: ["ignore", capture ? "pipe" : "ignore", "pipe"],
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C" },
  });
  if (result.error || result.status !== 0) {
    const elapsed = Math.round(performance.now() - started);
    const exit = result.status === null
      ? (result.error?.code ?? result.signal ?? "process error")
      : `exit ${result.status}`;
    const detail =
      transportErrors.find(([pattern]) => pattern.test(result.stderr ?? ""))?.[1] ??
      "No recognized SSH or SCP error";
    throw new Error(`${stage} failed (${command} ${exit}, ${elapsed} ms): ${detail}`);
  }
  return result.stdout?.trim();
};

try {
  const args = process.argv.slice(2);
  if (args.some((v) => !["--dry-run"].includes(v)))
    throw new Error("Usage: pnpm deploy:backend [--dry-run]");
  const arch = process.env.WECHATAI_BUILD_ARCH || "amd64";
  if (!["amd64", "arm64"].includes(arch)) throw new Error("Invalid WECHATAI_BUILD_ARCH");
  const directory = resolve(root, "backend/dist", `linux-${arch}`);
  const manifest = await inspectArtifact(directory, { release: !args.includes("--dry-run") });
  const {
    WECHATAI_VPS_HOST: host,
    WECHATAI_VPS_USER: user,
    WECHATAI_SSH_KEY_FILE: key,
    WECHATAI_SSH_KNOWN_HOSTS_FILE: known,
  } = process.env;
  if (
    !host ||
    !/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}$/.test(host) ||
    !user ||
    !/^[a-z_][a-z0-9_-]{0,31}$/.test(user)
  )
    throw new Error("Set WECHATAI_VPS_HOST and WECHATAI_VPS_USER");
  for (const [name, path] of [
    ["WECHATAI_SSH_KEY_FILE", key],
    ["WECHATAI_SSH_KNOWN_HOSTS_FILE", known],
  ]) {
    if (!path || !(await stat(path).catch(() => null))?.isFile())
      throw new Error(`${name} must name an existing file`);
  }
  if ((await stat(key)).mode & 0o077) throw new Error("SSH key file permissions must be 0600");
  const options = [
    "-o",
    "BatchMode=yes",
    "-o",
    "StrictHostKeyChecking=yes",
    "-o",
    `UserKnownHostsFile=${resolve(known)}`,
    "-o",
    "IdentitiesOnly=yes",
    "-o",
    "ConnectTimeout=15",
    "-i",
    resolve(key),
  ];
  const target = `${user}@${host}`;
  if (args.includes("--dry-run")) {
    console.log(
      JSON.stringify(
        {
          commit: manifest.commit,
          actions: [
            "Upload binary and manifest to a private temporary directory",
            "Run installed /usr/local/libexec/wechatai-release",
            "Verify the configured deployment mode, account directory and running version",
            "Activate release without changing account routing",
          ],
        },
        null,
        2,
      ),
    );
  } else {
    const incoming = run(
      "Create remote staging directory",
      "ssh",
      [...options, target, "mktemp -d /tmp/wechatai-release.XXXXXXXXXX"],
      true,
    );
    if (!/^\/tmp\/wechatai-release\.[a-zA-Z0-9]{10}$/.test(incoming))
      throw new Error("Unexpected remote staging directory");
    try {
      run("Upload backend artifact", "scp", [
        ...options,
        resolve(directory, "wechatai"),
        resolve(directory, "manifest.json"),
        `${target}:${incoming}/`,
      ]);
      run("Activate backend release", "ssh", [
        ...options,
        target,
        `sudo -n /usr/local/libexec/wechatai-release ${incoming}`,
      ]);
      console.log(`Backend release activated: ${manifest.commit}`);
    } finally {
      try {
        run("Clean remote staging directory", "ssh", [
          ...options,
          target,
          `rm -f ${incoming}/wechatai ${incoming}/manifest.json && rmdir ${incoming}`,
        ]);
      } catch (error) {
        console.error(`${error.message}. Inspect the staging directory before retrying.`);
      }
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
