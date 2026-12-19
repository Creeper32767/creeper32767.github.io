import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

import { collectFontGlyphs } from "./font-glyphs.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundledSourceDirectory = resolve(projectRoot, "app/assets/fonts/source");
// 优先使用仓库内随代码提交的源字体，保证换设备后无需依赖本机绝对路径。
const sourceDirectory =
  process.env.FONT_SOURCE_DIR ??
  (existsSync(bundledSourceDirectory) ? bundledSourceDirectory : "/home/admin/sd/Font");
const outputDirectory = resolve(projectRoot, "public/fonts");
const manifestPath = resolve(projectRoot, "node_modules/.cache/fonts-manifest.json");
// 修改子集/实例化逻辑时递增，强制已有缓存失效。
const FONT_GENERATION_VERSION = 1;

/**
 * 从 TrueType Collection 中提取指定 face 为独立 SFNT
 * `subset-font` 底层 HarfBuzz 支持 face index，但它只接收单字体文件，因此先剥离 TTC 外壳
 */
function extractTtcFace(collection, faceIndex = 0) {
  if (collection.toString("ascii", 0, 4) !== "ttcf") {
    throw new Error("字体不是 TrueType Collection（缺少 ttcf 标识）");
  }

  const fontCount = collection.readUInt32BE(8);
  if (faceIndex >= fontCount) {
    throw new Error(`face index ${faceIndex} 超出范围（集合内共有 ${fontCount} 个 face）`);
  }

  const fontOffset = collection.readUInt32BE(12 + faceIndex * 4);
  const tableCount = collection.readUInt16BE(fontOffset + 4);
  const headerSize = 12 + tableCount * 16;

  const tables = [];
  let outputSize = headerSize;
  for (let index = 0; index < tableCount; index += 1) {
    const recordOffset = fontOffset + 12 + index * 16;
    const tag = collection.toString("ascii", recordOffset, recordOffset + 4);
    const checksum = collection.readUInt32BE(recordOffset + 4);
    const tableOffset = collection.readUInt32BE(recordOffset + 8);
    const length = collection.readUInt32BE(recordOffset + 12);

    tables.push({
      tag,
      checksum,
      length,
      data: collection.subarray(tableOffset, tableOffset + length),
      offset: outputSize,
    });
    outputSize += (length + 3) & ~3;
  }

  const output = Buffer.alloc(outputSize);
  collection.copy(output, 0, fontOffset, fontOffset + 12);
  tables.forEach((table, index) => {
    const recordOffset = 12 + index * 16;
    output.write(table.tag, recordOffset, 4, "ascii");
    output.writeUInt32BE(table.checksum, recordOffset + 4);
    output.writeUInt32BE(table.offset, recordOffset + 8);
    output.writeUInt32BE(table.length, recordOffset + 12);
    table.data.copy(output, table.offset);
  });

  return output;
}

const fontSpecs = [
  {
    source: "GenSenRounded2-B.ttc",
    faceIndex: 0,
    output: "GenSenRounded-B.woff2",
    glyphs: "display",
  },
  {
    source: "GenSenRounded2-H.ttc",
    faceIndex: 0,
    output: "GenSenRounded-H.woff2",
    glyphs: "display",
  },
  {
    source: "MapleMono-NF-CN-Regular.ttf",
    output: "MapleMono-Regular.woff2",
    glyphs: "mono",
  },
  {
    source: "MapleMono-NF-CN-Bold.ttf",
    output: "MapleMono-Bold.woff2",
    glyphs: "mono",
  },
  {
    source: "GoogleSansFlex[ROND,opsz,slnt,wdth,wght].ttf",
    output: "GoogleSansFlex.woff2",
    glyphs: "ui",
    variationAxes: {
      ROND: 75,
      opsz: 18,
      slnt: 0,
      wdth: 100,
      wght: { min: 400, max: 700 },
    },
  },
];

async function fileState(path) {
  const stats = await stat(path);
  return { size: stats.size, mtimeMs: stats.mtimeMs };
}

