(function () {
  var $ = function (id) { return document.getElementById(id); };
  var app = $('app'), stage = $('stage'), scene = $('scene'), ring = $('ring'), floor = $('floor'), disc = $('disc');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var slides = [], cards = [], n = 0;
  var pos = 0, target = 0, layout = 'arc', ar = 0.8;
  var M = { cw: 240, ch: 300, R: 600, step: 19, W: 1000, H: 600 };
  var autoTimer = null, AUTO_MS = 4000, activeIdx = -1;
  var dragging = false, moved = 0;

  /* ---------- Settings ---------- */
  var PKEY = 'carousel3d.prefs.v1';
  var prefs = { rememberSettings: true, rememberImages: false };
  try {
    var sp = JSON.parse(localStorage.getItem(PKEY) || 'null');
    if (sp && typeof sp.rememberSettings === 'boolean') prefs.rememberSettings = sp.rememberSettings;
    if (sp && typeof sp.rememberImages === 'boolean') prefs.rememberImages = sp.rememberImages;
  } catch (err) {}
  function savePrefs() { try { localStorage.setItem(PKEY, JSON.stringify(prefs)); } catch (err) {} }
  var KEY = 'carousel3d.settings.v3';
  var DEF = { glowOn: false, glowI: 100, glowColor: '#3db8ff', centerOn: false, centerI: 100, centerColor: '#3db8ff', pageColor: '#FFD1DC', reflect: false, shadowOn: true, shadowSize: 4, shadowOp: 28, shadowColor: '#000000', presentInfo: false, swayOn: false, swayDeg: 6, swaySpeed: 0.35, noCrop: false, square: true, showInfo: true, showNav: true, font: 'retro', scale: 100, offsetY: 0, gapClear: false, gapColor: '#ffffff', bgDim: 0, ovOp: 100, ovBlend: 'normal' };
  var BLENDS = ['normal', 'screen', 'overlay', 'multiply'];
  var lastScale = null, lastCrop = null, lastOff = null;
  var FONTS = {
    retro: ['"Tahoma", "MS Sans Serif", "Segoe UI", Verdana, "DejaVu Sans", sans-serif', '"Tahoma", "MS Sans Serif", "Segoe UI", Verdana, "DejaVu Sans", sans-serif'],
    barlow: ['"Barlow Condensed", "Arial Narrow", Impact, sans-serif', '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif'],
    dm: ['"DM Sans", system-ui, sans-serif', '"DM Sans", system-ui, sans-serif'],
    bebas: ['"Bebas Neue", Impact, sans-serif', '"Bebas Neue", Impact, sans-serif'],
    orbitron: ['"Orbitron", "Segoe UI", sans-serif', '"Orbitron", "Segoe UI", sans-serif'],
    playfair: ['"Playfair Display", Georgia, serif', '"Playfair Display", Georgia, serif'],
    spacemono: ['"Space Mono", ui-monospace, Menlo, monospace', '"Space Mono", ui-monospace, Menlo, monospace'],
    system: ['system-ui, -apple-system, "Segoe UI", sans-serif', 'system-ui, -apple-system, "Segoe UI", sans-serif'],
    custom: ['"UserFont", sans-serif', '"UserFont", sans-serif']
  };
  var customFace = null;
  var S = {}, swayK = 0, swayPhase = 0, swayAngle = 0;
  function resetSettings() { for (var k in DEF) S[k] = DEF[k]; }
  resetSettings();
  try {
    var saved = JSON.parse((prefs.rememberSettings ? localStorage.getItem(KEY) : null) || 'null');
    if (saved && typeof saved === 'object') {
      for (var k in DEF) if (typeof saved[k] === typeof DEF[k]) S[k] = saved[k];
    }
  } catch (err) {}
  S.glowI = clamp(+S.glowI || 100, 5, 150);
  S.swayDeg = clamp(+S.swayDeg || 6, 1, 30);
  S.swaySpeed = clamp(+S.swaySpeed || 0.35, 0.05, 1.5);
  S.bgDim = clamp(+S.bgDim, 0, 90);
  S.ovOp = clamp(+S.ovOp || 100, 5, 100);
  S.centerI = clamp(+S.centerI || 100, 5, 150);
  S.shadowSize = clamp(+S.shadowSize, 0, 60); S.shadowOp = clamp(+S.shadowOp, 0, 100);
  ['shadowColor', 'glowColor', 'centerColor', 'pageColor', 'gapColor'].forEach(function (k) { if (!/^#[0-9a-f]{6}$/i.test(S[k])) S[k] = DEF[k]; });
  S.scale = clamp(+S.scale || 100, 40, 150);
  S.offsetY = clamp(+S.offsetY || 0, -40, 40);
  if (S.font === 'custom' || !FONTS[S.font]) S.font = DEF.font;
  if (BLENDS.indexOf(S.ovBlend) < 0) S.ovBlend = 'normal';

  function hex2rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    h = (((h % 360) + 360) % 360) / 360;
    function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map(function (x) { return Math.round(x * 255); });
  }

  function glowVars(pre, color, inten) {
    var rgb = hex2rgb(color), hsl = rgb2hsl(rgb[0], rgb[1], rgb[2]);
    var light = rgb.map(function (c) { return Math.round(c + (255 - c) * 0.45); });
    var sec = hsl[1] > 0.15 ? hsl2rgb(hsl[0] + 55, Math.max(hsl[1], 0.7), 0.62) : light;
    app.style.setProperty('--' + pre + 'r', rgb.join(','));
    app.style.setProperty('--' + pre + 'l', light.join(','));
    app.style.setProperty('--' + pre + 'r2', sec.join(','));
    app.style.setProperty('--' + pre + 'i', (inten / 100).toFixed(2));
  }
  var GLOW_COLORS = ['#3db8ff', '#8b5cff', '#ff4fa3', '#39ff88', '#ffb02e', '#ff4d4d', '#ffffff'];
  var PAGE_COLORS = [['#FFD1DC', 'Pastel pink'], ['#FFD653', 'Pastel yellow'], ['#C8F0D8', 'Mint'], ['#BFE3FF', 'Sky'], ['#E0D0FF', 'Lavender'], ['#FFFFFF', 'White'], ['#008080', 'Desktop teal']];
  function buildSwatches(id, list, key, inputId) {
    var box = $(id), inp = $(inputId);
    list.forEach(function (c) {
      var col = typeof c === 'string' ? c : c[0], label = typeof c === 'string' ? col : c[1];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'swatch'; b.setAttribute('data-c', col);
      b.style.setProperty('--c', col); b.title = label; b.setAttribute('aria-label', label);
      b.addEventListener('click', function () { S[key] = col; inp.value = col; applySettings(); });
      box.insertBefore(b, inp);
    });
  }
  function markSwatches(id, color, dis) {
    Array.prototype.forEach.call($(id).children, function (b) {
      if (!b.classList.contains('swatch')) return;
      b.disabled = !!dis;
      b.setAttribute('aria-pressed', b.getAttribute('data-c').toLowerCase() === color.toLowerCase() ? 'true' : 'false');
    });
  }
  function applySettings() {
    glowVars('g', S.glowColor, S.glowI);
    glowVars('c', S.centerColor, S.centerI);
    document.documentElement.style.setProperty('--page', S.pageColor);
    app.style.setProperty('--dim', (S.bgDim / 100).toFixed(2));
    app.classList.toggle('noglow', !S.glowOn);
    app.classList.toggle('nocenter', !S.centerOn);
    app.classList.toggle('reflect', !!S.reflect);
    var sc = hex2rgb(S.shadowColor);
    app.style.setProperty('--shadow', S.shadowOn ? S.shadowSize + 'px ' + S.shadowSize + 'px ' + Math.round(S.shadowSize * 0.6) + 'px rgba(' + sc.join(',') + ',' + (S.shadowOp / 100).toFixed(2) + ')' : '0 0 0 rgba(0,0,0,0)');
    $('shadow-size-o').textContent = Math.round(S.shadowSize) + ' px';
    $('shadow-op-o').textContent = Math.round(S.shadowOp) + '%';
    $('g-shadow').classList.toggle('off', !S.shadowOn);
    $('shadow-size').disabled = $('shadow-op').disabled = $('shadow-c').disabled = !S.shadowOn;
    app.classList.toggle('pinfo', !!S.presentInfo);
    app.classList.toggle('nocrop', !!S.noCrop);
    app.classList.toggle('square', !!S.square);
    app.classList.toggle('noinfo', !S.showInfo);
    app.classList.toggle('nonav', !S.showNav);
    var fam = FONTS[S.font] || FONTS[DEF.font];
    document.documentElement.style.setProperty('--font-display', fam[0]);
    document.documentElement.style.setProperty('--font-body', fam[1]);
    if ($('font-sel').value !== S.font) $('font-sel').value = S.font;
    app.style.setProperty('--gap', S.gapClear ? 'transparent' : S.gapColor);
    $('scale-o').textContent = Math.round(S.scale) + '%';
    $('gap-c').disabled = !!S.gapClear;
    $('gap-field').style.opacity = S.gapClear ? '.4' : '';
    var oy = Math.round(S.offsetY);
    $('offset-y-o').textContent = oy === 0 ? 'Default' : Math.abs(oy) + '% ' + (oy > 0 ? 'down' : 'up');
    if (lastScale !== S.scale || lastCrop !== S.noCrop || lastOff !== S.offsetY) { lastScale = S.scale; lastCrop = S.noCrop; lastOff = S.offsetY; measure(); }
    $('overlay').style.opacity = (S.ovOp / 100).toFixed(2);
    $('overlay').style.mixBlendMode = S.ovBlend;
    $('glow-i-o').textContent = Math.round(S.glowI) + '%';
    $('sway-deg-o').textContent = '±' + Math.round(S.swayDeg) + '°';
    $('sway-spd-o').textContent = S.swaySpeed.toFixed(2) + ' cycles/s';
    $('bg-dim-o').textContent = Math.round(S.bgDim) + '%';
    $('ov-op-o').textContent = Math.round(S.ovOp) + '%';
    $('g-glow').classList.toggle('off', !S.glowOn);
    $('g-sway').classList.toggle('off', !S.swayOn);
    $('glow-i').disabled = $('glow-c').disabled = !S.glowOn;
    markSwatches('swatches', S.glowColor, !S.glowOn);
    $('center-i-o').textContent = Math.round(S.centerI) + '%';
    $('g-center').classList.toggle('off', !S.centerOn);
    $('center-i').disabled = $('center-c').disabled = !S.centerOn;
    markSwatches('swatches-c', S.centerColor, !S.centerOn);
    markSwatches('swatches-p', S.pageColor, false);
    $('sway-deg').disabled = $('sway-spd').disabled = !S.swayOn;
    if (prefs.rememberSettings) { try { var keep = {}; for (var kk in S) keep[kk] = S[kk]; if (keep.font === 'custom') keep.font = DEF.font; localStorage.setItem(KEY, JSON.stringify(keep)); } catch (err) {} }
    kick();
  }
  function syncControls() {
    $('glow-on').checked = S.glowOn; $('glow-i').value = S.glowI; $('glow-c').value = S.glowColor;
    $('center-on').checked = S.centerOn; $('center-i').value = S.centerI; $('center-c').value = S.centerColor; $('page-c').value = S.pageColor;
    $('sway-on').checked = S.swayOn; $('sway-deg').value = S.swayDeg; $('sway-spd').value = S.swaySpeed;
    $('scale').value = S.scale; $('offset-y').value = S.offsetY; $('gap-clear').checked = S.gapClear; $('gap-c').value = S.gapColor;
    $('mem-settings').checked = prefs.rememberSettings; $('mem-images').checked = prefs.rememberImages;
    $('info-on').checked = S.showInfo; $('nav-on').checked = S.showNav; $('font-sel').value = S.font;
    $('fit-on').checked = S.noCrop; $('reflect-on').checked = S.reflect; $('shadow-on').checked = S.shadowOn; $('shadow-size').value = S.shadowSize; $('shadow-op').value = S.shadowOp; $('shadow-c').value = S.shadowColor; $('pinfo-on').checked = S.presentInfo; $('square-on').checked = S.square;
    $('bg-dim').value = S.bgDim; $('ov-op').value = S.ovOp; $('ov-blend').value = S.ovBlend;
  }
  function bind(id, key, kind) {
    var el = $(id);
    el.addEventListener('input', function () {
      S[key] = kind === 'bool' ? el.checked : kind === 'num' ? +el.value : el.value;
      applySettings();
    });
  }
  bind('glow-on', 'glowOn', 'bool'); bind('glow-i', 'glowI', 'num'); bind('glow-c', 'glowColor', 'str');
  bind('sway-on', 'swayOn', 'bool'); bind('sway-deg', 'swayDeg', 'num'); bind('sway-spd', 'swaySpeed', 'num');
  bind('scale', 'scale', 'num'); bind('offset-y', 'offsetY', 'num'); bind('gap-clear', 'gapClear', 'bool'); bind('gap-c', 'gapColor', 'str');
  bind('info-on', 'showInfo', 'bool'); bind('nav-on', 'showNav', 'bool'); bind('font-sel', 'font', 'str');
  bind('fit-on', 'noCrop', 'bool'); bind('reflect-on', 'reflect', 'bool'); bind('shadow-on', 'shadowOn', 'bool'); bind('shadow-size', 'shadowSize', 'num'); bind('shadow-op', 'shadowOp', 'num'); bind('shadow-c', 'shadowColor', 'str'); bind('pinfo-on', 'presentInfo', 'bool'); bind('square-on', 'square', 'bool');
  bind('bg-dim', 'bgDim', 'num'); bind('ov-op', 'ovOp', 'num'); bind('ov-blend', 'ovBlend', 'str');
  bind('center-on', 'centerOn', 'bool'); bind('center-i', 'centerI', 'num'); bind('center-c', 'centerColor', 'str'); bind('page-c', 'pageColor', 'str');
  buildSwatches('swatches', GLOW_COLORS, 'glowColor', 'glow-c');
  buildSwatches('swatches-c', GLOW_COLORS, 'centerColor', 'center-c');
  buildSwatches('swatches-p', PAGE_COLORS, 'pageColor', 'page-c');
  $('reset').addEventListener('click', function () { resetSettings(); syncControls(); applySettings(); });

  /* Background and overlay media (kept in memory only) */
  var mediaUrl = { bg: null, ov: null };
  function setMedia(which, file) {
    var box = $(which === 'bg' ? 'bg' : 'overlay'), name = $(which + '-name');
    if (mediaUrl[which]) { try { URL.revokeObjectURL(mediaUrl[which]); } catch (err) {} mediaUrl[which] = null; }
    box.innerHTML = '';
    $(which + '-clear').disabled = true;
    if (!file) { name.textContent = 'None'; return; }
    var isVideo = /^video\//.test(file.type) || /\.mp4$/i.test(file.name);
    if (!isVideo && !/^image\//.test(file.type)) { name.textContent = 'Choose a PNG or MP4 file.'; return; }
    var url = URL.createObjectURL(file), m;
    mediaUrl[which] = url;
    if (isVideo) {
      m = document.createElement('video');
      m.muted = true; m.loop = true; m.autoplay = true; m.playsInline = true;
      m.setAttribute('playsinline', '');
      m.src = url;
      var pr = m.play(); if (pr && pr.catch) pr.catch(function () {});
    } else {
      m = document.createElement('img'); m.alt = ''; m.src = url;
    }
    m.addEventListener('error', function () { name.textContent = 'This browser can\u2019t open that file.'; box.innerHTML = ''; });
    box.appendChild(m);
    name.textContent = file.name;
    $(which + '-clear').disabled = false;
  }
  ['bg', 'ov'].forEach(function (w) {
    $(w + '-file').addEventListener('change', function (e) { if (e.target.files[0]) setMedia(w, e.target.files[0]); e.target.value = ''; });
    $(w + '-clear').addEventListener('click', function () { setMedia(w, null); });
    $(w + '-pick').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $(w + '-file').click(); } });
  });

  /* Custom font: loaded from the file's bytes */
  function clearFont() {
    if (customFace) { try { document.fonts.delete(customFace); } catch (err) {} customFace = null; }
    var opt = $('font-sel').querySelector('option[value="custom"]'); if (opt) opt.remove();
    $('font-name').textContent = 'None'; $('font-clear').disabled = true;
    if (S.font === 'custom') { S.font = DEF.font; }
    syncControls(); applySettings();
  }
  $('font-file').addEventListener('change', function (e) {
    var file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    $('font-name').textContent = 'Loading…';
    file.arrayBuffer().then(function (buf) {
      var face = new FontFace('UserFont', buf);
      return face.load();
    }).then(function (face) {
      if (customFace) { try { document.fonts.delete(customFace); } catch (err) {} }
      document.fonts.add(face); customFace = face;
      if (!$('font-sel').querySelector('option[value="custom"]')) {
        var o = document.createElement('option'); o.value = 'custom'; o.textContent = 'Your font'; $('font-sel').appendChild(o);
      }
      $('font-name').textContent = file.name; $('font-clear').disabled = false;
      S.font = 'custom'; $('font-sel').value = 'custom'; applySettings();
    }).catch(function () {
      $('font-name').textContent = 'That file isn\u2019t a usable font.';
    });
  });
  $('font-clear').addEventListener('click', clearFont);
  $('font-pick').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('font-file').click(); } });

  /* Remembering images: files are kept in this browser's IndexedDB */
  var built = false, saveT = null, memNote = $('mem-status').textContent;
  function setMemNote(t, bad) { $('mem-status').textContent = t || memNote; $('mem-status').style.color = bad ? '#b00020' : ''; }
  function idb() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no indexedDB')); return; }
      var r = indexedDB.open('carousel3d', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbGet(k) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) { var q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; });
    });
  }
  function idbPut(k, v) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = function () { rej(t.error); }; t.onabort = function () { rej(t.error); }; });
    });
  }
  function idbDel(k) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = function () { rej(t.error); }; });
    });
  }
  function saveImagesNow() {
    if (!prefs.rememberImages) return Promise.resolve();
    var mine = slides.filter(function (x) { return !x.sample && x.file; });
    var job = (!mine.length && slides.length)
      ? idbDel('slides')
      : idbPut('slides', { slides: mine.map(function (x) { return { title: x.title, meta: x.meta, blob: x.file }; }) });
    return job.then(function () {
      setMemNote(mine.length ? 'Saved ' + mine.length + (mine.length === 1 ? ' image' : ' images') + ' on this device.' : '');
    }).catch(function () { setMemNote('This browser would not store the images.', true); });
  }
  function queueSaveImages() {
    if (!prefs.rememberImages) return;
    clearTimeout(saveT); saveT = setTimeout(saveImagesNow, 300);
  }
  function restoreImages() {
    if (!prefs.rememberImages) return Promise.resolve();
    var job = idbGet('slides').then(function (rec) {
      if (!rec || !Array.isArray(rec.slides)) return;
      var out = [];
      rec.slides.forEach(function (r) {
        if (r && r.blob instanceof Blob) out.push({ src: URL.createObjectURL(r.blob), blob: true, file: r.blob, title: String(r.title || 'Image'), meta: String(r.meta || '') });
      });
      if (rec.slides.length === 0 || out.length) {
        slides = out; pos = target = 0;
        setMemNote(out.length ? 'Restored ' + out.length + (out.length === 1 ? ' image' : ' images') + ' from your last session.' : '');
        if (built) build();
      }
    }).catch(function () {});
    return Promise.race([job, new Promise(function (res) { setTimeout(res, 2500); })]);
  }
  $('mem-settings').addEventListener('change', function () {
    prefs.rememberSettings = $('mem-settings').checked; savePrefs();
    if (prefs.rememberSettings) applySettings(); else { try { localStorage.removeItem(KEY); } catch (err) {} }
  });
  $('mem-images').addEventListener('change', function () {
    prefs.rememberImages = $('mem-images').checked; savePrefs();
    if (prefs.rememberImages) saveImagesNow();
    else { idbDel('slides').catch(function () {}); setMemNote(''); }
  });

  /* Panel */
  var panel = $('panel'), gear = $('settings-btn');
  function openPanel() { panel.classList.add('open'); gear.setAttribute('aria-expanded', 'true'); $('panel-close').focus(); }
  function closePanel() { panel.classList.remove('open'); gear.setAttribute('aria-expanded', 'false'); gear.focus(); }
  gear.addEventListener('click', function () { if (panel.classList.contains('open')) closePanel(); else openPanel(); });
  $('panel-close').addEventListener('click', closePanel);
  $('panel-ok').addEventListener('click', closePanel);

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function wrap(v) { return n ? v - n * Math.round(v / n) : 0; }
  function mod(a, b) { return ((a % b) + b) % b; }
  function pad(k) { return k < 10 ? '0' + k : '' + k; }

  /* ---------- Default slides: a blank white page that says "No Image" ---------- */
  var NOIMG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1250" viewBox="0 0 1000 1250"><rect width="1000" height="1250" fill="#ffffff"/><text x="500" y="625" text-anchor="middle" dominant-baseline="central" font-family="Tahoma, Verdana, Arial, sans-serif" font-size="96" fill="#7a7a7a">No Image</text></svg>');
  for (var q = 1; q <= 6; q++) slides.push({ src: NOIMG, title: 'Slide ' + q, meta: 'Add your own images', sample: true });

  /* ---------- Build DOM ---------- */
  function build() {
    ring.innerHTML = '';
    cards = [];
    n = slides.length;
    $('dots').innerHTML = '';
    if (!n) {
      var e = document.createElement('div');
      e.className = 'empty';
      e.innerHTML = '<div><p>No slides yet</p>Add images or drop them anywhere on this page.</div>';
      scene.appendChild(e);
    } else {
      var old = scene.querySelector('.empty'); if (old) old.remove();
    }
    slides.forEach(function (s, i) {
      var c = document.createElement('div');
      c.className = 'card';
      c.setAttribute('role', 'group');
      c.setAttribute('aria-roledescription', 'slide');
      c.setAttribute('aria-label', (i + 1) + ' of ' + n + ': ' + s.title);
      c.innerHTML = '<div class="halo"></div><div class="face"><img alt="" draggable="false"><div class="shade"></div><div class="edge"></div><span class="num"></span><button type="button" class="del" aria-label="Delete this image" title="Delete this image"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg></button><div class="cap"><b></b><span></span></div></div>';
      var img = c.querySelector('img');
      img.alt = s.title; img.src = s.src;
      img.addEventListener('load', function () { if (S.noCrop && layout !== 'flip') layoutCards(); });
      c.querySelector('.num').textContent = pad(i + 1);
      c.querySelector('b').textContent = s.title;
      c.querySelector('.cap span').textContent = s.meta || '';
      var del = c.querySelector('.del');
      del.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      del.addEventListener('click', function (e) { e.stopPropagation(); removeSlide(i); });
      c.addEventListener('click', function () { if (moved > 6) return; if (i !== activeIdx) goTo(i); });
      ring.appendChild(c);
      cards.push({ img: img, el: c, halo: c.querySelector('.halo'), shade: c.querySelector('.shade'), edge: c.querySelector('.edge') });

      var d = document.createElement('button');
      d.type = 'button'; d.className = 'dot';
      d.setAttribute('aria-label', 'Go to slide ' + (i + 1));
      d.addEventListener('click', function () { goTo(i); });
      $('dots').appendChild(d);
    });
    $('remove').disabled = !n;
    $('play').disabled = n < 2;
    $('prev').disabled = $('next').disabled = n < 2;
    activeIdx = -1;
    measure();
  }

  /* ---------- Sizing and layout maths ---------- */
  function measure() {
    var r = stage.getBoundingClientRect(), W = r.width, H = r.height;
    var narrow = W < 640, k = layout === 'wheel' ? 0.58 : 1;
    var ch = Math.min(H * (layout === 'wheel' ? 0.66 : 0.60), (W * (narrow ? 0.56 : layout === 'flat' ? 0.25 : 0.29)) / ar);
    var cw = ch * ar;
    if (layout === 'flip') { ch = Math.min(H * 0.66, (W * (narrow ? 0.44 : 0.36)) / ar); cw = ch * ar; }
    ch *= k * S.scale / 100; cw *= k * S.scale / 100;
    M.W = W; M.H = H; M.cw = cw; M.ch = ch;
    var nn = Math.max(n, 4);
    if (layout === 'arc') { M.step = 19; M.R = cw * 3.2; }
    else if (layout === 'ring') { M.step = 360 / nn; M.R = Math.max(cw * 1.1 / (2 * Math.sin(M.step * Math.PI / 360)), cw * 0.95); }
    else if (layout === 'wheel') { M.step = 26; M.R = ch * 2.3; }
    else { M.step = 0; M.R = cw * 1.7; }  // cover, flat, flip
    stage.style.setProperty('--cw', cw.toFixed(1) + 'px');
    stage.style.setProperty('--ch', ch.toFixed(1) + 'px');
    var top = H * (0.43 + S.offsetY / 100);
    ring.style.top = top + 'px';
    floor.style.top = top + 'px';
    ring.style.transform = layout === 'ring' ? 'rotateX(-5deg)' : '';
    ring.classList.toggle('noreflect', layout === 'wheel' || layout === 'flip');
    floor.classList.toggle('off', layout === 'wheel' || layout === 'flip' || !n);

    var fw, zc;
    if (layout === 'ring') { fw = Math.min(2 * M.R + cw * 1.3, W * 0.92); zc = -M.R; }
    else { fw = Math.min(W * 0.86, cw * 4.4); zc = -fw / 2 + cw * 0.42; }
    disc.style.width = disc.style.height = fw + 'px';
    disc.style.marginLeft = disc.style.marginTop = (-fw / 2) + 'px';
    disc.style.transform = 'translate3d(0,' + (ch / 2 + 16) + 'px,' + zc + 'px) rotateX(90deg)';
    layoutCards();
    render();
    updateInfo();
  }

  /* In uncropped mode each card takes its image's own proportions, so the glow and edge hug the image */
  function layoutCards() {
    for (var i = 0; i < cards.length; i++) {
      var w = M.cw, h = M.ch, im = cards[i].img;
      if (S.noCrop && layout !== 'flip' && im && im.naturalWidth > 0 && im.naturalHeight > 0) {
        var r = im.naturalWidth / im.naturalHeight, bw = M.cw * 1.35, bh = M.ch;
        if (r > bw / bh) { w = bw; h = bw / r; } else { h = bh; w = bh * r; }
      }
      cards[i].w = w; cards[i].h = h;
      var st = cards[i].el.style;
      st.transformOrigin = layout === 'flip' ? '0% 50%' : '';
      st.width = w.toFixed(1) + 'px'; st.height = h.toFixed(1) + 'px';
      st.left = (-w / 2).toFixed(1) + 'px'; st.top = (-h / 2).toFixed(1) + 'px';
      st.setProperty('--cw', w.toFixed(1) + 'px');
    }
  }

  function place(o) {
    var ao = Math.abs(o), s = o < 0 ? -1 : 1, d2r = Math.PI / 180;
    var x = 0, y = 0, z = 0, rx = 0, ry = 0, sc = 1, op = 1, sh = 0, vis = Math.min(3.4, n / 2), th;
    var lift = 1 + 0.07 * Math.max(0, 1 - ao);
    switch (layout) {
      case 'arc':
        th = o * M.step * d2r;
        x = M.R * Math.sin(th); z = M.R * (Math.cos(th) - 1); ry = o * M.step; sc = lift;
        op = 1 - 0.1 * Math.min(ao, 3); sh = Math.min(ao, 2.5) * 0.2;
        break;
      case 'ring':
        th = o * M.step * d2r;
        x = M.R * Math.sin(th); z = M.R * (Math.cos(th) - 1); ry = o * M.step; sc = lift;
        var front = (Math.cos(th) + 1) / 2;
        op = 0.3 + 0.7 * front; sh = (1 - front) * 0.6 + Math.min(ao, 1) * 0.1; vis = 99;
        break;
      case 'cover':
        var a1 = Math.min(ao, 1), a2 = Math.max(ao - 1, 0);
        x = s * (M.cw * 0.64 * a1 + M.cw * 0.3 * a2);
        z = -a1 * M.cw * 0.45 - a2 * M.cw * 0.08;
        ry = -s * 56 * a1; sc = lift;
        op = 1 - 0.08 * Math.min(ao, 3); sh = Math.min(ao, 2.5) * 0.17;
        break;
      case 'flat':
        x = o * M.cw * 1.08; z = -Math.min(ao, 2.5) * M.cw * 0.14; sc = lift;
        op = 1 - 0.12 * Math.min(ao, 3); sh = Math.min(ao, 2.5) * 0.15;
        break;
      case 'wheel':
        th = o * M.step * d2r;
        y = M.R * Math.sin(th); z = M.R * (Math.cos(th) - 1); rx = -o * M.step; sc = lift;
        op = 1 - 0.1 * Math.min(ao, 3); sh = Math.min(ao, 2.5) * 0.2; vis = Math.min(2.9, n / 2);
        break;
    }
    var fade = layout === 'ring' ? 1 : clamp((vis - ao) / 0.9, 0, 1);
    return { x: x, y: y, z: z, rx: rx, ry: ry, sc: sc, op: op * fade, sh: clamp(sh, 0, 0.8), on: Math.max(0, 1 - ao * 1.3), edge: Math.max(0, 1 - ao * 1.6), fade: fade };
  }

  /* Flipbook: pages hinge on the spine at the centre. o < 0 means the page has been turned. */
  function renderFlip(i, c) {
    var o = i - pos, w = c.w || M.cw, t = clamp(-o, 0, 1), ang = -180 * t;
    var x = (w / 2) * clamp(pos, 0, 1), xs, z, vis, sh = 0;
    if (o >= 0) { z = -o * 1.5; xs = Math.min(o, 4) * 1.5; vis = clamp(4.6 - o, 0, 1); }
    else if (o > -1) { z = Math.sin(t * Math.PI) * w * 0.1; xs = 0; vis = 1; sh = Math.sin(t * Math.PI) * 0.38; }
    else { var d = -o - 1; z = -d * 1.5; xs = -Math.min(d, 4) * 1.5; vis = clamp(4.6 - d, 0, 1); }
    ang += swayAngle * 0.5 * clamp(1 - Math.abs(o) * 2, 0, 1);
    c.el.style.transform = 'translate3d(' + (x + xs).toFixed(1) + 'px,0,' + z.toFixed(1) + 'px) rotateY(' + ang.toFixed(2) + 'deg)';
    c.el.style.opacity = vis.toFixed(3);
    c.el.style.pointerEvents = vis < 0.05 ? 'none' : '';
    c.el.classList.toggle('flipped', ang < -90);
    c.shade.style.opacity = sh.toFixed(3);
    c.halo.style.opacity = Math.max(0, 1 - Math.abs(o) * 1.3).toFixed(3);
    c.edge.style.opacity = Math.max(0, 1 - Math.abs(o) * 1.6).toFixed(3);
  }

  function render() {
    for (var i = 0; i < n; i++) {
      if (layout === 'flip') { renderFlip(i, cards[i]); continue; }
      cards[i].el.classList.remove('flipped');
      var o = wrap(i - pos), p = place(o), c = cards[i];
      c.el.style.transform = 'translate3d(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,' + p.z.toFixed(1) + 'px) rotateX(' + p.rx.toFixed(2) + 'deg) rotateY(' + (p.ry + swayAngle * clamp(1 - Math.abs(o) * 2, 0, 1)).toFixed(2) + 'deg) scale(' + p.sc.toFixed(3) + ')';
      c.el.style.opacity = p.op.toFixed(3);
      c.el.style.pointerEvents = p.fade < 0.05 ? 'none' : '';
      c.shade.style.opacity = p.sh.toFixed(3);
      c.halo.style.opacity = p.on.toFixed(3);
      c.edge.style.opacity = p.edge.toFixed(3);
    }
    var idx = n ? clamp(Math.round(pos), 0, n - 1) : -1;
    if (layout !== 'flip' && n) idx = mod(Math.round(pos), n);
    if (idx !== activeIdx) { activeIdx = idx; updateInfo(); }
  }

  function updateInfo() {
    if (!n) { $('title').textContent = ''; $('meta').textContent = ''; return; }
    var i = activeIdx < 0 ? 0 : activeIdx;
    $('title').textContent = slides[i].title;
    $('meta').textContent = pad(i + 1) + ' / ' + pad(n);
    cards.forEach(function (c, k) { c.el.classList.toggle('active', k === i); });
    var ds = $('dots').children;
    for (var k = 0; k < ds.length; k++) {
      ds[k].classList.toggle('done', k <= i);
      if (k === i) ds[k].setAttribute('aria-current', 'true'); else ds[k].removeAttribute('aria-current');
    }
  }

  /* ---------- Animation loop ---------- */
  var raf = 0, last = 0;
  function tick(t) {
    var dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (!dragging) {
      var d = target - pos;
      if (reduce || Math.abs(d) < 0.0008) pos = target; else pos += d * (1 - Math.exp(-dt * 8));
    }
    var swayGoal = S.swayOn ? 1 : 0;
    swayK += (swayGoal - swayK) * (1 - Math.exp(-dt * 3));
    if (Math.abs(swayGoal - swayK) < 0.002) swayK = swayGoal;
    swayPhase += 6.2832 * S.swaySpeed * dt;
    swayAngle = swayK * S.swayDeg * Math.sin(swayPhase);
    render();
    if (dragging || pos !== target || S.swayOn || swayK > 0) raf = requestAnimationFrame(tick); else raf = 0;
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  function step(d) {
    if (n < 2) return;
    target = Math.round(target) + d;
    if (layout === 'flip') target = clamp(target, 0, n - 1);
    kick(); restartAuto();
  }
  function goTo(i) {
    if (!n) return;
    var c = Math.round(target);
    target = layout === 'flip' ? clamp(i, 0, n - 1) : c + wrap(i - c);
    kick(); restartAuto();
  }

  /* ---------- Pointer, wheel ---------- */
  var sx = 0, sy = 0, sp = 0, down = false, samples2 = [];
  function pxPerStep() {
    if (layout === 'wheel') return M.ch * 0.8;
    if (layout === 'flip') return M.cw * 0.9;
    return M.cw * (layout === 'flat' ? 1.08 : layout === 'cover' ? 0.5 : 0.62);
  }
  scene.addEventListener('pointerdown', function (e) {
    if (e.button > 0 || !n) return;
    down = true; moved = 0; sx = e.clientX; sy = e.clientY; sp = pos; samples2 = [];
    ring.classList.remove('morph');
  });
  scene.addEventListener('pointermove', function (e) {
    if (!down) return;
    var d = layout === 'wheel' ? e.clientY - sy : e.clientX - sx;
    var dist = Math.hypot(e.clientX - sx, e.clientY - sy);
    if (!dragging) {
      if (dist < 6) return;
      dragging = true; scene.classList.add('drag');
      try { scene.setPointerCapture(e.pointerId); } catch (err) {}
      sx = e.clientX; sy = e.clientY; sp = pos; kick();
      d = 0;
    }
    moved = Math.max(moved, dist);
    pos = sp - d / pxPerStep();
    if (layout === 'flip') pos = clamp(pos, 0, n - 1);
    target = pos;
    samples2.push({ t: performance.now(), p: pos });
    if (samples2.length > 6) samples2.shift();
  });
  function endDrag() {
    if (!down) return;
    down = false;
    if (!dragging) return;
    dragging = false; scene.classList.remove('drag');
    var v = 0;
    if (samples2.length > 1) {
      var a = samples2[0], b = samples2[samples2.length - 1];
      if (performance.now() - b.t < 120 && b.t > a.t) v = (b.p - a.p) / ((b.t - a.t) / 1000);
    }
    target = Math.round(pos + clamp(v * 0.12, -3, 3));
    if (layout === 'flip') target = clamp(target, 0, n - 1);
    kick(); restartAuto();
    setTimeout(function () { moved = 0; }, 0);
  }
  scene.addEventListener('pointerup', endDrag);
  scene.addEventListener('pointercancel', endDrag);

  var wheelAcc = 0, wheelAt = 0;
  scene.addEventListener('wheel', function (e) {
    e.preventDefault();
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    wheelAcc += d;
    var now = performance.now();
    if (Math.abs(wheelAcc) > 40 && now - wheelAt > 170) {
      step(wheelAcc > 0 ? 1 : -1); wheelAcc = 0; wheelAt = now;
    }
    if (now - wheelAt > 400) wheelAcc = d;
  }, { passive: false });

  /* ---------- Layout and shape ---------- */
  function setLayout(l) {
    layout = l;
    if (l === 'flip' && n) pos = target = mod(Math.round(target), n);
    Array.prototype.forEach.call($('layouts').children, function (b) {
      b.setAttribute('aria-checked', b.getAttribute('data-l') === l ? 'true' : 'false');
    });
    if (!reduce) { ring.classList.add('morph'); setTimeout(function () { ring.classList.remove('morph'); }, 750); }
    measure();
  }
  Array.prototype.forEach.call($('layouts').children, function (b) {
    b.addEventListener('click', function () { setLayout(b.getAttribute('data-l')); });
  });
  $('shape').addEventListener('click', function () {
    ar = ar < 1 ? 1.6 : 0.8;
    $('shape-lbl').textContent = ar < 1 ? 'Portrait' : 'Landscape';
    $('shape-p').hidden = ar >= 1; $('shape-l').hidden = ar < 1;
    if (!reduce) { ring.classList.add('morph'); setTimeout(function () { ring.classList.remove('morph'); }, 750); }
    measure();
  });
  window.addEventListener('resize', measure);

  /* ---------- Autoplay ---------- */
  function setProgress(on) {
    var p = $('progress');
    p.classList.remove('run'); void p.offsetWidth;
    if (on) { p.style.setProperty('--ms', AUTO_MS + 'ms'); p.classList.add('run'); }
  }
  function schedule() {
    setProgress(true);
    autoTimer = setTimeout(function () { if (layout === 'flip' && Math.round(target) >= n - 1) goTo(0); else step(1); }, AUTO_MS);
  }
  function restartAuto() {
    if (autoTimer === null) return;
    clearTimeout(autoTimer); schedule();
  }
  function toggleAuto(force) {
    var on = typeof force === 'boolean' ? force : autoTimer === null;
    if (on && n < 2) on = false;
    if (autoTimer !== null) { clearTimeout(autoTimer); autoTimer = null; }
    setProgress(false);
    if (on) schedule();
    $('play').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('play-lbl').textContent = on ? 'Pause' : 'Autoplay';
  }

  /* ---------- Present mode ---------- */
  function setPresent(on) {
    app.classList.toggle('present', on);
    setTimeout(measure, 60);
  }
  function togglePresent() {
    var on = !app.classList.contains('present');
    if (on && panel.classList.contains('open')) closePanel();
    setPresent(on);
    if (window.desktop) {
      window.desktop.setFullScreen(on);
    } else if (on && app.requestFullscreen) {
      try { var pr = app.requestFullscreen(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    } else if (!on && document.fullscreenElement) {
      try { document.exitFullscreen(); } catch (e) {}
    }
  }
  if (window.desktop) {
    window.desktop.onFullScreenChange(function (full) {
      if (full !== app.classList.contains('present')) {
        if (full && panel.classList.contains('open')) closePanel();
        setPresent(full);
      }
    });
  }
  document.addEventListener('fullscreenchange', function () {
    if (!document.fullscreenElement && app.classList.contains('present')) setPresent(false);
  });

  /* ---------- Add / remove ---------- */
  function addFiles(list) {
    var files = Array.prototype.filter.call(list, function (f) { return /^image\//.test(f.type); });
    if (!files.length) return;
    var cur = n ? mod(Math.round(target), n) : -1, at = cur + 1;
    if (slides.some(function (x) { return x.sample; })) {
      slides = slides.filter(function (x) { return !x.sample; });
      cur = -1; at = 0;
    }
    var made = files.map(function (f) {
      return { src: URL.createObjectURL(f), blob: true, file: f, title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), meta: Math.max(1, Math.round(f.size / 1024)).toLocaleString() + ' KB' };
    });
    Array.prototype.splice.apply(slides, [at, 0].concat(made));
    pos = target = Math.max(cur, 0);
    build();
    if (cur >= 0) { target = at; kick(); }
    if (autoTimer !== null) { restartAuto(); }
    queueSaveImages();
  }
  $('file').addEventListener('change', function (e) { addFiles(e.target.files); e.target.value = ''; });
  $('add-label').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); }
  });
  function removeSlide(i) {
    if (!n || i < 0 || i >= n) return;
    var s = slides.splice(i, 1)[0];
    if (s.blob) { try { URL.revokeObjectURL(s.src); } catch (e) {} }
    if (slides.length < 2) toggleAuto(false);
    pos = target = Math.min(i, Math.max(0, slides.length - 1));
    build();
    queueSaveImages();
  }
  $('remove').addEventListener('click', function () { if (n) removeSlide(mod(Math.round(target), n)); });
  $('clear-all').addEventListener('click', function () {
    slides.forEach(function (x) { if (x.blob) { try { URL.revokeObjectURL(x.src); } catch (e) {} } });
    slides = []; toggleAuto(false); pos = target = 0; build();
    queueSaveImages();
  });

  var depth = 0, drop = $('drop');
  window.addEventListener('dragenter', function (e) { e.preventDefault(); depth++; drop.classList.add('on'); });
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('dragleave', function () { depth = Math.max(0, depth - 1); if (!depth) drop.classList.remove('on'); });
  window.addEventListener('drop', function (e) {
    e.preventDefault(); depth = 0; drop.classList.remove('on');
    if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
  });

  /* ---------- Controls ---------- */
  $('prev').addEventListener('click', function () { step(-1); });
  $('next').addEventListener('click', function () { step(1); });
  $('play').addEventListener('click', function () { toggleAuto(); });
  $('present').addEventListener('click', togglePresent);
  var order = ['arc', 'ring', 'cover', 'flat', 'wheel', 'flip'];
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': e.preventDefault(); step(1); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': e.preventDefault(); step(-1); break;
      case 'Home': e.preventDefault(); goTo(0); break;
      case 'End': e.preventDefault(); goTo(n - 1); break;
      case 'Delete': if (n) removeSlide(mod(Math.round(target), n)); break;
      case 'f': case 'F': case 'F11': e.preventDefault(); togglePresent(); break;
      case 'p': case 'P': toggleAuto(); break;
      case 'Escape':
        if (panel.classList.contains('open')) closePanel();
        else if (app.classList.contains('present')) togglePresent();
        break;
      default:
        if (/^[1-6]$/.test(e.key)) setLayout(order[+e.key - 1]);
    }
  });

  syncControls();
  applySettings();
  restoreImages().then(function () { built = true; build(); kick(); });
})();
