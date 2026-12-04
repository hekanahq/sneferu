/**
 * Client script of the preview inspector, served inside /__inspector. It is plain
 * browser JavaScript kept as a string; it must not contain backticks or `${`.
 */
export const INSPECTOR_CSS = `
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{display:flex;flex-direction:column;font:13px/1.4 system-ui,sans-serif;color:#1f2937;background:#e5e7eb}
button,input,select{font:inherit;color:inherit}
#bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:8px 12px;background:#fff;border-bottom:1px solid #d1d5db}
#bar .grp{display:flex;align-items:center;gap:0}
#bar .name{font-weight:600}
.seg button,.btn{height:30px;padding:0 12px;border:1px solid #9ca3af;background:#fff;cursor:pointer}
.seg button+button{margin-inline-start:-1px}
.seg button:first-child{border-radius:6px 0 0 6px}.seg button:last-child{border-radius:0 6px 6px 0}
.btn{border-radius:6px}
.seg button[aria-pressed=true],.btn[aria-pressed=true]{background:#1f2937;border-color:#1f2937;color:#fff}
.btn:disabled{opacity:.5;cursor:default}
#path{height:30px;width:220px;padding:0 8px;border:1px solid #9ca3af;border-radius:6px}
#status{margin-inline-start:auto;color:#4b5563;max-width:40ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#main{flex:1;min-height:0;display:flex}
#stage{flex:1;min-width:0;overflow:auto;padding:12px;display:flex;gap:16px;justify-content:center;align-items:flex-start}
.pane{flex:none}
.cap{font-size:12px;color:#4b5563;margin-bottom:4px}
.shell{position:relative;transform-origin:0 0;background:#fff;box-shadow:0 0 0 1px #9ca3af}
.shell iframe{display:block;border:0;width:100%;height:100%;background:#fff}
.ov{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.ov.on{pointer-events:auto;cursor:crosshair}
.bx{position:absolute;border:1px dashed #6b7280;pointer-events:none}
.bx.blk{border-color:#9ca3af}
.bx i{position:absolute;top:0;inset-inline-start:0;max-width:100%;padding:1px 5px;background:#374151;color:#fff;font:11px/16px system-ui,sans-serif;font-style:normal;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bx.blk i{background:#6b7280}
.hov{position:absolute;pointer-events:none;border:2px solid #111827;background:rgba(17,24,39,.08)}
.sel{position:absolute;pointer-events:none;border:2px solid #111827;box-shadow:0 0 0 9999px rgba(17,24,39,.0)}
#panel{width:340px;flex:none;overflow:auto;background:#fff;border-inline-start:1px solid #d1d5db;padding:12px}
#panel h2{font-size:14px;margin:0 0 2px}
#panel h3{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#6b7280;margin:14px 0 4px}
#panel .sub{color:#6b7280;word-break:break-all}
#panel table{width:100%;border-collapse:collapse}
#panel td{padding:3px 4px;border-top:1px solid #f3f4f6;vertical-align:top;word-break:break-word}
#panel td:first-child{color:#4b5563;width:42%}
#panel code{font:12px ui-monospace,monospace}
.sw{display:inline-block;width:11px;height:11px;border:1px solid #9ca3af;margin-inline-end:5px;vertical-align:-1px}
.warn{color:#991b1b}
`;

