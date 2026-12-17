export interface FontGlyphSet {
  /** 标题字体使用的 glyph 字符串。 */
  display: string;
  /** 等宽字体使用的 glyph 字符串。 */
  mono: string;
  /** UI 字体使用的 glyph 字符串。 */
  ui: string;
  counts: {
    display: number;
    mono: number;
    ui: number;
  };
}

export function collectContentCharacters(root?: string): Set<string>;
export function collectGb2312Characters(): Set<string>;
export function collectDisplayGlyphs(root?: string): string;
export function collectMonoGlyphs(root?: string): string;
export function collectUiGlyphs(root?: string): string;
export function collectFontGlyphs(root?: string): FontGlyphSet;
