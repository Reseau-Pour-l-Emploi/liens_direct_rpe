# Mes favoris du tableau de bord RPE

Page autonome qui installe le favori **Assistant TdB RPE**. Utilisé dans le tableau de bord RPE (DigDash), l'assistant reconnaît la page affichée :

- **page classique** : il crée un favori (lien classique) qui rouvre la page avec ses filtres ;
- **tableau personnalisé** : il guide la mise en forme, puis crée un favori qui remet la disposition, les filtres, la période choisie et, en option, lance un export Excel.

L'assistant lit en direct le tableau de bord (menu, pages, filtres, niveaux territoriaux) : aucune extraction à tenir à jour.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page publique : installation pas à pas de l'assistant et générateur de liens directs vers des pages filtrées (sans assistant, hors tableaux personnalisés) |
| `testeur-filtres.html` | Installation du favori Testeur de filtres (recette sur les pages cochées : bascule du territoire, non-propagation des autres dimensions, cases et vues synchronisées, tableaux personnalisés dans les deux sens) |
| `js/testeur-filtres.js` | Testeur de filtres (parcours des pages, synthèse des anomalies HTML et CSV) |
| `js/vues-digdash.js` | Assistant (capture d'une page ou d'un tableau personnalisé) et application des favoris |
| `js/liens-core.js` | Fonctions communes |
| `data/liens-directs-data.js` | Liste des thèmes, pages et filtres du générateur de liens, adresse du tableau de bord : **mise à jour automatique chaque semaine** |
| `outils/maj-donnees.mjs`, `outils/extraction-digdash.js` | Relecture du tableau de bord (navigateur sans écran) et réécriture de `data/liens-directs-data.js` |
| `.github/workflows/maj-liste-pages.yml` | Lancement automatique (lundi matin) ou à la demande (onglet Actions) |
| `assets/`, `fonts/` | Logos RPE / France Travail, police Marianne |

## Changement de structure du tableau de bord

Si une page ou un tableau personnalisé est modifié dans DigDash (dimension, mesure ou filtre supprimé ou renommé), le favori concerné affiche un message invitant à refaire la capture avec l'assistant.

## Mise à jour automatique de la liste des pages

Le générateur de liens de `index.html` s'appuie sur `data/liens-directs-data.js`. Ce fichier est relu chaque lundi matin par GitHub Actions (workflow « Mise à jour de la liste des pages ») : un navigateur sans écran ouvre le tableau de bord RPE, parcourt toutes les pages et met le fichier à jour s'il a changé (commit automatique). Pour forcer une mise à jour : lien **Forcer la mise à jour** sous « Choisissez un thème puis une page » (ou onglet **Actions** du dépôt > « Mise à jour de la liste des pages »), puis bouton **Run workflow** ; réservé aux personnes ayant les droits d'écriture sur le dépôt. Le résumé de chaque exécution liste les pages et filtres ajoutés ou retirés. Si le parcours est incomplet, le fichier n'est pas modifié.