async function buildState(glyphs) {
  const sources = [];
  for (const spec of fontSpecs) {
    const sourcePath = resolve(sourceDirectory, spec.source);
    const exists = existsSync(sourcePath);
    sources.push({
      source: spec.source,
      exists,
      ...(exists ? await fileState(sourcePath) : {}),
    });
  }

  const outputs = [];
  for (const spec of fontSpecs) {
    const outputPath = resolve(outputDirectory, spec.output);
    const exists = existsSync(outputPath);
    outputs.push({
      output: spec.output,
      exists,
      ...(exists ? await fileState(outputPath) : {}),
    });
  }

  const glyphHash = createHash("sha256")
    .update(glyphs.display)
    .update("\0")
    .update(glyphs.mono)
    .update("\0")
    .update(glyphs.ui)
    .digest("hex");

  return { version: FONT_GENERATION_VERSION, glyphHash, sources, outputs };
}

async function isUpToDate(state) {
  if (!existsSync(manifestPath)) {
    return false;
  }

  try {
    const previous = JSON.parse(await readFile(manifestPath, "utf8"));
    return JSON.stringify(previous) === JSON.stringify(state);
  } catch {
    return false;
  }
}

/**
 * `--check` 模式：只验证字体产物（以及可用的源文件）完整，不写入任何文件。
 * CI 用它防止缺失字体源/产物时构建仍然“成功”。
 */
async function checkFonts() {
  const missing = [];

  for (const spec of fontSpecs) {
    const outputPath = resolve(outputDirectory, spec.output);
    if (!existsSync(outputPath)) {
      missing.push(`缺少字体产物 ${spec.output}`);
      continue;
    }
    const stats = await stat(outputPath);
    if (stats.size === 0) {
      missing.push(`字体产物为空 ${spec.output}`);
    }
  }

  if (existsSync(sourceDirectory)) {
    for (const spec of fontSpecs) {
      if (!existsSync(resolve(sourceDirectory, spec.source))) {
        missing.push(`缺少字体源文件 ${spec.source}`);
      }
    }
  }

  if (missing.length) {
    for (const message of missing) {
      console.error(`[fonts] ${message}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`[fonts] 已检查 ${fontSpecs.length} 个字体产物。`);
}

async function main() {
  if (process.argv.includes("--check")) {
    await checkFonts();
    return;
  }

  const ifStale = process.argv.includes("--if-stale");

  if (!existsSync(sourceDirectory)) {
    console.warn(
      `[fonts] 未找到字体源目录 ${sourceDirectory}，跳过重新生成，继续使用 public/fonts 中已提交的产物。`,
    );
    return;
  }

  const glyphs = collectFontGlyphs(projectRoot);
  const state = await buildState(glyphs);

  if (ifStale && (await isUpToDate(state))) {
    console.log("[fonts] 源字体与内容未变化，跳过生成。");
    return;
  }

  console.log(
    `[fonts] glyph 数量：display=${glyphs.counts.display}，mono=${glyphs.counts.mono}，ui=${glyphs.counts.ui}`,
  );

  await mkdir(outputDirectory, { recursive: true });
  await mkdir(dirname(manifestPath), { recursive: true });

  for (const spec of fontSpecs) {
    const sourcePath = resolve(sourceDirectory, spec.source);
    if (!existsSync(sourcePath)) {
      console.warn(`[fonts] 缺少源文件 ${sourcePath}，跳过 ${spec.output}`);
      continue;
    }

    const original = await readFile(sourcePath);
    const singleFace = spec.faceIndex === undefined ? original : extractTtcFace(original, spec.faceIndex);
    const subset = await subsetFont(singleFace, glyphs[spec.glyphs], {
      targetFormat: "woff2",
      variationAxes: spec.variationAxes,
    });

    await writeFile(resolve(outputDirectory, spec.output), subset);
    console.log(`[fonts] ${spec.output} ${(subset.length / 1024).toFixed(1)} KiB`);
  }

  await writeFile(manifestPath, JSON.stringify(await buildState(glyphs), null, 2));
  console.log("[fonts] 已更新 public/fonts。");
}

await main();
