/* Mise à jour automatique de data/liens-directs-data.js (liste des thèmes, pages et filtres du générateur de liens).
   Lancé par .github/workflows/maj-liste-pages.yml (chaque semaine ou à la demande) :
   ouvre le tableau de bord RPE dans un navigateur sans écran, lance le parcours outils/extraction-digdash.js,
   fusionne le résultat avec le fichier actuel (mêmes règles que l'ancien module d'admin) et réécrit le fichier s'il a changé.
   Garde-fous : rien n'est écrit si le parcours est incomplet ou trouve beaucoup moins de pages qu'avant. */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_FILE = path.join(ROOT, 'data', 'liens-directs-data.js');
const CRAWLER = process.env.LD_CRAWLER_FILE || path.join(ROOT, 'outils', 'extraction-digdash.js');
const CORE = path.join(ROOT, 'js', 'liens-core.js');
const SUMMARY = process.env.GITHUB_STEP_SUMMARY;

function load(file, name) {
  const ctx = { window: {}, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, 'utf8') + `\n;this.__out = ${name};`, ctx);
  return ctx.__out;
}
function summary(lines) {
  const txt = lines.join('\n') + '\n';
  console.log(txt);
  if (SUMMARY) fs.appendFileSync(SUMMARY, txt);
}

const cur = load(DATA_FILE, 'LIENS_DATA');
const LD = load(CORE, 'LD');
const p = cur.params || {};
const pass = process.env.DIGDASH_PASS || p.pass || '';
const url = process.env.LD_TEST_URL || `${cur.baseUrl}?domain=${encodeURIComponent(p.domain || '')}&user=${encodeURIComponent(p.user || '')}&pass=${encodeURIComponent(pass)}`;

const browser = await chromium.launch();
let report;
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, locale: 'fr-FR', timezoneId: 'Europe/Paris' });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  console.log('Ouverture du tableau de bord...');
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.ddCtrl && window.ddCtrl.changePage && document.querySelectorAll('[id$="_0_menu_title_text"]').length > 5 && document.querySelectorAll('.dashboard_page[role="main"][uid]').length > 5, null, { timeout: 180000 });
  await page.waitForTimeout(8000);
  await page.addScriptTag({ path: CRAWLER });
  console.log('Parcours des pages (plusieurs minutes)...');
  await page.evaluate(() => { window.__extractionDigdash = null; LD_CRAWLER(); });
  await page.waitForFunction(() => window.__extractionDigdash, null, { timeout: 60 * 60 * 1000, polling: 5000 });
  report = await page.evaluate(() => window.__extractionDigdash);
} finally {
  await browser.close();
}

const nOld = (cur.pages || []).filter((x) => x.inMenu !== false).length;
const nNew = (report.pages || []).filter((x) => x.inMenu !== false).length;
const errs = report.errors || [];
if (report.stopped || !nNew || (nOld && nNew < nOld * 0.7) || errs.length > Math.max(5, nNew * 0.2)) {
  summary([
    '## Liste des pages : mise à jour annulée',
    `Parcours incomplet ou suspect : ${nNew} pages lues (${nOld} auparavant), ${errs.length} erreur(s). Le fichier n'a pas été modifié.`,
    ...errs.slice(0, 20).map((e) => `- ${e.page} : ${e.error}`)
  ]);
  process.exit(1);
}

const { data, report: rep } = LD.merge(cur, report, {});
const strip = (d) => JSON.stringify({ ...d, updatedAt: '', extractedAt: '' });
if (strip(data) === strip(cur)) {
  summary(['## Liste des pages : aucun changement', `${nNew} pages relues, identiques à la liste publiée.`]);
  process.exit(0);
}
const out = LD.serialize(data).replace(/^\/\*.*?\*\//, '/* Configuration des liens directs du TdB RPE - fichier généré automatiquement par outils/maj-donnees.mjs, ne pas modifier à la main */');
fs.writeFileSync(DATA_FILE, out);
const L = (t, a) => (a.length ? [`**${t}** (${a.length})`, ...a.slice(0, 30).map((x) => `- ${x}`)] : []);
summary([
  '## Liste des pages mise à jour',
  `${nNew} pages relues le ${new Date(report.extractedAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}.`,
  ...L('Pages ajoutées', rep.pagesAdded), ...L('Pages retirées', rep.pagesRemoved),
  ...L('Filtres ajoutés', rep.filtersAdded), ...L('Filtres retirés', rep.filtersRemoved),
  ...L('Valeurs modifiées', rep.valuesChanged), ...L('Listes territoriales mises à jour', rep.globalsUpdated)
]);
