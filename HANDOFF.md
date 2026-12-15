# Favoris du tableau de bord RPE (DigDash) - note de reprise

Dépôt GitHub : `Reseau-Pour-l-Emploi/liens_direct_rpe` (GitHub Pages : https://reseau-pour-l-emploi.github.io/liens_direct_rpe/).
Code source à jour : `js/vues-digdash.js`, `index.html`, `js/liens-core.js` (copies dans ce projet), `data/liens-directs-data.js` et `assets/`, `fonts/` dans le dépôt.

## Principe
- `index.html` : page publique. Section « Lien direct vers une page filtrée » (sans assistant) : thème > page > filtres (territoire Région > Département > CLPE, multi-valeurs, date à choix unique) > lien à copier ou ouvrir ; s'appuie sur `data/liens-directs-data.js` (pages, filtres, valeurs), tableaux personnalisés exclus ; date de relecture affichée sous « Choisissez un thème puis une page ». Petit cadenas 🔒 en bas à droite vers `admin.html`.
- La page installe aussi pas à pas (3 étapes, redémarre toujours à l'étape 1) le favori **🧭 Assistant TdB RPE** et un lien simple **📊 Tableau de bord RPE**. Affiche aussi un favori partagé reçu via `#f=...`.
- L'assistant (bookmarklet) s'exécute DANS DigDash et lit tout en direct (menu, pages, filtres, arbre territoire) : plus aucune extraction ni module admin (supprimés : `admin.html`, `js/extraction-digdash.js`).
- Il détecte la page affichée :
  - **page classique** : favori 🔵. Lien classique (1 clic, partageable) si rien à recalculer ; sinon favori à script (vue, cases à cocher, période relative).
  - **tableau personnalisé** (barre `.editToolbar` visible) : guide de mise en forme puis favori 🟡 (disposition, filtres du tableau, période relative, export Excel automatique en option).
- Fenêtres de l'assistant déplaçables (barre de titre) et réductibles (bouton "🧭 Assistant TdB RPE : reprendre").
- Favori cliqué hors DigDash : fenêtre + ouverture auto du TdB après 3 s, puis second clic nécessaire (limite navigateur, pas d'accès conception DigDash). Les nouveaux onglets vides bloquent les favoris à script.
- Page modifiée depuis la capture (page, tableau, dimension/mesure, filtre, date, case ou vue disparus) : message "La page a été modifiée depuis la capture" invitant à refaire la capture.
- Partage : bouton "Partager par mail ou par lien" à la création et "Partager ce favori" dans le message de confirmation. Lien = page publique `#f=` + JSON compressé (deflate-raw, base64url) ; mailto prérempli, lien copié automatiquement si trop long.

## Testeur de filtres (`testeur-filtres.html` + `js/testeur-filtres.js`), version 2
- Favori **🧪 Testeur de filtres TdB RPE** (outil de recette), `LD_FILTER_TEST(opt)`, fenêtre déplaçable.
- Règles (validées par Denis) : A. territoire changé sur une page OU dans un tableau personnalisé = bascule partout (pages et tableaux) ; B. autre dimension filtrée sur une page ou dans un tableau = filtrée nulle part ailleurs (dates `D_*` et `DATMAJ` exclues, dimensions territoriales exclues, filtres masqués pilotés par une case exclus) ; C. cases à cocher et sélecteurs de vue = même état sur toutes les pages qui les affichent.
- Périmètre : seules les pages cochées (choix par rubrique ou page à page) sont ouvertes, comme origine ET contrôle ; tableaux personnalisés aussi comme origine (filtres propres posés via `FilterSelection` + `dmsel.setFilter`, exclusion de navigation comme la popup, remis à la fin).
- Déroulé : 1) lecture des pages cochées (panneau, valeurs, état de départ, cases/vues, filtres propres des tableaux) ; 2) écran des valeurs de test proposées à partir des valeurs lues (valeurs « Non renseigné / Inconnu / Autre » en dernier), modifiables ; 3) tests. Chaque valeur est vérifiée seule sur sa première page d'origine : si la majorité des blocs affichent « Pas de valeurs » (`.novalTable`, `.osm-noval-message` dans `[id^="content_<pageId>_"]`), valeur suivante (4 essais max).
- Remise à zéro d'un filtre : méthodes essayées dans l'ordre (panneau sur « Tous », `filter(FilterOperand All)`, `filter(dim,'All')`, `removeFilters(dim)`, `clearSelection(dim)`) ; une méthode qui modifie d'autres filtres est écartée et les filtres touchés sont remis ; si aucune ne marche, le test s'arrête.
- Diagnostic réel (02/12/2026) : `getDimensionFilter` lit le panneau de la page affichée (état propre à chaque page) ; fonctions présentes : `removeFilters`, `removeFiltersForPage`, `removeAllFiltersCurrentPage`, `getFiltersForPage`, `isDimensionFiltered`, `changeVariable`, `getVariable`, `actionFilterTypeMesure1/2`, `actionFilterCPF1`...
- Synthèse HTML (verdicts A/B/C, bascules ratées, propagations, bilan par dimension, cases et vues, valeurs de test, tests non réalisés, journal avec méthode de remise à zéro et structure `dmsel` des tableaux) + CSV `;` UTF-8.
- Testé sur une simulation DigDash (propagation de Sexe, page qui garde son territoire, case non synchronisée, vue synchronisée, valeur sans données, tableau bloqué sur son territoire) : tout est détecté, seules les pages cochées sont ouvertes.

