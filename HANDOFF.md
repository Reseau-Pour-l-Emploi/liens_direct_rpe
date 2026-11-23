# Favoris du tableau de bord RPE (DigDash) - note de reprise

Dépôt GitHub : `Reseau-Pour-l-Emploi/liens_direct_rpe` (GitHub Pages : https://reseau-pour-l-emploi.github.io/liens_direct_rpe/).
Code source à jour : `js/vues-digdash.js`, `index.html`, `js/liens-core.js` (copies dans ce projet), `data/liens-directs-data.js` et `assets/`, `fonts/` dans le dépôt.

## Principe
- `index.html` : page publique. Installe pas à pas (3 étapes, redémarre toujours à l'étape 1) le favori **🧭 Assistant TdB RPE** et un lien simple **📊 Tableau de bord RPE**. Affiche aussi un favori partagé reçu via `#f=...`.
- L'assistant (bookmarklet) s'exécute DANS DigDash et lit tout en direct (menu, pages, filtres, arbre territoire) : plus aucune extraction ni module admin (supprimés : `admin.html`, `js/extraction-digdash.js`).
- Il détecte la page affichée :
  - **page classique** : favori 🔵. Lien classique (1 clic, partageable) si rien à recalculer ; sinon favori à script (vue, cases à cocher, période relative).
  - **tableau personnalisé** (barre `.editToolbar` visible) : guide de mise en forme puis favori 🟡 (disposition, filtres du tableau, période relative, export Excel automatique en option).
- Fenêtres de l'assistant déplaçables (barre de titre) et réductibles (bouton "🧭 Assistant TdB RPE : reprendre").
- Favori cliqué hors DigDash : fenêtre + ouverture auto du TdB après 3 s, puis second clic nécessaire (limite navigateur, pas d'accès conception DigDash). Les nouveaux onglets vides bloquent les favoris à script.
- Page modifiée depuis la capture (page, tableau, dimension/mesure, filtre, date, case ou vue disparus) : message "La page a été modifiée depuis la capture" invitant à refaire la capture.
- Partage : bouton "Partager par mail ou par lien" à la création et "Partager ce favori" dans le message de confirmation. Lien = page publique `#f=` + JSON compressé (deflate-raw, base64url) ; mailto prérempli, lien copié automatiquement si trop long.

## Testeur de filtres (`testeur-filtres.html` + `js/testeur-filtres.js`)
- Favori **🧪 Testeur de filtres TdB RPE** (outil de recette).
- `LD_FILTER_TEST(opt)` : 1) inventaire de toutes les pages + tableaux personnalisés (panneau, valeurs, état de départ, filtres propres du tableau via `AxisEditor` / `ed.chart.dmsel.dimsToFilter`), 2) pour chaque page d'origine (hors tableaux personnalisés) : territoire changé (région différente à chaque page) + chaque autre dimension filtrée, contrôle de toutes les autres pages et des tableaux personnalisés, remise des dimensions (territoire d'origine remis à la fin).
- Règle dimensions : on teste le fait d'être filtré, pas la valeur (`propag` : filtrée maintenant et non filtrée au départ ou état modifié).
- Règle territoire : la page contrôlée doit afficher la région posée ; tableau personnalisé : moteur + filtre territoire propre du tableau (cas « tableau construit sur un autre territoire », à préparer avant le test).
- Gravité dimensions : Élevée = visible (panneau ou filtre du tableau) ; À vérifier = moteur seulement.
- Synthèse HTML (bascules par page contrôlée et par page d'origine, propagations, bilan par dimension) + CSV `;` UTF-8. Journal technique : fonctions `ddCtrl`, méthode de remise à zéro.
- Remise à zéro : `clearFilter`, `removeFilter`, `unfilter`... puis `FilterOperand(dim,'All')` ; échec = test interrompu.
- Testé seulement sur simulation DigDash.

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
- Testeur : méthode de remise à zéro réellement disponible dans `ddCtrl`, contexte de `getDimensionFilter` (par page ou global), application des dates par valeur de select.

## Conventions
Livrer seulement les fichiers modifiés (package complet sur demande), pas de tiret cadratin, `node --check` sur chaque script, `var` pour les globales, pas de mot de passe dans un README, réponses concises en français.
