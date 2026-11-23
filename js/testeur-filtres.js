/* Testeur de non-propagation des filtres du TdB RPE (DigDash)
   LD_FILTER_TEST : s'exécute DANS le tableau de bord (favori). Parcourt les pages, pose un filtre sur une page,
   vérifie qu'il n'apparaît sur aucune autre (seul le territoire doit suivre), remet les filtres puis produit la synthèse.
   Jamais de commentaires de fin de ligne dans cette fonction (minifiée en une ligne). */

var LD_FILTER_TEST = function (opt) {
  opt = opt || {};
  var W = window, D = document, TERR = opt.terrDim || 'C_TERRITOIRE_ID';
  var old = D.getElementById('ldTest'); if (old) old.remove();
  function h(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function vis(e) { return !!(e && (e.offsetWidth || e.offsetHeight)); }
  function tx(e) { return (e && e.textContent || '').replace(/\s+/g, ' ').trim(); }
  function arr(x) { return Array.prototype.slice.call(x || []); }
  var BTN = 'font:inherit;font-weight:bold;padding:8px 14px;border-radius:4px;border:1px solid #293378;background:#293378;color:#fff;cursor:pointer;margin:4px 6px 0 0';
  var BTN2 = 'font:inherit;font-weight:bold;padding:8px 14px;border-radius:4px;border:1px solid #293378;background:#fff;color:#293378;cursor:pointer;margin:4px 6px 0 0';
  var box = D.createElement('div');
  box.id = 'ldTest';
  box.style.cssText = 'position:fixed;z-index:999999;left:16px;bottom:16px;width:440px;max-height:80vh;overflow:auto;background:#fff;border:1px solid #D1D5DB;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.2);font:13px/1.45 Marianne,Arial,sans-serif;color:#0D1440';
  D.body.appendChild(box);
  function ui(body) {
    box.innerHTML = '<div style="display:flex;align-items:center;gap:8px;background:#293378;color:#fff;padding:10px 14px;border-radius:8px 8px 0 0;font-weight:bold"><span style="flex:1">🧪 Testeur de filtres TdB RPE</span><button type="button" data-t="x" title="Fermer" style="background:none;border:0;color:#fff;font-size:16px;cursor:pointer">✕</button></div><div style="padding:12px 14px">' + body + '</div>';
    box.querySelector('[data-t="x"]').onclick = function () { R.stop = true; box.remove(); };
  }
  var R = { stop: false, delay: 1500, pages: [], inv: {}, an: [], terr: { done: false, ok: [], ko: [] }, tests: [], lost: [], atLoad: [], skip: [], log: [], clearHow: '' };
  if (!W.ddCtrl || !W.ddCtrl.changePage) {
    ui('<p style="margin:0 0 8px">Ce favori s\'utilise <b>dans le tableau de bord RPE</b> : ouvrez-le puis cliquez de nouveau sur le favori.</p>' + (opt.home ? '<a href="' + h(opt.home) + '" style="' + BTN + ';display:inline-block;text-decoration:none">📊 Ouvrir le tableau de bord</a>' : ''));
    return;
  }
  var FO = W.FilterOperand || W.ddCtrl.FilterOperand;
  try { for (var k in W.ddCtrl) { if (typeof W.ddCtrl[k] === 'function' && /filter|clear|reset|select/i.test(k)) R.log.push(k); } } catch (e) { R.log.push('lecture ddCtrl impossible'); }

  /* ---- pages du menu ---- */
  (function () {
    var titles = {}, seen = {};
    arr(D.querySelectorAll('[id$="_0_menu_title_text"]')).forEach(function (e) { titles[e.id.replace(/_0_menu_title_text$/, '')] = tx(e); });
    var menu = Object.keys(titles).sort(function (a, b) { return a.length - b.length; });
    arr(D.querySelectorAll('.dashboard_page[role="main"][uid]')).forEach(function (e) {
      var id = e.id; if (seen[id] || !titles[id]) return; seen[id] = 1;
      var path = [];
      menu.forEach(function (m) { if (m !== id && id.indexOf(m + '_') === 0) path.push(titles[m]); });
      if (path.length && /tableau de bord/i.test(path[0])) path.shift();
      var title = titles[id], rub = path[0] || title;
      if (/tableau.personnalis/i.test(title + ' ' + id) || /^Portail/i.test(id)) return;
      R.pages.push({ id: id, uid: e.getAttribute('uid'), rub: rub, name: path.concat([title]).join(' > ') });
    });
  })();
  if (!R.pages.length) { ui('<p style="margin:0">Aucune page du menu détectée : attendez la fin du chargement du tableau de bord puis relancez le favori.</p>'); return; }

  /* ---- lecture des filtres ---- */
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
    return { dims: [], src: 'aucun filtre lu' };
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
    function go(form) {
      try {
        W.ddCtrl.beginSelection();
        list.forEach(function (p) { W.ddCtrl.filter(form ? new FO(p.d, [p.v], p.h || '', p.l || '', [p.lab], false, false) : new FO(p.d, p.v, p.h || null, p.l || null, p.lab, false, false)); });
        W.ddCtrl.commitSelection();
      } catch (e) { R.log.push('application : ' + e.message); }
    }
    go(0); await sleep(Math.max(1200, R.delay));
    var ko = list.filter(function (p) { return state(p.d, pg).k === base[p.d].k; });
    if (ko.length) { var keep = list; list = ko; go(1); list = keep; await sleep(Math.max(1200, R.delay)); }
    return list.filter(function (p) { return state(p.d, pg).k !== base[p.d].k; });
  }
  async function clear(d) {
    var C = ['clearFilter', 'removeFilter', 'unfilter', 'unFilter', 'clearDimensionFilter', 'removeDimensionFilter', 'resetFilter'];
    if (R.clearHow) C.unshift(R.clearHow);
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
  ui('<p style="margin:0 0 8px"><b>' + R.pages.length + ' pages</b> détectées. Le test pose un filtre sur une page, vérifie qu\'il <b>n\'apparaît sur aucune autre page</b> (seul le <b>territoire</b> doit suivre), puis remet les filtres d\'origine.</p>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Pages d\'origine des filtres testés</div>' +
    '<div style="max-height:170px;overflow:auto;border:1px solid #E5E7EB;border-radius:4px;padding:6px 8px">' + rubs.map(function (r, i) { var n = R.pages.filter(function (p) { return p.rub === r; }).length; return '<label style="display:block"><input type="checkbox" data-t="rub" data-i="' + i + '" checked> ' + h(r) + ' <span style="color:#6B7280">(' + n + ')</span></label>'; }).join('') + '</div>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Pages contrôlées</div>' +
    '<label style="display:block"><input type="radio" name="ldtc" value="all" checked> Toutes les pages (détecte aussi les filtres invisibles)</label>' +
    '<label style="display:block"><input type="radio" name="ldtc" value="same"> Seulement les pages qui affichent le même filtre (plus rapide)</label>' +
    '<div style="font-weight:bold;margin:10px 0 4px">Attente après chaque changement de page</div>' +
    '<select data-t="delay" style="font:inherit;padding:4px"><option value="1000">1 s (connexion rapide)</option><option value="1500" selected>1,5 s</option><option value="2500">2,5 s</option><option value="4000">4 s (connexion lente)</option></select>' +
    '<label style="display:block;margin-top:8px"><input type="checkbox" data-t="terr" checked> Vérifier aussi que le <b>territoire</b> se propage bien à toutes les pages</label>' +
    '<p data-t="est" style="margin:10px 0 0;color:#374151"></p>' +
    '<div style="background:#FFF4D6;border-radius:6px;padding:8px 10px;margin-top:10px">Pendant le test, <b>ne touchez pas au tableau de bord</b> (l\'onglet doit rester affiché). À la fin, rechargez la page (F5) pour repartir de filtres propres.</div>' +
    '<button type="button" data-t="go" style="' + BTN + ';margin-top:10px">Lancer le test</button>');
  function cfg() {
    var sel = arr(box.querySelectorAll('[data-t="rub"]')).filter(function (c) { return c.checked; }).map(function (c) { return rubs[+c.getAttribute('data-i')]; });
    var mode = (box.querySelector('input[name="ldtc"]:checked') || {}).value || 'all', dl = +box.querySelector('[data-t="delay"]').value;
    var src = R.pages.filter(function (p) { return sel.indexOf(p.rub) >= 0; }).length, n = R.pages.length;
    var visits = n + src * ((mode === 'all' ? n - 1 : Math.ceil(n / 3)) + 2), min = Math.ceil(visits * (dl + 700) / 60000);
    return { sel: sel, mode: mode, delay: dl, terr: box.querySelector('[data-t="terr"]').checked, src: src, min: min };
  }
  function est() { var c = cfg(); box.querySelector('[data-t="est"]').innerHTML = 'Durée estimée : <b>environ ' + c.min + ' min</b> (' + c.src + ' page' + (c.src > 1 ? 's' : '') + ' d\'origine).'; }
  arr(box.querySelectorAll('input,select')).forEach(function (x) { x.onchange = est; });
  est();
  box.querySelector('[data-t="go"]').onclick = function () { run(cfg()); };

  /* ---- déroulé ---- */
  function prog(phase, i, n, sub) {
    var pc = n ? Math.round(100 * i / n) : 0;
    box.innerHTML = '<div style="display:flex;align-items:center;gap:8px;background:#293378;color:#fff;padding:10px 14px;border-radius:8px 8px 0 0;font-weight:bold"><span style="flex:1">🧪 Testeur de filtres TdB RPE</span></div><div style="padding:12px 14px">' +
      '<div style="font-weight:bold">' + h(phase) + '</div><div style="color:#374151;margin:2px 0 8px">' + h(sub || '') + '</div>' +
      '<div style="height:8px;background:#E5E7EB;border-radius:4px;overflow:hidden"><div style="height:8px;width:' + pc + '%;background:#406BDE"></div></div>' +
      '<div style="display:flex;justify-content:space-between;color:#6B7280;font-size:12px;margin-top:4px"><span>' + i + ' / ' + n + '</span><span>' + R.an.length + ' anomalie' + (R.an.length > 1 ? 's' : '') + ' de propagation</span></div>' +
      '<button type="button" data-t="stop" style="' + BTN2 + ';margin-top:10px">' + (R.stop ? 'Arrêt en cours...' : 'Arrêter et voir la synthèse') + '</button></div>';
    box.querySelector('[data-t="stop"]').onclick = function () { R.stop = true; this.textContent = 'Arrêt en cours...'; };
  }
  async function run(c) {
    R.delay = c.delay; R.mode = c.mode; R.t0 = new Date(); R.url = location.href.replace(/([?&]pass=)[^&]*/, '$1***');
    var P = R.pages, i, j, U = {};
    Object.keys(opt.pf || {}).forEach(function (id) { (opt.pf[id] || []).forEach(function (d) { U[d] = 1; }); });
    /* 1. inventaire et état de départ */
    for (i = 0; i < P.length && !R.stop; i++) {
      prog('1/3 Inventaire des filtres', i, P.length, P[i].name);
      var pg = await goto(P[i]);
      if (!pg) { R.skip.push({ p: P[i].name, d: '', why: 'page non affichée' }); continue; }
      var pd = panelDims(P[i], pg), inv = { dims: pd.dims, src: pd.src, vals: {}, hier: {}, base: {}, op: {} };
      pd.dims.forEach(function (d) { U[d] = 1; inv.vals[d] = values(d, pg); inv.hier[d] = hierOf(d, pg); });
      Object.keys(U).forEach(function (d) { inv.base[d] = state(d, pg); inv.op[d] = operand(d); });
      pd.dims.forEach(function (d) { if (d !== TERR && !/^D_/.test(d) && inv.base[d].api.length) R.atLoad.push({ p: P[i].name, d: d, v: inv.base[d].ui.join(', ') || inv.base[d].api.join(', ') }); });
      R.inv[P[i].id] = inv;
    }
    function bs(T, d) { return (R.inv[T.id].base[d]) || { api: [], ui: [], k: '[]|[]' }; }
    var OK = P.filter(function (p) { return R.inv[p.id]; });
    /* 2. territoire : doit se propager */
    if (c.terr && !R.stop) {
      var S = OK.filter(function (p) { return R.inv[p.id].dims.indexOf(TERR) >= 0; })[0];
      if (S) {
        prog('2/3 Propagation du territoire', 0, 1, 'Pose d\'un territoire sur ' + S.name);
        var spg = await goto(S), I = R.inv[S.id], cur = I.base[TERR], hr = I.hier[TERR] || {}, T0 = opt.terr || {};
        var reg = (T0.regions || []).filter(function (r) { return cur.api.indexOf(String(r.v)) < 0; })[0];
        var lv = (hr.L || []).filter(function (x) { return /r[ée]gion/i.test(x); })[0] || (T0.L || [])[0] || '';
        if (spg && reg) {
          var ap = await apply([{ d: TERR, v: reg.v, lab: reg.l, h: hr.h || T0.h, l: lv }], spg, I.base);
          if (ap.length) {
            R.terr.done = true; R.terr.val = reg.l; R.terr.src = S.name;
            var TT = OK.filter(function (p) { return p !== S && R.inv[p.id].dims.indexOf(TERR) >= 0; });
            for (j = 0; j < TT.length && !R.stop; j++) {
              prog('2/3 Propagation du territoire', j, TT.length, TT[j].name);
              var tpg = await goto(TT[j]); if (!tpg) continue;
              var st = state(TERR, tpg), U2 = st.ui.map(function (x) { return x.toUpperCase(); });
              if (st.api.indexOf(String(reg.v)) >= 0 || U2.indexOf(String(reg.l).toUpperCase()) >= 0) R.terr.ok.push(TT[j].name);
              else R.terr.ko.push({ p: TT[j].name, v: st.ui.join(', ') || st.api.join(', ') || 'aucun territoire' });
            }
            spg = await goto(S);
            if (!(await restore(TERR, I.op[TERR], spg, null))) R.log.push('territoire d\'origine non remis');
          } else R.skip.push({ p: S.name, d: dimName(TERR), why: 'territoire non applicable par script' });
        } else R.skip.push({ p: S.name, d: dimName(TERR), why: 'aucune région de test disponible' });
      }
    }
    /* 3. filtres de page : ne doivent pas se propager */
    var SRC = OK.filter(function (p) { return c.sel.indexOf(p.rub) >= 0; });
    var abort = '';
    for (i = 0; i < SRC.length && !R.stop && !abort; i++) {
      var Sx = SRC[i], Ix = R.inv[Sx.id];
      var dims = Ix.dims.filter(function (d) { return d !== TERR; });
      if (!dims.length) continue;
      prog('3/3 Filtres de page', i, SRC.length, 'Pose des filtres sur ' + Sx.name);
      var pgS = await goto(Sx); if (!pgS) continue;
      var list = [];
      dims.forEach(function (d) {
        var b = Ix.base[d], hv = Ix.hier[d] || {}, v = (Ix.vals[d] || []).filter(function (o) { return b.api.indexOf(String(o.v)) < 0 && b.ui.indexOf(o.l) < 0; })[0];
        if (v) list.push({ d: d, v: v.v, lab: v.l, h: hv.h, l: hv.l }); else R.skip.push({ p: Sx.name, d: dimName(d), why: 'aucune valeur de test lisible' });
      });
      if (!list.length) continue;
      var A = await apply(list, pgS, Ix.base);
      list.forEach(function (p) { if (A.indexOf(p) < 0) R.skip.push({ p: Sx.name, d: dimName(p.d), why: 'valeur non appliquée par script' }); });
      if (!A.length) continue;
      R.tests.push({ p: Sx.name, dims: A.map(function (p) { return p.d; }) });
      var Ad = A.map(function (p) { return p.d; });
      var TG = OK.filter(function (p) { return p !== Sx && (c.mode === 'all' || R.inv[p.id].dims.some(function (d) { return Ad.indexOf(d) >= 0; })); });
      var dirty = [];
      for (j = 0; j < TG.length && !R.stop; j++) {
        prog('3/3 Filtres de page', i, SRC.length, Sx.name + ' : contrôle de ' + TG[j].name);
        var pgT = await goto(TG[j]); if (!pgT) continue;
        var hit = false;
        A.forEach(function (p) {
          var s2 = state(p.d, pgT), b2 = bs(TG[j], p.d);
          if (s2.k === b2.k) return;
          hit = true;
          R.an.push({ sid: Sx.id, s: Sx.name, d: p.d, dn: dimName(p.d), v: p.lab, t: TG[j].name, inP: R.inv[TG[j].id].dims.indexOf(p.d) >= 0, obs: s2.ui.join(', ') || s2.api.join(', '), apiOnly: !s2.ui.length });
        });
        if (hit) dirty.push(TG[j]);
      }
      pgS = await goto(Sx);
      for (j = 0; j < A.length; j++) {
        if (pgS && state(A[j].d, pgS).k === Ix.base[A[j].d].k) R.lost.push({ p: Sx.name, d: dimName(A[j].d) });
        if (pgS && !(await restore(A[j].d, Ix.op[A[j].d], pgS, Ix.base[A[j].d]))) abort = 'Impossible de remettre le filtre "' + dimName(A[j].d) + '" sur ' + Sx.name + '.';
      }
      for (j = 0; j < dirty.length && !abort; j++) {
        prog('3/3 Filtres de page', i, SRC.length, 'Nettoyage de ' + dirty[j].name);
        var pgD = await goto(dirty[j]); if (!pgD) continue;
        for (var q = 0; q < A.length; q++) {
          var bd = bs(dirty[j], A[q].d);
          if (state(A[q].d, pgD).k !== bd.k && !(await restore(A[q].d, R.inv[dirty[j].id].op[A[q].d], pgD, bd))) { abort = 'Impossible de nettoyer le filtre "' + dimName(A[q].d) + '" sur ' + dirty[j].name + '.'; break; }
        }
      }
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
      by[key].t.push(a); if (a.inP && !a.apiOnly) by[key].vis++;
    });
    return G;
  }
  function report() {
    var G = groups(), nT = 0, perDim = {};
    R.tests.forEach(function (t) { nT += t.dims.length; t.dims.forEach(function (d) { perDim[d] = perDim[d] || { t: 0, p: 0 }; perDim[d].t++; }); });
    G.forEach(function (g) { if (perDim[g.d]) perDim[g.d].p++; });
    var high = G.filter(function (g) { return g.vis; }).length, dimsKO = Object.keys(perDim).filter(function (d) { return perDim[d].p; }).length;
    var nAll = Object.keys(R.inv).length, base = opt.base || '';
    function cnt(d) { var n = 0; Object.keys(R.inv).forEach(function (id) { if (R.inv[id].dims.indexOf(d) >= 0) n++; }); return n; }
    function dur() { var s = Math.round(((R.t1 || new Date()) - R.t0) / 1000); return Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; }
    function tile(lab, val, col, sub) { return '<div class="tile" style="border-top-color:' + col + '"><div class="tv">' + val + '</div><div class="tl">' + lab + '</div>' + (sub ? '<div class="ts">' + sub + '</div>' : '') + '</div>'; }
    var css = '@font-face{font-family:Marianne;src:url(' + base + 'fonts/Marianne-Regular.woff2) format("woff2");font-weight:400}@font-face{font-family:Marianne;src:url(' + base + 'fonts/Marianne-Bold.woff2) format("woff2");font-weight:700}' +
      '*{box-sizing:border-box}body{margin:0;font:14px/1.5 Marianne,Arial,sans-serif;color:#0D1440;background:#F5F2EE}header{background:#fff;border-bottom:1px solid #E5E7EB}.in{max-width:1200px;margin:0 auto;padding:12px 24px}' +
      'header .in{display:flex;align-items:center;gap:16px}header img{height:42px}h1{font-size:18px;margin:0}h2{font-size:16px;margin:0 0 10px}.sub{font-size:12px;color:#6B7280}' +
      '.card{background:#fff;border:1px solid #E5E7EB;border-radius:8px;padding:16px;margin:16px 0;box-shadow:0 1px 3px rgba(0,0,0,.06)}.verdict{border-radius:8px;padding:14px 16px;margin:16px 0;font-weight:700;font-size:15px}' +
      '.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}.tile{background:#fff;border:1px solid #E5E7EB;border-top:4px solid;border-radius:8px;padding:12px}.tv{font-size:26px;font-weight:700}.tl{font-size:13px;font-weight:700}.ts{font-size:12px;color:#6B7280}' +
      'table{width:100%;border-collapse:collapse;font-size:13px}th{background:#E3E5F1;text-align:left;padding:7px 8px;font-weight:700}td{padding:7px 8px;border-bottom:1px solid #E5E7EB;vertical-align:top}' +
      '.b{display:inline-block;padding:1px 8px;border-radius:10px;font-size:12px;font-weight:700;white-space:nowrap}.hi{background:#FBE3E3;color:#A31515}.md{background:#FCEADB;color:#8A4500}.ok{background:#DFF3E6;color:#1B7F3B}.nf{background:#E2E8FB;color:#293378}' +
      'details.help{background:#E3E5F1;border-left:4px solid #293378;border-radius:4px;padding:12px 16px;margin:16px 0}details.help summary{cursor:pointer;font-weight:700}details.help li{margin:3px 0}' +
      '.tg{color:#374151}.tg li{margin:1px 0}input.q{font:inherit;padding:6px 10px;border:1px solid #D1D5DB;border-radius:4px;width:320px;margin-bottom:10px}.muted{color:#6B7280;font-size:12px}' +
      'footer{border-top:1px solid #E5E7EB;background:#fff;margin-top:24px}footer .in{font-size:12px;color:#6B7280;text-align:center}';
    var verdict = R.abort ? '<div class="verdict" style="background:#FBE3E3;color:#A31515">⚠️ Test interrompu : ' + h(R.abort) + ' Rechargez le tableau de bord (F5).</div>' :
      (G.length ? '<div class="verdict" style="background:#FBE3E3;color:#A31515">❌ ' + dimsKO + ' filtre' + (dimsKO > 1 ? 's' : '') + ' de page se propage' + (dimsKO > 1 ? 'nt' : '') + ' vers d\'autres pages (' + G.length + ' cas).</div>' :
        '<div class="verdict" style="background:#DFF3E6;color:#1B7F3B">✅ Aucun filtre de page ne se propage vers une autre page' + (R.tests.length ? '' : ' (aucun test réalisé)') + '.</div>') +
      (R.interrupted ? '<div class="verdict" style="background:#FFF4D6;color:#8A4500">⏸ Test arrêté avant la fin : résultats partiels.</div>' : '');
    var rows = G.map(function (g) {
      var sev = g.vis ? '<span class="b hi">Élevée</span>' : '<span class="b md">À vérifier</span>';
      var con = g.vis ? 'Le filtre apparaît appliqué sur ' + g.vis + ' autre' + (g.vis > 1 ? 's' : '') + ' page' + (g.vis > 1 ? 's' : '') + '.' : 'Filtre détecté actif sur d\'autres pages qui ne l\'affichent pas dans leur panneau : chiffres possiblement filtrés sans que l\'utilisateur le voie.';
      return '<tr data-q="' + h((g.dn + ' ' + g.s + ' ' + g.t.map(function (a) { return a.t; }).join(' ')).toLowerCase()) + '"><td>' + sev + '</td><td><b>' + h(g.dn) + '</b><div class="muted">' + h(g.d) + '</div></td><td>' + h(g.v) + '</td><td>' + h(g.s) + '</td><td><b>' + g.t.length + '</b><ul class="tg" style="margin:4px 0 0;padding-left:16px">' +
        g.t.map(function (a) { return '<li>' + h(a.t) + (a.inP ? '' : ' <span class="muted">(filtre absent du panneau)</span>') + (a.obs ? ' <span class="muted">: ' + h(a.obs) + '</span>' : '') + '</li>'; }).join('') + '</ul></td><td>' + con + '</td></tr>';
    }).join('');
    var dimRows = Object.keys(perDim).sort(function (a, b) { return perDim[b].p - perDim[a].p || dimName(a).localeCompare(dimName(b)); }).map(function (d) {
      var x = perDim[d];
      return '<tr><td><b>' + h(dimName(d)) + '</b> <span class="muted">' + h(d) + '</span></td><td>' + cnt(d) + '</td><td>' + x.t + '</td><td>' + x.p + '</td><td>' + (x.p ? '<span class="b hi">Se propage</span>' : '<span class="b ok">Dissocié</span>') + '</td></tr>';
    }).join('');
    var terr = !R.terr.done ? '<p class="muted">Contrôle du territoire non réalisé.</p>' :
      '<p>Territoire <b>' + h(R.terr.val) + '</b> posé sur <b>' + h(R.terr.src) + '</b> : retrouvé sur <b>' + R.terr.ok.length + '</b> page' + (R.terr.ok.length > 1 ? 's' : '') + ', absent sur <b>' + R.terr.ko.length + '</b>.</p>' +
      (R.terr.ko.length ? '<table><tr><th>Page où le territoire ne suit pas</th><th>Territoire observé</th></tr>' + R.terr.ko.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(x.v) + '</td></tr>'; }).join('') + '</table>' : '<p><span class="b ok">Conforme</span> le territoire suit sur toutes les pages qui le proposent.</p>');
    var infos = (R.atLoad.length ? '<h2 style="margin-top:6px">Filtres déjà actifs à l\'ouverture des pages</h2><table><tr><th>Page</th><th>Filtre</th><th>Valeur</th></tr>' + R.atLoad.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(dimName(x.d)) + '</td><td>' + h(x.v) + '</td></tr>'; }).join('') + '</table>' : '') +
      (R.lost.length ? '<h2 style="margin-top:14px">Filtres perdus en revenant sur leur page</h2><table><tr><th>Page</th><th>Filtre</th></tr>' + R.lost.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(x.d) + '</td></tr>'; }).join('') + '</table>' : '');
    var skip = R.skip.length ? '<table><tr><th>Page</th><th>Filtre</th><th>Raison</th></tr>' + R.skip.map(function (x) { return '<tr><td>' + h(x.p) + '</td><td>' + h(x.d) + '</td><td>' + h(x.why) + '</td></tr>'; }).join('') + '</table>' : '<p class="muted">Tous les filtres prévus ont pu être testés.</p>';
    var srcs = {}; Object.keys(R.inv).forEach(function (id) { srcs[R.inv[id].src] = (srcs[R.inv[id].src] || 0) + 1; });
    var tech = '<ul><li>Durée : ' + dur() + ' | attente par page : ' + (R.delay / 1000) + ' s | pages contrôlées : ' + (R.mode === 'all' ? 'toutes' : 'pages affichant le même filtre') + '</li>' +
      '<li>Lecture des filtres : ' + Object.keys(srcs).map(function (s) { return h(s) + ' (' + srcs[s] + ' pages)'; }).join(', ') + '</li>' +
      '<li>Méthode de remise à zéro d\'un filtre : ' + h(R.clearHow || 'non utilisée') + '</li>' +
      '<li>Fonctions de filtre DigDash disponibles : ' + h(R.log.filter(function (x) { return !/ : /.test(x); }).join(', ')) + '</li>' +
      R.log.filter(function (x) { return / : /.test(x); }).slice(0, 30).map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '<li>Adresse : ' + h(R.url) + '</li></ul>';
    return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Test de non-propagation des filtres - TdB RPE</title><style>' + css + '</style></head><body>' +
      '<header><div class="in">' + (base ? '<img src="' + base + 'assets/republique-francaise-rpe.png" alt="République Française - Réseau Pour l\'Emploi">' : '') + '<div><h1>Test de non-propagation des filtres</h1><div class="sub">Tableau de bord RPE | test du ' + R.t0.toLocaleDateString('fr-FR') + ' à ' + R.t0.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ' | durée ' + dur() + '</div></div></div></header><main class="in">' +
      verdict +
      '<div class="tiles">' + tile('Pages parcourues', nAll, '#293378') + tile('Filtres testés', nT, '#406BDE', 'couples page x filtre') + tile('Propagations', G.length, G.length ? '#D92424' : '#1B7F3B', high + ' visible' + (high > 1 ? 's' : '') + ', ' + (G.length - high) + ' à vérifier') +
      tile('Territoire', R.terr.done ? (R.terr.ko.length ? R.terr.ko.length + ' page' + (R.terr.ko.length > 1 ? 's' : '') : '✅') : '-', R.terr.ko.length ? '#D96B00' : '#1B7F3B', R.terr.done ? (R.terr.ko.length ? 'ne suivent pas' : 'suit partout') : 'non contrôlé') + tile('Tests non réalisés', R.skip.length, R.skip.length ? '#D96B00' : '#9CA3AF') + '</div>' +
      '<details class="help"><summary>Guide de lecture</summary><ul>' +
      '<li><b>Règle attendue</b> : seul le filtre <b>Territoire</b> est commun à toutes les pages. Tout autre filtre (sexe, âge, public, date...) posé sur une page ne doit concerner que cette page.</li>' +
      '<li><b>Méthode</b> : pour chaque page d\'origine, le testeur pose une valeur sur chacun de ses filtres, parcourt les autres pages et compare leurs filtres à leur état de départ. Les filtres sont ensuite remis.</li>' +
      '<li><span class="b hi">Élevée</span> le filtre posé sur la page d\'origine apparaît appliqué sur une autre page : l\'utilisateur voit des chiffres filtrés qu\'il n\'a pas choisis.</li>' +
      '<li><span class="b md">À vérifier</span> le filtre est actif pour DigDash sur une page qui ne l\'affiche pas dans son panneau (ou seulement en interne) : à contrôler à l\'écran, les chiffres peuvent être filtrés sans indication.</li>' +
      '<li><b>Territoire</b> : contrôle inverse, le territoire choisi sur une page doit se retrouver sur toutes les pages qui proposent ce filtre.</li>' +
      '<li><b>Limites</b> : le test lit l\'état des filtres (panneau et moteur DigDash), pas les chiffres affichés. Une anomalie se confirme en reproduisant le cas à la main. Les tableaux personnalisés ne sont pas testés.</li></ul></details>' +
      '<section class="card"><h2>Propagations détectées</h2>' + (G.length ? '<input class="q" type="search" placeholder="Rechercher un filtre ou une page..." oninput="var q=this.value.toLowerCase();Array.prototype.forEach.call(document.querySelectorAll(\'tr[data-q]\'),function(r){r.style.display=r.getAttribute(\'data-q\').indexOf(q)>=0?\'\':\'none\'})">' +
        '<table><tr><th>Gravité</th><th>Filtre</th><th>Valeur testée</th><th>Page d\'origine</th><th>Pages touchées</th><th>Constat</th></tr>' + rows + '</table>' : '<p><span class="b ok">Conforme</span> aucun filtre de page ne se retrouve sur une autre page.</p>') + '</section>' +
      '<section class="card"><h2>Bilan par filtre</h2><p class="muted">Pages : nombre de pages qui proposent ce filtre | Tests : nombre de pages d\'où il a été posé | Propagations : nombre de ces pages d\'où il s\'est propagé.</p><table><tr><th>Filtre</th><th>Pages</th><th>Tests</th><th>Propagations</th><th>Statut</th></tr>' + dimRows + '</table></section>' +
      '<section class="card"><h2>Filtre Territoire</h2>' + terr + '</section>' +
      (infos ? '<section class="card">' + infos + '<p class="muted">Pour information : non comptés comme anomalies.</p></section>' : '') +
      '<section class="card"><h2>Tests non réalisés</h2>' + skip + '</section>' +
      '<details class="help" style="background:#fff;border-left-color:#9CA3AF"><summary>Journal technique</summary>' + tech + '</details>' +
      '</main><footer><div class="in">© ' + R.t0.getFullYear() + ' France Travail dans le cadre de sa mission d\'appui au Réseau Pour l\'Emploi</div></footer></body></html>';
  }
  function csv() {
    var L = [['Gravité', 'Type', 'Filtre', 'Code filtre', 'Valeur testée', 'Page d\'origine', 'Page touchée', 'Filtre dans le panneau de la page touchée', 'Valeur observée']];
    R.an.forEach(function (a) { L.push([a.inP && !a.apiOnly ? 'Élevée' : 'À vérifier', 'Propagation filtre de page', a.dn, a.d, a.v, a.s, a.t, a.inP ? 'oui' : 'non', a.obs]); });
    R.terr.ko.forEach(function (x) { L.push(['Élevée', 'Territoire non propagé', dimName(TERR), TERR, R.terr.val, R.terr.src, x.p, 'oui', x.v]); });
    R.skip.forEach(function (x) { L.push(['Info', 'Test non réalisé', x.d, '', '', x.p, '', '', x.why]); });
    return '﻿' + L.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
  }
  function dl(txt, type, name) { var a = D.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: type })); a.download = name; D.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); }
  function done() {
    var G = groups(), stamp = R.t0.toISOString().slice(0, 10), html = report();
    ui((R.abort ? '<p style="margin:0 0 8px;color:#D92424"><b>Test interrompu</b> : ' + h(R.abort) + '</p>' : '') +
      '<p style="margin:0 0 6px"><b>' + (G.length ? '❌ ' + G.length + ' propagation' + (G.length > 1 ? 's' : '') + ' de filtre détectée' + (G.length > 1 ? 's' : '') : '✅ Aucune propagation de filtre de page') + '</b>' + (R.interrupted ? ' (résultats partiels)' : '') + '</p>' +
      (R.terr.done ? '<p style="margin:0 0 6px">Territoire : ' + (R.terr.ko.length ? R.terr.ko.length + ' page(s) où il ne suit pas' : 'suit sur toutes les pages') + '</p>' : '') +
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
