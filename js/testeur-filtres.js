/* Testeur de filtres du TdB RPE (DigDash), version 2
   LD_FILTER_TEST : s'exécute DANS le tableau de bord (favori). Sur les seules pages cochées (origine ET contrôle) :
   A. territoire : changé sur une page ou dans un tableau personnalisé, il bascule sur toutes les autres pages et tableaux ;
   B. autres dimensions (dates exclues) : filtrées sur une page ou dans un tableau personnalisé, elles ne le sont nulle part ailleurs ;
   C. cases à cocher et sélecteurs de vue : même état sur toutes les pages qui les affichent.
   Valeurs de test proposées à partir des valeurs lues, vérifiées (pas de "Pas de valeurs") avant usage.
   Jamais de commentaires de fin de ligne dans cette fonction (minifiée en une ligne). */

var LD_FILTER_TEST = function (opt) {
  opt = opt || {};
  var W = window, D = document, TERR = opt.terrDim || 'C_TERRITOIRE_ID';
  var TERRX = /^(C_TERRITOIRE(COMP2?)?_ID|C_TERRITOIRE_PROCHE_ID|C_REGION_ID|C_DEPARTEMENT_ID|C_DEPARTEMENT_PROCHE_ID|C_COMMUNE_ID|C_LBLCOMMUNE|Commune|C_LBLREGION|C_LBLDEPARTEMENT|C_LBLTERRITOIRE)$/;
  var DATEX = /^(D_|DATMAJ$)/;
  var WEAK = /non renseign|inconnu|^autres?$|sans objet|non concern|^nr$|^nd$|^-$|^\?$/i;
  var ALL = /^(tous|toutes|all|\(tous\)|\(all\))$/i;
  var old = D.getElementById('ldTest'); if (old) old.remove();
  function h(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function vis(e) { return !!(e && (e.offsetWidth || e.offsetHeight)); }
  function tx(e) { return (e && e.textContent || '').replace(/\s+/g, ' ').trim(); }
  function arr(x) { return Array.prototype.slice.call(x || []); }
  function pl(n, s, p) { return n + ' ' + (n > 1 ? (p || s + 's') : s); }
  function uniq(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }
  var BTN = 'font:inherit;font-weight:bold;padding:8px 14px;border-radius:4px;border:1px solid #293378;background:#293378;color:#fff;cursor:pointer;margin:4px 6px 0 0';
  var BTN2 = 'font:inherit;font-weight:bold;padding:8px 14px;border-radius:4px;border:1px solid #293378;background:#fff;color:#293378;cursor:pointer;margin:4px 6px 0 0';
  var SEL = 'font:inherit;padding:4px 6px;border:1px solid #D1D5DB;border-radius:4px;max-width:100%';
  var HEAD = '<div data-t="bar" style="display:flex;align-items:center;gap:8px;background:#293378;color:#fff;padding:10px 14px;border-radius:8px 8px 0 0;font-weight:bold;cursor:move;user-select:none"><span style="flex:1">🧪 Testeur de filtres TdB RPE</span>';
  var box = D.createElement('div');
  box.id = 'ldTest';
  box.style.cssText = 'position:fixed;z-index:999999;left:16px;bottom:16px;width:480px;max-width:calc(100vw - 32px);max-height:85vh;overflow:auto;background:#fff;border:1px solid #D1D5DB;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.2);font:13px/1.45 Marianne,Arial,sans-serif;color:#0D1440';
  D.body.appendChild(box);
  function drag() {
    var bar = box.querySelector('[data-t="bar"]'); if (!bar) return;
    bar.onmousedown = function (ev) {
      if (ev.button !== 0 || ev.target.closest('button')) return;
      var r = box.getBoundingClientRect(), dx = ev.clientX - r.left, dy = ev.clientY - r.top;
      box.style.left = r.left + 'px'; box.style.top = r.top + 'px'; box.style.bottom = 'auto';
      function mv(e) { box.style.left = Math.max(0, Math.min(W.innerWidth - 80, e.clientX - dx)) + 'px'; box.style.top = Math.max(0, Math.min(W.innerHeight - 40, e.clientY - dy)) + 'px'; }
      function up() { D.removeEventListener('mousemove', mv); D.removeEventListener('mouseup', up); }
      D.addEventListener('mousemove', mv); D.addEventListener('mouseup', up); ev.preventDefault();
    };
  }
  function ui(body) {
    box.innerHTML = HEAD + '<button type="button" data-t="x" title="Fermer" style="background:none;border:0;color:#fff;font-size:16px;cursor:pointer">✕</button></div><div style="padding:12px 14px">' + body + '</div>';
    box.querySelector('[data-t="x"]').onclick = function () { R.stop = true; box.remove(); };
    drag();
  }
  var R = { stop: false, delay: 1500, pages: [], inv: {}, vals: {}, vchk: {}, an: [], tko: [], tchk: {}, cko: [], cchk: {}, tests: [], skip: [], log: [], fn: [], lost: [], atLoad: [], tsrc: 0, clearHow: '', clearBad: [] };
  if (!W.ddCtrl || !W.ddCtrl.changePage) {
    ui('<p style="margin:0 0 8px">Ce favori s\'utilise <b>dans le tableau de bord RPE</b> : ouvrez-le puis cliquez de nouveau sur le favori.</p>' + (opt.home ? '<a href="' + h(opt.home) + '" style="' + BTN + ';display:inline-block;text-decoration:none">📊 Ouvrir le tableau de bord</a>' : ''));
    return;
  }
  var FO = W.FilterOperand || W.ddCtrl.FilterOperand;
  try { for (var k in W.ddCtrl) { if (typeof W.ddCtrl[k] === 'function' && /filter|clear|reset|remove|variable/i.test(k)) R.fn.push(k); } } catch (e) { R.log.push('lecture ddCtrl impossible'); }

  /* ---- pages du menu ---- */
  (function () {
    var titles = {}, seen = {};
    arr(D.querySelectorAll('[id$="_0_menu_title_text"]')).forEach(function (e) { titles[e.id.replace(/_0_menu_title_text$/, '')] = tx(e); });
    var menu = Object.keys(titles).sort(function (a, b) { return a.length - b.length; });
    arr(D.querySelectorAll('.dashboard_page[role="main"][uid]')).forEach(function (e) {
      var id = e.id; if (seen[id] || !titles[id] || /^(Portail|DDAudit|Focus_sur)/i.test(id)) return; seen[id] = 1;
      var path = [];
      menu.forEach(function (m) { if (m !== id && id.indexOf(m + '_') === 0) path.push(titles[m]); });
      if (path.length && /tableau de bord/i.test(path[0])) path.shift();
      var title = titles[id];
      R.pages.push({ id: id, uid: e.getAttribute('uid'), rub: path[0] || title, name: path.concat([title]).join(' > '), tp: /tableau.personnalis/i.test(title + ' ' + id) });
    });
  })();
  if (!R.pages.length) { ui('<p style="margin:0">Aucune page du menu détectée : attendez la fin du chargement du tableau de bord puis relancez le favori.</p>'); return; }

  /* ---- lecture du panneau de filtres (état propre à la page affichée) ---- */
  function el(id, pg) {
    var L = D.querySelectorAll('[id="' + id + '"]'), f = null;
    for (var i = 0; i < L.length; i++) { if (vis(L[i]) || (pg && pg.contains(L[i]))) return L[i]; if (!f) f = L[i]; }
    return pg ? null : f;
  }
  function sx(d, pg) { return el('dimName' + d + 'false', pg) ? 'false' : 'true'; }
  function factive(f) { return !!f && !(Array.isArray(f) && (!f.length || (f.length === 1 && (f[0] === 'All' || f[0] === 0)))); }
  function panelDims(pg) {
    var r = [], hid = {};
    arr(D.querySelectorAll('span[id^="dimName"]')).forEach(function (e) {
      if (!(vis(e) || pg.contains(e))) return;
      var k = e.id.replace(/^dimName/, '').replace(/(false|true)$/, ''); if (!k || r.indexOf(k) >= 0) return;
      r.push(k);
      var t = el('dim' + k + sx(k, pg), pg); if (t && t.style.display === 'none') hid[k] = 1;
    });
    return { dims: r, hid: hid };
  }
  function allDims() { return uniq(arr(D.querySelectorAll('span[id^="dimName"]')).map(function (e) { return e.id.replace(/^dimName/, '').replace(/(false|true)$/, ''); }).filter(Boolean)); }
  function operand(d) {
    try { if (factive(W.ddCtrl.getDimensionFilter(d))) { var o = W.ddCtrl.getFilterOperandByDim(d); if (o) return { dimId: o.dimId || d, member: o.member, h: o.h, l: o.l, memberFormated: o.memberFormated, bExcludeFilter: !!o.bExcludeFilter }; } } catch (e) { R.log.push('lecture ' + d + ' : ' + e.message); }
    return null;
  }
  function state(d, pg) {
    var api = [], u = [];
    try { var f = W.ddCtrl.getDimensionFilter(d); if (factive(f)) { var o = W.ddCtrl.getFilterOperandByDim(d); api = (o ? [].concat(o.member) : [].concat(f)).map(String); } } catch (e) { api = []; }
    var ms = el('M' + d + sx(d, pg), pg);
    if (ms && ms.options) {
      var s = arr(ms.options).filter(function (o) { return o.selected; }).map(function (o) { return o.text.trim(); }).filter(function (t) { return t && !ALL.test(t); });
      if (s.length && s.length < ms.options.length) u = s;
    }
    return { api: api, ui: u, k: JSON.stringify(api) + '|' + JSON.stringify(u) };
  }
  var NONE = { api: [], ui: [], k: '[]|[]' };
  function filtered(s) { return !!(s && (s.api.length || s.ui.length)); }
  function propag(now, b) { b = b || NONE; return filtered(now) && (!filtered(b) || now.k !== b.k); }
  function shown(s) { return (s.ui.join(', ') || s.api.join(', ')); }
  function values(d, pg) {
    var ms = el('M' + d + sx(d, pg), pg);
    return ms ? arr(ms.options).map(function (o) { return { v: o.value, l: o.text.trim() }; }).filter(function (o) { return o.v && !ALL.test(o.v) && !ALL.test(o.l); }) : [];
  }
  function hierOf(d, pg) {
    var s = sx(d, pg), hs = el('H' + d + s, pg), ls = el('L' + d + s, pg);
    return { h: hs && hs.options.length ? hs.options[Math.max(0, hs.selectedIndex)].value : '', L: ls ? arr(ls.options).map(function (o) { return o.value; }) : [], l: ls && ls.options.length ? ls.options[Math.max(0, ls.selectedIndex)].value : '' };
  }
  function dimName(d) {
    var sp = el('dimName' + d + 'false') || el('dimName' + d + 'true'), t = el('dim' + d + 'false') || el('dim' + d + 'true');
    return (opt.dn || {})[d] || (t && t.getAttribute('title')) || tx(sp) || d;
  }
  function isTerrOk(st, reg) { return st.api.indexOf(String(reg.v)) >= 0 || st.ui.map(function (x) { return x.toUpperCase(); }).indexOf(String(reg.l).toUpperCase()) >= 0; }
  /* données affichées : portlets de la page qui montrent "Pas de valeurs" */
  function dataCount(pg) {
    var P = arr(D.querySelectorAll('[id^="content_' + pg.id + '_"]')).filter(vis), n = 0;
    P.forEach(function (p) {
      var e = arr(p.querySelectorAll('.novalTable')).filter(vis).length || arr(p.querySelectorAll('.osm-noval-message')).filter(function (m) { return vis(m) && m.style.visibility !== 'hidden' && m.style.display !== 'none' && m.style.opacity !== '0'; }).length;
      if (e) n++;
    });
    return { p: P.length, n: n };
  }
  function emptied(b, a) { var room = Math.max(0, b.p - b.n); return room > 0 && a.n - b.n >= Math.max(1, Math.ceil(room / 2)); }

  /* ---- cases à cocher et sélecteurs de vue (variables DigDash) ---- */
  function controls(pg) {
    var o = {};
    arr(pg.querySelectorAll('.gwt-HTML input[type="checkbox"].custom-check')).filter(vis).forEach(function (c) {
      var pe = c.parentElement, kk = '';
      (pe && typeof pe.className === 'string' ? pe.className.split(/\s+/) : []).forEach(function (n) { var m = n.match(/^checkbox(\w+?)\d*$/i); if (m) kk = m[1].toUpperCase(); });
      var lab = pe ? tx(pe) : '';
      if (!lab) return;
      o['c|' + kk + '|' + lab.toLowerCase()] = { kind: 'ck', key: kk, label: lab, val: c.checked ? 'cochée' : 'décochée', el: c };
    });
    arr(pg.querySelectorAll('.variable-content')).filter(vis).forEach(function (v) {
      var tds = arr(v.querySelectorAll('td[id^="' + v.id + '_"]')).filter(function (t) { return tx(t); }), sl = v.querySelector('select'), opts = [], cur = '';
      if (tds.length > 1) { opts = tds.map(tx); tds.forEach(function (t) { if (/tdMemberSelected/.test(t.className)) cur = tx(t); }); }
      else if (sl && sl.options.length > 1) { opts = arr(sl.options).map(function (x) { return x.text.trim(); }); cur = sl.options[Math.max(0, sl.selectedIndex)].text.trim(); }
      if (opts.length < 2) return;
      o['v|' + opts.slice().sort().join('|').toLowerCase()] = { kind: tds.length > 1 ? 'td' : 'sel', label: opts.join(' / '), opts: opts, val: cur || opts[0], el: v };
    });
    return o;
  }
  function click(x) { ['mouseover', 'mousedown', 'mouseup', 'click'].forEach(function (n) { x.dispatchEvent(new MouseEvent(n, { bubbles: true, cancelable: true, view: W })); }); }
  async function setCtl(pg, id, val) {
    var c = controls(pg)[id]; if (!c) return false;
    if (c.val === val) return true;
    if (c.kind === 'ck') c.el.click();
    else if (c.kind === 'td') { var td = arr(c.el.querySelectorAll('td[id^="' + c.el.id + '_"]')).filter(function (t) { return tx(t) === val; })[0]; if (!td) return false; click(td); }
    else { var sl = c.el.querySelector('select'), ix = arr(sl.options).map(function (x) { return x.text.trim(); }).indexOf(val); if (ix < 0) return false; sl.selectedIndex = ix; sl.dispatchEvent(new Event('change', { bubbles: true })); }
    await sleep(Math.max(1200, R.delay));
    var n = controls(pg)[id];
    return !!n && n.val === val;
  }
  function linkedDim(d, ctl) { return Object.keys(ctl).some(function (id) { var c = ctl[id]; return c.kind === 'ck' && c.key && d.toUpperCase().indexOf(c.key) >= 0; }); }

  /* ---- tableaux personnalisés : éditeur AxisEditor et filtres propres (ed.chart.dmsel.dimsToFilter) ---- */
  async function capEd(pg) {
    var tb = arr(pg.querySelectorAll('.editToolbar')).filter(vis)[0];
    if (!tb) return null;
    var fid = tb.id.replace(/_editToolbar$/, ''), frame = D.getElementById(fid), src = tb.querySelector('.editTool.drag'), cap = {}, saved = [];
    function wrap(C, key) {
      if (!C) return;
      Object.getOwnPropertyNames(C.prototype).forEach(function (m) {
        var f = C.prototype[m];
        if (typeof f !== 'function' || m === 'constructor') return;
        saved.push([C.prototype, m, f]);
        C.prototype[m] = function () { if (!cap[key]) cap[key] = this; return f.apply(this, arguments); };
      });
    }
    wrap(W.AxisEditor, 'ed'); wrap(W.DragEditHandler, 'dh');
    try {
      var cell = frame && (frame.querySelector('td.tdvHeader') || frame.querySelector('td.tdValueMeasure') || frame.querySelector('thead td'));
      if (cell) { var r = cell.getBoundingClientRect(); cell.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 5, clientY: r.top + 5, button: 2 })); }
      await sleep(400);
      if (!cap.ed && src) { var dt = new DataTransfer(); src.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt })); await sleep(300); src.dispatchEvent(new DragEvent('dragend', { bubbles: true, cancelable: true, dataTransfer: dt })); }
    } catch (e) { R.log.push('éditeur : ' + e.message); } finally {
      saved.forEach(function (x) { x[0][x[1]] = x[2]; });
      D.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
      D.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    function findEd(o, d, seen) {
      if (!o || typeof o !== 'object' || d > 3 || seen.indexOf(o) >= 0 || !W.AxisEditor) return null;
      seen.push(o);
      if (o instanceof W.AxisEditor) return o;
      var ks = Object.keys(o);
      for (var i = 0; i < ks.length && i < 300; i++) { try { var x = findEd(o[ks[i]], d + 1, seen); if (x) return x; } catch (e) { continue; } }
      return null;
    }
    var ed = cap.ed || (cap.dh ? findEd(cap.dh, 0, []) : null);
    return ed ? { ed: ed, fid: fid } : null;
  }
  async function edOf(p, pg) {
    var I = R.inv[p.id], c = I && I.edc;
    if (c && D.getElementById(c.fid)) return c.ed;
    c = await capEd(pg); if (I) I.edc = c;
    return c ? c.ed : null;
  }
  function tfState(ed) {
    var o = {};
    try {
      (ed.chart.dmsel.dimsToFilter || []).forEach(function (f) {
        var id = f.dim && f.dim.id; if (!id) return;
        var t = '', m = [];
        try { t = f.getFilterString(); } catch (e) { t = ''; }
        try { m = (JSON.parse(JSON.stringify(f)).selectedMembers || []).map(String); } catch (e) { m = []; }
        if (t || m.length) o[id] = { txt: t || m.join(', '), mem: m, name: f.dim.name || id };
      });
    } catch (e) { return null; }
    return o;
  }
  function tfTerr(tf) { var r = null; Object.keys(tf || {}).forEach(function (d) { if (!r && TERRX.test(d)) r = tf[d]; }); return r; }
  function tfDim(dm, id) {
    var d = dm && dm.availableDim ? dm.availableDim[id] : null;
    if (d && typeof d === 'object') return d;
    try {
      var src = dm.dm || {}, found = null;
      Object.keys(src).forEach(function (k) {
        var v = src[k], a = Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.keys(v).map(function (x) { return v[x]; }) : []);
        a.forEach(function (x) { if (!found && x && x.id === id && Array.isArray(x.members)) found = x; });
      });
      return found;
    } catch (e) { return null; }
  }
  function tfMake(dm, id, members) {
    var FS = W.FilterSelection, dim = tfDim(dm, id);
    if (!FS || !dim) return null;
    var mem = Array.isArray(dim.members) ? members.filter(function (m) { return dim.members.indexOf(m) >= 0; }).slice(0, 1) : [];
    var f = null;
    members = members.slice(0, 1);
    if (mem.length) f = new FS(dim, -1, -1, mem.map(function (m) { return dim.members.indexOf(m); }), mem.slice(), undefined, 0, undefined);
    else if (dim.membersOnServer || !Array.isArray(dim.members)) f = new FS(dim, -1, -1, [], members.slice(), undefined, 0, undefined);
    if (f) { try { f.recalcIds(); } catch (e) { /* ignore */ } }
    return f;
  }
  function tpDims(ed) {
    try { var a = ed.chart.dmsel.availableDim || {}; return Object.keys(a); } catch (e) { return []; }
  }
  function tpDump(ed) {
    try {
      var dm = ed.chart.dmsel, o = [];
      Object.keys(dm).forEach(function (k) { if (/filter|nav|exclu/i.test(k)) { var v = dm[k]; o.push(k + ':' + (Array.isArray(v) ? 'liste(' + v.length + ')' : v && typeof v === 'object' ? 'objet(' + Object.keys(v).slice(0, 8).join(',') + ')' : typeof v)); } });
      return o.join(' | ');
    } catch (e) { return 'lecture impossible : ' + e.message; }
  }

  /* ---- actions sur le tableau de bord ---- */
  async function goto(p) {
    var pg = D.getElementById(p.id);
    if (!pg) return null;
    if (!vis(pg)) {
      try { W.ddCtrl.changePage(p.uid); } catch (e) { R.log.push('changePage ' + p.name + ' : ' + e.message); }
      var t0 = Date.now();
      while (!vis(pg) && Date.now() - t0 < 30000) await sleep(300);
      if (!vis(pg)) return null;
    }
    await sleep(R.delay);
    return pg;
  }
  function uiSelect(d, pg, val) {
    var ms = el('M' + d + sx(d, pg), pg); if (!ms) return false;
    var hit = false;
    arr(ms.options).forEach(function (o) { var on = val == null ? (ALL.test(o.text.trim()) || ALL.test(o.value)) : o.value === String(val); o.selected = on; if (on) hit = true; });
    if (!hit && val != null) return false;
    ms.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  function isSet(p, pg) { var s = state(p.d, pg); return p.d === TERR ? isTerrOk(s, { v: p.v, l: p.l }) : filtered(s) && (s.api.indexOf(String(p.v)) >= 0 || s.ui.indexOf(p.l) >= 0); }
  async function setMany(list, pg) {
    var w = Math.max(1200, R.delay);
    try { W.ddCtrl.beginSelection(); list.forEach(function (p) { W.ddCtrl.filter(new FO(p.d, p.v, p.h || null, p.lv || null, p.l, false, false)); }); W.ddCtrl.commitSelection(); } catch (e) { R.log.push('application groupée : ' + e.message); try { W.ddCtrl.commitSelection(); } catch (e2) { /* ignore */ } }
    await sleep(w);
    var ko = list.filter(function (p) { return !isSet(p, pg); });
    for (var i = 0; i < ko.length; i++) {
      var p = ko[i];
      try { W.ddCtrl.beginSelection(); W.ddCtrl.filter(new FO(p.d, [p.v], p.h || '', p.lv || '', [p.l], false, false)); W.ddCtrl.commitSelection(); } catch (e) { R.log.push('application ' + p.d + ' : ' + e.message); }
      await sleep(900);
      if (!isSet(p, pg) && uiSelect(p.d, pg, p.v)) await sleep(w);
    }
    return list.filter(function (p) { return isSet(p, pg); });
  }
  /* remise à zéro d'une dimension : méthodes essayées dans l'ordre, la première qui marche sans toucher aux autres filtres est retenue */
  var CLR = [
    ['panneau (Tous)', function (d, pg) { return uiSelect(d, pg, null); }],
    ['filter(FilterOperand All)', function (d) { W.ddCtrl.beginSelection(); W.ddCtrl.filter(new FO(d, 'All', null, null, 'All', false, false)); W.ddCtrl.commitSelection(); return true; }],
    ['filter(dim, All)', function (d) { W.ddCtrl.filter(d, 'All'); return true; }],
    ['removeFilters(dim)', function (d) { if (typeof W.ddCtrl.removeFilters !== 'function') return false; W.ddCtrl.removeFilters(d); return true; }],
    ['clearSelection(dim)', function (d) { if (typeof W.ddCtrl.clearSelection !== 'function') return false; W.ddCtrl.clearSelection(d); return true; }]
  ];
  async function reapply(o) { try { W.ddCtrl.beginSelection(); W.ddCtrl.filter(new FO(o.dimId, o.member, o.h, o.l, o.memberFormated, false, o.bExcludeFilter)); W.ddCtrl.commitSelection(); } catch (e) { R.log.push('remise ' + o.dimId + ' : ' + e.message); } await sleep(900); }
  async function clearDim(d, pg) {
    var others = panelDims(pg).dims.filter(function (x) { return x !== d; }), snap = {}, ops = {};
    others.forEach(function (x) { snap[x] = state(x, pg); if (filtered(snap[x])) ops[x] = operand(x); });
    var order = CLR.slice();
    if (R.clearHow) order.sort(function (a, b) { return (b[0] === R.clearHow) - (a[0] === R.clearHow); });
    for (var i = 0; i < order.length; i++) {
      var m = order[i]; if (R.clearBad.indexOf(m[0]) >= 0) continue;
      var tried = false;
      try { tried = m[1](d, pg); } catch (e) { try { W.ddCtrl.commitSelection(); } catch (e2) { /* ignore */ } tried = false; }
      if (!tried) continue;
      await sleep(Math.max(900, R.delay * 0.7));
      var hurt = others.filter(function (x) { return state(x, pg).k !== snap[x].k; });
      if (hurt.length) {
        R.clearBad.push(m[0]); R.log.push('méthode "' + m[0] + '" écartée : elle modifie aussi ' + hurt.join(', '));
        for (var j = 0; j < hurt.length; j++) { if (ops[hurt[j]]) await reapply(ops[hurt[j]]); else uiSelect(hurt[j], pg, null); }
        await sleep(600);
      }
      if (!filtered(state(d, pg))) { if (!hurt.length) { R.clearHow = m[0]; return true; } }
    }
    return !filtered(state(d, pg));
  }
  async function restoreDim(d, pg, base, op) {
    if (filtered(base) && op) await reapply(op);
    else if (!filtered(base)) await clearDim(d, pg);
    return state(d, pg).k === (base || NONE).k;
  }

  /* ---- écran 1 : choix des pages ---- */
  var rubs = [];
  R.pages.forEach(function (p) { if (rubs.indexOf(p.rub) < 0) rubs.push(p.rub); });
  var TPB = ' <span style="background:#E2E8FB;color:#293378;border-radius:8px;padding:0 6px;font-size:11px;font-weight:bold">tableau perso.</span>';
  ui('<p style="margin:0 0 8px">Cochez les pages à tester : chacune sert de <b>page d\'origine</b> et de <b>page contrôlée</b>. Les autres pages ne sont pas ouvertes.</p>' +
    '<div style="max-height:260px;overflow:auto;border:1px solid #E5E7EB;border-radius:4px;padding:6px 8px">' + rubs.map(function (r, i) {
      var ps = R.pages.filter(function (p) { return p.rub === r; });
      return '<details' + (i === 0 ? ' open' : '') + ' style="margin:2px 0"><summary style="cursor:pointer"><label><input type="checkbox" data-t="rub" data-r="' + i + '"> <b>' + h(r) + '</b></label> <span style="color:#6B7280">(' + ps.length + ')</span></summary>' +
        ps.map(function (p) { return '<label style="display:block;margin-left:22px"><input type="checkbox" data-t="pg" data-r="' + i + '" data-id="' + h(p.id) + '"> ' + h(p.name.split(' > ').slice(1).join(' > ') || p.name) + (p.tp ? TPB : '') + '</label>'; }).join('') + '</details>';
    }).join('') + '</div>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Règles à contrôler</div>' +
    '<label style="display:block"><input type="checkbox" data-t="o" data-k="terr" checked> A. Territoire : bascule partout (pages et tableaux personnalisés)</label>' +
    '<label style="display:block"><input type="checkbox" data-t="o" data-k="dims" checked> B. Autres dimensions (hors dates) : jamais filtrées ailleurs</label>' +
    '<label style="display:block"><input type="checkbox" data-t="o" data-k="ctl" checked> C. Cases à cocher et sélecteurs de vue : même état partout</label>' +
    '<label style="display:block"><input type="checkbox" data-t="o" data-k="tp" checked> Tableaux personnalisés aussi comme origine (filtres posés dans le tableau)</label>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Attente après chaque changement de page</div>' +
    '<select data-t="delay" style="' + SEL + '"><option value="1000">1 s (connexion rapide)</option><option value="1500" selected>1,5 s</option><option value="2500">2,5 s</option><option value="4000">4 s (connexion lente)</option></select>' +
    '<p data-t="est" style="margin:10px 0 0;color:#374151"></p>' +
    '<div style="background:#FFF4D6;border-radius:6px;padding:8px 10px;margin-top:8px">Pendant le test, <b>ne touchez pas au tableau de bord</b>. La fenêtre peut être déplacée par sa barre de titre.</div>' +
    '<button type="button" data-t="go" style="' + BTN + ';margin-top:10px">Étape suivante : lire les pages</button>');
  function cfg() {
    var ids = arr(box.querySelectorAll('[data-t="pg"]')).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute('data-id'); }), o = {};
    arr(box.querySelectorAll('[data-t="o"]')).forEach(function (c) { o[c.getAttribute('data-k')] = c.checked; });
    var P = R.pages.filter(function (p) { return ids.indexOf(p.id) >= 0; }), n = P.length, src = P.filter(function (p) { return !p.tp || o.tp; }).length, dl = +box.querySelector('[data-t="delay"]').value;
    var visits = 2 * n + src * (n + 2), min = Math.ceil((visits * (dl + 1000) + 30 * 3000) / 60000);
    return { P: P, o: o, delay: dl, n: n, src: src, min: min };
  }
  function est() {
    var c = cfg();
    box.querySelector('[data-t="est"]').innerHTML = c.n < 2 ? 'Cochez au moins <b>2 pages</b>.' : '<b>' + pl(c.n, 'page') + '</b> cochée' + (c.n > 1 ? 's' : '') + ' : durée estimée <b>environ ' + c.min + ' min</b>.';
    box.querySelector('[data-t="go"]').disabled = c.n < 2 || !(c.o.terr || c.o.dims || c.o.ctl);
  }
  arr(box.querySelectorAll('[data-t="rub"]')).forEach(function (c) { c.onchange = function () { arr(box.querySelectorAll('[data-t="pg"][data-r="' + c.getAttribute('data-r') + '"]')).forEach(function (x) { x.checked = c.checked; }); est(); }; });
  arr(box.querySelectorAll('[data-t="pg"],[data-t="o"],[data-t="delay"]')).forEach(function (x) { x.onchange = est; });
  est();
  box.querySelector('[data-t="go"]').onclick = function () { inventory(cfg()); };

  /* ---- progression ---- */
  function prog(phase, i, n, sub) {
    var pc = n ? Math.round(100 * i / n) : 0;
    box.innerHTML = HEAD + '</div><div style="padding:12px 14px">' +
      '<div style="font-weight:bold">' + h(phase) + '</div><div style="color:#374151;margin:2px 0 8px">' + h(sub || '') + '</div>' +
      '<div style="height:8px;background:#E5E7EB;border-radius:4px;overflow:hidden"><div style="height:8px;width:' + pc + '%;background:#406BDE"></div></div>' +
      '<div style="display:flex;justify-content:space-between;color:#6B7280;font-size:12px;margin-top:4px"><span>' + i + ' / ' + n + '</span><span>' + pl(R.an.length, 'propagation') + ' | ' + pl(R.tko.length, 'bascule ratée', 'bascules ratées') + ' | ' + pl(R.cko.length, 'écart', 'écarts') + ' cases/vues</span></div>' +
      '<button type="button" data-t="stop" style="' + BTN2 + ';margin-top:10px">' + (R.stop ? 'Arrêt en cours...' : 'Arrêter et voir la synthèse') + '</button></div>';
    box.querySelector('[data-t="stop"]').onclick = function () { R.stop = true; this.textContent = 'Arrêt en cours...'; };
    drag();
  }

  /* ---- étape 1 : lecture des pages cochées ---- */
  async function inventory(c) {
    R.c = c; R.delay = c.delay; R.t0 = new Date(); R.url = location.href.replace(/([?&]pass=)[^&]*/, '$1***');
    var AD = allDims(), i;
    for (i = 0; i < c.P.length && !R.stop; i++) {
      var P0 = c.P[i];
      prog('Étape 1/3 : lecture des pages', i, c.P.length, P0.name);
      var pg = await goto(P0);
      if (!pg) { R.skip.push({ p: P0.name, d: '', why: 'page non affichée' }); continue; }
      var pd = panelDims(pg), ctl = controls(pg), inv = { dims: pd.dims, hid: pd.hid, vals: {}, hier: {}, base: {}, op: {}, ctl: {}, data: dataCount(pg) };
      Object.keys(ctl).forEach(function (id) { inv.ctl[id] = { label: ctl[id].label, val: ctl[id].val, opts: ctl[id].opts }; });
      pd.dims.forEach(function (d) { inv.vals[d] = values(d, pg); inv.hier[d] = hierOf(d, pg); });
      AD.forEach(function (d) { inv.base[d] = state(d, pg); if (filtered(inv.base[d])) inv.op[d] = operand(d); });
      pd.dims.forEach(function (d) { if (!TERRX.test(d) && !DATEX.test(d) && !pd.hid[d] && filtered(inv.base[d])) R.atLoad.push({ p: P0.name, d: d, v: shown(inv.base[d]) }); });
      inv.link = {}; pd.dims.forEach(function (d) { if (linkedDim(d, ctl)) inv.link[d] = 1; });
      R.inv[P0.id] = inv;
      if (P0.tp) {
        var ed = await edOf(P0, pg);
        inv.tf0 = ed ? tfState(ed) : null; inv.tpd = ed ? tpDims(ed) : [];
        if (!ed) R.skip.push({ p: P0.name, d: 'filtres du tableau', why: 'éditeur du tableau introuvable : seuls les filtres du tableau de bord sont contrôlés' });
        else R.log.push('tableau ' + P0.name + ' : ' + tpDump(ed));
      }
    }
    if (R.stop) { R.t1 = new Date(); R.interrupted = true; done(); return; }
    valuesScreen();
  }
  function testable(d, I) { return !TERRX.test(d) && !DATEX.test(d) && !I.hid[d] && !I.link[d]; }

  /* ---- étape 2 : valeurs de test (proposées à partir des valeurs lues) ---- */
  function valuesScreen() {
    var V = R.vals, order = [];
    R.c.P.forEach(function (p) {
      var I = R.inv[p.id]; if (!I) return;
      I.dims.forEach(function (d) {
        if (!testable(d, I)) return;
        if (!V[d]) { V[d] = { pages: 0, cands: [], pick: 0 }; order.push(d); }
        V[d].pages++;
        (I.vals[d] || []).forEach(function (o) { if (!V[d].cands.some(function (x) { return x.v === o.v; })) V[d].cands.push(o); });
      });
    });
    order.forEach(function (d) {
      var c = V[d].cands;
      c.sort(function (a, b) { return (WEAK.test(a.l) ? 1 : 0) - (WEAK.test(b.l) ? 1 : 0); });
      V[d].pick = 0;
    });
    order.sort(function (a, b) { return V[b].pages - V[a].pages || dimName(a).localeCompare(dimName(b)); });
    R.vorder = order;
    if (!R.c.o.dims || !order.length) { run(); return; }
    ui('<p style="margin:0 0 8px"><b>' + pl(order.length, 'dimension') + '</b> à tester. Valeur proposée pour chacune (modifiable). Avant usage, le testeur vérifie qu\'elle affiche des données ; sinon il essaie les valeurs suivantes.</p>' +
      '<div style="max-height:320px;overflow:auto;border:1px solid #E5E7EB;border-radius:4px"><table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="background:#E3E5F1"><th style="text-align:left;padding:4px 6px">Dimension</th><th style="padding:4px 6px">Pages</th><th style="text-align:left;padding:4px 6px">Valeur de test</th></tr>' +
      order.map(function (d, i) {
        var x = V[d];
        return '<tr style="border-bottom:1px solid #E5E7EB"><td style="padding:4px 6px"><label><input type="checkbox" data-t="use" data-i="' + i + '" checked> ' + h(dimName(d)) + '</label></td><td style="text-align:center">' + x.pages + '</td><td style="padding:4px 6px">' +
          (x.cands.length ? '<select data-t="val" data-i="' + i + '" style="' + SEL + ';width:100%">' + x.cands.map(function (o, j) { return '<option value="' + j + '">' + h(o.l) + '</option>'; }).join('') + '</select>' : '<span style="color:#A31515">aucune valeur lue</span>') + '</td></tr>';
      }).join('') + '</table></div>' +
      '<button type="button" data-t="run" style="' + BTN + ';margin-top:10px">Lancer le test</button>');
    box.querySelector('[data-t="run"]').onclick = function () {
      arr(box.querySelectorAll('[data-t="val"]')).forEach(function (s) { V[order[+s.getAttribute('data-i')]].pick = +s.value; });
      arr(box.querySelectorAll('[data-t="use"]')).forEach(function (c) { if (!c.checked) V[order[+c.getAttribute('data-i')]].off = true; });
      run();
    };
  }
  /* valeur vérifiée sur une page : appliquée seule, conservée si les données ne disparaissent pas */
  async function checkVal(d, pg, S) {
    var V = R.vals[d], q = R.vchk[d];
    if (q) return q.ok ? q : null;
    q = R.vchk[d] = { ok: false, tried: [], page: S.name };
    var I = R.inv[S.id], hv = I.hier[d] || {}, idx = [V.pick].concat(V.cands.map(function (x, j) { return j; }).filter(function (j) { return j !== V.pick; }));
    for (var n = 0; n < idx.length && n < 4 && !R.stop; n++) {
      var o = V.cands[idx[n]];
      if (I.base[d] && (I.base[d].api.indexOf(String(o.v)) >= 0 || I.base[d].ui.indexOf(o.l) >= 0)) continue;
      var b = dataCount(pg), A = await setMany([{ d: d, v: o.v, l: o.l, h: hv.h, lv: hv.l }], pg);
      if (!A.length) { q.tried.push(o.l + ' (non appliquée)'); continue; }
      await sleep(600);
      var a = dataCount(pg), emp = emptied(b, a);
      if (!(await restoreDim(d, pg, I.base[d], I.op[d]))) { R.abortMsg = 'Impossible de remettre le filtre "' + dimName(d) + '" sur ' + S.name + ' : aucune méthode de remise à zéro ne fonctionne (voir le journal technique).'; return null; }
      if (emp) { q.tried.push(o.l + ' (Pas de valeurs)'); continue; }
      q.ok = true; q.v = o.v; q.l = o.l; q.h = hv.h; q.lv = hv.l;
      return q;
    }
    return null;
  }

  /* ---- étape 3 : tests ---- */
  async function run() {
    var c = R.c, ALLP = c.P.filter(function (p) { return R.inv[p.id]; }), i, j, q;
    var REG = ((opt.terr || {}).regions || []).slice(), ri = 0, curT = null, firstT = null, abort = '';
    if (!REG.length) ALLP.some(function (p) { var v = (R.inv[p.id].vals[TERR] || []); if (v.length) { REG = v; return true; } return false; });
    var SRC = ALLP.filter(function (p) { return !p.tp || c.o.tp; });
    function hasD(T, d) { var I = R.inv[T.id]; return I.dims.indexOf(d) >= 0 && !I.hid[d]; }
    function bs(T, d) { return R.inv[T.id].base[d] || NONE; }
    for (i = 0; i < SRC.length && !R.stop && !abort; i++) {
      var S = SRC[i], I = R.inv[S.id], reg = null, list = [], tOn = false, AD = [], CT = [], tpSet = [];
      prog('Étape 3/3 : tests depuis chaque page', i, SRC.length, 'Réglages posés sur ' + S.name);
      var pgS = await goto(S); if (!pgS) { R.skip.push({ p: S.name, d: '', why: 'page non affichée' }); continue; }
      if (c.o.terr && REG.length) {
        for (q = 0; q < REG.length && !reg; q++) { var cand = REG[(ri + q) % REG.length]; if ((!curT || cand.v !== curT.v) && !isTerrOk(state(TERR, pgS), cand)) reg = cand; }
        ri++;
      }
      if (!S.tp) {
        /* page classique : territoire et dimensions par le panneau de filtres */
        var dims = c.o.dims ? I.dims.filter(function (d) { return testable(d, I) && R.vals[d] && !R.vals[d].off; }) : [];
        for (j = 0; j < dims.length && !R.stop; j++) {
          prog('Étape 3/3 : tests depuis chaque page', i, SRC.length, S.name + ' : vérification de la valeur de ' + dimName(dims[j]));
          var vq = await checkVal(dims[j], pgS, S);
          if (R.abortMsg) break;
          if (vq) list.push({ d: dims[j], v: vq.v, l: vq.l, h: vq.h, lv: vq.lv });
          else R.skip.push({ p: S.name, d: dimName(dims[j]), why: R.vchk[dims[j]] && R.vchk[dims[j]].tried.length ? 'aucune valeur avec données (' + R.vchk[dims[j]].tried.join(', ') + ')' : 'aucune valeur de test' });
        }
        if (R.abortMsg) { abort = R.abortMsg; break; }
        if (reg && hasD(S, TERR)) {
          var hr = I.hier[TERR] || {}, lv = (hr.L || []).filter(function (x) { return /r[ée]gion/i.test(x); })[0] || ((opt.terr || {}).L || [])[0] || '';
          list.push({ d: TERR, v: reg.v, l: reg.l, h: hr.h || (opt.terr || {}).h, lv: lv });
        } else if (reg) R.skip.push({ p: S.name, d: dimName(TERR), why: 'territoire absent du panneau de la page : pas d\'origine possible' });
        prog('Étape 3/3 : tests depuis chaque page', i, SRC.length, 'Réglages posés sur ' + S.name);
        var A = list.length ? await setMany(list, pgS) : [];
        list.forEach(function (p) { if (A.indexOf(p) < 0) R.skip.push({ p: S.name, d: dimName(p.d), why: p.d === TERR ? 'territoire non applicable par script' : 'valeur non appliquée par script' }); });
        tOn = A.some(function (p) { return p.d === TERR; });
        AD = A.filter(function (p) { return p.d !== TERR; });
      } else {
        /* tableau personnalisé : territoire et dimensions posés dans les filtres propres du tableau */
        var ed = await edOf(S, pgS), dm = ed && ed.chart && ed.chart.dmsel;
        if (!dm) { R.skip.push({ p: S.name, d: 'filtres du tableau', why: 'éditeur introuvable : le tableau ne peut pas servir d\'origine' }); continue; }
        var keep = (dm.dimsToFilter || []).map(function (f) { return f.clone ? f.clone() : f; }), avail = tpDims(ed), ex0 = {};
        try { var e0 = dm.dimensionsToExcludeForNavigation || {}; Object.keys(e0).forEach(function (x) { ex0[x] = e0[x]; }); } catch (e) { /* ignore */ }
        I.keep = keep; I.ex0 = ex0;
        if (reg) {
          var td = [TERR, 'C_REGION_ID', 'C_LBLREGION'].filter(function (x) { return avail.indexOf(x) >= 0; })[0];
          if (td) tpSet.push({ d: td, mem: [td === 'C_LBLREGION' ? reg.l : String(reg.v)], v: reg.v, l: reg.l, terr: true });
          else R.skip.push({ p: S.name, d: dimName(TERR), why: 'aucune dimension territoire dans le modèle du tableau' });
        }
        if (c.o.dims) Object.keys(R.vchk).forEach(function (d) { var x = R.vchk[d]; if (x.ok && avail.indexOf(d) >= 0) tpSet.push({ d: d, mem: (tfDim(dm, d) && Array.isArray(tfDim(dm, d).members) && tfDim(dm, d).members.indexOf(x.l) >= 0) ? [x.l] : [String(x.v)], v: x.v, l: x.l }); });
        var okSet = [];
        tpSet.forEach(function (p) {
          var f = tfMake(dm, p.d, p.mem);
          if (!f) { R.skip.push({ p: S.name, d: dimName(p.d), why: 'filtre du tableau non constructible' }); return; }
          try { if (dm.setFilter(f) === false) throw new Error('refusé'); var ex = dm.dimensionsToExcludeForNavigation || (dm.dimensionsToExcludeForNavigation = {}); ex[p.d] = true; okSet.push(p); } catch (e) { R.skip.push({ p: S.name, d: dimName(p.d), why: 'filtre du tableau refusé : ' + (e.message || e) }); }
        });
        try { ed.refreshDM(); } catch (e) { try { ed.onDimFilterChange(); } catch (e2) { R.log.push('rafraîchissement ' + S.name + ' : ' + (e2.message || e2)); } }
        await sleep(Math.max(1500, R.delay));
        tOn = okSet.some(function (p) { return p.terr; });
        AD = okSet.filter(function (p) { return !p.terr; }).map(function (p) { return { d: p.d, v: p.v, l: p.l }; });
        tpSet = okSet;
      }
      if (c.o.ctl) {
        var ctl = controls(pgS);
        for (q = 0; q < Object.keys(ctl).length && !R.stop; q++) {
          var id = Object.keys(ctl)[q], cc = ctl[id], nv = cc.kind === 'ck' ? (cc.val === 'cochée' ? 'décochée' : 'cochée') : cc.opts.filter(function (o) { return o !== cc.val; })[0];
          if (await setCtl(pgS, id, nv)) CT.push({ id: id, label: cc.label, from: cc.val, to: nv });
          else R.skip.push({ p: S.name, d: cc.label, why: 'changement de la case ou de la vue impossible par script' });
        }
      }
      if (tOn) { curT = reg; R.tsrc++; if (!firstT) firstT = S; }
      if (AD.length) R.tests.push({ p: S.name, tp: !!S.tp, dims: AD.map(function (p) { return p.d; }) });
      if (!tOn && !AD.length && !CT.length) continue;
      var adn = AD.map(function (p) { return p.d; }), dirty = [];
      var TG = ALLP.filter(function (p) { return p !== S; });
      for (j = 0; j < TG.length && !R.stop; j++) {
        var T = TG[j], TI = R.inv[T.id], hit = false;
        prog('Étape 3/3 : tests depuis chaque page', i, SRC.length, S.name + ' : contrôle de ' + T.name);
        var pgT = await goto(T); if (!pgT) continue;
        var ted = T.tp ? await edOf(T, pgT) : null, tf = ted ? tfState(ted) : null, tf0 = TI.tf0;
        if (tOn) {
          var st = state(TERR, pgT), ot = T.tp ? tfTerr(tf) : null, why = '', obs = '', lisible = hasD(T, TERR) || filtered(st) || !!ot;
          if (!lisible) R.skip.push({ p: T.name, d: dimName(TERR), why: 'territoire non lisible sur cette page (ni panneau, ni filtre du tableau)' });
          else {
            var ck = R.tchk[T.name] = R.tchk[T.name] || { n: 0, ko: 0, tp: !!T.tp };
            ck.n++;
            if ((hasD(T, TERR) || filtered(st)) && !isTerrOk(st, reg)) { why = T.tp ? 'territoire du tableau de bord non appliqué au tableau' : 'la page garde son territoire'; obs = shown(st) || 'aucun territoire'; }
            if (ot && ot.mem.indexOf(String(reg.v)) < 0 && String(ot.txt).toUpperCase().indexOf(String(reg.l).toUpperCase()) < 0) { why = 'le filtre territoire du tableau reste sur son territoire'; obs = ot.txt; }
            if (why) { ck.ko++; ck.last = obs; ck.why = why; R.tko.push({ s: S.name, stp: !!S.tp, v: reg.l, t: T.name, tp: !!T.tp, why: why, obs: obs }); }
          }
        }
        AD.forEach(function (p) {
          var s2 = state(p.d, pgT);
          if (propag(s2, bs(T, p.d))) { hit = true; R.an.push({ sid: S.id, s: S.name, stp: !!S.tp, d: p.d, dn: dimName(p.d), v: p.l, t: T.name, tp: !!T.tp, via: 'panneau', inP: hasD(T, p.d), obs: shown(s2), apiOnly: !s2.ui.length }); }
          var a = tf && tf[p.d], a0 = tf0 && tf0[p.d];
          if (a && (!a0 || a0.txt !== a.txt)) R.an.push({ sid: S.id, s: S.name, stp: !!S.tp, d: p.d, dn: dimName(p.d), v: p.l, t: T.name, tp: true, via: 'tableau', inP: true, obs: a.txt, apiOnly: false });
        });
        if (CT.length) {
          var tc = controls(pgT);
          CT.forEach(function (x) {
            if (!tc[x.id]) return;
            var r = R.cchk[x.id] = R.cchk[x.id] || { label: x.label, n: 0, ko: 0, pages: {} };
            r.n++; r.pages[T.name] = 1;
            if (tc[x.id].val !== x.to) { r.ko++; R.cko.push({ s: S.name, c: x.label, set: x.to, t: T.name, obs: tc[x.id].val }); }
            else if (tc[x.id].val !== (TI.ctl[x.id] || {}).val) hit = true;
          });
        }
        if (hit) dirty.push(T);
      }
      /* retour à la page d'origine : contrôle de conservation puis remise */
      pgS = await goto(S);
      if (pgS) {
        if (!S.tp) {
          for (j = 0; j < AD.length; j++) {
            if (!filtered(state(AD[j].d, pgS))) R.lost.push({ p: S.name, d: dimName(AD[j].d) });
            if (!(await restoreDim(AD[j].d, pgS, I.base[AD[j].d], I.op[AD[j].d]))) { abort = 'Impossible de remettre le filtre "' + dimName(AD[j].d) + '" sur ' + S.name + '.'; break; }
          }
        } else {
          var ed2 = await edOf(S, pgS), dm2 = ed2 && ed2.chart && ed2.chart.dmsel;
          if (dm2) {
            var now = tfState(ed2) || {};
            tpSet.forEach(function (p) { if (!now[p.d]) R.lost.push({ p: S.name, d: dimName(p.d) + ' (filtre du tableau)' }); });
            try { dm2.removeFilters(); (I.keep || []).forEach(function (f) { dm2.setFilter(f.clone ? f.clone() : f); }); dm2.dimensionsToExcludeForNavigation = I.ex0 || {}; ed2.refreshDM(); } catch (e) { abort = 'Impossible de remettre les filtres du tableau ' + S.name + ' : ' + (e.message || e); }
            await sleep(Math.max(1200, R.delay));
          }
        }
        for (j = 0; j < CT.length && !abort; j++) { if (!(await setCtl(pgS, CT[j].id, CT[j].from))) R.log.push('case/vue "' + CT[j].label + '" non remise sur ' + S.name); }
      }
      for (j = 0; j < dirty.length && !abort && !R.stop; j++) {
        prog('Étape 3/3 : tests depuis chaque page', i, SRC.length, 'Nettoyage de ' + dirty[j].name);
        var pgD = await goto(dirty[j]); if (!pgD) continue;
        var DI = R.inv[dirty[j].id];
        for (q = 0; q < AD.length; q++) {
          var bd = bs(dirty[j], AD[q].d);
          if (state(AD[q].d, pgD).k !== bd.k && !(await restoreDim(AD[q].d, pgD, bd, DI.op[AD[q].d]))) { abort = 'Impossible de nettoyer le filtre "' + dimName(AD[q].d) + '" sur ' + dirty[j].name + '.'; break; }
        }
        var dc = controls(pgD);
        for (q = 0; q < CT.length; q++) { var b0 = DI.ctl[CT[q].id]; if (b0 && dc[CT[q].id] && dc[CT[q].id].val !== b0.val && !(await setCtl(pgD, CT[q].id, b0.val))) R.log.push('case/vue "' + CT[q].label + '" non remise sur ' + dirty[j].name); }
      }
    }
    if (firstT && curT && !R.stop) {
      prog('Remise du territoire d\'origine', 1, 1, firstT.name);
      var pgF = await goto(firstT), FI = R.inv[firstT.id];
      if (pgF && !firstT.tp && !(await restoreDim(TERR, pgF, FI.base[TERR], FI.op[TERR]))) R.log.push('territoire d\'origine non remis');
    }
    R.abort = abort; R.t1 = new Date(); R.interrupted = R.stop && !abort;
    done();
  }

  /* ---- synthèse ---- */
  function groups() {
    var G = [], by = {};
    R.an.forEach(function (a) {
      var key = a.sid + '|' + a.d;
      if (!by[key]) { by[key] = { s: a.s, stp: a.stp, d: a.d, dn: a.dn, v: a.v, t: [], vis: 0 }; G.push(by[key]); }
      by[key].t.push(a); if ((a.inP && !a.apiOnly) || a.via === 'tableau') by[key].vis++;
    });
    return G;
  }
  function report() {
    var G = groups(), nT = 0, perDim = {};
    R.tests.forEach(function (t) { nT += t.dims.length; t.dims.forEach(function (d) { perDim[d] = perDim[d] || { t: 0, p: 0 }; perDim[d].t++; }); });
    G.forEach(function (g) { if (perDim[g.d]) perDim[g.d].p++; });
    var high = G.filter(function (g) { return g.vis; }).length, dimsKO = Object.keys(perDim).filter(function (d) { return perDim[d].p; }).length;
    var TK = Object.keys(R.tchk).filter(function (n) { return R.tchk[n].ko; }), CK = Object.keys(R.cchk).filter(function (n) { return R.cchk[n].ko; }), nAll = Object.keys(R.inv).length, base = opt.base || '', o = R.c ? R.c.o : {};
    function cnt(d) { var n = 0; Object.keys(R.inv).forEach(function (id) { if (R.inv[id].dims.indexOf(d) >= 0) n++; }); return n; }
    function dur() { var s = Math.round(((R.t1 || new Date()) - R.t0) / 1000); return Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; }
    function tile(lab, val, col, sub) { return '<div class="tile" style="border-top-color:' + col + '"><div class="tv">' + val + '</div><div class="tl">' + lab + '</div>' + (sub ? '<div class="ts">' + sub + '</div>' : '') + '</div>'; }
    var TPb = ' <span class="b nf">Tableau personnalisé</span>';
    var css = '@font-face{font-family:Marianne;src:url(' + base + 'fonts/Marianne-Regular.woff2) format("woff2");font-weight:400}@font-face{font-family:Marianne;src:url(' + base + 'fonts/Marianne-Bold.woff2) format("woff2");font-weight:700}' +
      '*{box-sizing:border-box}body{margin:0;font:14px/1.5 Marianne,Arial,sans-serif;color:#0D1440;background:#F5F2EE}header{background:#fff;border-bottom:1px solid #E5E7EB}.in{max-width:1200px;margin:0 auto;padding:12px 24px}' +
      'header .in{display:flex;align-items:center;gap:16px}header img{height:42px}h1{font-size:18px;margin:0}h2{font-size:16px;margin:0 0 10px}.sub{font-size:12px;color:#6B7280}' +
      '.card{background:#fff;border:1px solid #E5E7EB;border-radius:8px;padding:16px;margin:16px 0;box-shadow:0 1px 3px rgba(0,0,0,.06);overflow-x:auto}.verdict{border-radius:8px;padding:12px 16px;margin:12px 0 0;font-weight:700;font-size:15px}' +
      '.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-top:16px}.tile{background:#fff;border:1px solid #E5E7EB;border-top:4px solid;border-radius:8px;padding:12px}.tv{font-size:26px;font-weight:700}.tl{font-size:13px;font-weight:700}.ts{font-size:12px;color:#6B7280}' +
      'table{width:100%;border-collapse:collapse;font-size:13px}th{background:#E3E5F1;text-align:left;padding:7px 8px;font-weight:700}td{padding:7px 8px;border-bottom:1px solid #E5E7EB;vertical-align:top}' +
      '.b{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:700;white-space:nowrap}.hi{background:#FBE3E3;color:#A31515}.md{background:#FCEADB;color:#8A4500}.ok{background:#DFF3E6;color:#1B7F3B}.nf{background:#E2E8FB;color:#293378}' +
      'details.help{background:#E3E5F1;border-left:4px solid #293378;border-radius:4px;padding:12px 16px;margin:16px 0}details.help summary{cursor:pointer;font-weight:700}details.help li{margin:3px 0}' +
      '.tg{color:#374151}.tg li{margin:1px 0}input.q{font:inherit;padding:6px 10px;border:1px solid #D1D5DB;border-radius:4px;width:320px;max-width:100%;margin-bottom:10px}.muted{color:#6B7280;font-size:12px}' +
      'footer{border-top:1px solid #E5E7EB;background:#fff;margin-top:24px}footer .in{font-size:12px;color:#6B7280;text-align:center}';
    var RED = 'background:#FBE3E3;color:#A31515', GRN = 'background:#DFF3E6;color:#1B7F3B', YEL = 'background:#FFF4D6;color:#8A4500';
    function ver(ok, txtOk, txtKo, n) { return '<div class="verdict" style="' + (ok ? GRN : RED) + '">' + (ok ? '✅ ' + txtOk : '❌ ' + txtKo) + '</div>'; }
    var verdict = (R.abort ? '<div class="verdict" style="' + RED + '">⚠️ Test interrompu : ' + h(R.abort) + ' Rechargez le tableau de bord (F5).</div>' : '') +
      (o.terr ? (R.tsrc ? ver(!TK.length, 'A. Territoire : toutes les pages contrôlées basculent (' + pl(R.tsrc, 'changement') + ' testé' + (R.tsrc > 1 ? 's' : '') + ').', 'A. Territoire : ' + pl(TK.length, 'page') + ' ne bascule' + (TK.length > 1 ? 'nt' : '') + ' pas toujours.') : '<div class="verdict" style="' + YEL + '">A. Territoire : aucun changement n\'a pu être posé (voir Tests non réalisés).</div>') : '') +
      (o.dims ? ver(!G.length, 'B. Dimensions : aucune dimension filtrée ne se propage' + (R.tests.length ? '' : ' (aucun test réalisé)') + '.', 'B. Dimensions : ' + pl(dimsKO, 'dimension') + ' se propage' + (dimsKO > 1 ? 'nt' : '') + ' (' + pl(G.length, 'cas', 'cas') + ').') : '') +
      (o.ctl ? (Object.keys(R.cchk).length ? ver(!CK.length, 'C. Cases et vues : même état sur toutes les pages qui les affichent.', 'C. Cases et vues : ' + pl(CK.length, 'réglage') + ' non synchronisé' + (CK.length > 1 ? 's' : '') + '.') : '<div class="verdict" style="' + YEL + '">C. Cases et vues : aucune case ou vue partagée entre les pages cochées.</div>') : '') +
      (R.interrupted ? '<div class="verdict" style="' + YEL + '">⏸ Test arrêté avant la fin : résultats partiels.</div>' : '');
    var rows = G.map(function (g) {
      var sev = g.vis ? '<span class="b hi">Élevée</span>' : '<span class="b md">À vérifier</span>';
      var con = g.vis ? 'La dimension apparaît filtrée sur ' + pl(g.vis, 'autre page', 'autres pages') + '.' : 'Filtrée côté moteur sur des pages qui ne l\'affichent pas : chiffres possiblement filtrés sans indication.';
      return '<tr data-q="' + h((g.dn + ' ' + g.s + ' ' + g.t.map(function (a) { return a.t; }).join(' ')).toLowerCase()) + '"><td>' + sev + '</td><td><b>' + h(g.dn) + '</b><div class="muted">' + h(g.d) + '</div></td><td>' + h(g.s) + (g.stp ? TPb : '') + '<div class="muted">valeur posée : ' + h(g.v) + '</div></td><td><b>' + g.t.length + '</b><ul class="tg" style="margin:4px 0 0;padding-left:16px">' +
        g.t.map(function (a) { return '<li>' + h(a.t) + (a.tp ? TPb : '') + (a.via === 'tableau' ? ' <span class="muted">(filtre du tableau)</span>' : a.inP ? '' : ' <span class="muted">(dimension absente du panneau)</span>') + (a.obs ? ' <span class="muted">: ' + h(a.obs) + '</span>' : '') + '</li>'; }).join('') + '</ul></td><td>' + con + '</td></tr>';
    }).join('');
    var dimRows = Object.keys(perDim).sort(function (a, b) { return perDim[b].p - perDim[a].p || dimName(a).localeCompare(dimName(b)); }).map(function (d) {
      var x = perDim[d], vq = R.vchk[d] || {};
      return '<tr><td><b>' + h(dimName(d)) + '</b> <span class="muted">' + h(d) + '</span></td><td>' + h(vq.l || '') + '</td><td>' + cnt(d) + '</td><td>' + x.t + '</td><td>' + x.p + '</td><td>' + (x.p ? '<span class="b hi">Se propage</span>' : '<span class="b ok">Dissociée</span>') + '</td></tr>';
    }).join('');
    var tNames = Object.keys(R.tchk).sort(function (a, b) { return R.tchk[b].ko - R.tchk[a].ko || a.localeCompare(b); });
    var terr = !o.terr ? '<p class="muted">Contrôle du territoire non demandé.</p>' : !R.tsrc ? '<p class="muted">Aucun changement de territoire n\'a pu être posé.</p>' :
      '<p><b>' + pl(R.tsrc, 'changement') + '</b> de territoire posé' + (R.tsrc > 1 ? 's' : '') + ' (une région différente à chaque page d\'origine, dans le panneau ou dans les filtres du tableau personnalisé), contrôlé' + (R.tsrc > 1 ? 's' : '') + ' sur toutes les autres pages cochées.</p>' +
      '<table><tr><th>Page contrôlée</th><th>Bascules ratées</th><th>Contrôles</th><th>Constat</th></tr>' + tNames.map(function (n) {
        var x = R.tchk[n];
        return '<tr><td>' + h(n) + (x.tp ? TPb : '') + '</td><td>' + (x.ko ? '<span class="b hi">' + x.ko + '</span>' : '<span class="b ok">0</span>') + '</td><td>' + x.n + '</td><td>' + (x.ko ? h(x.why) + (x.last ? ' <span class="muted">(observé : ' + h(x.last) + ')</span>' : '') : 'Bascule à chaque changement') + '</td></tr>';
      }).join('') + '</table>' +
      (R.tko.length ? '<details style="margin-top:10px" open><summary style="cursor:pointer;font-weight:700">Détail des bascules ratées (' + R.tko.length + ')</summary><table style="margin-top:8px"><tr><th>Territoire changé sur</th><th>Région posée</th><th>Page qui n\'a pas basculé</th><th>Observé</th></tr>' +
        R.tko.map(function (x) { return '<tr><td>' + h(x.s) + (x.stp ? TPb : '') + '</td><td>' + h(x.v) + '</td><td>' + h(x.t) + (x.tp ? TPb : '') + '</td><td>' + h(x.why) + ' : ' + h(x.obs) + '</td></tr>'; }).join('') + '</table></details>' : '');
    var cNames = Object.keys(R.cchk);
    var ctl = !o.ctl ? '<p class="muted">Contrôle des cases et vues non demandé.</p>' : !cNames.length ? '<p class="muted">Aucune case à cocher ni aucun sélecteur de vue présent sur au moins deux des pages cochées.</p>' :
      '<table><tr><th>Case ou vue</th><th>Pages contrôlées</th><th>Écarts</th><th>Statut</th></tr>' + cNames.map(function (n) { var x = R.cchk[n]; return '<tr><td><b>' + h(x.label) + '</b></td><td>' + Object.keys(x.pages).length + '</td><td>' + x.ko + ' / ' + x.n + '</td><td>' + (x.ko ? '<span class="b hi">Non synchronisée</span>' : '<span class="b ok">Synchronisée</span>') + '</td></tr>'; }).join('') + '</table>' +
      (R.cko.length ? '<details style="margin-top:10px" open><summary style="cursor:pointer;font-weight:700">Détail des écarts (' + R.cko.length + ')</summary><table style="margin-top:8px"><tr><th>Réglé sur</th><th>Case ou vue</th><th>Nouvel état</th><th>Page restée différente</th><th>Observé</th></tr>' +
        R.cko.map(function (x) { return '<tr><td>' + h(x.s) + '</td><td>' + h(x.c) + '</td><td>' + h(x.set) + '</td><td>' + h(x.t) + '</td><td>' + h(x.obs) + '</td></tr>'; }).join('') + '</table></details>' : '');
    var vRows = Object.keys(R.vchk).map(function (d) { var x = R.vchk[d]; return '<tr><td>' + h(dimName(d)) + '</td><td>' + (x.ok ? h(x.l) : '-') + '</td><td>' + h(x.page) + '</td><td>' + (x.ok ? (x.tried.length ? '<span class="b md">Remplacée</span> ' + h(x.tried.join(', ')) : '<span class="b ok">Données présentes</span>') : '<span class="b hi">Sans données</span> ' + h(x.tried.join(', '))) + '</td></tr>'; }).join('');
    var infos = (R.atLoad.length ? '<h2 style="margin-top:6px">Dimensions déjà filtrées à l\'ouverture des pages</h2><table><tr><th>Page</th><th>Dimension</th><th>Valeur</th></tr>' + R.atLoad.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(dimName(x.d)) + '</td><td>' + h(x.v) + '</td></tr>'; }).join('') + '</table>' : '') +
      (R.lost.length ? '<h2 style="margin-top:14px">Filtres perdus en revenant sur leur page d\'origine</h2><table><tr><th>Page</th><th>Dimension</th></tr>' + R.lost.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(x.d) + '</td></tr>'; }).join('') + '</table>' : '');
    var skip = R.skip.length ? '<table><tr><th>Page</th><th>Filtre</th><th>Raison</th></tr>' + R.skip.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(x.d) + '</td><td>' + h(x.why) + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">Tous les tests prévus ont pu être réalisés.</p>';
    var tech = '<ul><li>Durée : ' + dur() + ' | attente par page : ' + (R.delay / 1000) + ' s | pages cochées : ' + nAll + '</li>' +
      '<li>Remise à zéro d\'un filtre : ' + h(R.clearHow || 'non utilisée') + (R.clearBad.length ? ' (méthodes écartées : ' + h(R.clearBad.join(', ')) + ')' : '') + '</li>' +
      '<li>Fonctions de filtre DigDash disponibles : ' + h(R.fn.join(', ')) + '</li>' +
      R.log.slice(0, 60).map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '<li>Adresse : ' + h(R.url) + '</li></ul>';
    return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Test des filtres - TdB RPE</title><style>' + css + '</style></head><body>' +
      '<header><div class="in">' + (base ? '<img src="' + base + 'assets/republique-francaise-rpe.png" alt="République Française - Réseau Pour l\'Emploi">' : '') + '<div><h1>Test des filtres du tableau de bord RPE</h1><div class="sub">Test du ' + R.t0.toLocaleDateString('fr-FR') + ' à ' + R.t0.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' | durée ' + dur() + ' | ' + pl(nAll, 'page cochée', 'pages cochées') + '</div></div></div></header><main class="in">' +
      verdict +
      '<div class="tiles">' + tile('Pages testées', nAll, '#293378', Object.keys(R.inv).filter(function (id) { return R.pages.some(function (p) { return p.id === id && p.tp; }); }).length + ' tableau(x) personnalisé(s)') +
      tile('Territoire', o.terr && R.tsrc ? (TK.length ? pl(TK.length, 'page') : '✅') : '-', TK.length ? '#D92424' : '#1B7F3B', o.terr && R.tsrc ? (TK.length ? 'ne basculent pas toujours' : pl(R.tsrc, 'changement') + ' suivi' + (R.tsrc > 1 ? 's' : '') + ' partout') : 'non contrôlé') +
      tile('Propagations', G.length, G.length ? '#D92424' : '#1B7F3B', high + ' visible' + (high > 1 ? 's' : '') + ', ' + (G.length - high) + ' à vérifier') +
      tile('Cases et vues', o.ctl && cNames.length ? (CK.length ? CK.length : '✅') : '-', CK.length ? '#D92424' : '#1B7F3B', o.ctl && cNames.length ? (CK.length ? 'non synchronisées' : pl(cNames.length, 'réglage') + ' synchronisé' + (cNames.length > 1 ? 's' : '')) : 'non contrôlé') +
      tile('Tests non réalisés', R.skip.length, R.skip.length ? '#D96B00' : '#9CA3AF') + '</div>' +
      '<details class="help"><summary>Guide de lecture</summary><ul>' +
      '<li><b>A. Territoire</b> : changé sur une page (panneau de filtres) ou dans un tableau personnalisé (ses filtres propres), il doit être repris par <b>toutes les autres pages cochées</b> et par les tableaux personnalisés.</li>' +
      '<li><b>B. Autres dimensions</b> (dates exclues) : une dimension filtrée sur une page ou dans un tableau personnalisé ne doit être filtrée <b>nulle part ailleurs</b>. On teste le fait d\'être filtré, pas la valeur.</li>' +
      '<li><b>C. Cases à cocher et sélecteurs de vue</b> (actualisation hybride, CPF, Cumul / Mensuel...) : changés sur une page, ils doivent avoir <b>le même état</b> sur toutes les pages cochées qui les affichent.</li>' +
      '<li><b>Valeurs de test</b> : proposées à partir des valeurs lues, vérifiées avant usage. Une valeur qui fait afficher « Pas de valeurs » à la majorité des blocs de la page est remplacée par la suivante.</li>' +
      '<li><span class="b hi">Élevée</span> la dimension apparaît filtrée sur une autre page (panneau ou filtres du tableau). <span class="b md">À vérifier</span> filtrée côté moteur sur une page qui ne l\'affiche pas.</li>' +
      '<li><b>Limites</b> : le testeur lit l\'état des filtres, des cases et des vues, pas les chiffres. Les dimensions d\'une page sont posées ensemble (chacune est contrôlée séparément).</li></ul></details>' +
      '<section class="card"><h2>A. Bascule du territoire</h2>' + terr + '</section>' +
      '<section class="card"><h2>B. Dimensions filtrées qui se propagent</h2>' + (!o.dims ? '<p class="muted">Contrôle non demandé.</p>' : G.length ? '<input class="q" type="search" placeholder="Rechercher une dimension ou une page..." oninput="var q=this.value.toLowerCase();Array.prototype.forEach.call(document.querySelectorAll(\'tr[data-q]\'),function(r){r.style.display=r.getAttribute(\'data-q\').indexOf(q)>=0?\'\':\'none\'})">' +
        '<table><tr><th>Gravité</th><th>Dimension</th><th>Filtrée sur</th><th>Aussi filtrée sur</th><th>Constat</th></tr>' + rows + '</table>' : '<p><span class="b ok">Conforme</span> aucune dimension filtrée sur une page ne l\'est ailleurs.</p>') +
        (dimRows ? '<h2 style="margin-top:16px;font-size:14px">Bilan par dimension</h2><p class="muted">Pages : pages cochées qui proposent la dimension | Tests : pages d\'où elle a été filtrée | Propagations : tests suivis d\'au moins une propagation.</p><table><tr><th>Dimension</th><th>Valeur de test</th><th>Pages</th><th>Tests</th><th>Propagations</th><th>Statut</th></tr>' + dimRows + '</table>' : '') + '</section>' +
      '<section class="card"><h2>C. Cases à cocher et sélecteurs de vue</h2>' + ctl + '</section>' +
      (vRows ? '<section class="card"><h2>Valeurs de test</h2><table><tr><th>Dimension</th><th>Valeur utilisée</th><th>Vérifiée sur</th><th>Contrôle des données</th></tr>' + vRows + '</table></section>' : '') +
      (infos ? '<section class="card">' + infos + '<p class="muted">Pour information : non comptés comme anomalies.</p></section>' : '') +
      '<section class="card"><h2>Tests non réalisés</h2>' + skip + '</section>' +
      '<details class="help" style="background:#fff;border-left-color:#9CA3AF"><summary>Journal technique</summary>' + tech + '</details>' +
      '</main><footer><div class="in">© ' + R.t0.getFullYear() + ' France Travail dans le cadre de sa mission d\'appui au Réseau Pour l\'Emploi</div></footer></body></html>';
  }
  function csv() {
    var L = [['Règle', 'Gravité', 'Élément', 'Code', 'Page d\'origine', 'Valeur posée', 'Page touchée', 'Tableau personnalisé', 'Observé']];
    R.tko.forEach(function (x) { L.push(['A. Territoire', 'Élevée', dimName(TERR), TERR, x.s, x.v, x.t, x.tp ? 'oui' : 'non', x.why + ' : ' + x.obs]); });
    R.an.forEach(function (a) { L.push(['B. Dimension', (a.inP && !a.apiOnly) || a.via === 'tableau' ? 'Élevée' : 'À vérifier', a.dn, a.d, a.s, a.v, a.t, a.tp ? 'oui' : 'non', (a.via === 'tableau' ? 'filtre du tableau : ' : '') + a.obs]); });
    R.cko.forEach(function (x) { L.push(['C. Case ou vue', 'Élevée', x.c, '', x.s, x.set, x.t, '', x.obs]); });
    R.skip.forEach(function (x) { L.push(['Info', 'Test non réalisé', x.d, '', x.p, '', '', '', x.why]); });
    return '﻿' + L.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
  }
  function dl(txt, type, name) { var a = D.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: type })); a.download = name; D.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); }
  function done() {
    var G = groups(), TK = Object.keys(R.tchk).filter(function (n) { return R.tchk[n].ko; }), CK = Object.keys(R.cchk).filter(function (n) { return R.cchk[n].ko; }), stamp = R.t0.toISOString().slice(0, 10), html = report(), o = R.c ? R.c.o : {};
    ui((R.abort ? '<p style="margin:0 0 8px;color:#D92424"><b>Test interrompu</b> : ' + h(R.abort) + '</p>' : '') +
      (o.terr ? '<p style="margin:0 0 4px"><b>' + (TK.length ? '❌ Territoire : ' + pl(TK.length, 'page') + ' ne bascule' + (TK.length > 1 ? 'nt' : '') + ' pas toujours' : R.tsrc ? '✅ Territoire : bascule partout' : 'Territoire : non testé') + '</b></p>' : '') +
      (o.dims ? '<p style="margin:0 0 4px"><b>' + (G.length ? '❌ ' + pl(G.length, 'propagation') + ' de dimension filtrée' : '✅ Aucune dimension filtrée ne se propage') + '</b></p>' : '') +
      (o.ctl ? '<p style="margin:0 0 4px"><b>' + (CK.length ? '❌ ' + pl(CK.length, 'case ou vue', 'cases ou vues') + ' non synchronisée' + (CK.length > 1 ? 's' : '') : Object.keys(R.cchk).length ? '✅ Cases et vues synchronisées' : 'Cases et vues : rien à comparer') + '</b></p>' : '') +
      (R.interrupted ? '<p style="margin:0 0 6px">(résultats partiels)</p>' : '') +
      '<button type="button" data-t="open" style="' + BTN + '">Ouvrir la synthèse</button><button type="button" data-t="html" style="' + BTN2 + '">Télécharger (HTML)</button><button type="button" data-t="csv" style="' + BTN2 + '">Anomalies (CSV)</button>' +
      '<p style="margin:10px 0 0;color:#374151">Rechargez ensuite le tableau de bord (F5) pour repartir de filtres propres.</p><button type="button" data-t="f5" style="' + BTN2 + '">Recharger le tableau de bord</button>');
    box.querySelector('[data-t="open"]').onclick = function () { var u = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })); if (!W.open(u, '_blank')) dl(html, 'text/html;charset=utf-8', 'synthese-filtres-tdb-rpe-' + stamp + '.html'); };
    box.querySelector('[data-t="html"]').onclick = function () { dl(html, 'text/html;charset=utf-8', 'synthese-filtres-tdb-rpe-' + stamp + '.html'); };
    box.querySelector('[data-t="csv"]').onclick = function () { dl(csv(), 'text/csv;charset=utf-8', 'anomalies-filtres-tdb-rpe-' + stamp + '.csv'); };
    box.querySelector('[data-t="f5"]').onclick = function () { location.reload(); };
  }
};

