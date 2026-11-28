// main.ts: validate entry.png and copy its exact bytes to the output directory.
// Node 22, standard library only, no network access.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_SIZE = 1024 * 1024; // 1 MiB
const MAX_DIMENSION = 1024;
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

const scriptDir = dirname(fileURLToPath(import.meta.url));
const inputPath = join(scriptDir, "entry.png");

let png: Buffer;
try {
  png = readFileSync(inputPath);
} catch {
  fail(`cannot read ${inputPath}`);
}

if (png.length > MAX_SIZE) {
  fail(`entry.png is ${png.length} bytes, over the 1 MiB limit`);
}
if (png.length < 8 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) {
  fail("entry.png does not start with the PNG signature");
}
if (png.length < 33) {
  fail("entry.png is too short to hold a complete IHDR chunk");
}
const ihdrLength = png.readUInt32BE(8);
const ihdrType = png.subarray(12, 16).toString("ascii");
if (ihdrLength !== 13 || ihdrType !== "IHDR") {
  fail(
    `entry.png has no valid IHDR chunk as its first chunk (length ${ihdrLength}, type "${ihdrType}")`,
  );
}
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);
if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
  fail(`entry.png is ${width}x${height}, over the 1024x1024 limit`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
try {
  mkdirSync(outDir, { recursive: true });
} catch {
  fail(`cannot create output directory ${outDir}`);
}
const outPath = join(outDir, "entry.png");
try {
  writeFileSync(outPath, png);
} catch {
  fail(`cannot write ${outPath}`);
}

let written: Buffer;
try {
  written = readFileSync(outPath);
} catch {
  fail(`cannot read back ${outPath}`);
}
if (!written.equals(png)) {
  fail("read-back check failed: the written file differs from entry.png");
}

console.log(
  `ok: copied entry.png (${png.length} bytes, ${width}x${height}) to ${outPath}`,
);