## Administration (`admin.html`, cadenas 🔒 de la page publique)
- Favori **🔎 Scanner le TdB RPE** = `LD_SCAN(opt, LD_CRAWLER)` (code dans `admin.html`, parcours `outils/extraction-digdash.js` non minifié, sauts de ligne encodés). Avec `window.__LD_SEND`, le parcours ne télécharge rien et dépose le résultat dans `window.__extractionDigdash`.
- Fin du scan : bouton « Ouvrir la page d'administration » (clic utilisateur pour éviter le blocage des fenêtres) ; `admin.html#scan` envoie `ld-admin-ready` à l'onglet DigDash, qui répond par `postMessage({type:'ld-scan', report})` (origines vérifiées des deux côtés). Secours : « Télécharger le résultat » (JSON) puis import dans l'admin.
- Admin : `LD.merge(liste publiée, scan)` (choix existants conservés, nouvelles pages cochées), rapport des changements, arbre par rubrique avec cases (champ `visible`, tableaux personnalisés exclus), alerte si le scan a moins de 70 % des pages, téléchargement de `liens-directs-data.js` à remplacer dans GitHub (`data/`).
- Liens vers le testeur de filtres et la page publique.
- Parcours (`outils/extraction-digdash.js`) : liste des dimensions relue à chaque page (suffixes `false` et `true`) ; l'identifiant lu dans l'id du filtre (`..._C_XXX_1`) est retenu sans marque « à vérifier » si le panneau ne le contredit pas. Corrigé le 15/12/2026 : un scan avec panneau non encore construit marquait tous les filtres « à vérifier », donc désactivés dans le générateur. Pas d'authentification possible (site statique) : accès discret, `noindex`.

## Mise à jour automatique de `data/liens-directs-data.js` (facultative)
- `.github/workflows/maj-liste-pages.yml` : chaque lundi 4 h 17 UTC + lancement manuel (Actions > Run workflow) ; Node 20 + Playwright 1.48.2 (Chromium).
- `outils/maj-donnees.mjs` : ouvre `baseUrl` avec les paramètres d'accès public (`DIGDASH_PASS` en secret facultatif), attend `ddCtrl` et le menu, injecte `outils/extraction-digdash.js` (parcours `LD_CRAWLER`, résultat dans `window.__extractionDigdash`), fusionne avec `LD.merge` (règles de l'ancien admin), écrit le fichier seulement s'il a changé ; commit par le workflow.
- Garde-fous : abandon sans écriture si parcours arrêté, moins de 70 % des pages d'avant, ou erreurs > 20 % ; résumé (pages/filtres ajoutés, retirés, valeurs modifiées) dans le résumé GitHub de l'exécution.
- Variables de test : `LD_TEST_URL`, `LD_CRAWLER_FILE`. Testé sur simulation (fusion, écriture, garde-fous) ; non vérifié : accès au tableau de bord depuis les serveurs GitHub.