/* Construction du favori à partir des données de la page d'installation */
var LD_TEST = {
  options: function () {
    var d = typeof LIENS_DATA !== 'undefined' ? LIENS_DATA : {}, dn = {}, terr = {};
    (d.pages || []).forEach(function (p) { (p.filters || []).forEach(function (f) { if (!dn[f.dim]) dn[f.dim] = f.alias || f.label || f.dim; }); });
    (d.globals || []).forEach(function (g) {
      dn[g.dim] = g.label || dn[g.dim];
      if (g.tree) terr = { h: g.hier || '', L: g.levels || [], regions: (g.values || []).filter(function (v) { return (v.lvl || 1) === 1; }).map(function (v) { return { v: v.v, l: v.l }; }) };
    });
    var base = '';
    try { if (/^https?:/.test(location.protocol)) base = location.origin + location.pathname.replace(/[^/]*$/, ''); } catch (e) { base = ''; }
    return { home: typeof LD_VIEWS !== 'undefined' ? LD_VIEWS.homeUrl('') : '', base: base, dn: dn, terr: terr };
  },
  minify: function (code) { return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, ' '); },
  bookmarklet: function () {
    return 'javascript:' + encodeURIComponent(LD_TEST.minify('(' + LD_FILTER_TEST.toString() + ')(' + JSON.stringify(LD_TEST.options()) + ');'));
  }
};