export const INSPECTOR_JS = `
(function () {
  var C = window.__SNF;
  var q = new URLSearchParams(location.search);
  var state = { path: C.path, locale: C.locale, view: q.get('view') || 'both', overlay: q.get('overlay') !== '0' };
  var $ = function (id) { return document.getElementById(id); };
  var panes = {};
  var data = null, sel = null, hov = null;

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function splitPath(href) {
    var u = new URL(href, location.origin);
    var m = /^\\/(ar|en)(\\/.*)?$/.exec(u.pathname);
    var sp = new URLSearchParams(u.search); sp.delete('locale');
    var s = sp.toString();
    return { locale: m ? m[1] : null, path: (m ? (m[2] || '/') : u.pathname) + (s ? '?' + s : '') };
  }
  function frameSrc(p, loc, shot) {
    var sep = p.indexOf('?') < 0 ? '?' : '&';
    return p + sep + 'locale=' + loc;
  }
  function say(t, bad) { var s = $('status'); s.textContent = t || ''; s.className = bad ? 'warn' : ''; s.title = t || ''; }
  function sync() {
    var u = new URL(location.href);
    u.searchParams.set('path', state.path); u.searchParams.set('locale', state.locale);
    u.searchParams.set('view', state.view); u.searchParams.set('overlay', state.overlay ? '1' : '0');
    history.replaceState(null, '', u.pathname + u.search);
  }

  function makePane(kind, width) {
    var wrap = el('div', { 'class': 'pane' });
    var cap = el('div', { 'class': 'cap' }, (kind === 'desktop' ? 'Desktop ' : 'Mobile ') + width + ' px');
    var shell = el('div', { 'class': 'shell' });
    var fr = el('iframe', { title: kind, loading: 'eager' });
    var ov = el('div', { 'class': 'ov' });
    shell.appendChild(fr); shell.appendChild(ov); wrap.appendChild(cap); wrap.appendChild(shell);
    $('stage').appendChild(wrap);
    var p = { kind: kind, width: width, wrap: wrap, shell: shell, fr: fr, ov: ov, boxes: [], tokenNames: null, scale: 1 };
    fr.addEventListener('load', function () { onLoad(p); });
    ov.addEventListener('mousemove', function (e) { hover(p, e); });
    ov.addEventListener('mouseleave', function () { hov = null; draw(p); showPanel(); });
    ov.addEventListener('click', function (e) { var h = hit(p, e); sel = h ? { pane: p, hit: h } : null; drawAll(); showPanel(); });
    ov.addEventListener('wheel', function (e) { try { p.fr.contentWindow.scrollBy(e.deltaX, e.deltaY); e.preventDefault(); } catch (x) {} }, { passive: false });
    panes[kind] = p;
    return p;
  }

  function layout() {
    var list = visible();
    var st = $('stage');
    var availW = st.clientWidth - 24, availH = st.clientHeight - 24 - 20;
    var total = 0; list.forEach(function (p) { total += p.width; });
    total += 16 * Math.max(0, list.length - 1);
    var s = Math.min(1, availW / Math.max(total, 1));
    list.forEach(function (p) {
      p.scale = s;
      var h = Math.max(300, Math.floor(availH / s));
      p.shell.style.width = p.width + 'px'; p.shell.style.height = h + 'px';
      p.shell.style.transform = 'scale(' + s + ')';
      p.wrap.style.width = Math.round(p.width * s) + 'px'; p.wrap.style.height = Math.round(h * s) + 20 + 'px';
    });
    drawAll();
  }
  function visible() {
    var out = [];
    ['desktop', 'mobile'].forEach(function (k) {
      var show = state.view === 'both' || state.view === k;
      panes[k].wrap.style.display = show ? '' : 'none';
      if (show) out.push(panes[k]);
    });
    return out;
  }

  function load(p) { p.fr.src = frameSrc(state.path, state.locale); }
  function loadAll() { sync(); say(''); ['desktop', 'mobile'].forEach(function (k) { load(panes[k]); }); data = null; sel = null; hov = null; }

  function onLoad(p) {
    var win = p.fr.contentWindow, doc;
    try { doc = p.fr.contentDocument; win.location.href; } catch (e) { return; }
    var now = splitPath(win.location.href);
    var moved = now.path !== state.path || (now.locale && now.locale !== state.locale);
    if (moved) {
      state.path = now.path; if (now.locale) state.locale = now.locale;
      $('path').value = state.path; syncButtons(); sync();
      var other = panes[p.kind === 'desktop' ? 'mobile' : 'desktop'];
      var os = null; try { os = splitPath(other.fr.contentWindow.location.href); } catch (e) {}
      if (!os || os.path !== state.path || os.locale !== state.locale) load(other);
    }
    p.tokenNames = null;
    try { doc.documentElement.dir; } catch (e) {}
    win.addEventListener('scroll', function () { schedule(p); }, { passive: true });
    win.addEventListener('resize', function () { schedule(p); });
    try { new win.ResizeObserver(function () { schedule(p); }).observe(doc.documentElement); } catch (e) {}
    fetchData(doc).then(function () { collect(p); showPanel(); });
    collect(p);
  }

  var pending = {};
  function schedule(p) { if (pending[p.kind]) return; pending[p.kind] = requestAnimationFrame(function () { pending[p.kind] = 0; collect(p); }); }

  function fetchData(doc) {
    var m = doc.querySelector('meta[name="sneferu-template"]');
    var t = m ? m.getAttribute('content') : 'index';
    return fetch('/__inspector/data?template=' + encodeURIComponent(t) + '&locale=' + state.locale, { headers: { 'x-sneferu-token': C.token } })
      .then(function (r) { return r.json(); }).then(function (d) { data = d; $('title').textContent = d.theme.id + ' ' + d.theme.version; }).catch(function () { say('inspector data failed', true); });
  }

  function find(id, kind) {
    if (!data) return null;
    var found = null;
    function walk(b, parent) { if (found) return; if (b.id === id && kind === 'block' && parent) { found = b; return; } b.blocks.forEach(function (c) { walk(c, b); }); }
    if (kind === 'section') { data.sections.forEach(function (s) { if (!found && s.id === id) found = s; }); return found; }
    data.sections.forEach(function (s) { s.blocks.forEach(function (b) { walk(b, s); }); });
    return found;
  }

  function collect(p) {
    var doc; try { doc = p.fr.contentDocument; } catch (e) { return; }
    if (!doc || !doc.body) return;
    var out = [];
    var nodes = doc.querySelectorAll('[data-hk-section],[data-hk-block]');
    for (var i = 0; i < nodes.length && i < 400; i++) {
      var n = nodes[i], kind = n.hasAttribute('data-hk-section') ? 'section' : 'block';
      var id = n.getAttribute(kind === 'section' ? 'data-hk-section' : 'data-hk-block');
      var r = n.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      out.push({ kind: kind, id: id, node: n, x: r.left, y: r.top, w: r.width, h: r.height });
    }
    p.boxes = out;
    draw(p);
  }

  function labelOf(b) {
    var info = find(b.id, b.kind);
    return info ? info.name + ' \\u00b7 ' + info.type : b.kind + ' ' + b.id;
  }
  function drawAll() { ['desktop', 'mobile'].forEach(function (k) { if (panes[k]) draw(panes[k]); }); }
  function draw(p) {
    var ov = p.ov; ov.textContent = '';
    ov.className = 'ov' + (state.overlay ? ' on' : '');
    if (!state.overlay) return;
    p.boxes.forEach(function (b) {
      var d = el('div', { 'class': 'bx' + (b.kind === 'block' ? ' blk' : '') });
      d.style.cssText = 'left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px';
      d.appendChild(el('i', null, labelOf(b)));
      ov.appendChild(d);
    });
    [[hov, 'hov'], [sel, 'sel']].forEach(function (pair) {
      var s = pair[0]; if (!s || s.pane !== p) return;
      var cur = null;
      p.boxes.forEach(function (b) { if (b.node === s.hit.node) cur = b; });
      if (!cur) return;
      var d = el('div', { 'class': pair[1] });
      d.style.cssText = 'left:' + cur.x + 'px;top:' + cur.y + 'px;width:' + cur.w + 'px;height:' + cur.h + 'px';
      ov.appendChild(d);
    });
  }

  function hit(p, e) {
    var r = p.shell.getBoundingClientRect();
    var x = (e.clientX - r.left) / p.scale, y = (e.clientY - r.top) / p.scale;
    var best = null, area = Infinity;
    p.boxes.forEach(function (b) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        var a = b.w * b.h;
        if (a <= area) { area = a; best = b; }
      }
    });
    return best;
  }
  function hover(p, e) {
    var h = hit(p, e);
    var same = (!h && !hov) || (h && hov && hov.hit.node === h.node);
    if (same) return;
    hov = h ? { pane: p, hit: h } : null;
    draw(p); showPanel();
  }

  function names(p) {
    if (p.tokenNames) return p.tokenNames;
    var out = {}, doc = p.fr.contentDocument;
    function scan(rules) {
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (r.style) for (var j = 0; j < r.style.length; j++) { var n = r.style[j]; if (n.indexOf('--') === 0) out[n] = 1; }
        if (r.cssRules) scan(r.cssRules);
      }
    }
    for (var s = 0; s < doc.styleSheets.length; s++) { try { scan(doc.styleSheets[s].cssRules); } catch (e) {} }
    p.tokenNames = Object.keys(out).sort();
    return p.tokenNames;
  }
  function tokensFor(p, node) {
    var cs = p.fr.contentWindow.getComputedStyle(node), out = [];
    names(p).forEach(function (n) { var v = cs.getPropertyValue(n).trim(); if (v) out.push([n, v]); });
    return out;
  }
  function show(v) {
    if (v === null || v === undefined || v === '') return '(empty)';
    if (typeof v === 'object') { var s = JSON.stringify(v); return s.length > 140 ? s.slice(0, 140) + '\\u2026' : s; }
    var t = String(v); return t.length > 140 ? t.slice(0, 140) + '\\u2026' : t;
  }
  function table(rows, color) {
    var t = el('table');
    rows.forEach(function (r) {
      var tr = el('tr'), a = el('td'), b = el('td');
      a.appendChild(el('code', null, r[0]));
      if (color && /^(#[0-9a-f]{3,8}|rgba?\\()/i.test(r[1])) { var sw = el('span', { 'class': 'sw' }); sw.style.background = r[1]; b.appendChild(sw); }
      b.appendChild(document.createTextNode(r[1]));
      tr.appendChild(a); tr.appendChild(b); t.appendChild(tr);
    });
    return t;
  }

  function showPanel() {
    var pn = $('panel'); pn.textContent = '';
    var cur = hov || sel;
    if (!cur) { overview(pn); return; }
    var b = cur.hit, info = find(b.id, b.kind);
    pn.appendChild(el('h2', null, info ? info.name : b.kind + ' ' + b.id));
    pn.appendChild(el('div', { 'class': 'sub' }, (b.kind === 'section' ? 'Section' : 'Block') + ' \\u00b7 ' + (info ? info.type : '?') + ' \\u00b7 id ' + b.id + (hov && sel && hov !== sel ? '' : sel === cur ? ' \\u00b7 pinned' : '')));
    pn.appendChild(el('h3', null, 'Settings'));
    if (info && info.settings.length) pn.appendChild(table(info.settings.map(function (s) { return [s.label + ' (' + s.key + ')', show(s.value)]; })));
    else pn.appendChild(el('div', { 'class': 'sub' }, info ? 'No settings.' : 'No data for this element.'));
    if (info && info.blocks && info.blocks.length) { pn.appendChild(el('h3', null, 'Blocks')); pn.appendChild(table(info.blocks.map(function (x) { return [x.name, x.type]; }))); }
    pn.appendChild(el('h3', null, 'Tokens in effect'));
    var tk = tokensFor(cur.pane, b.node);
    if (tk.length) pn.appendChild(table(tk, true)); else pn.appendChild(el('div', { 'class': 'sub' }, 'No custom properties.'));
  }
  function overview(pn) {
    if (!data) { pn.appendChild(el('div', { 'class': 'sub' }, 'Loading')); return; }
    pn.appendChild(el('h2', null, data.theme.id + ' ' + data.theme.version));
    pn.appendChild(el('div', { 'class': 'sub' }, 'Template ' + data.template + ' \\u00b7 ' + data.locale + ' \\u00b7 ' + data.dir));
    pn.appendChild(el('h3', null, 'Sample data'));
    var sd = data.sampleData;
    pn.appendChild(el('div', null, sd.source === 'fixtures' ? 'Fixtures (' + sd.files.length + ' files)' + (sd.override ? ' + .sneferu-dev/data.json' : '') : 'Built-in sample data' + (sd.override ? ' + .sneferu-dev/data.json' : '')));
    sd.problems.forEach(function (x) { pn.appendChild(el('div', { 'class': 'warn' }, x)); });
    pn.appendChild(el('h3', null, 'Widths'));
    var bp = Object.keys(data.breakpoints).map(function (k) { return [k, data.breakpoints[k] + ' px']; });
    pn.appendChild(table([['desktop', data.widths.desktop + ' px (' + data.widths.desktopFrom + ')'], ['mobile', data.widths.mobile + ' px (' + data.widths.mobileFrom + ')']].concat(bp)));
    pn.appendChild(el('h3', null, 'Sections on this page'));
    pn.appendChild(table(data.sections.map(function (s) { return [s.name, s.type + (s.group ? ' (' + s.group + ')' : '')]; })));
    var p = visible()[0];
    if (p && p.fr.contentDocument && p.fr.contentDocument.documentElement) {
      pn.appendChild(el('h3', null, 'Tokens (page)'));
      var rows = tokensFor(p, p.fr.contentDocument.documentElement);
      var root = p.fr.contentDocument.querySelector('[data-hk-theme]');
      if (root) rows = tokensFor(p, root);
      pn.appendChild(rows.length ? table(rows, true) : el('div', { 'class': 'sub' }, 'No custom properties.'));
    }
    if (data.themeSettings.length) { pn.appendChild(el('h3', null, 'Theme settings')); pn.appendChild(table(data.themeSettings.map(function (s) { return [s.label + ' (' + s.key + ')', show(s.value)]; }))); }
  }

  function syncButtons() {
    document.querySelectorAll('[data-view]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === state.view)); });
    document.querySelectorAll('[data-loc]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-loc') === state.locale)); });
    $('ov').setAttribute('aria-pressed', String(state.overlay));
  }
  function post(url) { return fetch(url, { method: 'POST', headers: { 'x-sneferu-token': C.token } }); }
  function shotQuery(width, loc) { return 'path=' + encodeURIComponent(state.path) + '&locale=' + loc + '&width=' + width; }
  function download(blob, name) { var a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }

  function init() {
    makePane('desktop', C.widths.desktop); makePane('mobile', C.widths.mobile);
    $('path').value = state.path;
    document.querySelectorAll('[data-view]').forEach(function (b) { b.addEventListener('click', function () { state.view = b.getAttribute('data-view'); syncButtons(); sync(); layout(); }); });
    document.querySelectorAll('[data-loc]').forEach(function (b) { b.addEventListener('click', function () { state.locale = b.getAttribute('data-loc'); syncButtons(); loadAll(); showPanel(); }); });
    $('ov').addEventListener('click', function () { state.overlay = !state.overlay; if (!state.overlay) { hov = null; } syncButtons(); sync(); drawAll(); });
    $('go').addEventListener('submit', function (e) { e.preventDefault(); var s = splitPath($('path').value || '/'); state.path = s.path; if (s.locale) state.locale = s.locale; $('path').value = state.path; syncButtons(); loadAll(); });
    $('png').addEventListener('click', function () {
      var list = visible(); say('Capturing\\u2026'); $('png').disabled = true;
      var chain = Promise.resolve();
      list.forEach(function (p) {
        chain = chain.then(function () { return post('/__inspector/screenshot?' + shotQuery(p.width, state.locale)); })
          .then(function (r) { if (!r.ok) return r.text().then(function (t) { throw new Error(t); }); return r.blob(); })
          .then(function (b) { download(b, p.kind + '-' + state.locale + '.png'); });
      });
      chain.then(function () { say('Saved ' + list.length + ' PNG' + (list.length > 1 ? 's' : '')); }, function (e) { say(String(e.message || e), true); }).then(function () { $('png').disabled = false; });
    });
    $('all').addEventListener('click', function () {
      say('Capturing four views\\u2026'); $('all').disabled = true;
      post('/__inspector/screenshots?path=' + encodeURIComponent(state.path)).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'failed'); return j; }); })
        .then(function (j) { say('Saved to ' + j.dir); }, function (e) { say(String(e.message || e), true); }).then(function () { $('all').disabled = false; });
    });
    window.addEventListener('resize', layout);
    syncButtons(); layout(); loadAll();
    setInterval(function () { visible().forEach(collect); }, 1000);
  }
  init();
})();
`;
