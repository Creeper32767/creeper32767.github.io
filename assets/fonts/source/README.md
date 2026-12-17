# 字体源文件

这里存放 `pnpm fonts:generate` 使用的原始字体文件，避免依赖本机绝对路径。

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

如需使用其他源目录，可覆盖环境变量：

```bash
FONT_SOURCE_DIR=/path/to/fonts pnpm fonts:generate
```

## 说明

- 本目录只用于构建期生成，不会被 Nuxt 作为静态资源发布；站点实际加载的是 `public/fonts/` 下的 WOFF2 子集。
- 字体授权遵循各字体原始发布方的许可：源泉圆体（justfont）、Maple Mono（OFL-1.1）、Google Sans Flex（OFL-1.1）。
