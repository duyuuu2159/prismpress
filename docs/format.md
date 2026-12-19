# PrismPress v1 · print and file notes

[English guide](../README.md) · [中文指南](../README.zh-CN.md)

## The print path

1. **Input** — [media.js](../src/media.js) checks format, header dimensions and size before decode. The browser applies orientation and flattens alpha onto white. The engine receives row-major 8-bit RGB, origin top left. [art.js](../src/art.js) supplies three procedural drawings, a small set of custom title glyphs and seeded woodcut details; drawings enter the same RGB pipeline as photographs.
2. **Separation** — [press.js](../src/press.js) computes neutral density from the highest RGB channel in Color mode, or weighted luminance in Tonal mode. Curves distribute neutral values across a shadow key, a warm midtone and, optionally, a third accent. Color mode also assigns cool/warm residuals and sends yellow to the third plate when available. This is a creative split, not an optimization against measured ink spectra. Changing ink color changes the proof, not the coverage curves.
3. **Screening** — contrast, balance and per-ink density map coverage to 0–255. Dots are ranked by the area of a disk intersecting a unit square. Lines use a rotated distance field. Grain uses a repeatable coordinate hash. Solid keeps continuous values. Dots and lines use the specified source-pixel pitch and per-plate angle. Ink is then shifted as a whole and clipped, never wrapped.
4. **Registration** — for global setting `d` the added shifts are `(0, 0)`, `(d, -round(0.4d))`, and `(-round(0.6d), d)`. Per-plate offsets are added afterward; positive x moves right and positive y moves down. The manifest records the sums.
5. **Proof** — for one RGB component, paper value `p`, pigment values `c[i]` and coverage bytes `a[i]`, the texture-free component is `round(p × product(1 − a[i] × (255 − c[i]) / 65025))`. Texture adds deterministic paper shading and small local losses only to the composite. The mask is never recolored or textured.
6. **Display** — [raster.js](../src/raster.js) runs in a Blob worker with an in-page fallback. Dragging can use a reduced raster, followed by a full render. A new source invalidates cached separations. [studio.js](../src/studio.js) queues only the newest pending preview; exports always rerender the full input, independent of zoom. [controls.js](../src/controls.js) contains both translations.

## What is saved?

[pack.js](../src/pack.js) writes UTF-8 JSON, a restricted PNG profile and a stored ZIP. The application does not use local storage.

### Project

A `.prismpress.json` object has exactly these keys:

| Key | Meaning |
|---|---|
| `format`, `version` | `"PrismPress"`, integer `1` |
| `name` | Project title, 1–64 UTF-16 units, no control characters |
| `width`, `height` | Original oriented raster dimensions in pixels |
| `settings` | Full validated settings, including all three ink records even if only two are active |
| `source` | A `data:image/png;base64,` string containing the flattened RGB image |

Projects intentionally do not carry the original file, source path, embedded EXIF, history, active tab, zoom, language or network URLs. The image itself may be sensitive. Opening a project decodes its pixels; it does not run any drawing code from that project. Version and settings are strict; see `validate()` and `defaults()` in the engine.

### PNG

All PNGs contain `IHDR`, `pHYs`, one `IDAT` and `IEND`, in order. Depth 8, color type 2 for RGB or 0 for grayscale; non-interlaced, filter 0 for every row, zlib-wrapped DEFLATE. Both density fields equal `round(PPI / 0.0254)` pixels per metre. The intended physical size in mm is `pixels × 25.4 / PPI`. The rounded density stored by PNG can differ slightly.

A plate pixel stores `255 − coverage`. Black means maximum ink, white means no ink. Dots, lines and grain use 0/255 only; Solid can contain intermediate grays. Desk marks, UI labels and paper texture do not enter the plates.

### Press kit

```text
composite.png
plate-01.png
plate-02.png
plate-03.png             (three inks only)
project.prismpress.json
manifest.json
```

The ZIP uses method 0 with fixed ASCII names and no directory paths. The manifest records intended print dimensions, settings, ink colors, coverage percentages, net offsets and byte counts plus CRC-32 for every other entry. ZIP directory checksums also cover the manifest. The CLI verifier reads the entries without extracting them, checks headers and checksums, uses Node zlib to decode each production PNG, regenerates every plate and compares the decoded proof against a fresh composite of the exported plates.

```sh
node tools/verify.cjs examples/study.zip
```

Expected core fields: 321 × 253 at 360 PPI, three line screens, coverages **37.21%, 25.69%, 68.54%**, RGB pixel CRC-32 **DBDC1B2A**. This checks internal agreement with the implementation, not authenticity, color calibration or actual print quality.

## 中文速查

- 图片经方向校正后合成到白底，再由同一个 RGB 引擎处理。自带样片是程序绘制的原创图形，保存时直接嵌入栅格图，重开无需依赖样片代码或原文件。
- 项目只接受 v1 规定字段。所有像素、油墨和纸张参数均保留；路径、原文件元数据、撤销记录、当前预览与语言不保留。
- 网点先生成，随后独立移动各版。正向 x 向右、正向 y 向下，超出边缘时裁切，不循环回卷。清单中的 `offsetPX` 是套印偏移与手动位移相加后的总位移。
- PNG 使用 8 位 RGB 或灰度；灰度值为 255 减着墨量。纸色、纸纹只进入合成图。缩放不影响导出，调整 PPI 只影响物理尺寸。
- ZIP 校验不解压到磁盘。工具检查结构、校验和与物理尺寸，从项目重算色版，并用导出色版重新合成。上述三色样例的 RGB 像素 CRC-32 应为 `DBDC1B2A`。
