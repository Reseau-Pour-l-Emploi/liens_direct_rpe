/* Testeur de propagation des filtres du TdB RPE (DigDash)
   LD_FILTER_TEST : s'exécute DANS le tableau de bord (favori). Pour chaque page d'origine :
   - change le territoire et vérifie que toutes les autres pages (tableaux personnalisés compris) basculent dessus ;
   - filtre chaque autre dimension et vérifie qu'aucune autre page n'est filtrée sur cette dimension.
   On teste le fait qu'une dimension soit filtrée, pas la valeur. Les filtres sont remis puis la synthèse est produite.
   Jamais de commentaires de fin de ligne dans cette fonction (minifiée en une ligne). */

var LD_FILTER_TEST = function (opt) {
  opt = opt || {};
  var W = window, D = document, TERR = opt.terrDim || 'C_TERRITOIRE_ID';
  var TERRX = /^(C_TERRITOIRE(COMP2?)?_ID|C_REGION_ID|C_DEPARTEMENT_ID|C_LBLREGION|C_LBLDEPARTEMENT|C_LBLTERRITOIRE)$/;
  var old = D.getElementById('ldTest'); if (old) old.remove();
  function h(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function vis(e) { return !!(e && (e.offsetWidth || e.offsetHeight)); }
  function tx(e) { return (e && e.textContent || '').replace(/\s+/g, ' ').trim(); }
  function arr(x) { return Array.prototype.slice.call(x || []); }
  function pl(n, s, p) { return n + ' ' + (n > 1 ? (p || s + 's') : s); }
  var BTN = 'font:inherit;font-weight:bold;padding:8px 14px;border-radius:4px;border:1px solid #293378;background:#293378;color:#fff;cursor:pointer;margin:4px 6px 0 0';
  var BTN2 = 'font:inherit;font-weight:bold;padding:8px 14px;border-radius:4px;border:1px solid #293378;background:#fff;color:#293378;cursor:pointer;margin:4px 6px 0 0';
  var HEAD = '<div style="display:flex;align-items:center;gap:8px;background:#293378;color:#fff;padding:10px 14px;border-radius:8px 8px 0 0;font-weight:bold"><span style="flex:1">🧪 Testeur de filtres TdB RPE</span>';
  var box = D.createElement('div');
  box.id = 'ldTest';
  box.style.cssText = 'position:fixed;z-index:999999;left:16px;bottom:16px;width:450px;max-height:80vh;overflow:auto;background:#fff;border:1px solid #D1D5DB;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.2);font:13px/1.45 Marianne,Arial,sans-serif;color:#0D1440';
  D.body.appendChild(box);
  function ui(body) {
    box.innerHTML = HEAD + '<button type="button" data-t="x" title="Fermer" style="background:none;border:0;color:#fff;font-size:16px;cursor:pointer">✕</button></div><div style="padding:12px 14px">' + body + '</div>';
    box.querySelector('[data-t="x"]').onclick = function () { R.stop = true; box.remove(); };
  }
  var R = { stop: false, delay: 1500, pages: [], tps: [], inv: {}, an: [], tchk: {}, tko: [], tsrc: 0, tpOwn: [], tests: [], lost: [], atLoad: [], skip: [], log: [], clearHow: '' };
  if (!W.ddCtrl || !W.ddCtrl.changePage) {
    ui('<p style="margin:0 0 8px">Ce favori s\'utilise <b>dans le tableau de bord RPE</b> : ouvrez-le puis cliquez de nouveau sur le favori.</p>' + (opt.home ? '<a href="' + h(opt.home) + '" style="' + BTN + ';display:inline-block;text-decoration:none">📊 Ouvrir le tableau de bord</a>' : ''));
    return;
  }
  var FO = W.FilterOperand || W.ddCtrl.FilterOperand;
  try { for (var k in W.ddCtrl) { if (typeof W.ddCtrl[k] === 'function' && /filter|clear|reset|select/i.test(k)) R.log.push(k); } } catch (e) { R.log.push('lecture ddCtrl impossible'); }

  /* ---- pages du menu (tableaux personnalisés à part : pages contrôlées seulement) ---- */
  (function () {
    var titles = {}, seen = {};
    arr(D.querySelectorAll('[id$="_0_menu_title_text"]')).forEach(function (e) { titles[e.id.replace(/_0_menu_title_text$/, '')] = tx(e); });
    var menu = Object.keys(titles).sort(function (a, b) { return a.length - b.length; });
    arr(D.querySelectorAll('.dashboard_page[role="main"][uid]')).forEach(function (e) {
      var id = e.id; if (seen[id] || !titles[id] || /^Portail/i.test(id)) return; seen[id] = 1;
      var path = [];
      menu.forEach(function (m) { if (m !== id && id.indexOf(m + '_') === 0) path.push(titles[m]); });
      if (path.length && /tableau de bord/i.test(path[0])) path.shift();
      var title = titles[id], tp = /tableau.personnalis/i.test(title + ' ' + id);
      var p = { id: id, uid: e.getAttribute('uid'), rub: path[0] || title, name: path.concat([title]).join(' > '), tp: tp };
      (tp ? R.tps : R.pages).push(p);
    });
  })();
  if (!R.pages.length) { ui('<p style="margin:0">Aucune page du menu détectée : attendez la fin du chargement du tableau de bord puis relancez le favori.</p>'); return; }

  /* ---- lecture des filtres du tableau de bord ---- */
  function el(id, pg) {
    var L = D.querySelectorAll('[id="' + id + '"]'), f = null;
    for (var i = 0; i < L.length; i++) { if (vis(L[i]) || (pg && pg.contains(L[i]))) return L[i]; if (!f) f = L[i]; }
    return pg ? null : f;
  }
  function sx(d, pg) { return el('dimName' + d + 'false', pg) ? 'false' : 'true'; }
  function factive(f) { return f && !(Array.isArray(f) && (!f.length || (f.length === 1 && f[0] === 'All'))); }
  var ALL = /^(tous|toutes|all|\(tous\)|\(all\))$/i;
  function panelDims(p, pg) {
    var all = D.querySelectorAll('span[id^="dimName"]'), r = [];
    function add(e) { var k = e.id.replace(/^dimName/, '').replace(/(false|true)$/, ''); if (k && r.indexOf(k) < 0) r.push(k); }
    arr(all).forEach(function (e) { if (vis(e) || pg.contains(e)) add(e); });
    if (r.length) return { dims: r, src: 'panneau de la page' };
    var pf = (opt.pf || {})[p.id];
    if (pf && pf.length) return { dims: pf.slice(), src: 'liste enregistrée (panneau non lisible)' };
    return { dims: [], src: p.tp ? 'tableau personnalisé sans panneau' : 'aucun filtre lu' };
  }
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

  /* ---- filtres propres d'un tableau personnalisé : éditeur AxisEditor, ed.chart.dmsel.dimsToFilter ---- */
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
  async function tpRead(p, pg) {
    var I = R.inv[p.id], c = I.edc, s = null;
    if (c && D.getElementById(c.fid)) s = tfState(c.ed);
    if (!s) { c = await capEd(pg); I.edc = c; s = c ? tfState(c.ed) : null; }
    return s;
  }
  function tfTerr(tf) { var r = null; Object.keys(tf || {}).forEach(function (d) { if (!r && TERRX.test(d)) r = tf[d]; }); return r; }

  /* ---- actions ---- */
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
  async function apply(list, pg, base) {
    function go(L, form) {
      try {
        W.ddCtrl.beginSelection();
        L.forEach(function (p) { W.ddCtrl.filter(form ? new FO(p.d, [p.v], p.h || '', p.l || '', [p.lab], false, false) : new FO(p.d, p.v, p.h || null, p.l || null, p.lab, false, false)); });
        W.ddCtrl.commitSelection();
      } catch (e) { R.log.push('application : ' + e.message); }
    }
    function ok(p) { var s = state(p.d, pg); return p.d === TERR ? isTerrOk(s, { v: p.v, l: p.lab }) : s.k !== (base[p.d] || NONE).k; }
    go(list, 0); await sleep(Math.max(1200, R.delay));
    var ko = list.filter(function (p) { return !ok(p); });
    if (ko.length) { go(ko, 1); await sleep(Math.max(1200, R.delay)); }
    return list.filter(ok);
  }
  async function clear(d) {
    var C = ['clearFilter', 'removeFilter', 'unfilter', 'unFilter', 'clearDimensionFilter', 'removeDimensionFilter', 'resetFilter'];
    if (R.clearHow && C.indexOf(R.clearHow) >= 0) C.unshift(R.clearHow);
    for (var i = 0; i < C.length; i++) {
      var n = C[i]; if (typeof W.ddCtrl[n] !== 'function') continue;
      try { W.ddCtrl.beginSelection(); W.ddCtrl[n](d); W.ddCtrl.commitSelection(); } catch (e) { try { W.ddCtrl.commitSelection(); } catch (e2) { R.log.push('commit : ' + e2.message); } continue; }
      await sleep(900);
      if (!factive(W.ddCtrl.getDimensionFilter(d))) { R.clearHow = n; return true; }
    }
    var F = [['All', 'All'], [[], []], [null, null]];
    for (var j = 0; j < F.length; j++) {
      try { W.ddCtrl.beginSelection(); W.ddCtrl.filter(new FO(d, F[j][0], null, null, F[j][1], false, false)); W.ddCtrl.commitSelection(); } catch (e) { continue; }
      await sleep(900);
      if (!factive(W.ddCtrl.getDimensionFilter(d))) { R.clearHow = 'FilterOperand(' + JSON.stringify(F[j][0]) + ')'; return true; }
    }
    return false;
  }
  async function restore(d, op, pg, base) {
    if (op) {
      try { W.ddCtrl.beginSelection(); W.ddCtrl.filter(new FO(op.dimId, op.member, op.h, op.l, op.memberFormated, false, op.bExcludeFilter)); W.ddCtrl.commitSelection(); } catch (e) { R.log.push('remise ' + d + ' : ' + e.message); }
      await sleep(900);
    } else if (!(await clear(d))) return false;
    return !base || state(d, pg).k === base.k;
  }

  /* ---- écran de réglage ---- */
  var rubs = [];
  R.pages.forEach(function (p) { if (rubs.indexOf(p.rub) < 0) rubs.push(p.rub); });
  ui('<p style="margin:0 0 8px"><b>' + pl(R.pages.length, 'page') + '</b> et <b>' + pl(R.tps.length, 'tableau personnalisé', 'tableaux personnalisés') + '</b> détectés. Pour chaque page d\'origine, le test :</p>' +
    '<ul style="margin:0 0 8px;padding-left:18px"><li>change le <b>territoire</b> et vérifie que <b>toutes les autres pages basculent</b> dessus ;</li><li>filtre chacune des <b>autres dimensions</b> et vérifie qu\'<b>aucune autre page n\'est filtrée</b> sur cette dimension.</li></ul>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Pages d\'origine</div>' +
    '<div style="max-height:150px;overflow:auto;border:1px solid #E5E7EB;border-radius:4px;padding:6px 8px">' + rubs.map(function (r, i) { var n = R.pages.filter(function (p) { return p.rub === r; }).length; return '<label style="display:block"><input type="checkbox" data-t="rub" data-i="' + i + '" checked> ' + h(r) + ' <span style="color:#6B7280">(' + n + ')</span></label>'; }).join('') + '</div>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Pages contrôlées (tableaux personnalisés toujours inclus)</div>' +
    '<label style="display:block"><input type="radio" name="ldtc" value="all" checked> Toutes les pages (détecte aussi les filtres invisibles)</label>' +
    '<label style="display:block"><input type="radio" name="ldtc" value="same"> Seulement les pages qui affichent la dimension ou le territoire (plus rapide)</label>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Attente après chaque changement de page</div>' +
    '<select data-t="delay" style="font:inherit;padding:4px"><option value="1000">1 s (connexion rapide)</option><option value="1500" selected>1,5 s</option><option value="2500">2,5 s</option><option value="4000">4 s (connexion lente)</option></select>' +
    '<label style="display:block;margin-top:8px"><input type="checkbox" data-t="terr" checked> Tester la bascule du territoire depuis chaque page d\'origine</label>' +
    '<p data-t="est" style="margin:10px 0 0;color:#374151"></p>' +
    '<div style="background:#E3E5F1;border-radius:6px;padding:8px 10px;margin-top:10px">Pour vérifier qu\'un tableau personnalisé construit sur un autre territoire bascule bien, <b>préparez-le avant de lancer le test</b> (filtre territoire dans le tableau).</div>' +
    '<div style="background:#FFF4D6;border-radius:6px;padding:8px 10px;margin-top:8px">Pendant le test, <b>ne touchez pas au tableau de bord</b> (l\'onglet doit rester affiché). À la fin, rechargez la page (F5).</div>' +
    '<button type="button" data-t="go" style="' + BTN + ';margin-top:10px">Lancer le test</button>');
  function cfg() {
    var sel = arr(box.querySelectorAll('[data-t="rub"]')).filter(function (c) { return c.checked; }).map(function (c) { return rubs[+c.getAttribute('data-i')]; });
    var mode = (box.querySelector('input[name="ldtc"]:checked') || {}).value || 'all', dl = +box.querySelector('[data-t="delay"]').value;
    var src = R.pages.filter(function (p) { return sel.indexOf(p.rub) >= 0; }).length, n = R.pages.length + R.tps.length;
    var visits = n + src * ((mode === 'all' ? n - 1 : Math.ceil(n * 0.7)) + 2), min = Math.ceil(visits * (dl + 800) / 60000);
    return { sel: sel, mode: mode, delay: dl, terr: box.querySelector('[data-t="terr"]').checked, src: src, min: min };
  }
  function est() { var c = cfg(); box.querySelector('[data-t="est"]').innerHTML = 'Durée estimée : <b>environ ' + c.min + ' min</b> (' + pl(c.src, 'page') + ' d\'origine).'; }
  arr(box.querySelectorAll('input,select')).forEach(function (x) { x.onchange = est; });
  est();
  box.querySelector('[data-t="go"]').onclick = function () { run(cfg()); };

  /* ---- déroulé ---- */
  function prog(phase, i, n, sub) {
    var pc = n ? Math.round(100 * i / n) : 0, nt = R.tko.length;
    box.innerHTML = HEAD + '</div><div style="padding:12px 14px">' +
      '<div style="font-weight:bold">' + h(phase) + '</div><div style="color:#374151;margin:2px 0 8px">' + h(sub || '') + '</div>' +
      '<div style="height:8px;background:#E5E7EB;border-radius:4px;overflow:hidden"><div style="height:8px;width:' + pc + '%;background:#406BDE"></div></div>' +
      '<div style="display:flex;justify-content:space-between;color:#6B7280;font-size:12px;margin-top:4px"><span>' + i + ' / ' + n + '</span><span>' + pl(R.an.length, 'propagation') + ' | ' + pl(nt, 'non-bascule') + ' territoire</span></div>' +
      '<button type="button" data-t="stop" style="' + BTN2 + ';margin-top:10px">' + (R.stop ? 'Arrêt en cours...' : 'Arrêter et voir la synthèse') + '</button></div>';
    box.querySelector('[data-t="stop"]').onclick = function () { R.stop = true; this.textContent = 'Arrêt en cours...'; };
  }
  async function run(c) {
    R.delay = c.delay; R.mode = c.mode; R.terrOn = c.terr; R.t0 = new Date(); R.url = location.href.replace(/([?&]pass=)[^&]*/, '$1***');
    var ALLP = R.pages.concat(R.tps), i, j, q, U = {};
    Object.keys(opt.pf || {}).forEach(function (id) { (opt.pf[id] || []).forEach(function (d) { U[d] = 1; }); });
    U[TERR] = 1;
    /* 1. inventaire et état de départ */
    for (i = 0; i < ALLP.length && !R.stop; i++) {
      var P0 = ALLP[i];
      prog('1/2 Inventaire des filtres', i, ALLP.length, P0.name);
      var pg = await goto(P0);
      if (!pg) { R.skip.push({ p: P0.name, d: '', why: 'page non affichée' }); continue; }
      var pd = panelDims(P0, pg), inv = { dims: pd.dims, src: pd.src, vals: {}, hier: {}, base: {}, op: {} };
      pd.dims.forEach(function (d) { U[d] = 1; inv.vals[d] = values(d, pg); inv.hier[d] = hierOf(d, pg); });
      Object.keys(U).forEach(function (d) { inv.base[d] = state(d, pg); inv.op[d] = operand(d); });
      pd.dims.forEach(function (d) { if (!TERRX.test(d) && !/^D_/.test(d) && filtered(inv.base[d])) R.atLoad.push({ p: P0.name, d: d, v: inv.base[d].ui.join(', ') || inv.base[d].api.join(', ') }); });
      R.inv[P0.id] = inv;
      if (P0.tp) {
        inv.tf0 = await tpRead(P0, pg);
        if (!inv.tf0) R.skip.push({ p: P0.name, d: 'filtres du tableau', why: 'éditeur du tableau introuvable : seuls les filtres du tableau de bord sont contrôlés' });
        var own = tfTerr(inv.tf0); if (own) R.tpOwn.push({ p: P0.name, v: own.txt });
      }
    }
    function bs(T, d) { return R.inv[T.id].base[d] || NONE; }
    function hasD(T, d) { return R.inv[T.id].dims.indexOf(d) >= 0; }
    var OK = ALLP.filter(function (p) { return R.inv[p.id]; });
    var SRC = OK.filter(function (p) { return !p.tp && c.sel.indexOf(p.rub) >= 0; });
    var REG = (opt.terr || {}).regions || [], ri = 0, curT = null, firstT = null, abort = '';
    /* 2. pour chaque page d'origine : territoire changé + dimensions filtrées */
    for (i = 0; i < SRC.length && !R.stop && !abort; i++) {
      var S = SRC[i], I = R.inv[S.id], list = [], reg = null;
      var dims = I.dims.filter(function (d) { return !TERRX.test(d); });
      var doT = R.terrOn && hasD(S, TERR) && REG.length;
      if (!dims.length && !doT) continue;
      prog('2/2 Tests depuis chaque page', i, SRC.length, 'Filtres posés sur ' + S.name);
      var pgS = await goto(S); if (!pgS) continue;
      if (doT) {
        var nowT = state(TERR, pgS);
        for (q = 0; q < REG.length && !reg; q++) { var cand = REG[(ri + q) % REG.length]; if (!isTerrOk(nowT, cand) && (!curT || cand.v !== curT.v)) reg = cand; }
        ri++;
        if (!firstT) firstT = S;
        var hr = I.hier[TERR] || {}, lv = (hr.L || []).filter(function (x) { return /r[ée]gion/i.test(x); })[0] || ((opt.terr || {}).L || [])[0] || '';
        if (reg) list.push({ d: TERR, v: reg.v, lab: reg.l, h: hr.h || (opt.terr || {}).h, l: lv });
      }
      dims.forEach(function (d) {
        var b = I.base[d], hv = I.hier[d] || {}, v = (I.vals[d] || []).filter(function (o) { return b.api.indexOf(String(o.v)) < 0 && b.ui.indexOf(o.l) < 0; })[0];
        if (v) list.push({ d: d, v: v.v, lab: v.l, h: hv.h, l: hv.l }); else R.skip.push({ p: S.name, d: dimName(d), why: 'aucune valeur de test lisible' });
      });
      if (!list.length) continue;
      var A = await apply(list, pgS, I.base);
      list.forEach(function (p) { if (A.indexOf(p) < 0) R.skip.push({ p: S.name, d: dimName(p.d), why: p.d === TERR ? 'territoire non applicable par script' : 'valeur non appliquée par script' }); });
      var tOn = A.filter(function (p) { return p.d === TERR; }).length > 0, AD = A.filter(function (p) { return p.d !== TERR; });
      if (tOn) { curT = reg; R.tsrc++; }
      if (!tOn && !AD.length) continue;
      if (AD.length) R.tests.push({ p: S.name, dims: AD.map(function (p) { return p.d; }) });
      var adn = AD.map(function (p) { return p.d; });
      var TG = OK.filter(function (p) { return p !== S && (p.tp || c.mode === 'all' || (tOn && hasD(p, TERR)) || R.inv[p.id].dims.some(function (d) { return adn.indexOf(d) >= 0; })); });
      var dirty = [];
      for (j = 0; j < TG.length && !R.stop; j++) {
        var T = TG[j];
        prog('2/2 Tests depuis chaque page', i, SRC.length, S.name + ' : contrôle de ' + T.name);
        var pgT = await goto(T); if (!pgT) continue;
        var tf = T.tp ? await tpRead(T, pgT) : null, tf0 = T.tp ? R.inv[T.id].tf0 : null, hit = false;
        if (tOn && (hasD(T, TERR) || T.tp)) {
          var st = state(TERR, pgT), ck = R.tchk[T.name] = R.tchk[T.name] || { n: 0, ko: 0, tp: !!T.tp };
          ck.n++;
          var why = '', obs = '';
          if (!isTerrOk(st, reg) && (hasD(T, TERR) || filtered(st))) { why = T.tp ? 'territoire du tableau de bord non appliqué au tableau' : 'la page garde son territoire'; obs = st.ui.join(', ') || st.api.join(', ') || 'aucun territoire'; }
          var ot = T.tp ? tfTerr(tf) : null;
          if (ot && ot.mem.indexOf(String(reg.v)) < 0 && String(ot.txt).toUpperCase().indexOf(String(reg.l).toUpperCase()) < 0) { why = 'le filtre territoire du tableau reste sur son territoire'; obs = ot.txt; }
          if (why) { ck.ko++; ck.last = obs; ck.why = why; R.tko.push({ s: S.name, v: reg.l, t: T.name, tp: !!T.tp, why: why, obs: obs }); }
        }
        AD.forEach(function (p) {
          var s2 = state(p.d, pgT);
          if (propag(s2, bs(T, p.d))) { hit = true; R.an.push({ sid: S.id, s: S.name, d: p.d, dn: dimName(p.d), v: p.lab, t: T.name, tp: !!T.tp, via: 'moteur', inP: hasD(T, p.d), obs: s2.ui.join(', ') || s2.api.join(', '), apiOnly: !s2.ui.length }); }
          var a = tf && tf[p.d], a0 = tf0 && tf0[p.d];
          if (a && (!a0 || a0.txt !== a.txt)) R.an.push({ sid: S.id, s: S.name, d: p.d, dn: dimName(p.d), v: p.lab, t: T.name, tp: true, via: 'tableau', inP: true, obs: a.txt, apiOnly: false });
        });
        if (hit) dirty.push(T);
        if (T.tp && tf && tf0) Object.keys(tf).forEach(function (d) { if (adn.indexOf(d) >= 0 && (!tf0[d] || tf0[d].txt !== tf[d].txt)) { R.log.push('filtre du tableau ' + T.name + ' modifié par le test (' + d + ') : non remis'); tf0[d] = tf[d]; } });
      }
      pgS = await goto(S);
      for (j = 0; j < AD.length && pgS; j++) {
        if (!filtered(state(AD[j].d, pgS))) R.lost.push({ p: S.name, d: dimName(AD[j].d) });
        if (!(await restore(AD[j].d, I.op[AD[j].d], pgS, I.base[AD[j].d]))) abort = 'Impossible de remettre le filtre "' + dimName(AD[j].d) + '" sur ' + S.name + '.';
      }
      for (j = 0; j < dirty.length && !abort; j++) {
        prog('2/2 Tests depuis chaque page', i, SRC.length, 'Nettoyage de ' + dirty[j].name);
        var pgD = await goto(dirty[j]); if (!pgD) continue;
        for (q = 0; q < AD.length; q++) {
          var bd = bs(dirty[j], AD[q].d);
          if (state(AD[q].d, pgD).k !== bd.k && !(await restore(AD[q].d, R.inv[dirty[j].id].op[AD[q].d], pgD, bd))) { abort = 'Impossible de nettoyer le filtre "' + dimName(AD[q].d) + '" sur ' + dirty[j].name + '.'; break; }
        }
      }
    }
    if (firstT && curT) {
      prog('Remise du territoire d\'origine', 1, 1, firstT.name);
      var pgF = await goto(firstT);
      if (pgF && !(await restore(TERR, R.inv[firstT.id].op[TERR], pgF, null))) R.log.push('territoire d\'origine non remis');
    }
    R.abort = abort; R.t1 = new Date(); R.interrupted = R.stop && !abort;
    done();
  }

  /* ---- synthèse ---- */
  function groups() {
    var G = [], by = {};
    R.an.forEach(function (a) {
      var key = a.sid + '|' + a.d;
      if (!by[key]) { by[key] = { s: a.s, d: a.d, dn: a.dn, v: a.v, t: [], vis: 0 }; G.push(by[key]); }
      by[key].t.push(a); if ((a.inP && !a.apiOnly) || a.via === 'tableau') by[key].vis++;
    });
    return G;
  }
  function report() {
    var G = groups(), nT = 0, perDim = {};
    R.tests.forEach(function (t) { nT += t.dims.length; t.dims.forEach(function (d) { perDim[d] = perDim[d] || { t: 0, p: 0 }; perDim[d].t++; }); });
    G.forEach(function (g) { if (perDim[g.d]) perDim[g.d].p++; });
    var high = G.filter(function (g) { return g.vis; }).length, dimsKO = Object.keys(perDim).filter(function (d) { return perDim[d].p; }).length;
    var TK = Object.keys(R.tchk).filter(function (n) { return R.tchk[n].ko; }), nAll = Object.keys(R.inv).length, base = opt.base || '';
    function cnt(d) { var n = 0; Object.keys(R.inv).forEach(function (id) { if (R.inv[id].dims.indexOf(d) >= 0) n++; }); return n; }
    function dur() { var s = Math.round(((R.t1 || new Date()) - R.t0) / 1000); return Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; }
    function tile(lab, val, col, sub) { return '<div class="tile" style="border-top-color:' + col + '"><div class="tv">' + val + '</div><div class="tl">' + lab + '</div>' + (sub ? '<div class="ts">' + sub + '</div>' : '') + '</div>'; }
    var TPB = ' <span class="b nf">Tableau personnalisé</span>';
    var css = '@font-face{font-family:Marianne;src:url(' + base + 'fonts/Marianne-Regular.woff2) format("woff2");font-weight:400}@font-face{font-family:Marianne;src:url(' + base + 'fonts/Marianne-Bold.woff2) format("woff2");font-weight:700}' +
      '*{box-sizing:border-box}body{margin:0;font:14px/1.5 Marianne,Arial,sans-serif;color:#0D1440;background:#F5F2EE}header{background:#fff;border-bottom:1px solid #E5E7EB}.in{max-width:1200px;margin:0 auto;padding:12px 24px}' +
      'header .in{display:flex;align-items:center;gap:16px}header img{height:42px}h1{font-size:18px;margin:0}h2{font-size:16px;margin:0 0 10px}.sub{font-size:12px;color:#6B7280}' +
      '.card{background:#fff;border:1px solid #E5E7EB;border-radius:8px;padding:16px;margin:16px 0;box-shadow:0 1px 3px rgba(0,0,0,.06)}.verdict{border-radius:8px;padding:12px 16px;margin:12px 0 0;font-weight:700;font-size:15px}' +
      '.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-top:16px}.tile{background:#fff;border:1px solid #E5E7EB;border-top:4px solid;border-radius:8px;padding:12px}.tv{font-size:26px;font-weight:700}.tl{font-size:13px;font-weight:700}.ts{font-size:12px;color:#6B7280}' +
      'table{width:100%;border-collapse:collapse;font-size:13px}th{background:#E3E5F1;text-align:left;padding:7px 8px;font-weight:700}td{padding:7px 8px;border-bottom:1px solid #E5E7EB;vertical-align:top}' +
      '.b{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:700;white-space:nowrap}.hi{background:#FBE3E3;color:#A31515}.md{background:#FCEADB;color:#8A4500}.ok{background:#DFF3E6;color:#1B7F3B}.nf{background:#E2E8FB;color:#293378}' +
      'details.help{background:#E3E5F1;border-left:4px solid #293378;border-radius:4px;padding:12px 16px;margin:16px 0}details.help summary{cursor:pointer;font-weight:700}details.help li{margin:3px 0}' +
      '.tg{color:#374151}.tg li{margin:1px 0}input.q{font:inherit;padding:6px 10px;border:1px solid #D1D5DB;border-radius:4px;width:320px;margin-bottom:10px}.muted{color:#6B7280;font-size:12px}' +
      'footer{border-top:1px solid #E5E7EB;background:#fff;margin-top:24px}footer .in{font-size:12px;color:#6B7280;text-align:center}';
    var RED = 'background:#FBE3E3;color:#A31515', GRN = 'background:#DFF3E6;color:#1B7F3B', YEL = 'background:#FFF4D6;color:#8A4500';
    var verdict = (R.abort ? '<div class="verdict" style="' + RED + '">⚠️ Test interrompu : ' + h(R.abort) + ' Rechargez le tableau de bord (F5).</div>' : '') +
      (G.length ? '<div class="verdict" style="' + RED + '">❌ ' + pl(dimsKO, 'dimension') + ' filtrée' + (dimsKO > 1 ? 's' : '') + ' sur une page l\'' + (dimsKO > 1 ? 'sont' : 'est') + ' aussi sur d\'autres pages (' + pl(G.length, 'cas', 'cas') + ').</div>' :
        '<div class="verdict" style="' + GRN + '">✅ Aucune dimension filtrée sur une page ne l\'est sur une autre page' + (R.tests.length ? '' : ' (aucun test réalisé)') + '.</div>') +
      (R.terrOn ? (TK.length ? '<div class="verdict" style="' + RED + '">❌ ' + pl(TK.length, 'page') + ' ne bascule' + (TK.length > 1 ? 'nt' : '') + ' pas toujours sur le territoire choisi.</div>' :
        '<div class="verdict" style="' + GRN + '">✅ Toutes les pages basculent sur le territoire choisi' + (R.tsrc ? ' (' + pl(R.tsrc, 'changement') + ' testé' + (R.tsrc > 1 ? 's' : '') + ')' : ' (aucun changement testé)') + '.</div>') : '') +
      (R.interrupted ? '<div class="verdict" style="' + YEL + '">⏸ Test arrêté avant la fin : résultats partiels.</div>' : '');
    var rows = G.map(function (g) {
      var sev = g.vis ? '<span class="b hi">Élevée</span>' : '<span class="b md">À vérifier</span>';
      var con = g.vis ? 'La dimension apparaît filtrée sur ' + pl(g.vis, 'autre page', 'autres pages') + '.' : 'La dimension est filtrée côté moteur sur des pages qui ne l\'affichent pas : chiffres possiblement filtrés sans indication.';
      return '<tr data-q="' + h((g.dn + ' ' + g.s + ' ' + g.t.map(function (a) { return a.t; }).join(' ')).toLowerCase()) + '"><td>' + sev + '</td><td><b>' + h(g.dn) + '</b><div class="muted">' + h(g.d) + '</div></td><td>' + h(g.s) + '<div class="muted">valeur posée : ' + h(g.v) + '</div></td><td><b>' + g.t.length + '</b><ul class="tg" style="margin:4px 0 0;padding-left:16px">' +
        g.t.map(function (a) { return '<li>' + h(a.t) + (a.tp ? TPB : '') + (a.via === 'tableau' ? ' <span class="muted">(filtre ajouté dans le tableau)</span>' : a.inP ? '' : ' <span class="muted">(dimension absente du panneau)</span>') + (a.obs ? ' <span class="muted">: ' + h(a.obs) + '</span>' : '') + '</li>'; }).join('') + '</ul></td><td>' + con + '</td></tr>';
    }).join('');
    var dimRows = Object.keys(perDim).sort(function (a, b) { return perDim[b].p - perDim[a].p || dimName(a).localeCompare(dimName(b)); }).map(function (d) {
      var x = perDim[d];
      return '<tr><td><b>' + h(dimName(d)) + '</b> <span class="muted">' + h(d) + '</span></td><td>' + cnt(d) + '</td><td>' + x.t + '</td><td>' + x.p + '</td><td>' + (x.p ? '<span class="b hi">Se propage</span>' : '<span class="b ok">Dissociée</span>') + '</td></tr>';
    }).join('');
    var tNames = Object.keys(R.tchk).sort(function (a, b) { return R.tchk[b].ko - R.tchk[a].ko || a.localeCompare(b); });
    var terr = !R.terrOn ? '<p class="muted">Contrôle du territoire non demandé.</p>' : !R.tsrc ? '<p class="muted">Aucun changement de territoire n\'a pu être posé (voir Tests non réalisés).</p>' :
      '<p><b>' + pl(R.tsrc, 'changement') + '</b> de territoire posé' + (R.tsrc > 1 ? 's' : '') + ', chacun depuis une page différente, puis contrôlé' + (R.tsrc > 1 ? 's' : '') + ' sur toutes les autres pages qui proposent le territoire et sur les tableaux personnalisés.</p>' +
      '<table><tr><th>Page contrôlée</th><th>Bascules ratées</th><th>Contrôles</th><th>Constat</th></tr>' + tNames.map(function (n) {
        var x = R.tchk[n];
        return '<tr><td>' + h(n) + (x.tp ? TPB : '') + '</td><td>' + (x.ko ? '<span class="b hi">' + x.ko + '</span>' : '<span class="b ok">0</span>') + '</td><td>' + x.n + '</td><td>' + (x.ko ? h(x.why) + (x.last ? ' <span class="muted">(observé : ' + h(x.last) + ')</span>' : '') : 'Bascule à chaque changement') + '</td></tr>';
      }).join('') + '</table>' +
      (R.tko.length ? (function () { var by = {}, o = []; R.tko.forEach(function (x) { if (!by[x.s]) { by[x.s] = { s: x.s, v: x.v, n: 0 }; o.push(by[x.s]); } by[x.s].n++; }); o.sort(function (a, b) { return b.n - a.n; });
        return '<h2 style="margin-top:14px;font-size:14px">Vu depuis les pages d\'origine</h2><p class="muted">Une page d\'origine dont le changement n\'est suivi par presque aucune page a sans doute un filtre territoire propre à elle.</p><table><tr><th>Territoire changé sur</th><th>Territoire posé</th><th>Pages qui n\'ont pas basculé</th></tr>' + o.map(function (x) { return '<tr><td>' + h(x.s) + '</td><td>' + h(x.v) + '</td><td><span class="b hi">' + x.n + '</span></td></tr>'; }).join('') + '</table>'; })() : '') +
      (R.tko.length ? '<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Détail des bascules ratées (' + R.tko.length + ')</summary><table style="margin-top:8px"><tr><th>Territoire posé sur</th><th>Territoire posé</th><th>Page qui n\'a pas basculé</th><th>Observé</th></tr>' +
        R.tko.map(function (x) { return '<tr><td>' + h(x.s) + '</td><td>' + h(x.v) + '</td><td>' + h(x.t) + (x.tp ? TPB : '') + '</td><td>' + h(x.obs) + '</td></tr>'; }).join('') + '</table></details>' : '') +
      (R.tpOwn.length ? '<p style="margin-top:10px">Tableaux personnalisés avec leur propre filtre territoire au départ : ' + R.tpOwn.map(function (x) { return '<b>' + h(x.p) + '</b> (' + h(x.v) + ')'; }).join(', ') + '.</p>' : '<p class="muted" style="margin-top:10px">Aucun tableau personnalisé n\'avait son propre filtre territoire au départ : le cas « tableau construit sur un autre territoire » n\'a pas été rencontré.</p>');
    var infos = (R.atLoad.length ? '<h2 style="margin-top:6px">Dimensions déjà filtrées à l\'ouverture des pages</h2><table><tr><th>Page</th><th>Dimension</th><th>Valeur</th></tr>' + R.atLoad.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(dimName(x.d)) + '</td><td>' + h(x.v) + '</td></tr>'; }).join('') + '</table>' : '') +
      (R.lost.length ? '<h2 style="margin-top:14px">Filtres perdus en revenant sur leur page</h2><table><tr><th>Page</th><th>Dimension</th></tr>' + R.lost.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(x.d) + '</td></tr>'; }).join('') + '</table>' : '');
    var skip = R.skip.length ? '<table><tr><th>Page</th><th>Filtre</th><th>Raison</th></tr>' + R.skip.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(x.d) + '</td><td>' + h(x.why) + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">Tous les filtres prévus ont pu être testés.</p>';
    var srcs = {}; Object.keys(R.inv).forEach(function (id) { srcs[R.inv[id].src] = (srcs[R.inv[id].src] || 0) + 1; });
    var tech = '<ul><li>Durée : ' + dur() + ' | attente par page : ' + (R.delay / 1000) + ' s | pages contrôlées : ' + (R.mode === 'all' ? 'toutes' : 'pages affichant la dimension ou le territoire') + ' + tableaux personnalisés</li>' +
      '<li>Lecture des filtres : ' + Object.keys(srcs).map(function (s) { return h(s) + ' (' + srcs[s] + ')'; }).join(', ') + '</li>' +
      '<li>Méthode de remise à zéro d\'un filtre : ' + h(R.clearHow || 'non utilisée') + '</li>' +
      '<li>Fonctions de filtre DigDash disponibles : ' + h(R.log.filter(function (x) { return !/ : |\(/.test(x); }).join(', ')) + '</li>' +
      R.log.filter(function (x) { return / : |\(/.test(x); }).slice(0, 40).map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '<li>Adresse : ' + h(R.url) + '</li></ul>';
    return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Test de propagation des filtres - TdB RPE</title><style>' + css + '</style></head><body>' +
      '<header><div class="in">' + (base ? '<img src="' + base + 'assets/republique-francaise-rpe.png" alt="République Française - Réseau Pour l\'Emploi">' : '') + '<div><h1>Test de propagation des filtres</h1><div class="sub">Tableau de bord RPE | test du ' + R.t0.toLocaleDateString('fr-FR') + ' à ' + R.t0.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' | durée ' + dur() + '</div></div></div></header><main class="in">' +
      verdict +
      '<div class="tiles">' + tile('Pages parcourues', nAll, '#293378', pl(R.tps.length, 'tableau personnalisé', 'tableaux personnalisés') + ' inclus') + tile('Dimensions testées', nT, '#406BDE', 'couples page x dimension') +
      tile('Propagations', G.length, G.length ? '#D92424' : '#1B7F3B', high + ' visible' + (high > 1 ? 's' : '') + ', ' + (G.length - high) + ' à vérifier') +
      tile('Territoire', R.terrOn && R.tsrc ? (TK.length ? pl(TK.length, 'page') : '✅') : '-', TK.length ? '#D92424' : '#1B7F3B', R.terrOn && R.tsrc ? (TK.length ? 'ne basculent pas toujours' : pl(R.tsrc, 'changement') + ' suivi' + (R.tsrc > 1 ? 's' : '') + ' partout') : 'non contrôlé') +
      tile('Tests non réalisés', R.skip.length, R.skip.length ? '#D96B00' : '#9CA3AF') + '</div>' +
      '<details class="help"><summary>Guide de lecture</summary><ul>' +
      '<li><b>Règles attendues</b> : 1) quand le <b>territoire</b> change sur une page, <b>toutes les autres pages basculent</b> sur ce territoire, y compris un tableau personnalisé construit sur un autre territoire ; 2) toute <b>autre dimension</b> filtrée sur une page (sexe, âge, public, date...) ne l\'est <b>que sur cette page</b>.</li>' +
      '<li><b>Ce qui est testé</b> : le fait qu\'une dimension soit filtrée, pas la valeur. Une propagation est relevée dès que la dimension filtrée sur la page d\'origine devient filtrée sur une autre page.</li>' +
      '<li><b>Méthode</b> : pour chaque page d\'origine, le testeur change le territoire, filtre chacune des autres dimensions, parcourt les autres pages et les tableaux personnalisés, puis remet les filtres des dimensions. Les filtres propres d\'un tableau personnalisé sont lus dans son éditeur.</li>' +
      '<li><span class="b hi">Élevée</span> la dimension apparaît filtrée sur une autre page (panneau ou filtres du tableau personnalisé) : l\'utilisateur voit des chiffres filtrés qu\'il n\'a pas choisis.</li>' +
      '<li><span class="b md">À vérifier</span> la dimension est filtrée côté moteur sur une page qui ne l\'affiche pas : à contrôler à l\'écran.</li>' +
      '<li><b>Limites</b> : le testeur lit l\'état des filtres, pas les chiffres affichés. Les dimensions d\'une page sont filtrées en même temps (chacune est contrôlée séparément). Les cases à cocher et les sélecteurs de vue ne sont pas testés.</li></ul></details>' +
      '<section class="card"><h2>Bascule du territoire</h2>' + terr + '</section>' +
      '<section class="card"><h2>Dimensions filtrées qui se propagent</h2>' + (G.length ? '<input class="q" type="search" placeholder="Rechercher une dimension ou une page..." oninput="var q=this.value.toLowerCase();Array.prototype.forEach.call(document.querySelectorAll(\'tr[data-q]\'),function(r){r.style.display=r.getAttribute(\'data-q\').indexOf(q)>=0?\'\':\'none\'})">' +
        '<table><tr><th>Gravité</th><th>Dimension</th><th>Filtrée sur</th><th>Aussi filtrée sur</th><th>Constat</th></tr>' + rows + '</table>' : '<p><span class="b ok">Conforme</span> aucune dimension filtrée sur une page ne l\'est sur une autre page.</p>') + '</section>' +
      '<section class="card"><h2>Bilan par dimension</h2><p class="muted">Pages : nombre de pages qui proposent la dimension | Tests : nombre de pages d\'où elle a été filtrée | Propagations : nombre de ces pages d\'où elle s\'est propagée.</p><table><tr><th>Dimension</th><th>Pages</th><th>Tests</th><th>Propagations</th><th>Statut</th></tr>' + dimRows + '</table></section>' +
      (infos ? '<section class="card">' + infos + '<p class="muted">Pour information : non comptés comme anomalies.</p></section>' : '') +
      '<section class="card"><h2>Tests non réalisés</h2>' + skip + '</section>' +
      '<details class="help" style="background:#fff;border-left-color:#9CA3AF"><summary>Journal technique</summary>' + tech + '</details>' +
      '</main><footer><div class="in">© ' + R.t0.getFullYear() + ' France Travail dans le cadre de sa mission d\'appui au Réseau Pour l\'Emploi</div></footer></body></html>';
  }
  function csv() {
    var L = [['Gravité', 'Type', 'Dimension', 'Code', 'Page d\'origine', 'Valeur posée', 'Page touchée', 'Tableau personnalisé', 'Dimension dans le panneau de la page touchée', 'Observé']];
    R.tko.forEach(function (x) { L.push(['Élevée', 'Territoire : pas de bascule', dimName(TERR), TERR, x.s, x.v, x.t, x.tp ? 'oui' : 'non', '', x.why + ' : ' + x.obs]); });
    R.an.forEach(function (a) { L.push([(a.inP && !a.apiOnly) || a.via === 'tableau' ? 'Élevée' : 'À vérifier', a.via === 'tableau' ? 'Dimension filtrée dans le tableau' : 'Dimension filtrée sur une autre page', a.dn, a.d, a.s, a.v, a.t, a.tp ? 'oui' : 'non', a.inP ? 'oui' : 'non', a.obs]); });
    R.skip.forEach(function (x) { L.push(['Info', 'Test non réalisé', x.d, '', x.p, '', '', '', '', x.why]); });
    return '﻿' + L.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
  }
  function dl(txt, type, name) { var a = D.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: type })); a.download = name; D.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); }
  function done() {
    var G = groups(), TK = Object.keys(R.tchk).filter(function (n) { return R.tchk[n].ko; }), stamp = R.t0.toISOString().slice(0, 10), html = report();
    ui((R.abort ? '<p style="margin:0 0 8px;color:#D92424"><b>Test interrompu</b> : ' + h(R.abort) + '</p>' : '') +
      '<p style="margin:0 0 6px"><b>' + (G.length ? '❌ ' + pl(G.length, 'propagation') + ' de dimension filtrée' : '✅ Aucune dimension filtrée ne se propage') + '</b>' + (R.interrupted ? ' (résultats partiels)' : '') + '</p>' +
      (R.terrOn ? '<p style="margin:0 0 6px"><b>' + (TK.length ? '❌ Territoire : ' + pl(TK.length, 'page') + ' ne bascule' + (TK.length > 1 ? 'nt' : '') + ' pas toujours' : '✅ Territoire : toutes les pages basculent') + '</b></p>' : '') +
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
    var d = typeof LIENS_DATA !== 'undefined' ? LIENS_DATA : {}, pf = {}, dn = {}, terr = {};
    (d.pages || []).forEach(function (p) {
      pf[p.id] = (p.filters || []).map(function (f) { if (!dn[f.dim]) dn[f.dim] = f.alias || f.label || f.dim; return f.dim; });
    });
    (d.globals || []).forEach(function (g) {
      dn[g.dim] = g.label || dn[g.dim];
      if (g.tree) terr = { h: g.hier || '', L: g.levels || [], regions: (g.values || []).filter(function (v) { return (v.lvl || 1) === 1; }).map(function (v) { return { v: v.v, l: v.l }; }) };
    });
    var base = '';
    try { if (/^https?:/.test(location.protocol)) base = location.origin + location.pathname.replace(/[^/]*$/, ''); } catch (e) { base = ''; }
    return { home: typeof LD_VIEWS !== 'undefined' ? LD_VIEWS.homeUrl('') : '', base: base, pf: pf, dn: dn, terr: terr };
  },
  minify: function (code) { return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s*/g, ' '); },
  bookmarklet: function () {
    return 'javascript:' + encodeURIComponent(LD_TEST.minify('(' + LD_FILTER_TEST.toString() + ')(' + JSON.stringify(LD_TEST.options()) + ');'));
  }
};
