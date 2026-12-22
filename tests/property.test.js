import assert from "node:assert/strict";
import test from "node:test";
import * as fc from "fast-check";
import { compareTags, parseTag } from "../scripts/normalize-tag.mjs";

const versionArb = fc
  .tuple(fc.nat(100000), fc.nat(100000), fc.nat(100000))
  .map(([major, minor, patch]) => `${major}.${minor}.${patch}`);

test("parseTag accepts plain and v-prefixed semver tags", () => {
  fc.assert(
    fc.property(versionArb, (version) => {
      assert.equal(parseTag(version), version);
      assert.equal(parseTag(`v${version}`), version);
      assert.equal(parseTag(`V${version}`), version);
    }),
  );
});

test("compareTags is reflexive for parseable tags", () => {
  fc.assert(
    fc.property(versionArb, (version) => {
      assert.equal(compareTags(version, version), 0);
      assert.equal(compareTags(`v${version}`, version), 0);
    }),
  );
});
