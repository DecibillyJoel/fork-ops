import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { detectIndent } from "./write-version.mjs";

const USAGE = "Usage: reindent-json.mjs <target.json> <source.json>";

export function reindentJson({ target, source } = {}) {
  const sourceText = readFileSync(source, "utf8");
  const targetText = readFileSync(target, "utf8");
  const indent = detectIndent(sourceText);
  const next = `${JSON.stringify(JSON.parse(targetText), null, indent)}\n`;
  const changed = next !== targetText;
  if (changed) {
    writeFileSync(target, next);
  }
  return changed;
}

function main(argv) {
  const [target, source] = argv;
  if (target === undefined || source === undefined) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  try {
    reindentJson({ target, source });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
