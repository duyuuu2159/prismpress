> **Development has moved.** [Open the maintained project](https://github.com/duyuuu2159/duyu-offline/tree/main/apps/prismpress). This repository preserves the original versions and history.

# PrismPress

[简体中文](README.zh-CN.md) · [How the files work](docs/format.md) · [MIT](LICENSE)

**Turn a photograph into a two- or three-ink poster.** Inspect the actual black-on-white plates, not just a filtered preview. Take the separations to a print shop, or save a project and print it again from the command line.

![PrismPress showing the Pacifica print, two ink plates, halftone and paper controls](docs/studio.png)

**Language links.** Open `prismpress.html?lang=zh-CN` or append `?lang=en` to the editor URL to choose the initial UI language. Without a recognised value the usual default applies. The language switch stays available.

## Try it offline

Double-click [index.html](index.html) with the `src/` directory beside it. No install, server, account, remote fonts or network connection. Choose English or 简体中文 in the header. On a phone the inspector moves below the proof; tap **Inks**, **Separation**, **Halftone** or **Paper**.

1. Start with **Pacifica**, **Alpine** or **Orbital**, the three original illustrated studies. Or import, paste or drop a still PNG, JPEG or WebP. A photo inherits your print settings; selecting a sample loads that sample’s defaults.
2. Choose two or three inks and one of seven palettes. Open a swatch to set a hex color, density, screen angle and horizontal/vertical offset. **Color** responds to hue; **Tonal** distributes brightness. Positive ink balance favors plate 02.
3. Use **Dots**, **Lines** or **Grain** for binary separations. **Solid** leaves coverage continuous. Cell size sets the dot or line pitch in source pixels. Try 12 px at 300 PPI for roughly 25 lines per inch.
4. Toggle the original, select individual plates and zoom in to inspect edges. Drag to pan while enlarged. **Export** sets a print resolution from 72 to 1200 PPI without resampling.
5. Download a composite PNG, one grayscale PNG or the complete ZIP. **Project → Save project** writes a self-contained `.prismpress.json`; open it from the same menu or drop it onto the desk. Save before closing: there is no cloud storage or autosave.

**Privacy:** photos never leave the page. Projects and ZIP kits contain the full flattened source image. Share only the individual PNGs if you do not want to distribute the source.

## What the printer gets

![The two positive plates and the resulting Pacifica composite side by side](docs/separations.png)

- **Black means ink.** The PNG plates share the exact source dimensions, pixel origin and physical density. The proof combines them with simulated paper and pigment. Paper tint, texture and the desk’s registration marks never contaminate the print masks.
- **Shifts are real.** Misregistration and per-plate offsets are combined before export and clipped at the image boundary. For perfectly aligned originals set all shifts, including Misregistration, to zero. Print each plate at 100%, with no independent “fit to page” scaling.
- **Check a known print:** [Pacifica project](examples/Pacifica.prismpress.json) · [plate 01](examples/Pacifica-plate-01.png) · [plate 02](examples/Pacifica-plate-02.png). The 1800 × 2250 source at 300 PPI measures 152.4 × 190.5 mm. A separate [three-ink kit](examples/study.zip) demonstrates custom offsets, tonal separation, line screens and a 360 PPI manifest.

## Rebuild and audit

Node 20+ is needed only for tooling. No dependencies or package install for the engine, CLI, portable build or Node tests.

```sh
npm test
node tools/press.cjs examples/Pacifica.prismpress.json pacifica.zip
node tools/verify.cjs pacifica.zip
node tools/verify.cjs examples/study.zip
node tools/inline.cjs "$PWD/PrismPress.html"
```

The portable builder requires an **absolute new** HTML filename. In PowerShell use `node tools/inline.cjs (Join-Path $PWD 'PrismPress.html')`. It inlines the app, CSS, art and MIT notice, and generates a content policy limited to the embedded scripts. Both file-writing CLIs refuse to overwrite existing targets.

The verifier checks archive structure and CRCs, decodes every PNG and its physical density, regenerates each plate from the embedded project and recomposites the actual decoded masks. A mismatch returns a nonzero exit code. For Pacifica the expected decoded RGB CRC-32 is `875040CF`; the second study is `DBDC1B2A`. File compression can vary by runtime; the audit compares pixels. CRCs are integrity checks, not proof of authorship.

## Keyboard

| Keys | Action |
|---|---|
| Ctrl / ⌘ + Z, Shift + Ctrl / ⌘ + Z | Undo, redo |
| Ctrl / ⌘ + O, S, E | Open project, save project, export |
| 0, 1, 2, 3 | Composite or an active plate |
| Space | Hold for original when the desk has focus |
| + / −, F, Esc | Zoom, focus mode, leave focus or close dialog |
| ? | Studio guide |

## Browser QA

Optional: make `playwright-core` resolvable by Node, set `BROWSER_EXE` to a Chromium-family executable, and choose an absolute output directory. Only this integration check needs a driver. It opens the specified file with networking disabled, exercises both languages and phone/desktop layouts, downloads real files and checks their pixels.

```sh
export BROWSER_EXE="$(command -v chromium)"
export STUDIO_PATH="$PWD/index.html"  # or the new standalone HTML
export QA_OUT="$PWD/.qa/run"
node tests/browser.cjs
```

Use a dedicated QA directory: the test replaces its own known output filenames. See [CI](.github/workflows/ci.yml) for the test-only setup.

## Limits and contributing

- Requires a modern browser with Canvas 2D, file downloads, `createImageBitmap`, `CompressionStream` and `DecompressionStream`. Local HTML must open in a real browser, not a file previewer.
- Still images only, at most 32 MB, 12 million pixels and 8192 px on either axis. The flattened RGB source is stored without the original file metadata. Transparency becomes white. Projects are capped at 52 MB. Large exports use several full-size buffers; reduce the source on memory-constrained devices.
- This is an artistic overprint model, not ICC color management, automatic trapping or a calibrated RIP. The proof may differ from ink on a real substrate. Inspect a test print first. New sample captions can differ by platform font; saved projects preserve the actual raster.
- See [the format and module guide](docs/format.md) for implementation boundaries. For changes, run the Node suite and exercise the affected workflow in both the source and portable builds.

The app and original sample art are released under the [MIT License](LICENSE).
