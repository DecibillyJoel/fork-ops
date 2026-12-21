// Resolves merge conflicts in the version files.
//
// Only the configured versionFields paths and the configured lockfile are
// touched. Each conflicted file is merged three ways: the base stage, the
// fork side and the upstream side. The fork side wins a real conflict, so
// fork-only fields (author, repository URLs) survive and upstream dependency
// bumps still land. This script does not compute or write a version.
//
// A conflicted path outside that allowlist stops the run with exit code 3.
//
// Prints the resolved paths on success.

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig } from "./config.mjs";

const readStage = (root, stage, file) => {
  try {
    return JSON.parse(
      execFileSync("git", ["show", `:${stage}:${file}`], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  } catch {
    return undefined;
  }
};

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const mergeJson = (base, ours, theirs) => {
  if (same(ours, theirs)) return ours;
  if (same(base, theirs)) return ours;
  if (same(base, ours)) return theirs;
  if (isObject(base) && isObject(ours) && isObject(theirs)) {
    const merged = {};
    for (const key of new Set([...Object.keys(base), ...Object.keys(ours), ...Object.keys(theirs)])) {
      merged[key] = mergeJson(base[key], ours[key], theirs[key]);
    }
    return merged;
  }
  return ours;
};

function coded(message, exitCode) {
  const error = new Error(message);
  error.exitCode = exitCode;
  return error;
}

function allowlist(config) {
  const paths = (config?.versionFields ?? []).map((entry) => entry.path);
  const lockfile = config?.lockfile;
  if (typeof lockfile === "string" && lockfile !== "" && lockfile !== "none") {
    paths.push(lockfile);
  }
  return paths;
}

function readLines(root, args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" })
    .split("\n")
    .filter((line) => line !== "");
}

export function resolveConflicts({ root = process.cwd(), config } = {}) {
  const allowed = allowlist(config);
  const conflicted = readLines(root, ["diff", "--name-only", "--diff-filter=U"]);

  for (const path of conflicted) {
    if (!allowed.includes(path)) {
      throw coded(`Conflicted path outside the allowlist: ${path}`, 3);
    }
  }

  const resolved = [];

  for (const path of conflicted) {
    const ancestor = readStage(root, 1, path);
    const ours = readStage(root, 2, path);
    const theirs = readStage(root, 3, path);
    const merged = mergeJson(ancestor, ours ?? {}, theirs ?? {});
    writeFileSync(join(root, path), JSON.stringify(merged, null, "\t"));
    resolved.push(path);
  }

  return resolved;
}

function fail(message, exitCode = 1) {
  console.error(message);
  process.exitCode = exitCode;
}

function main() {
  try {
    const config = loadConfig();
    for (const path of resolveConflicts({ config })) {
      console.log(path);
    }
  } catch (error) {
    fail(error.message, error.exitCode ?? 1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
