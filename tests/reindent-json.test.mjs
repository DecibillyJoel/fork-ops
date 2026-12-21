import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { reindentJson } from "../scripts/reindent-json.mjs";
import { detectIndent } from "../scripts/write-version.mjs";

const tempDirs = [];

test.after(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }
});

const pair = (source, target) => {
  const root = mkdtempSync(join(tmpdir(), "fork-ops-reindent-"));
  tempDirs.push(root);
  const sourcePath = join(root, "source.json");
  const targetPath = join(root, "target.json");
  writeFileSync(sourcePath, source);
  writeFileSync(targetPath, target);
  return { source: sourcePath, target: targetPath };
};

test("detectIndent returns a tab for tab indentation and spaces otherwise", () => {
  assert.equal(detectIndent('{\n\t"a": 1\n}\n'), "\t");
  assert.equal(detectIndent('{\n    "a": 1\n}\n'), "    ");
  assert.equal(detectIndent("{}\n"), "  ");
});

test("reindentJson rewrites the target to the indentation of the source", () => {
  const files = pair('{\n\t"name": "x"\n}\n', '{\n  "name": "x",\n  "lockfileVersion": 3\n}\n');
  assert.equal(reindentJson(files), true);
  assert.equal(readFileSync(files.target, "utf8"), '{\n\t"name": "x",\n\t"lockfileVersion": 3\n}\n');
});

test("reindentJson leaves a target that already has the same indentation", () => {
  const files = pair('{\n\t"name": "x"\n}\n', '{\n\t"name": "x"\n}\n');
  assert.equal(reindentJson(files), false);
});
