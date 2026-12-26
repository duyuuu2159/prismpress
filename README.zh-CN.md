> **维护地址已变更。** [查看新版源码和文档](https://github.com/duyuuu2159/duyu-offline/blob/main/apps/prismpress/README.zh-CN.md) · 本仓库保留原有版本与提交记录。

# PrismPress · 离线版画工作室

[English](README.md) · [文件与渲染说明](docs/format.md) · [MIT 许可](LICENSE)

把照片做成双色或三色版画海报。除了合成效果，还可以查看、下载实际用于印刷的黑白色版。保存项目后，即使没有原图，也能在另一台电脑上重新打开或通过命令行制版。

![PrismPress 中文工作台，三色套印与线条网点](docs/studio-zh.png)

**指定启动语言。** 与印刷店核对单色版时，建议双方使用同一种界面语言。链接不含照片或油墨参数，跨设备复版需要项目文件。 在浏览器地址栏给文件名加 `?lang=zh-CN`（例如 `prismpress.html?lang=zh-CN`）或 `?lang=en`。不带参数时沿用原来的选择方式，打开后仍可切换。

## 直接开始

保留 `src/` 文件夹，双击 [index.html](index.html)。不需要安装、服务器、账号、在线字体或联网。顶部可切换中英文。手机上的「油墨 / 分色 / 网点 / 纸张」四个面板位于画面下方，切换时仍能看到作品。[手机界面截图](docs/mobile-zh.png)

1. 从「太平洋岸」「阿尔卑斯」「星轨」三幅原创样片开始，或导入、粘贴、拖入静态 PNG、JPEG、WebP。导入照片时沿用现有设置；选用样片时载入该样片的初始配色。
2. 选择双色或三色，再从七组配色中选一组。点击大色块可编辑十六进制色值、油墨浓度、网角及横纵位移。「色彩」按色相分色，「明度」按亮度分版；油墨平衡向右会加强 02 版。
3. 「圆点、线条、颗粒」输出二值色版，「连续调」保留灰度。网格间距使用原图像素，例如在 300 PPI 下设为 12 px，约合每英寸 25 线。
4. 切换原图、合成图或单色版，放大后拖动检查边缘。导出时可设置 72 至 1200 PPI，不改变原始像素数。
5. 下载合成 PNG、单色版 PNG 或完整 ZIP。「项目 → 保存项目」会下载自包含的 `.prismpress.json`。通过「打开项目」或拖入文件恢复作品。没有自动保存或云端副本，关闭前请先保存。

**关于隐私：** 所有图像处理均在本机完成。项目与 ZIP 中包含完整的扁平化原图；如果不打算分享原图，请只发送所需 PNG 文件。

## 如何交给印刷店

![太平洋岸：01 色版、02 色版与合成效果](docs/separations.png)

- **黑色代表着墨。** 每个灰度 PNG 都与原图保持相同像素尺寸、坐标原点和物理分辨率。纸色和纹理只影响合成图，工作台四角的对位标记不会印入画面。
- **偏移会写入色版。** 总位移为全局套印偏移与该版独立位移的和，超出画布的部分会被裁切。若要原位输出，请将全部偏移归零。各版都按 100% 打印，勿逐版选择「适应页面」。
- **可复印的样例：** [Pacifica 项目](examples/Pacifica.prismpress.json) · [01 版](examples/Pacifica-plate-01.png) · [02 版](examples/Pacifica-plate-02.png)。原图 1800 × 2250 像素，300 PPI 时为 152.4 × 190.5 毫米。另附一份[三色制版套件](examples/study.zip)，展示自定义位移、明度分色、线条网点及 360 PPI 的校验清单。

## 重新制版、核对导出与单文件构建

只在使用命令行工具时需要 Node 20+。引擎、测试、命令行和单文件构建均无需安装依赖。

```powershell
npm test
node tools/press.cjs examples/Pacifica.prismpress.json pacifica.zip
node tools/verify.cjs pacifica.zip
node tools/verify.cjs examples/study.zip
node tools/inline.cjs (Join-Path $PWD 'PrismPress.html')
```

在 Bash 中使用 `node tools/inline.cjs "$PWD/PrismPress.html"`。构建工具需要**绝对路径和不存在的新文件名**。生成的 HTML 包含全部代码、样片、样式和 MIT 声明，脚本策略仅放行内嵌代码。制版与单文件构建命令均拒绝覆盖现有文件。

校验命令检查 ZIP 目录、文件与 PNG 数据块的 CRC、每张 PNG 的尺寸及分辨率；随后从项目重算色版，并将实际导出的黑白版重新叠印，逐像素核对合成图。校验失败时返回非零退出码。Pacifica 解码后的 RGB CRC-32 应为 `875040CF`，三色样例为 `DBDC1B2A`。压缩后的文件字节可随运行环境变化；校验的是解码像素。CRC 只检测数据一致性，不证明作者身份。

## 快捷键

| 按键 | 操作 |
|---|---|
| Ctrl / ⌘ + Z，Shift + Ctrl / ⌘ + Z | 撤销、重做 |
| Ctrl / ⌘ + O、S、E | 打开项目、保存项目、导出 |
| 0、1、2、3 | 合成图或指定色版 |
| 空格 | 工作区获得焦点时，按住对比原图 |
| + / −、F、Esc | 缩放、专注模式、退出专注或关闭对话框 |
| ? | 使用指南 |

## 浏览器复验

可选的集成测试需要让 Node 能找到 `playwright-core`，并将 `BROWSER_EXE` 设为 Chromium 系浏览器可执行文件的绝对路径。以下示例假设该变量已设置：

```powershell
$env:STUDIO_PATH = Join-Path $PWD 'index.html'
$env:QA_OUT = Join-Path $PWD '.qa/run'
node tests/browser.cjs
```

也可以把 `STUDIO_PATH` 指向构建后的单文件。测试以断网方式打开指定页面，覆盖双语、电脑和手机尺寸、真实下载和逐像素核对。请使用独立的输出目录，因为测试会替换其中同名的测试文件。环境准备见 [CI 配置](.github/workflows/ci.yml)。

## 限制与贡献

- 浏览器需支持 Canvas 2D、文件下载、`createImageBitmap`、`CompressionStream` 和 `DecompressionStream`。请用浏览器打开本地 HTML，不要使用文件预览器。
- 仅支持静态图像，最多 32 MB、1200 万像素、单边 8192 像素。透明区域合成到白底，项目保存完整 RGB 像素，但不保留原文件元数据。项目上限 52 MB。大图导出需要多份全尺寸缓冲区，内存有限时请先缩小图像。
- 合成图模拟纸墨叠印，不包含 ICC 色彩管理、自动陷印或印刷机校准。正式印刷前请先打样。新生成样片上的小字可能随系统字体略有差异，已保存的项目则内嵌实际像素。
- 模块边界和文件格式见[技术说明](docs/format.md)。修改后请运行 Node 测试，并在源码版和独立版中验证受影响的流程。

软件和原创样片均采用 [MIT 许可](LICENSE)。