## Fonctions de `js/vues-digdash.js`
- `LD_VIEW_CAPTURE(opt)` : assistant (`guide()` étapes, `run(mode)` capture, `capPage()` capture de page, `live()` lecture menu/pages).
- `LD_VIEW_APPLY(V)` : applique un favori 🟡 (et `excelOnly` pour le test d'export).
- `LD_PAGE_APPLY(P)` : applique un favori de page à script.
- `LD_SHARE(base, kind, data, name)` : fenêtre de partage (kind `u` lien, `p` page, `v` tableau). Préfixé à chaque favori (`var ldShare = ...`).
- `LD_VIEWS` : `homeUrl`, `shareBase`, `sharePrefix`, `pageBookmarklet`, `captureBookmarklet`, `applyScript`, `bookmarklet`, `minify` (supprime `/* */` et sauts de ligne : jamais de commentaires `//` dans ces fonctions).

## Connaissances DigDash établies
- URL : `defaultPage=<pageId>&domain=...&user=public&pass=...` (accès public assumé). Filtre : `DIM=v1,v2`. Territoire hiérarchique : `C_TERRITOIRE_ID=<code>&HC_TERRITOIRE_ID=National&LC_TERRITOIRE_ID=<Région|Département|Territoire>` (codes 53, 56, CLPE56002 ; codes ambigus 53 Région/Département : niveau lu via `aria-level` de l'arbre jstree `li[member][memberformated]`).
- Panneau de filtres : `span#dimName<DIM>false` (dimensions) / `...true` (dates) ; `M<DIM><sfx>` select des valeurs, `H<DIM><sfx>` hiérarchie, `L<DIM><sfx>` niveaux (ordre inverse).
- API : `ddCtrl.getDimensionFilter`, `getFilterOperandByDim`, `beginSelection/filter(new FilterOperand(dim, member, h, l, fmt, add, excl))/commitSelection`, `changePage(uid)` ; pages `.dashboard_page[role=main][uid]`, titres menu `[id$="_0_menu_title_text"]`.
- Cases à cocher de page : `.gwt-HTML input.custom-check`, parent `div.checkbox<Nom>1` pilotant un filtre masqué dont l'id contient `<NOM>` (TypeMesure -> C_TYPEMESURE "actualisation hybride", CPF -> C_LBLTOP_CPF / C_TOP_CPF_ID). Le favori clique la case si l'état diffère.
- Sélecteurs de vue = variables DigDash : `.variable-content` avec `td.tdMemberSelected / tdMemberActive` (Accès/Présence en emploi, Cumul/Mensuel, Sur 12/24 mois).
- Dates de page : valeurs `01/02/2026` dans le select, membre souvent horodatage (secondes) ; période relative recalculée au clic (dernier mois, N-1, mois au choix).
- Tableau personnalisé : éditeur `AxisEditor` capturé via prototypes ; `getCurrentViewJSON/applyViewJSON` (réinitialise les filtres : snapshot/restauration) ; filtres du tableau `ed.chart.dmsel.dimsToFilter`, recréés par `new FilterSelection(dim, hier, -1, origIds, members, ...)` ; `refreshDM()`.
- Export Excel : `toolBarMenu_<portletId>` (roue dentée) puis `.dd-popup-panel .save-as-xls-icon` "Sauvegarder en Excel Standard".

## Points à vérifier sur le vrai DigDash (testés seulement en simulation)
- Valeurs de date dans les liens classiques ; recalcul "Dernier mois".
- Effet réel des clics sur cases et vues (chiffres mis à jour).
- Export Excel automatique (fenêtre d'options éventuelle).
- Partage : lien long dans Outlook.
- Testeur : méthode de remise à zéro retenue (journal), filtres propres posés dans un tableau personnalisé (`FilterSelection`), clics sur cases et vues, détection « Pas de valeurs ».

## Conventions
Livrer seulement les fichiers modifiés (package complet sur demande), pas de tiret cadratin, `node --check` sur chaque script, `var` pour les globales, pas de mot de passe dans un README, réponses concises en français.
