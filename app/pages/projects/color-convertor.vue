<script setup lang="ts">
import { Copy20Regular } from "@ntkrnl64/fluentui-vue-icons";
import { computed, onUnmounted, reactive, ref } from "vue";
import { toast } from "vue-sonner";

const { t } = useI18n();

interface ColorState {
  r: number;
  g: number;
  b: number;
  a: number;
  h: number;
  s: number;
  l: number;
}

interface ParsedColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

interface Variation {
  r: number;
  g: number;
  b: number;
  label: string;
}

interface OKLab {
  L: number;
  a: number;
  b: number;
}

interface OKLCH {
  l: number;
  c: number;
  h: number;
}

interface CMYK {
  c: number;
  m: number;
  y: number;
  k: number;
}

type SliderKey = "r" | "g" | "b" | "h" | "s" | "l" | "a";

interface SliderGroup {
  title: string;
  items: Array<{ key: SliderKey; label: string; max: number; suffix: string }>;
}

const sliderGroups: SliderGroup[] = [
  {
    title: "RGB 调节",
    items: [
      { key: "r", label: "R (红)", max: 255, suffix: "" },
      { key: "g", label: "G (绿)", max: 255, suffix: "" },
      { key: "b", label: "B (蓝)", max: 255, suffix: "" },
    ],
  },
  {
    title: "HSL 调节",
    items: [
      { key: "h", label: "H (色相)", max: 360, suffix: "°" },
      { key: "s", label: "S (饱和度)", max: 100, suffix: "%" },
      { key: "l", label: "L (亮度)", max: 100, suffix: "%" },
    ],
  },
  {
    title: "透明度 (Alpha)",
    items: [{ key: "a", label: "A", max: 100, suffix: "" }],
  },
];

const state = reactive<ColorState>({ r: 0, g: 120, b: 212, a: 1, h: 206, s: 100, l: 42 });
const pasteValue = ref("");
const pasteFeedback = ref("等待输入…");
const pasteStatus = ref("idle");
const gradientStart = ref("#0078d4");
const gradientEnd = ref("#00bcf2");
type GradientType = "linear" | "radial" | "conic";
const gradientType = ref<GradientType>("linear");
const gradientAngle = ref(90);
const sliderPopoverOpen = reactive<Record<SliderKey, boolean>>({
  r: false, g: false, b: false, h: false, s: false, l: false, a: false,
});
const sliderDraft = reactive<Record<SliderKey, string>>({
  r: "", g: "", b: "", h: "", s: "", l: "", a: "",
});

const contrastFg = ref("#ffffff");
const contrastBg = ref("#0078d4");

type ConversionType = "rgb" | "hsl";

interface PendingSlider {
  key: SliderKey;
  value: number;
}

let rafId: number | null = null;
let pendingConversion: ConversionType | null = null;
let pendingSlider: PendingSlider | null = null;

/**
 * High-frequency slider drags fire many `input` events per frame.
 * We only persist the latest value and run one conversion per rAF tick,
 * so re-renders are capped at display refresh rate instead of event rate.
 */
function flushConversion() {
  rafId = null;
  if (pendingSlider !== null) {
    const { key, value } = pendingSlider;
    pendingSlider = null;
    if (key === "a") state.a = value / 100;
    else state[key] = value;
  }
  const type = pendingConversion;
  pendingConversion = null;
  if (type === "rgb") updateFromRgb();
  else if (type === "hsl") updateFromHsl();
}

function scheduleConversion(type: ConversionType, slider?: PendingSlider) {
  if (slider) pendingSlider = slider;
  pendingConversion = type;
  if (rafId === null) {
    if (typeof requestAnimationFrame !== "undefined") {
      rafId = requestAnimationFrame(flushConversion);
    } else {
      flushConversion();
    }
  }
}

