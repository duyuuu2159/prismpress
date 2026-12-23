/* Bilingual labels, hand-drawn interface symbols and range controls. */
const PrismUI = (() => {
  'use strict';
  const labels = {
    workspace: ['Print preview', '印刷预览'], inspector: ['Print controls', '印刷设置'],
    title: ['PrismPress — Print studio', 'PrismPress — 版画工作室'],
    undo: ['Undo · Ctrl/⌘ Z', '撤销 · Ctrl/⌘ Z'], redo: ['Redo · Ctrl/⌘ Shift Z', '重做 · Ctrl/⌘ Shift Z'],
    language: ['切换至中文', 'Switch to English'], project: ['Project', '项目'], export: ['Export', '导出'],
    open: ['Open project', '打开项目'], save: ['Save project', '保存项目'], rename: ['Rename project', '重命名项目'],
    name: ['Project name', '项目名称'], reset: ['Reset print settings', '重置印刷设置'], resetInk: ['Reset', '重置'],
    guide: ['Studio guide', '使用指南'], import: ['Import image', '导入图片'], samples: ['Samples', '样片'],
    original: ['Original', '原图'], compare: ['Toggle original · hold Space to peek', '对比原图 · 按住空格快速查看'],
    zoomIn: ['Zoom in', '放大'], zoomOut: ['Zoom out', '缩小'], fit: ['Fit', '适应'],
    preparing: ['Preparing print…', '正在制版…'], loading: ['Reading file…', '正在读取文件…'],
    preview: ['Plate preview', '分版预览'], composite: ['Composite', '合成'], focus: ['Focus mode · F', '专注模式 · F'],
    drop: ['Drop a photo or project', '拖入照片或项目文件'], resolution: ['Print size & resolution', '印刷尺寸与分辨率'],
    palette: ['Ink palette', '油墨配色'], count: ['Ink count', '油墨数量'], two: ['2 inks', '双色'], three: ['3 inks', '三色'],
    inks: ['Inks', '油墨'], ink: ['Ink color', '油墨颜色'], hex: ['Hex color', '十六进制色值'],
    plate: ['Plate', '色版'], edit: ['Edit plate', '编辑色版'], custom: ['Custom mix', '自定义配色'],
    palette0: ['Pacific blue', '太平洋蓝'], palette1: ['Candy shop', '糖果铺'], palette2: ['Tangerine grove', '柑橘园'],
    palette3: ['Night swim', '夜泳'], palette4: ['Copperplate', '铜版'], palette5: ['Rosewood', '玫瑰木'],
    palette6: ['Graphite', '石墨'], separation: ['Separation', '分色'], color: ['Color', '色彩'], tone: ['Tonal', '明度'],
    contrast: ['Contrast', '对比度'], balance: ['Ink balance', '油墨平衡'], halftone: ['Halftone', '网点'],
    dots: ['Dots', '圆点'], lines: ['Lines', '线条'], grain: ['Grain', '颗粒'], solid: ['Solid', '连续调'],
    size: ['Cell size', '网格间距'], drift: ['Misregistration', '套印偏移'], paper: ['Paper', '纸张'],
    ivory: ['Ivory', '象牙白'], white: ['Pure white', '纯白'], fog: ['Fog', '雾灰'], blossom: ['Blossom', '樱粉'],
    mint: ['Mint', '薄荷绿'], kraft: ['Kraft', '牛皮纸'], texture: ['Texture', '纸张纹理'],
    density: ['Ink density', '油墨浓度'], angle: ['Screen angle', '网角'], x: ['Horizontal shift', '水平位移'],
    y: ['Vertical shift', '垂直位移'], offset: ['Total shift incl. misregistration', '叠加套印偏移后的总位移'],
    apply: ['Apply', '应用'], cancel: ['Cancel', '取消'], close: ['Close', '关闭'],
    sampleHint: ['Original artwork · 1800 × 2250 px. Each starts with a fresh ink palette.', '原创插画 · 1800 × 2250 像素。切换样片将载入预设配色。'],
    sample0: ['Pacifica', '太平洋岸'], sample1: ['Alpine', '阿尔卑斯'], sample2: ['Orbital', '星轨'],
    replaceTitle: ['Replace unsaved work?', '替换未保存的作品？'],
    replaceHint: ['Opening another source clears undo history. To keep this project, cancel and choose Project → Save project first.', '更换素材会清空撤销记录。若要保留当前作品，请先取消，然后点击「项目 → 保存项目」。'],
    replace: ['Replace', '替换'], format: ['Export format', '导出格式'], kit: ['Press kit', '制版套件'],
    download: ['Download', '下载'], originalSize: ['Original pixels', '原始像素'], coverage: ['coverage', '着墨率'],
    proofHint: ['RGB proof with overprinted inks, paper tint and texture. Changing PPI sets physical size without resampling.', 'RGB 合成图包含油墨叠印、纸色和纹理。修改 PPI 只改变印刷尺寸，不改变像素数。'],
    monoHint: ['Positive grayscale plate. Black means ink. Shifts are baked in; paper is excluded. Print all plates at 100%.', '正向灰度色版，黑色代表着墨。保留版面偏移，不含纸张效果。各版请按 100% 比例打印。'],
    zipHint: ['Includes the composite, all black-on-white plates, an audit manifest and an editable project with your full source image.', '包含合成图、全部黑白分色版、校验清单，以及内嵌完整原图的可编辑项目。'],
    invalidPPI: ['Enter a whole number from 72 to 1200.', '请输入 72 至 1200 的整数。'],
    invalidName: ['Enter a project name.', '请输入项目名称。'], invalidColor: ['Use a six-digit hex value.', '请输入六位十六进制色值。'],
    resetDone: ['Print settings restored', '已恢复印刷设置'], sent: ['Download requested', '已发起下载'],
    opened: ['Project opened', '已打开项目'], imported: ['Image imported', '已导入图片'],
    image: ['Choose a valid static PNG, JPEG or WebP.', '请使用有效的静态 PNG、JPEG 或 WebP 图片。'],
    imageSize: ['Choose a photo up to 32 MB.', '图片大小不能超过 32 MB。'],
    dimensions: ['Image limit: 12 MP and 8192 px per side.', '图片限制：共 1200 万像素，单边不超过 8192 像素。'],
    animation: ['Animated images are not supported.', '暂不支持动图。'],
    projectError: ['Cannot read this PrismPress v1 project. Your current print is unchanged.', '无法读取此 PrismPress v1 项目。当前作品保持不变。'],
    projectSize: ['Project exceeds the 52 MB limit.', '项目超出 52 MB 限制。'],
    renderError: ['Rendering failed. Try a smaller source or a newer browser.', '渲染失败，请尝试较小的图片或更新浏览器。'],
    noCodec: ['Your browser needs CompressionStream and DecompressionStream support. Try a current browser.', '浏览器需支持 CompressionStream 和 DecompressionStream，请使用新版浏览器。'],
    guide1: ['Start with an image', '从图片开始'],
    text1: ['Drop or paste a still PNG, JPEG or WebP, up to 32 MB, 12 MP and 8192 px per side. Transparent pixels are flattened on white. Images stay on this device.', '拖入、粘贴或导入静态 PNG、JPEG、WebP；最多 32 MB、1200 万像素，单边不超过 8192 像素。透明区域合成到白底。所有处理均在本机完成。'],
    guide2: ['Cut your plates', '创建分色版'],
    text2: ['Color separates cool and warm hues; Tonal splits brightness instead. Move Ink balance right for more of plate 02. Click a swatch to set its color, strength, angle and position.', '「色彩」按冷暖色分版，「明度」按亮度分版。向右调节油墨平衡以增强 02 版。点击色块即可调整颜色、浓度、网角与位置。'],
    guide3: ['Set the screen', '选择网点'],
    text3: ['Dots, lines and grain create binary masks. Solid preserves continuous tone. Cell size is the dot or line pitch in source pixels. Misregistration moves plates 02 and 03; shifted ink clips at the edge.', '圆点、线条和颗粒生成二值色版，连续调保留灰度。网格间距以原图像素为单位。套印偏移会移动 02 和 03 版，超出边缘的油墨将被裁切。'],
    guide4: ['Proof, save and print', '预览、保存与印刷'],
    text4: ['Zoom in and drag to check detail. The settled preview uses every source pixel. Save a project before closing; it includes your image. Proofs approximate ink on paper, not a color-managed press simulation.', '放大后可拖动查看细节。静止后的预览以原始像素渲染。关闭前请保存项目，文件内嵌完整图片。合成图为纸墨模拟效果，不是经过色彩管理的印刷打样。'],
    keys: ['Shortcuts', '快捷键'],
    keyText: ['Space: original · 0–3: plates · + / −: zoom · F: focus · Ctrl/⌘ Z: undo · Ctrl/⌘ Shift Z: redo · Ctrl/⌘ S: save · Ctrl/⌘ O: open · Ctrl/⌘ E: export', '空格：原图 · 0–3：色版 · + / −：缩放 · F：专注 · Ctrl/⌘ Z：撤销 · Ctrl/⌘ Shift Z：重做 · Ctrl/⌘ S：保存 · Ctrl/⌘ O：打开 · Ctrl/⌘ E：导出']
  };
  const paths = {
    undo: 'M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2',
    redo: 'm15 5 6 6-6 6m5-6H10a6 6 0 0 0-6 6v2',
    language: 'M2 5h12M8 2v3m4 0c-1 5-4 9-9 12M5 9c1 3 3 5 6 7m1 5 5-13 5 13m-8-4h6',
    down: 'm6 9 6 6 6-6', folder: 'M3 6q0-2 2-2h5l2 3h7q2 0 2 2v9q0 2-2 2H5q-2 0-2-2Z',
    save: 'M4 4h12l4 4v12H4ZM8 4v6h8V4M8 20v-6h8v6',
    pencil: 'M4 16 16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1ZM14 6l4 4',
    reset: 'M3 5v6h6M4 10a8 8 0 1 1 1 7',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.2',
    download: 'M12 3v11m-5-5 5 5 5-5M4 14v5q0 1 1 1h14q1 0 1-1v-5',
    image: 'M20 12v7q0 1-1 1H5q-1 0-1-1V5q0-1 1-1h7M4 17l5-5 5 5 3-3 3 3M9 8h.2M18 2v7m-3.5-3.5h7',
    grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
    compare: 'M12 2v20m-4-3H4q-1 0-1-1V6q0-1 1-1h4m8 0h4q1 0 1 1v12q0 1-1 1h-4',
    minus: 'M5 12h14', plus: 'M5 12h14M12 5v14',
    layers: 'm12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
    expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6', close: 'M5 5l14 14M19 5 5 19',
    sliders: 'M3 7h4m5 0h9M3 17h10m5 0h3M7 7a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0M13 17a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0',
    check: 'M4 13l5 5L20 6'
  };
  const linkedLocale = new URLSearchParams(location.search).get('lang')?.toLowerCase();
  const linkedLanguage = /^zh(?:-[a-z]{2,8})*$/i.test(linkedLocale || '') ? 'zh'
    : linkedLocale === 'en' ? 'en' : null;
  let lang = /^zh(?:-|$)/i.test(linkedLanguage ?? navigator.language) ? 1 : 0;
  const t = id => labels[id][lang];
  const icon = id => '<svg aria-hidden="true" class="symbol ' + id + '" viewBox="0 0 24 24"><path d="' + paths[id] + '"/></svg>';
  const $ = id => document.getElementById(id);
  const all = q => Array.from(document.querySelectorAll(q));

  function translate() {
    document.documentElement.lang = lang ? 'zh-CN' : 'en';
    document.title = t('title');
    $('language').querySelector('span').textContent = lang ? 'EN' : '中文';
    for (const el of all('[data-t]')) el.textContent = t(el.dataset.t);
    for (const el of all('[data-icon]')) {
      if (!el.querySelector('svg')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
    }
    for (const el of all('[data-tip]')) el.title = t(el.dataset.tip);
    for (const el of all('[data-label], [data-tip]')) el.setAttribute('aria-label', t(el.dataset.label || el.dataset.tip));
    $('guideBody').innerHTML = ['1', '2', '3', '4', ''].map(i => '<h3>' + t(i ? 'guide' + i : 'keys') +
      '</h3><p>' + t(i ? 'text' + i : 'keyText') + '</p>').join('');
  }

  const ranges = {
    contrast: [-100, 100, '%'], balance: [-100, 100, '%'], size: [4, 36, 'px'], drift: [0, 20, 'px'],
    texture: [0, 100, '%'], density: [0, 150, '%'], angle: [-90, 90, '°'], x: [-40, 40, 'px'], y: [-40, 40, 'px']
  };

  function slider(key, value) {
    const [min, max] = ranges[key];
    const control = $(key);
    control.value = value; $(key + 'Num').value = value;
    control.style.setProperty('--amount', 100 * (value - min) / (max - min) + '%');
    control.setAttribute('aria-valuetext', value + ' ' + ranges[key][2]);
  }

  function init(engine, update) {
    for (const dialog of all('dialog:not(#progress)')) {
      dialog.insertAdjacentHTML('afterbegin', '<button type="button" class="icon closeDialog" data-close data-tip="close" data-icon="close"></button>');
    }
    for (const key of Object.keys(engine.papers)) $('stock').add(new Option(key, key));
    for (const option of $('stock').options) option.dataset.t = option.value;
    $('screens').innerHTML = engine.screens.map(id => '<button data-screen="' + id +
      '"><i class="' + id + '"></i><span data-t="' + id + '"></span></button>').join('');
    for (const row of all('[data-slider]')) {
      const key = row.dataset.slider;
      const [min, max, unit] = ranges[key];
      const attrs = ' min="' + min + '" max="' + max + '" step="1" data-label="' + key + '"';
      row.innerHTML = '<div class="row"><label for="' + key + '" data-t="' + key +
        '"></label><span class="field"><input type="number" id="' + key + 'Num" ' + attrs +
        '><span>' + unit + '</span></span></div><input type="range" id="' + key + '"' + attrs + '>';
      const range = $(key), number = $(key + 'Num');
      range.oninput = () => {
        slider(key, Number(range.value));
        update(key, Number(range.value), true);
      };
      range.onchange = () => update(key, Number(range.value), false);
      number.onchange = () => {
        const v = number.value === '' ? Number(range.value) : Math.max(min, Math.min(max, Math.round(Number(number.value))));
        slider(key, v); update(key, v, false);
      };
      number.onkeydown = e => { if (e.key === 'Enter') number.blur(); };
    }
    translate();
  }
  return { t, icon, $, all, slider, init, toggle() { lang = 1 - lang; translate(); } };
})();
