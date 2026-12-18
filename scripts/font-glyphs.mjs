import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";

// 只扫描真正会渲染到页面里的文本来源，避免脚本/依赖自身字符混入字体子集。
const TEXT_DIRECTORIES = ["app", "content", "i18n", "meta"];
const TEXT_EXTENSIONS = new Set([
  ".css",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".ts",
  ".txt",
  ".vue",
  ".yaml",
  ".yml",
]);
const MAX_FILE_SIZE = 2_000_000;

const ASCII = range(0x20, 0x7e);
const LATIN_1 = range(0xa0, 0xff);
const GENERAL_PUNCTUATION = range(0x2000, 0x206f);
const CURRENCY_AND_SYMBOLS = range(0x20a0, 0x20cf);
const LETTERLIKE_AND_NUMBER_FORMS = range(0x2100, 0x218f);
const ARROWS = range(0x2190, 0x21ff);
const MATHEMATICAL_OPERATORS = range(0x2200, 0x22ff);
const TECHNICAL_SYMBOLS = range(0x2300, 0x23ff);
const BOX_AND_BLOCK_ELEMENTS = range(0x2500, 0x259f);
const GEOMETRIC_SHAPES = range(0x25a0, 0x25ff);
const MISCELLANEOUS_SYMBOLS = range(0x2600, 0x26ff);
const DINGBATS = range(0x2700, 0x27bf);
const CJK_SYMBOLS_AND_PUNCTUATION = range(0x3000, 0x303f);
const HIRAGANA_AND_KATAKANA = range(0x3040, 0x30ff);
const HALFWIDTH_AND_FULLWIDTH_FORMS = range(0xff00, 0xffef);

function range(start, end) {
  const characters = [];
  for (let codePoint = start; codePoint <= end; codePoint += 1) {
    characters.push(String.fromCodePoint(codePoint));
  }
  return characters;
}

function* walk(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      // 字体产物与源文件不是内容来源，跳过以免字体子集自我放大。
      if (
        entry.name === "fonts" &&
        (path.includes(`${sep}public${sep}`) || path.includes(`${sep}assets${sep}`))
      ) {
        continue;
      }
      yield* walk(path);
    } else if (entry.isFile()) {
      yield path;
    }
  }
}

function isCjk(codePoint) {
  return (
    (codePoint >= 0x3400 && codePoint <= 0x4dbf) ||
    (codePoint >= 0x4e00 && codePoint <= 0x9fff) ||
    (codePoint >= 0xf900 && codePoint <= 0xfaff) ||
    (codePoint >= 0x20000 && codePoint <= 0x3134f)
  );
}

function isKana(codePoint) {
  return (
    (codePoint >= 0x3040 && codePoint <= 0x30ff) ||
    (codePoint >= 0x31f0 && codePoint <= 0x31ff) ||
    (codePoint >= 0xff66 && codePoint <= 0xff9f)
  );
}

function isControl(codePoint) {
  return codePoint < 0x20 || codePoint === 0x7f;
}

/**
 * 收集站点源码与内容中实际出现的字符。
 * Markdown 博客、i18n 文案与 Vue 模板都会被纳入，新增内容无需手写 glyphs。
 */
export function collectContentCharacters(root = process.cwd()) {
  const characters = new Set();

  for (const directory of TEXT_DIRECTORIES) {
    const absoluteDirectory = resolve(root, directory);
    if (!existsSync(absoluteDirectory)) {
      continue;
    }

    for (const file of walk(absoluteDirectory)) {
      if (!TEXT_EXTENSIONS.has(extname(file).toLowerCase())) {
        continue;
      }
      if (statSync(file).size > MAX_FILE_SIZE) {
        continue;
      }

      for (const character of readFileSync(file, "utf8")) {
        const codePoint = character.codePointAt(0);
        if (codePoint !== undefined && !isControl(codePoint)) {
          characters.add(character);
        }
      }
    }
  }

  return characters;
}

/**
 * GB2312 一级/二级汉字（6763 字）。
 * 作为标题字体的常用字安全网，避免新增博客标题时缺字回退到思源黑体。
 */
export function collectGb2312Characters() {
  const decoder = new TextDecoder("gb2312");
  const characters = new Set();

  for (let lead = 0xa1; lead <= 0xf7; lead += 1) {
    for (let trail = 0xa1; trail <= 0xfe; trail += 1) {
      const decoded = decoder.decode(Uint8Array.of(lead, trail));
      if (decoded.length === 1 && decoded !== "\uFFFD") {
        characters.add(decoded);
      }
    }
  }

  return characters;
}