function cancelPendingConversion() {
  if (rafId !== null) {
    if (typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(rafId);
    rafId = null;
  }
  pendingConversion = null;
  pendingSlider = null;
}

let applyRafId: number | null = null;
let pendingApply: string | null = null;

/** Batch native color-picker drags (which fire input events per frame) the same way. */
function flushPendingApply() {
  applyRafId = null;
  const value = pendingApply;
  pendingApply = null;
  if (value !== null) applyColor(value);
}

function scheduleApplyColor(value: string) {
  pendingApply = value;
  if (applyRafId === null) {
    if (typeof requestAnimationFrame !== "undefined") {
      applyRafId = requestAnimationFrame(flushPendingApply);
    } else {
      flushPendingApply();
    }
  }
}

function cancelPendingApply() {
  if (applyRafId !== null) {
    if (typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(applyRafId);
    applyRafId = null;
  }
  pendingApply = null;
}

onUnmounted(() => {
  cancelPendingConversion();
  cancelPendingApply();
});

// Color space conversions
function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function clampChannel(value: number) {
  return Math.round(clamp(Number(value) || 0, 0, 255));
}

/** sRGB gamma-encoded channel (0–1) to linear light (0–1). Threshold 0.04045 per WCAG. */
function srgbToLinear(v: number): number {
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** Linear light (0–1) to sRGB gamma-encoded channel (0–1). */
function linearToSrgb(v: number): number {
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

function rgbToLinearSrgb(r: number, g: number, b: number) {
  return {
    r: srgbToLinear(r / 255),
    g: srgbToLinear(g / 255),
    b: srgbToLinear(b / 255),
  };
}

function linearSrgbToRgb(r: number, g: number, b: number) {
  return {
    r: Math.round(clamp(linearToSrgb(r), 0, 1) * 255),
    g: Math.round(clamp(linearToSrgb(g), 0, 1) * 255),
    b: Math.round(clamp(linearToSrgb(b), 0, 1) * 255),
  };
}

/** Linear sRGB to OKLab (Björn Ottosson 2020). */
function linearSrgbToOklab(r: number, g: number, b: number): OKLab {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
  };
}

/** OKLab to Linear sRGB. Output can fall outside [0, 1] (out of gamut). */
function oklabToLinearSrgb(L: number, a: number, b: number) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  };
}

function oklabToOklch({ L, a, b }: OKLab): OKLCH {
  const c = Math.sqrt(a * a + b * b);
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: L, c, h };
}

function oklchToOklab({ l, c, h }: OKLCH): OKLab {
  const hr = (h * Math.PI) / 180;
  return { L: l, a: c * Math.cos(hr), b: c * Math.sin(hr) };
}

function rgbToOklab(r: number, g: number, b: number): OKLab {
  const lin = rgbToLinearSrgb(r, g, b);
  return linearSrgbToOklab(lin.r, lin.g, lin.b);
}

function oklabToRgb({ L, a, b }: OKLab) {
  const lin = oklabToLinearSrgb(L, a, b);
  return linearSrgbToRgb(lin.r, lin.g, lin.b);
}

function oklchToRgb(lch: OKLCH) {
  return oklabToRgb(oklchToOklab(lch));
}

/** sRGB to CMYK. K is extracted first, then C/M/Y are renormalised against 1 - K. */
function rgbToCmyk(r: number, g: number, b: number): CMYK {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 1 };
  const d = 1 - k;
  return {
    c: (1 - rn - k) / d,
    m: (1 - gn - k) / d,
    y: (1 - bn - k) / d,
    k,
  };
}

function cmykToRgb({ c, m, y, k }: CMYK) {
  const cc = clamp(c, 0, 1);
  const mm = clamp(m, 0, 1);
  const yy = clamp(y, 0, 1);
  const kk = clamp(k, 0, 1);
  return {
    r: Math.round(255 * (1 - cc) * (1 - kk)),
    g: Math.round(255 * (1 - mm) * (1 - kk)),
    b: Math.round(255 * (1 - yy) * (1 - kk)),
  };
}

// WCAG contrast helpers
/** WCAG 2.x relative luminance for a non-transparent sRGB color. */
function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(
  fg: { r: number; g: number; b: number },
  bg: { r: number; g: number; b: number },
): number {
  const L1 = relativeLuminance(fg.r, fg.g, fg.b);
  const L2 = relativeLuminance(bg.r, bg.g, bg.b);
  const light = Math.max(L1, L2);
  const dark = Math.min(L1, L2);
  return (light + 0.05) / (dark + 0.05);
}

function wcagTextRating(ratio: number) {
  return {
    aaaNormal: ratio >= 7,
    aaNormal: ratio >= 4.5,
    aaaLarge: ratio >= 4.5,
    aaLarge: ratio >= 3,
    nonText: ratio >= 3,
    level: ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : "fail",
  };
}

// Derived color values
const hex = computed(() => rgbToHex(state.r, state.g, state.b));
const rgba = computed(() => `rgba(${state.r}, ${state.g}, ${state.b}, ${state.a})`);
const gradientCss = computed(() => {
  if (gradientType.value === "radial") {
    return `radial-gradient(circle, ${gradientStart.value}, ${gradientEnd.value})`;
  }
  if (gradientType.value === "conic") {
    return `conic-gradient(from ${gradientAngle.value}deg, ${gradientStart.value}, ${gradientEnd.value})`;
  }
  return `linear-gradient(${gradientAngle.value}deg, ${gradientStart.value}, ${gradientEnd.value})`;
});
const variations = computed<Variation[]>(() => [
  ...[0.75, 0.5, 0.25].map((factor) => ({
    r: Math.round(state.r + (255 - state.r) * factor),
    g: Math.round(state.g + (255 - state.g) * factor),
    b: Math.round(state.b + (255 - state.b) * factor),
    label: `Tint ${Math.round(factor * 100)}%`,
  })),
  { r: state.r, g: state.g, b: state.b, label: "Current" },
  ...[0.25, 0.5, 0.75].map((factor) => ({
    r: Math.round(state.r * (1 - factor)),
    g: Math.round(state.g * (1 - factor)),
    b: Math.round(state.b * (1 - factor)),
    label: `Shade ${Math.round(factor * 100)}%`,
  })),
]);

