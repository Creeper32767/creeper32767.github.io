# 字体源文件

位置：`app/assets/fonts/source/`

这里存放 `pnpm fonts:generate` 使用的原始字体文件，避免依赖本机绝对路径。源文件不会被 Nuxt 作为静态资源发布，只有 `public/fonts/` 下的 WOFF2 子集会被站点加载。

## 文件

| 文件 | 用途 |
| :--- | :--- |
| `GenSenRounded2-B.ttc` | 源泉圆体 Bold（face 0，生成 `GenSenRounded-B.woff2`） |
| `GenSenRounded2-H.ttc` | 源泉圆体 Heavy（face 0，生成 `GenSenRounded-H.woff2`） |
| `MapleMono-NF-CN-Regular.ttf` | Maple Mono NF CN Regular（生成 `MapleMono-Regular.woff2`） |
| `MapleMono-NF-CN-Bold.ttf` | Maple Mono NF CN Bold（生成 `MapleMono-Bold.woff2`） |
| `GoogleSansFlex[ROND,opsz,slnt,wdth,wght].ttf` | Google Sans Flex 可变字体（实例化 ROND=75 后生成 `GoogleSansFlex.woff2`） |

## 生成运行时字体

```bash
pnpm fonts:generate
```

脚本会扫描 `app`、`content`、`i18n`、`meta` 中的字符，并结合 GB2312 常用字、假名与标点生成子集，输出到 `public/fonts/`。

`pnpm dev`、`pnpm build`、`pnpm generate` 会自动执行：

```bash
node scripts/generate-fonts.mjs --if-stale
```

`--if-stale` 会比较源字体修改时间、glyph 哈希和产物状态；没有变化时直接跳过，避免每次启动都重新子集化。缓存清单写入 `node_modules/.cache/fonts-manifest.json`，不纳入版本控制。

如需使用其他源目录，可覆盖环境变量：

```bash
FONT_SOURCE_DIR=/path/to/fonts pnpm fonts:generate
```

## WOFF2 是否入库

不需要。`public/fonts/*.woff2` 已加入 `.gitignore`，由以下流程自动生成：

- 本地：`pnpm dev` / `pnpm build` / `pnpm generate` 会先执行 `fonts:generate --if-stale`，首次生成，之后无变化时跳过。
- 生产：GitHub Pages workflow 会执行 `pnpm install` 与 `pnpm generate`，再上传 `.output/public`，字体在 CI 中生成。
- 如需强制重建：`pnpm fonts:generate`。

## 说明

- 本目录只用于构建期生成，不会被 Nuxt 作为静态资源发布；站点实际加载的是 `public/fonts/` 下的 WOFF2 子集。
- 字体授权请遵循各字体原始发布方的许可：源泉圆体（justfont）、Maple Mono（OFL-1.1）、Google Sans Flex（OFL-1.1）。
