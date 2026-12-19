/* PrismPress studio. All state is local to this tab. */
(() => {
  'use strict';

  const engine = createPress();
  const media = createMedia(engine);
  const pack = createPack(engine);
  const render = startRaster();
  const { $, all, icon, t, slider } = PrismUI;

  let doc, settings, name;
  let undo = [], redo = [], last, saved;
  let view = 'composite', seeOriginal = false, holding = false, activeInk = 0;
  let fileKind = 'composite', reloading = false;
  let painting = false, scheduled = null, revision = 0, ticket = 0;
  let replaceAction, noticeTimer, zoom = 1, pan = { x: 0, y: 0 }, drag = null;

  const snapshot = () => JSON.stringify({ settings, name });
  const changed = () => saved !== snapshot();
  const pad = i => '0' + (i + 1);
  const formatSize = () => doc.width + ' × ' + doc.height + ' px';
  const available = () => !reloading && !$('progress').open;
  const pressed = (el, yes) => el.setAttribute('aria-pressed', String(yes));
  const activeView = () => seeOriginal || holding ? 'source' : view;
  const swatches = colors => colors.map(color => '<i style="background:' + color + '"></i>').join('');
  const paletteIndex = () => engine.palettes.findIndex(p =>
    p.slice(0, settings.count).every((c, i) => settings.inks[i].color === c));

  function notice(message) {
    clearTimeout(noticeTimer);
    $('notice').textContent = message;
    $('notice').hidden = false;
    noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 3600);
  }

  function menu(open) {
    $('menu').hidden = !open;
    $('project').setAttribute('aria-expanded', String(open));
  }

  function modal(id) {
    menu(false);
    $('notice').hidden = true;
    $(id).showModal();
  }

  function beginProgress(label) {
    $('progressTitle').textContent = t(label);
    $('progress').querySelector('progress').removeAttribute('value');
    modal('progress');
  }

  function failCodecs() {
    if (typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined') return false;
    notice(t('noCodec'));
    return true;
  }

  function updateHistory() {
    $('undo').disabled = !undo.length;
    $('redo').disabled = !redo.length;
  }

  function commit() {
    const current = snapshot();
    if (last === current) return;
    undo.push(last);
    if (undo.length > 64) undo.shift();
    redo = []; last = current;
    updateHistory();
  }

  function restore(serialized) {
    ({ name, settings } = JSON.parse(serialized));
    last = serialized;
    if (typeof view === 'number' && view >= settings.count) view = 'composite';
    seeOriginal = false;
    sync(); paint();
  }

  function history(from, to) {
    if (!from.length || !available()) return;
    to.push(last);
    restore(from.pop());
  }

  // At most one preview runs and one waits. An old result never replaces a
  // newer source, and every drag ends with a native-resolution proof.
  async function paint(fast = false) {
    if (!doc) return;
    scheduled = { action: 'preview', settings: structuredClone(settings), fast,
      plate: activeView(), revision, ticket: ++ticket };
    if (painting) return;
    painting = true;
    document.body.dataset.rendering = '';
    while (scheduled) {
      const job = scheduled;
      scheduled = null;
      try {
        const result = await render(job);
        if (job.revision !== revision || (job.ticket !== ticket && (!job.fast || job.plate !== activeView()))) continue;
        const canvas = $('proof');
        canvas.width = result.width; canvas.height = result.height;
        canvas.getContext('2d', { alpha: false, willReadFrequently: true }).putImageData(new ImageData(result.rgba, result.width, result.height), 0, 0);
        canvas.dataset.view = String(job.plate);
        canvas.dataset.ticket = job.ticket;
        $('coverage').textContent = result.coverage === null ? '' : result.coverage + '% ' + t('coverage');
        $('sheet').hidden = false;
        fitSheet();
      } catch {
        notice(t('renderError'));
      }
    }
    painting = false;
    delete document.body.dataset.rendering;
  }

  function setView(next) {
    view = next; holding = false; seeOriginal = false;
    syncView(); paint();
  }

  function syncView() {
    const current = activeView();
    pressed($('all'), current === 'composite');
    pressed($('compare'), current === 'source');
    for (const button of all('.plate')) {
      const i = Number(button.dataset.plate);
      button.hidden = i >= settings.count;
      button.querySelector('i').style.background = settings.inks[i].color;
      const title = t('plate') + ' ' + pad(i);
      button.title = title; button.setAttribute('aria-label', title);
      pressed(button, current === i);
    }
    $('proof').setAttribute('aria-label', name + ' · ' +
      (typeof current === 'number' ? t('plate') + ' ' + pad(current) : t(current === 'source' ? 'original' : 'composite')));
  }

  function fitSheet() {
    if (!doc) return;
    const viewport = $('viewport');
    const box = viewport.getBoundingClientRect();
    const padding = box.height < 380 ? 36 : 50;
    const fit = Math.max(1 / Math.max(doc.width, doc.height),
      Math.min((box.width - padding) / doc.width, (box.height - padding) / doc.height));
    const width = Math.max(1, Math.round(doc.width * fit * zoom));
    const height = Math.max(1, Math.round(doc.height * fit * zoom));
    const maxX = Math.max(0, (width - box.width) / 2);
    const maxY = Math.max(0, (height - box.height) / 2);
    pan.x = Math.round(Math.max(-maxX, Math.min(maxX, pan.x)));
    pan.y = Math.round(Math.max(-maxY, Math.min(maxY, pan.y)));
    Object.assign($('sheet').style, {
      width: width + 'px', height: height + 'px',
      transform: 'translate(' + pan.x + 'px, ' + pan.y + 'px)'
    });
    $('fit').textContent = zoom === 1 ? t('fit') : Math.round(fit * zoom * 100) + '%';
    $('minus').disabled = zoom <= 1;
    $('plus').disabled = zoom >= 12;
    viewport.classList.toggle('zoomed', zoom > 1);
    $('proof').style.imageRendering = fit * zoom >= 1.5 ? 'pixelated' : 'auto';
  }

  function zoomTo(value) {
    const next = Math.max(1, Math.min(12, value));
    pan = { x: pan.x * next / zoom, y: pan.y * next / zoom };
    zoom = next;
    fitSheet();
  }

  function updateInks() {
    const palette = paletteIndex();
    $('paletteName').textContent = t(palette < 0 ? 'custom' : 'palette' + palette);
    $('paletteBtn').querySelector('.chips').innerHTML = swatches(settings.inks.slice(0, settings.count).map(k => k.color));
    $('inkCards').classList.toggle('three', settings.count === 3);
    const cards = all('#inkCards button');
    for (const [i, card] of cards.entries()) {
      const { color } = settings.inks[i];
      card.hidden = i >= settings.count;
      card.style.background = color;
      const [r, g, b] = engine.rgb(color).map(c => c / 255).map(c =>
        c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
      card.style.color = (r * 0.2126 + g * 0.7152 + b * 0.0722) > 0.19 ? '#101010' : '#FFFFFF';
      card.innerHTML = '<span class="row">' + t('plate') + ' ' + pad(i) + icon('sliders') + '</span><b>' + color + '</b>';
      card.title = t('edit') + ' ' + pad(i);
    }
  }

  function sync() {
    updateHistory(); updateInks(); syncView();
    $('titleName').textContent = name;
    $('pixels').textContent = formatSize().toUpperCase();
    $('dpi').textContent = settings.ppi + ' PPI';
    $('separation').value = settings.separation;
    $('stock').value = settings.paper;
    $('paperSelect').querySelector('i').style.background = engine.papers[settings.paper];
    for (const key of ['contrast', 'balance', 'size', 'drift', 'texture']) slider(key, settings[key]);
    const off = !['dots', 'lines'].includes(settings.screen);
    for (const key of ['size', 'angle']) {
      $(key).disabled = $(key + 'Num').disabled = off;
      $(key).closest('[data-slider]').classList.toggle('off', off);
    }
    for (const button of all('[data-count]')) pressed(button, Number(button.dataset.count) === settings.count);
    for (const button of all('[data-screen]')) pressed(button, button.dataset.screen === settings.screen);
    fitSheet();
  }

  function reprocess() {
    commit(); seeOriginal = false;
    sync(); paint();
  }

  function sliderChange(key, value, fast) {
    const single = Object.hasOwn(settings.inks[0], key);
    if (single) {
      settings.inks[activeInk][key] = value;
      showOffset();
    } else {
      settings[key] = value;
      if (!fast) commit();
    }
    if (seeOriginal) { seeOriginal = false; syncView(); }
    paint(fast);
  }

  function showOffset() {
    const offset = engine.shift(settings.inks[activeInk], activeInk, settings.drift);
    $('netOffset').textContent = t('offset') + ': ' + offset.x + ', ' + offset.y + ' px';
  }

  function inkColor(hex) {
    $('picker').style.background = hex;
    $('color').value = hex;
    $('hex').value = hex;
    $('hex').setCustomValidity('');
  }

  function syncInk() {
    const ink = settings.inks[activeInk];
    $('inkTitle').textContent = t('plate') + ' ' + pad(activeInk);
    for (const key of ['density', 'angle', 'x', 'y']) slider(key, ink[key]);
    inkColor(ink.color); showOffset();
  }

  function editColor() {
    const value = $('hex').value.trim().toUpperCase().replace(/^#/, '');
    if (!/^[0-9A-F]{6}$/.test(value)) {
      $('hex').setCustomValidity(t('invalidColor')); $('hex').reportValidity();
      return false;
    }
    const color = '#' + value;
    if (settings.inks[activeInk].color !== color) {
      settings.inks[activeInk].color = color;
      updateInks(); paint();
    }
    inkColor(color); return true;
  }

  function choosePalette() {
    const list = $('paletteList');
    list.replaceChildren();
    for (const [i, colors] of engine.palettes.entries()) {
      const button = document.createElement('button');
      button.innerHTML = '<span class="chips">' + swatches(colors.slice(0, settings.count)) + '</span>' + t('palette' + i) +
        (i === paletteIndex() ? icon('check') : '');
      button.onclick = () => {
        settings.inks.forEach((k, j) => { k.color = colors[j]; });
        $('paletteDialog').close(); reprocess();
      };
      list.append(button);
    }
    modal('paletteDialog');
  }

  async function loadDocument(data, isSaved) {
    ++revision;
    scheduled = null;
    ({ settings, name } = data);
    doc = { width: data.width, height: data.height, pixels: data.pixels };
    undo = []; redo = [];
    last = snapshot(); saved = isSaved ? last : null;
    seeOriginal = holding = false;
    view = 'composite'; fileKind = 'composite';
    $('sheet').hidden = true;
    zoomTo(1); sync();
    const loaded = render({ action: 'load', image: doc });
    await loaded;
    paint();
  }

  async function loadSample(i) {
    const art = PrismArt.draw(i);
    const defaults = engine.defaults();
    if (i === 2) defaults.count = 3;
    return loadDocument({ ...media.readCanvas(art), name: PrismArt.titles[i], settings: defaults }, true);
  }

  function withReplacement(operation) {
    if (!available()) return;
    if (changed()) {
      replaceAction = operation;
      modal('replaceDialog');
    } else operation();
  }

  function chooseSample() {
    const list = $('sampleChoices');
    list.replaceChildren();
    PrismArt.titles.forEach((title, i) => {
      const button = document.createElement('button');
      const art = PrismArt.draw(i, 320);
      const original = media.readCanvas(art);
      const small = engine.defaults();
      if (i === 2) small.count = 3;
      const layers = engine.separate(original.pixels, art.width, art.height, small, art.width / 1800);
      const proof = engine.composite(layers, art.width, art.height, small);
      const ctx = art.getContext('2d'), frame = ctx.createImageData(art.width, art.height);
      for (let j = 0, k = 0; j < proof.length;) {
        frame.data[k++] = proof[j++]; frame.data[k++] = proof[j++]; frame.data[k++] = proof[j++]; frame.data[k++] = 255;
      }
      ctx.putImageData(frame, 0, 0);
      button.append(art, t('sample' + i));
      button.onclick = () => { $('sampleDialog').close(); withReplacement(() => loadSample(i)); };
      list.append(button);
    });
    modal('sampleDialog');
  }

  async function loadFile(file, project) {
    if (!available() || !file || (project && failCodecs())) return;
    reloading = true;
    beginProgress('loading');
    try {
      let source;
      if (project) {
        engine.check(file.size <= engine.LIMIT.project, 'projectSize');
        source = await pack.openProject(new Uint8Array(await file.arrayBuffer()));
      } else {
        const short = file.name.replace(/\.[^.]*$/, '').replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 64);
        source = { ...(await media.readPhoto(file)), name: short || 'Print', settings: structuredClone(settings) };
      }
      await loadDocument(source, project);
      notice(t(project ? 'opened' : 'imported'));
    } catch (error) {
      const known = ['dimensions', 'imageSize', 'animation', 'projectSize'];
      notice(t(known.includes(error.message) ? error.message : project ? 'projectError' : 'image'));
    } finally {
      $('progress').close(); reloading = false;
    }
  }

  function fileInput(id, project) {
    const input = $(id);
    input.onchange = () => {
      const file = input.files[0]; input.value = '';
      if (file) withReplacement(() => loadFile(file, project));
    };
  }

  function updateSize() {
    const ppi = Number($('ppi').value);
    $('printPX').textContent = formatSize();
    const valid = $('ppi').validity.valid;
    $('printMM').textContent = valid ?
      engine.mm(doc.width, ppi) + ' × ' + engine.mm(doc.height, ppi) + ' mm' : t('invalidPPI');
    $('download').disabled = !valid;
  }

  function chooseKind(kind) {
    fileKind = kind;
    const buttons = all('#fileTypes button');
    buttons.forEach(b => pressed(b, b.dataset.kind === String(kind)));
    $('formatHint').textContent = t(kind === 'kit' ? 'zipHint' : kind === 'composite' ? 'proofHint' : 'monoHint');
    $('download').querySelector('span').textContent = t('download') + (kind === 'kit' ? ' ZIP' : ' PNG');
  }

  function exportDialog() {
    if (!available() || failCodecs()) return;
    $('ppi').value = settings.ppi; updateSize();
    const types = $('fileTypes');
    types.replaceChildren();
    for (const kind of ['composite', ...Array.from({ length: settings.count }, (_, i) => i), 'kit']) {
      const button = document.createElement('button');
      const label = typeof kind === 'number' ? '<s style="background:' + settings.inks[kind].color + '"></s>' +
        t('plate') + ' ' + pad(kind) : icon(kind === 'kit' ? 'folder' : 'layers') + t(kind);
      button.innerHTML = label + '<span>' + (kind === 'kit' ? 'ZIP' : 'PNG') + '</span>';
      button.dataset.kind = kind;
      button.onclick = () => chooseKind(kind);
      types.append(button);
    }
    chooseKind(view);
    modal('exportDialog');
  }

  async function download(kind) {
    if (!available() || failCodecs()) return;
    beginProgress('preparing');
    try {
      const result = await render({ action: 'output', name, settings: structuredClone(settings), kind },
        value => { $('progress').querySelector('progress').value = value; });
      const url = URL.createObjectURL(new Blob([result.bytes], { type: result.type }));
      const a = document.createElement('a');
      a.href = url; a.download = result.name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      if (kind === 'project' || kind === 'kit') saved = snapshot();
      notice(t('sent') + ' · ' + result.name);
    } catch {
      notice(t('renderError'));
    } finally { $('progress').close(); }
  }
  function bindDesk() {
    $('minus').onclick = () => zoomTo(zoom / 1.5);
    $('plus').onclick = () => zoomTo(zoom * 1.5);
    $('fit').onclick = () => zoomTo(1);
    $('focus').onclick = () => {
      const on = document.body.classList.toggle('focus');
      pressed($('focus'), on); fitSheet();
    };
    const viewport = $('viewport');
    new ResizeObserver(fitSheet).observe(viewport);
    viewport.onpointerdown = e => {
      if (zoom <= 1 || e.button !== 0) return;
      drag = { x: e.clientX - pan.x, y: e.clientY - pan.y, id: e.pointerId };
      viewport.setPointerCapture(e.pointerId);
    };
    viewport.onpointermove = e => {
      if (e.pointerId !== drag?.id) return;
      pan = { x: e.clientX - drag.x, y: e.clientY - drag.y };
      fitSheet();
    };
    viewport.onlostpointercapture = () => { drag = null; };
    viewport.ondblclick = () => zoomTo(zoom > 1 ? 1 : 2);
    $('all').onclick = () => setView('composite');
    $('compare').onclick = () => { seeOriginal = !seeOriginal; syncView(); paint(); };
    for (const button of all('.plate')) button.onclick = () => setView(Number(button.dataset.plate));
    $('import').onclick = () => $('imageFile').click();
    $('samples').onclick = chooseSample;
    $('dimensions').onclick = exportDialog;
    $('replace').onclick = () => { $('replaceDialog').close(); replaceAction(); };
    fileInput('imageFile', false); fileInput('projectFile', true);

    document.ondragover = e => {
      e.preventDefault();
      if (!document.querySelector('dialog[open]')) $('dropHint').hidden = false;
    };
    document.ondragleave = e => { if (!e.relatedTarget) $('dropHint').hidden = true; };
    document.ondrop = e => {
      e.preventDefault(); $('dropHint').hidden = true;
      if (document.querySelector('dialog[open]')) return;
      const file = e.dataTransfer.files[0];
      if (file) withReplacement(() => loadFile(file, file.name.toLowerCase().endsWith('.json')));
    };
    document.onpaste = e => {
      if (document.querySelector('dialog[open]')) return;
      const file = e.clipboardData.files[0];
      if (file) { e.preventDefault(); withReplacement(() => loadFile(file, false)); }
    };
  }

  function bindInspector() {
    for (const button of all('[data-section]')) {
      button.onclick = () => {
        for (const other of all('[data-section]')) {
          const on = other === button;
          pressed(other, on); $(other.dataset.section).classList.toggle('active', on);
        }
        $('controls').scrollTop = 0;
      };
    }
    for (const button of all('[data-count]')) {
      button.onclick = () => {
        settings.count = Number(button.dataset.count);
        if (typeof view === 'number' && view >= settings.count) view = 'composite';
        reprocess();
      };
    }
    for (const button of all('[data-screen]')) {
      button.onclick = () => { settings.screen = button.dataset.screen; reprocess(); };
    }
    $('paletteBtn').onclick = choosePalette;
    $('stock').onchange = () => { settings.paper = $('stock').value; reprocess(); };
    $('separation').onchange = () => { settings.separation = $('separation').value; reprocess(); };
    for (let i = 0; i < 3; i++) {
      const card = document.createElement('button');
      card.onclick = () => {
        activeInk = i;
        if (activeView() !== 'composite') setView('composite');
        syncInk();
        $('inkDialog').returnValue = '';
        modal('inkDialog');
      };
      $('inkCards').append(card);
    }
    $('restoreInk').onclick = () => {
      settings.inks[activeInk] = engine.defaults().inks[activeInk];
      syncInk(); sync(); paint();
    };
    $('hex').oninput = () => $('hex').setCustomValidity('');
    $('hex').onkeydown = e => { if (e.key === 'Enter') editColor(); };
    $('hex').onchange = editColor;
    $('color').oninput = () => {
      const value = $('color').value.toUpperCase();
      settings.inks[activeInk].color = value;
      inkColor(value); updateInks(); paint(true);
    };
    $('color').onchange = () => paint();
    $('doneInk').onclick = () => { if (editColor()) $('inkDialog').close('apply'); };
    $('cancelInk').onclick = () => $('inkDialog').close();
    $('inkDialog').onclose = () => {
      if ($('inkDialog').returnValue === 'apply') reprocess();
      else restore(last);
    };
  }

  function bindToolbar() {
    $('undo').onclick = () => history(undo, redo);
    $('redo').onclick = () => history(redo, undo);
    $('language').onclick = () => { PrismUI.toggle(); sync(); paint(); };
    $('project').onclick = () => menu($('menu').hidden);
    $('menu').onclick = () => menu(false);
    document.addEventListener('click', e => { if (!e.target.closest('.menuAnchor')) menu(false); });
    document.addEventListener('focusin', e => { if (!e.target.closest('.menuAnchor')) menu(false); });
    $('open').onclick = () => $('projectFile').click();
    $('save').onclick = () => download('project');
    $('export').onclick = exportDialog;
    $('ppi').oninput = updateSize;
    $('download').onclick = () => {
      if (!$('ppi').reportValidity()) return;
      settings.ppi = Number($('ppi').value); commit(); sync();
      $('exportDialog').close(); download(fileKind);
    };
    $('titleBtn').onclick = $('rename').onclick = () => {
      $('name').value = name; $('name').setCustomValidity('');
      modal('renameDialog'); $('name').select();
    };
    $('name').oninput = () => $('name').setCustomValidity('');
    $('renameForm').onsubmit = e => {
      const value = $('name').value.trim();
      if (!value) { e.preventDefault(); $('name').setCustomValidity(t('invalidName')); $('name').reportValidity(); return; }
      name = value; commit(); sync();
    };
    $('reset').onclick = () => { settings = engine.defaults(); view = 'composite'; reprocess(); notice(t('resetDone')); };
    $('guide').onclick = $('aboutScreens').onclick = () => modal('guideDialog');
    for (const button of all('[data-close]')) button.onclick = () => button.closest('dialog').close();
    for (const dialog of all('dialog:not(#progress)')) {
      dialog.onclick = e => {
        if (e.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
      };
    }
    $('progress').oncancel = e => e.preventDefault();
  }

  function shortcuts() {
    document.addEventListener('keydown', e => {
      if (!available() || document.querySelector('dialog[open]')) return;
      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (!$('menu').hidden) { menu(false); $('project').focus(); }
        else if (document.body.classList.contains('focus')) $('focus').click();
        return;
      }
      if (e.target.matches('input:not([type="range"]), select') || e.altKey) return;
      if (e.metaKey || e.ctrlKey) {
        const button = { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', s: 'save', o: 'open', e: 'export' }[key];
        if (button) { e.preventDefault(); if (!e.repeat) $(button).click(); }
        return;
      }
      if (e.repeat) return;
      if (key === ' ' && (!e.target.matches('button') || !e.target.matches(':focus-visible'))) {
        e.preventDefault(); holding = true; syncView(); paint();
      }
      if (['1', '2', '3'].includes(key) && Number(key) <= settings.count) setView(Number(key) - 1);
      const button = { '0': 'all', f: 'focus', '+': 'plus', '=': 'plus', '-': 'minus', '?': 'guide' }[key];
      if (button) $(button).click();
    });
    function release() {
      if (holding) { holding = false; syncView(); paint(); }
    }
    document.addEventListener('keyup', e => { if (e.key === ' ') release(); });
    window.addEventListener('blur', release);
  }

  PrismUI.init(engine, sliderChange);
  bindDesk(); bindInspector(); bindToolbar(); shortcuts();
  loadSample(0).catch(() => notice(t('renderError')));
})();