const linearSrgb = computed(() => rgbToLinearSrgb(state.r, state.g, state.b));
const oklab = computed(() => rgbToOklab(state.r, state.g, state.b));
const oklch = computed(() => oklabToOklch(oklab.value));
const cmyk = computed(() => rgbToCmyk(state.r, state.g, state.b));

const outputValues = computed(() => [
  { label: "HEX", key: "hex", value: hex.value.toUpperCase(), placeholder: "#RRGGBB" },
  { label: "RGB", key: "rgb", value: `rgb(${state.r}, ${state.g}, ${state.b})`, placeholder: "rgb(r, g, b)" },
  { label: "RGBA", key: "rgba", value: rgba.value, placeholder: "rgba(r, g, b, a)" },
  { label: "HSL", key: "hsl", value: `hsl(${state.h}, ${state.s}%, ${state.l}%)`, placeholder: "hsl(h, s%, l%)" },
  { label: "HSLA", key: "hsla", value: `hsla(${state.h}, ${state.s}%, ${state.l}%, ${state.a})`, placeholder: "hsla(h, s%, l%, a)" },
  {
    label: "CMYK",
    key: "cmyk",
    value: `cmyk(${(cmyk.value.c * 100).toFixed(1)}%, ${(cmyk.value.m * 100).toFixed(1)}%, ${(cmyk.value.y * 100).toFixed(1)}%, ${(cmyk.value.k * 100).toFixed(1)}%)`,
    placeholder: "cmyk(c%, m%, y%, k%)",
  },
  {
    label: "Linear sRGB",
    key: "linear",
    value: `color(srgb-linear ${linearSrgb.value.r.toFixed(3)} ${linearSrgb.value.g.toFixed(3)} ${linearSrgb.value.b.toFixed(3)})`,
    placeholder: "color(srgb-linear r g b)",
  },
  {
    label: "OKLab",
    key: "oklab",
    value: `oklab(${oklab.value.L.toFixed(3)} ${oklab.value.a.toFixed(3)} ${oklab.value.b.toFixed(3)})`,
    placeholder: "oklab(L a b)",
  },
  {
    label: "OKLCH",
    key: "oklch",
    value: `oklch(${(oklch.value.l * 100).toFixed(1)}% ${oklch.value.c.toFixed(3)} ${oklch.value.h.toFixed(1)})`,
    placeholder: "oklch(L% C H)",
  },
]);

const contrastResult = computed(() => {
  const fg = parseColor(contrastFg.value);
  const bg = parseColor(contrastBg.value);
  if (!fg || !bg) return null;
  const ratio = contrastRatio(fg, bg);
  return {
    ratio,
    ...wcagTextRating(ratio),
    fgCss: `rgb(${fg.r}, ${fg.g}, ${fg.b})`,
    bgCss: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
  };
});
const contrastFgPicker = computed(() => {
  const color = parseColor(contrastFg.value);
  return color ? rgbToHex(clampChannel(color.r), clampChannel(color.g), clampChannel(color.b)) : null;
});
const contrastBgPicker = computed(() => {
  const color = parseColor(contrastBg.value);
  return color ? rgbToHex(clampChannel(color.r), clampChannel(color.g), clampChannel(color.b)) : null;
});

// Conversion helpers
let canvasCtx: CanvasRenderingContext2D | null | undefined;

function getCanvasContext(): CanvasRenderingContext2D | null {
  if (canvasCtx === undefined) {
    canvasCtx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  }
  return canvasCtx;
}

function updateFromRgb() {
  const r = state.r / 255;
  const g = state.g / 255;
  const b = state.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  let hue = 0;
  let saturation = 0;

  if (max !== min) {
    const difference = max - min;
    saturation = lightness > 0.5 ? difference / (2 - max - min) : difference / (max + min);
    if (max === r) hue = (g - b) / difference + (g < b ? 6 : 0);
    else if (max === g) hue = (b - r) / difference + 2;
    else hue = (r - g) / difference + 4;
    hue /= 6;
  }
  state.h = Math.round(hue * 360);
  state.s = Math.round(saturation * 100);
  state.l = Math.round(lightness * 100);
}

function updateFromHsl() {
  const rgb = hslToRgb(state.h, state.s, state.l);
  state.r = rgb.r;
  state.g = rgb.g;
  state.b = rgb.b;
}

function hslToRgb(h: number, s: number, l: number): ParsedColor {
  const hue = (((h % 360) + 360) % 360) / 360;
  const saturation = clamp(s, 0, 100) / 100;
  const lightness = clamp(l, 0, 100) / 100;
  if (saturation === 0) {
    const value = Math.round(lightness * 255);
    return { r: value, g: value, b: value };
  }
  const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  const channel = (t: number) => {
    let value = t;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };
  return { r: Math.round(channel(hue + 1 / 3) * 255), g: Math.round(channel(hue) * 255), b: Math.round(channel(hue - 1 / 3) * 255) };
}