function toGlyphString(characters) {
  return Array.from(characters)
    .sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
    .join("");
}

/**
 * 标题字体（GenSenRounded）：
 * 站点现有文本 + GB2312 常用字 + 假名 + 中英标点，保证中文标题圆润且不缺字。
 */
export function collectDisplayGlyphs(root = process.cwd()) {
  return toGlyphString(
    new Set([
      ...collectContentCharacters(root),
      ...collectGb2312Characters(),
      ...ASCII,
      ...LATIN_1,
      ...GENERAL_PUNCTUATION,
      ...CURRENCY_AND_SYMBOLS,
      ...LETTERLIKE_AND_NUMBER_FORMS,
      ...ARROWS,
      ...MATHEMATICAL_OPERATORS,
      ...TECHNICAL_SYMBOLS,
      ...GEOMETRIC_SHAPES,
      ...MISCELLANEOUS_SYMBOLS,
      ...DINGBATS,
      ...CJK_SYMBOLS_AND_PUNCTUATION,
      ...HIRAGANA_AND_KATAKANA,
      ...HALFWIDTH_AND_FULLWIDTH_FORMS,
    ]),
  );
}

/**
 * 等宽字体（MapleMono）：
 * 数据字符全量保留，并纳入站点当前出现的中日韩字符，避免中文代码/终端文案缺字。
 */
export function collectMonoGlyphs(root = process.cwd()) {
  const contentCjk = Array.from(collectContentCharacters(root)).filter((character) => {
    const codePoint = character.codePointAt(0);
    return codePoint !== undefined && (isCjk(codePoint) || isKana(codePoint));
  });

  return toGlyphString(
    new Set([
      ...ASCII,
      ...LATIN_1,
      ...GENERAL_PUNCTUATION,
      ...CURRENCY_AND_SYMBOLS,
      ...LETTERLIKE_AND_NUMBER_FORMS,
      ...ARROWS,
      ...MATHEMATICAL_OPERATORS,
      ...TECHNICAL_SYMBOLS,
      ...BOX_AND_BLOCK_ELEMENTS,
      ...GEOMETRIC_SHAPES,
      ...MISCELLANEOUS_SYMBOLS,
      ...DINGBATS,
      ...CJK_SYMBOLS_AND_PUNCTUATION,
      ...HALFWIDTH_AND_FULLWIDTH_FORMS,
      ...HIRAGANA_AND_KATAKANA,
      ...contentCjk,
    ]),
  );
}

/**
 * UI 字体（Google Sans Flex）：
 * 拉丁字母、数字、符号与站点现有 UI 文案；中文交给 Noto Sans SC 的 unicode-range 切片。
 */
export function collectUiGlyphs(root = process.cwd()) {
  const contentNonCjk = Array.from(collectContentCharacters(root)).filter((character) => {
    const codePoint = character.codePointAt(0);
    return codePoint !== undefined && !isCjk(codePoint) && !isKana(codePoint);
  });

  return toGlyphString(
    new Set([
      ...ASCII,
      ...LATIN_1,
      ...GENERAL_PUNCTUATION,
      ...CURRENCY_AND_SYMBOLS,
      ...LETTERLIKE_AND_NUMBER_FORMS,
      ...ARROWS,
      ...MATHEMATICAL_OPERATORS,
      ...TECHNICAL_SYMBOLS,
      ...GEOMETRIC_SHAPES,
      ...MISCELLANEOUS_SYMBOLS,
      ...DINGBATS,
      ...CJK_SYMBOLS_AND_PUNCTUATION,
      ...HALFWIDTH_AND_FULLWIDTH_FORMS,
      ...contentNonCjk,
    ]),
  );
}

/**
 * 供 `nuxt.config.ts` 与字体生成脚本共享的唯一 glyph 来源。
 */
export function collectFontGlyphs(root = process.cwd()) {
  const display = collectDisplayGlyphs(root);
  const mono = collectMonoGlyphs(root);
  const ui = collectUiGlyphs(root);

  return {
    display,
    mono,
    ui,
    counts: {
      display: Array.from(display).length,
      mono: Array.from(mono).length,
      ui: Array.from(ui).length,
    },
  };
}