function rgbToHex(r: number, g: number, b: number) {
  const toHex = (channel: number) => channel.toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(value: string): ParsedColor | null {
  let normalized = value.trim().replace(/^#/, "");
  if (normalized.length === 3 || normalized.length === 4) normalized = normalized.split("").map((char) => char + char).join("");
  if (![6, 8].includes(normalized.length) || !/^[\da-f]+$/i.test(normalized)) return null;
  const result: ParsedColor = {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
  if (normalized.length === 8) result.a = Number((parseInt(normalized.slice(6, 8), 16) / 255).toFixed(3));
  return result;
}

function parseAlpha(token: string | undefined): number | undefined {
  if (token === undefined) return undefined;
  return token.endsWith("%") ? parseFloat(token) / 100 : parseFloat(token);
}

function parseColor(value: string): ParsedColor | null {
  const input = value.trim();
  const fromHex = hexToRgb(input);
  if (fromHex) return fromHex;

  const rgbMatch = input.match(/^rgba?\(\s*([-\d.]+%?)\s*,\s*([-\d.]+%?)\s*,\s*([-\d.]+%?)(?:\s*,\s*([-\d.]+%?)\s*)?\)$/i);
  if (rgbMatch) {
    const channels = rgbMatch.slice(1, 4).map((token) => token.endsWith("%") ? parseFloat(token) * 2.55 : parseFloat(token));
    if (channels.some(Number.isNaN)) return null;
    const alpha = parseAlpha(rgbMatch[4]);
    return { r: channels[0]!, g: channels[1]!, b: channels[2]!, ...(alpha === undefined ? {} : { a: alpha }) };
  }

  const hslMatch = input.match(/^hsla?\(\s*([-+\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%(?:\s*,\s*([-\d.]+%?)\s*)?\)$/i);
  if (hslMatch) {
    const result = hslToRgb(parseFloat(hslMatch[1]!), parseFloat(hslMatch[2]!), parseFloat(hslMatch[3]!));
    const alpha = parseAlpha(hslMatch[4]);
    if (alpha !== undefined) result.a = alpha;
    return result;
  }

  // cmyk(c, m, y, k) with either percentages or 0–1 decimals
  const cmykMatch = input.match(/^cmyk\(\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*\)$/i);
  if (cmykMatch) {
    const part = (token: string) => (token.endsWith("%") ? parseFloat(token) / 100 : parseFloat(token));
    const rgb = cmykToRgb({
      c: part(cmykMatch[1]!),
      m: part(cmykMatch[2]!),
      y: part(cmykMatch[3]!),
      k: part(cmykMatch[4]!),
    });
    return { ...rgb, a: 1 };
  }

  // color(srgb-linear r g b [/ a])
  const linearMatch = input.match(/^color\(\s*srgb-linear\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i);
  if (linearMatch) {
    const rgb = linearSrgbToRgb(parseFloat(linearMatch[1]!), parseFloat(linearMatch[2]!), parseFloat(linearMatch[3]!));
    const alpha = parseAlpha(linearMatch[4]);
    return { ...rgb, ...(alpha === undefined ? {} : { a: alpha }) };
  }

  // oklab(L a b [/ a]) where L may be 0–1 or a percentage
  const oklabMatch = input.match(/^oklab\(\s*([\d.]+)(%?)\s+([-+]?[\d.]+)\s+([-+]?[\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/i);
  if (oklabMatch) {
    const L = parseFloat(oklabMatch[1]!) / (oklabMatch[2] === "%" ? 100 : 1);
    const lab: OKLab = { L, a: parseFloat(oklabMatch[3]!), b: parseFloat(oklabMatch[4]!) };
    const rgb = oklabToRgb(lab);
    const alpha = parseAlpha(oklabMatch[5]);
    return { ...rgb, ...(alpha === undefined ? {} : { a: alpha }) };
  }

  // oklch(L% C H [deg] [/ a]) where L may be 0–1 or a percentage
  const oklchMatch = input.match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/i);
  if (oklchMatch) {
    const l = parseFloat(oklchMatch[1]!) / (oklchMatch[2] === "%" ? 100 : 1);
    const lch: OKLCH = { l, c: parseFloat(oklchMatch[3]!), h: parseFloat(oklchMatch[4]!) };
    const rgb = oklchToRgb(lch);
    const alpha = parseAlpha(oklchMatch[5]);
    return { ...rgb, ...(alpha === undefined ? {} : { a: alpha }) };
  }

  const context = getCanvasContext();
  if (context) {
    context.fillStyle = "#000";
    context.fillStyle = input;
    const computedColor = context.fillStyle;
    if (computedColor !== "#000000" || /^(black|#?0{3,6})$/i.test(input)) return hexToRgb(computedColor);
  }
  return null;
}

function applyColor(value: string) {
  cancelPendingApply();
  const parsed = parseColor(value);
  if (!parsed) return false;
  state.r = clampChannel(parsed.r);
  state.g = clampChannel(parsed.g);
  state.b = clampChannel(parsed.b);
  if (parsed.a !== undefined) state.a = clamp(parsed.a, 0, 1);
  cancelPendingConversion();
  updateFromRgb();
  return true;
}

function applyPaste() {
  if (!pasteValue.value.trim()) {
    toast.error("请输入或粘贴颜色值");
    return;
  }
  const applied = applyColor(pasteValue.value);
  if (applied) toast.success("已应用此颜色");
  else toast.error("无法解析该颜色");
}

function setPasteFeedback(message: string, status: string) {
  pasteFeedback.value = message;
  pasteStatus.value = status;
}

async function copyValue(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success("已复制到剪贴板");
  } catch {
    toast.error("复制失败，请检查浏览器权限");
  }
}

function selectVariation(variation: Variation) {
  cancelPendingApply();
  state.r = variation.r;
  state.g = variation.g;
  state.b = variation.b;
  cancelPendingConversion();
  updateFromRgb();
}

function handleSliderUpdate(key: SliderKey, values: number[] | undefined) {
  const value = values?.[0];
  if (value === undefined) return;
  scheduleConversion(key === "h" || key === "s" || key === "l" ? "hsl" : "rgb", { key, value });
}

function getSliderValue(item: { key: SliderKey }) {
  return item.key === "a" ? state.a * 100 : state[item.key];
}

function getSliderDisplay(item: { key: SliderKey }) {
  return item.key === "a" ? state.a.toFixed(2) : state[item.key];
}

function getEditableSliderValue(item: { key: SliderKey }) {
  return item.key === "a" ? state.a.toFixed(2) : String(state[item.key]);
}

function openSliderEditor(item: { key: SliderKey }) {
  sliderDraft[item.key] = getEditableSliderValue(item);
  sliderPopoverOpen[item.key] = true;
}

function applyExactSliderValue(item: { key: SliderKey; max: number }) {
  const parsed = Number(sliderDraft[item.key]);
  if (!Number.isFinite(parsed)) return;

  if (item.key === "a") {
    const value = clamp(parsed, 0, 1);
    handleSliderUpdate(item.key, [value * 100]);
  } else {
    const value = clamp(Math.round(parsed), 0, item.max);
    handleSliderUpdate(item.key, [value]);
  }
  sliderPopoverOpen[item.key] = false;
}

function handleColorInput(value: string | number) {
  scheduleApplyColor(String(value));
}

function handleOutputChange(event: Event) {
  applyColor((event.target as HTMLInputElement).value);
}

function handlePasteInput() {
  if (pasteStatus.value !== "idle") setPasteFeedback("输入待应用…", "idle");
}

function clearPaste() {
  pasteValue.value = "";
  setPasteFeedback("输入已清空", "idle");
}
</script>

<template>
  <div class="mx-auto grid w-[calc(100%-2rem)] max-w-6xl grid-rows-[auto_1fr] gap-8">
    <header class="page-header">
      <p class="page-eyebrow">{{ t("pageHeaders.colorConverter.eyebrow") }}</p>
      <h1 class="page-title">{{ t("pageHeaders.colorConverter.title") }}</h1>
      <p class="page-description">{{ t("pageHeaders.colorConverter.description") }}</p>
    </header>

    <main class="grid items-start gap-5 md:grid-cols-2">
      <section class="overflow-hidden rounded-2xl border border-border bg-background/70 shadow-sm">
        <div class="relative h-48" :style="{ backgroundColor: rgba }">
          <div class="absolute inset-x-4 top-4 flex items-center justify-between gap-3">
            <Badge variant="secondary"
              class="bg-background/85 px-3 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur">
              颜色预览
            </Badge>
            <Badge variant="secondary"
              class="bg-background/85 px-3 py-1 font-mono-data text-xs font-semibold text-foreground shadow-sm backdrop-blur">
              {{ hex.toUpperCase() }}
            </Badge>
          </div>
        </div>
        <div class="grid grid-cols-2 border-t border-border justify-items-center p-5 text-sm"
          :style="{ backgroundColor: rgba }">
          <span class="text-white drop-shadow">White Text</span>
          <span class="text-black">Black Text</span>
        </div>
      </section>

      <section class="grid gap-4 rounded-2xl border border-border bg-background/70 p-6 shadow-sm">
        <div>
          <h2 class="text-lg font-semibold">视觉调色</h2>
          <p class="mt-1 text-sm text-muted">直接选取颜色，实时更新预览与所有色彩数值。</p>
        </div>
        <label
          class="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-xl border border-border bg-background/50 p-4 transition-colors hover:bg-background">
          <Input :model-value="hex" type="color" aria-label="选择当前颜色"
            class="h-14 w-20 cursor-pointer rounded-lg border border-border bg-background p-1"
            @update:model-value="handleColorInput" />
          <span class="min-w-0">
            <span class="block text-sm font-medium text-foreground">选择主颜色</span>
            <span class="mt-1 block truncate font-mono-data text-sm text-muted">{{ hex.toUpperCase() }}</span>
          </span>
        </label>
      </section>

      <section class="grid gap-5 rounded-2xl border border-border bg-background/70 p-6 shadow-sm">
        <div>
          <h2 class="text-lg font-semibold">颜色调整</h2>
          <p class="mt-1 text-sm text-muted">拖动滑块微调，或点击数值输入精确值。</p>
        </div>
        <div v-for="group in sliderGroups" :key="group.title"
          class="grid gap-3 rounded-xl border border-border bg-background/40 p-4">
          <h3 class="text-sm font-semibold">{{ group.title }}</h3>
          <div v-for="item in group.items" :key="item.key"
            class="grid grid-cols-[6.5rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
            <span :id="`slider-label-${item.key}`" class="text-muted">{{ item.label }}</span>
            <Slider :model-value="[getSliderValue(item)]" :max="item.max" :step="1"
              :aria-labelledby="`slider-label-${item.key}`"
              @update:model-value="handleSliderUpdate(item.key, $event)" />
            <Popover :open="sliderPopoverOpen[item.key]" @update:open="sliderPopoverOpen[item.key] = $event">
              <PopoverTrigger as-child>
                <button type="button"
                  class="justify-self-end rounded-md px-1.5 py-1 text-right font-mono-data text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:border-paw-pink focus-visible:ring-paw-pink/20"
                  :aria-label="`调整 ${item.label}，当前值 ${getSliderDisplay(item)}${item.suffix}`"
                  @click="openSliderEditor(item)">
                  {{ getSliderDisplay(item) }}{{ item.suffix }}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" class="w-44 p-3">
                <label class="grid gap-2 text-sm">
                  <span class="font-medium">调整 {{ item.label }}</span>
                  <div class="grid grid-cols-[1fr_auto] items-center gap-2">
                    <Input v-model="sliderDraft[item.key]" type="number" :min="0" :max="item.key === 'a' ? 1 : item.max"
                      :step="item.key === 'a' ? '0.01' : '1'" :aria-label="`调整 ${item.label}`"
                      @keydown.enter.prevent="applyExactSliderValue(item)" />
                    <span v-if="item.suffix" class="text-muted">{{ item.suffix }}</span>
                  </div>
                </label>
                <Button type="button" size="sm" class="mt-3 w-full" @click="applyExactSliderValue(item)">应用</Button>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </section>

      <section class="grid gap-4 rounded-2xl border border-border bg-background/70 p-6 shadow-sm">
        <div>
          <h2 class="text-lg font-semibold">色调变化</h2>
          <p class="mt-1 text-sm text-muted">选择色块应用到当前颜色，或复制对应 HEX 值。</p>
        </div>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div v-for="variation in variations" :key="variation.label" v-memo="[variation.r, variation.g, variation.b]"
            class="group relative overflow-hidden rounded-xl border border-border shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
            <button type="button" class="flex h-24 w-full flex-col justify-between p-3 text-left text-xs"
              :class="relativeLuminance(variation.r, variation.g, variation.b) > 0.45 ? 'text-black' : 'text-white'"
              :style="{ backgroundColor: `rgb(${variation.r}, ${variation.g}, ${variation.b})` }"
              :aria-label="`应用 ${variation.label} ${rgbToHex(variation.r, variation.g, variation.b).toUpperCase()}`"
              @click="selectVariation(variation)">
              <span class="font-medium drop-shadow">{{ variation.label }}</span>
              <span class="font-mono-data drop-shadow">{{ rgbToHex(variation.r, variation.g, variation.b).toUpperCase()
                }}</span>
            </button>
            <Button variant="ghost" size="icon-xs"
              class="absolute right-1 bottom-1 rounded bg-black/35 text-white transition-colors hover:bg-black/55"
              :aria-label="`复制 ${rgbToHex(variation.r, variation.g, variation.b).toUpperCase()}`" type="button"
              @click="copyValue(rgbToHex(variation.r, variation.g, variation.b).toUpperCase())">
              <Copy20Regular class="size-3.5" />
            </Button>
          </div>
        </div>
      </section>

      <section class="grid gap-4 rounded-2xl border border-border bg-background/70 p-6 shadow-sm">
        <div>
          <h2 class="text-lg font-semibold">颜色代码</h2>
          <p class="mt-1 text-sm text-muted">查看、编辑或复制当前颜色的不同格式。</p>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div v-for="output in outputValues" :key="output.key" v-memo="[output.value]"
            class="grid gap-2 rounded-xl border border-border bg-background/40 p-3">
            <label :for="`color-output-${output.key}`" class="text-xs font-semibold uppercase tracking-wide text-muted">
              {{ output.label }}
            </label>
            <InputGroup>
              <InputGroupInput :id="`color-output-${output.key}`" :value="output.value"
                :placeholder="output.placeholder" class="min-w-0 font-mono-data text-sm" @change="handleOutputChange"
                @keydown.ctrl.enter.prevent="handleOutputChange" @keydown.meta.enter.prevent="handleOutputChange" />
              <InputGroupAddon align="inline-end">
                <InputGroupButton variant="outline" @click="copyValue(output.value)">复制</InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
        </div>
        <div class="grid gap-3 rounded-xl border border-border bg-background/40 p-4">
          <h3 class="text-base font-semibold">应用自定义颜色</h3>
          <p class="text-sm leading-6 text-muted">
            粘贴 HEX、RGB、HSL、CMYK、OKLab、OKLCH 或 CSS 颜色代码，然后应用到预览和颜色调整。
          </p>
          <Input v-model="pasteValue" type="text" class="w-full" aria-label="粘贴颜色代码"
            placeholder="#0078d4 / rgb(0,120,212) / cmyk(100%,44%,0%,17%) / oklch(50% 0.144 240)"
            @input="handlePasteInput" @keydown.enter.prevent="applyPaste" />
          <div class="flex flex-wrap items-center gap-2">
            <Button type="button" @click="applyPaste">应用颜色</Button>
            <Button variant="outline" type="button" @click="clearPaste">清空</Button>
            <span class="text-sm text-muted sm:ml-auto">{{ pasteFeedback }}</span>
          </div>
        </div>
      </section>

      <section class="grid gap-5 rounded-2xl border border-border bg-background/70 p-6 shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold">WCAG 对比度</h2>
            <p class="mt-1 text-sm text-muted">检查前景文字与背景之间的可读性。</p>
          </div>
          <Badge variant="outline" class="border-border bg-background/60 px-3 py-1 text-xs font-medium">
            WCAG 2.x
          </Badge>
        </div>

        <div
          class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3">
          <div class="flex items-center gap-3">
            <span class="size-10 rounded-lg border border-border shadow-sm" :style="{ backgroundColor: hex }" />
            <div>
              <p class="text-xs text-muted">当前颜色</p>
              <p class="font-mono-data text-sm font-semibold">{{ hex.toUpperCase() }}</p>
            </div>
          </div>
          <div class="flex gap-2">
            <Button variant="outline" size="sm" type="button" @click="contrastFg = hex.toUpperCase()">
              设为前景
            </Button>
            <Button variant="outline" size="sm" type="button" @click="contrastBg = hex.toUpperCase()">
              设为背景
            </Button>
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div class="grid gap-3 rounded-xl border border-border p-4">
            <div class="flex items-center justify-between">
              <p class="text-sm font-semibold">前景色</p>
              <span class="size-5 rounded border border-border"
                :style="{ backgroundColor: contrastFgPicker ?? 'transparent' }" />
            </div>
            <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
              <Input :model-value="contrastFgPicker ?? '#ffffff'" type="color" :disabled="!contrastFgPicker"
                aria-label="选择前景色"
                class="h-9 w-12 cursor-pointer rounded border border-input disabled:cursor-not-allowed"
                @update:model-value="contrastFg = String($event)" />
              <Input v-model="contrastFg" type="text" aria-label="前景色 CSS 颜色值" class="font-mono-data"
                placeholder="#ffffff / oklch(...) / cmyk(...)" />
            </div>
          </div>
          <div class="grid gap-3 rounded-xl border border-border p-4">
            <div class="flex items-center justify-between">
              <p class="text-sm font-semibold">背景色</p>
              <span class="size-5 rounded border border-border"
                :style="{ backgroundColor: contrastBgPicker ?? 'transparent' }" />
            </div>
            <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
              <Input :model-value="contrastBgPicker ?? '#000000'" type="color" :disabled="!contrastBgPicker"
                aria-label="选择背景色"
                class="h-9 w-12 cursor-pointer rounded border border-input disabled:cursor-not-allowed"
                @update:model-value="contrastBg = String($event)" />
              <Input v-model="contrastBg" type="text" aria-label="背景色 CSS 颜色值" class="font-mono-data"
                placeholder="#000000 / oklch(...) / cmyk(...)" />
            </div>
          </div>
        </div>

        <template v-if="contrastResult">
          <div
            class="grid gap-4 rounded-xl border border-border bg-background/40 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div class="rounded-lg border border-border px-4 py-5 text-center"
              :style="{ backgroundColor: contrastResult.bgCss, color: contrastResult.fgCss }">
              <p class="text-3xl font-bold">Aa</p>
              <p class="mt-1 text-sm">正常文字预览</p>
            </div>
            <div class="text-center sm:min-w-36 sm:text-right">
              <p class="text-xs font-medium uppercase tracking-wide text-muted">对比度</p>
              <p class="mt-1 font-mono-data text-3xl font-bold tabular-nums">
                {{ contrastResult.ratio.toFixed(2) }}<span class="text-base font-medium text-muted"> : 1</span>
              </p>
              <Badge variant="secondary" class="mt-2 px-3 py-1 text-sm font-semibold"
                :class="contrastResult.level === 'fail' ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success'">
                {{ contrastResult.level === "fail" ? "未达 AA" : `${contrastResult.level} 通过` }}
              </Badge>
            </div>
          </div>

          <div class="grid gap-2 sm:grid-cols-2">
            <div v-for="check in [
              { label: '正常文本 AA', threshold: '≥ 4.5:1', passed: contrastResult.aaNormal },
              { label: '大号文本 AA', threshold: '≥ 3:1', passed: contrastResult.aaLarge },
              { label: '正常文本 AAA', threshold: '≥ 7:1', passed: contrastResult.aaaNormal },
              { label: '大号文本 AAA', threshold: '≥ 4.5:1', passed: contrastResult.aaaLarge },
            ]" :key="check.label"
              class="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5 text-sm">
              <div>
                <p class="font-medium">{{ check.label }}</p>
                <p class="text-xs text-muted">{{ check.threshold }}</p>
              </div>
              <Badge variant="secondary" class="px-2.5 py-1 text-xs font-semibold"
                :class="check.passed ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'">
                {{ check.passed ? "通过" : "未通过" }}
              </Badge>
            </div>
          </div>
          <p class="text-xs text-muted">对比度按不透明颜色计算，忽略 Alpha 通道。</p>
        </template>
        <div v-else class="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          role="status">
          无法解析颜色，请检查前景色和背景色输入格式。
        </div>
      </section>

      <section class="grid gap-5 rounded-2xl border border-border bg-background/70 p-6 shadow-sm md:col-span-2">
        <div>
          <h2 class="text-lg font-semibold">CSS 渐变生成器</h2>
          <p class="mt-1 text-sm text-muted">组合颜色与方向，生成可直接使用的 CSS 渐变。</p>
        </div>
        <div class="h-32 rounded-xl border border-border shadow-inner" :style="{ background: gradientCss }" />
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="grid gap-2 rounded-xl border border-border bg-background/40 p-4 text-sm">
            <span class="font-medium">渐变类型</span>
            <Select v-model="gradientType">
              <SelectTrigger aria-label="渐变类型" class="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="linear">线性渐变</SelectItem>
                <SelectItem value="radial">径向渐变</SelectItem>
                <SelectItem value="conic">圆锥渐变</SelectItem>
              </SelectContent>
            </Select>
          </label>
          <div
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/40 p-4">
            <div class="flex items-center gap-3">
              <span class="size-9 shrink-0 rounded-lg border border-border shadow-sm"
                :style="{ backgroundColor: hex }" />
              <div>
                <p class="text-xs text-muted">当前颜色</p>
                <p class="font-mono-data text-sm font-semibold">{{ hex.toUpperCase() }}</p>
              </div>
            </div>
            <div class="flex gap-2">
              <Button variant="outline" size="sm" type="button" @click="gradientStart = hex">
                作为起始
              </Button>
              <Button variant="outline" size="sm" type="button" @click="gradientEnd = hex">
                作为结束
              </Button>
            </div>
          </div>
          <div class="grid gap-3 rounded-xl border border-border p-4">
            <div class="flex items-center justify-between">
              <label for="gradient-start" class="text-sm font-semibold">起始色</label>
              <span class="size-5 rounded border border-border" :style="{ backgroundColor: gradientStart }" />
            </div>
            <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
              <Input id="gradient-start" v-model="gradientStart" type="color" aria-label="渐变起始色"
                class="h-9 w-12 cursor-pointer rounded border border-input" />
              <p class="font-mono-data text-sm font-semibold">{{ gradientStart.toUpperCase() }}</p>
            </div>
          </div>
          <div class="grid gap-3 rounded-xl border border-border p-4">
            <div class="flex items-center justify-between">
              <label for="gradient-end" class="text-sm font-semibold">结束色</label>
              <span class="size-5 rounded border border-border" :style="{ backgroundColor: gradientEnd }" />
            </div>
            <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
              <Input id="gradient-end" v-model="gradientEnd" type="color" aria-label="渐变结束色"
                class="h-9 w-12 cursor-pointer rounded border border-input" />
              <p class="font-mono-data text-sm font-semibold">{{ gradientEnd.toUpperCase() }}</p>
            </div>
          </div>
          <div v-if="gradientType !== 'radial'"
            class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl border border-border bg-background/40 p-4 sm:col-span-2">
            <div class="grid gap-2">
              <span class="text-sm font-medium">渐变角度</span>
              <Slider :model-value="[gradientAngle]" :max="360" :step="1" aria-label="渐变角度"
                @update:model-value="gradientAngle = $event?.[0] ?? gradientAngle" />
            </div>
            <span class="min-w-14 rounded-lg bg-background px-3 py-2 text-right font-mono-data text-sm font-semibold">
              {{ gradientAngle }}°
            </span>
          </div>
        </div>
        <div class="grid gap-2 rounded-xl border border-border bg-background/40 p-3">
          <span class="text-xs font-semibold uppercase tracking-wide text-muted">生成的 CSS</span>
          <InputGroup>
            <InputGroupInput :value="gradientCss" readonly class="min-w-0 font-mono-data" />
            <InputGroupAddon align="inline-end">
              <InputGroupButton variant="outline" @click="copyValue(gradientCss)">复制</InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </div>
      </section>
    </main>
  </div>
</template>