# Mes favoris du tableau de bord RPE

Page autonome qui installe le favori **Assistant TdB RPE**. Utilisé dans le tableau de bord RPE (DigDash), l'assistant reconnaît la page affichée :

- **page classique** : il crée un favori (lien classique) qui rouvre la page avec ses filtres ;
- **tableau personnalisé** : il guide la mise en forme, puis crée un favori qui remet la disposition, les filtres, la période choisie et, en option, lance un export Excel.

L'assistant lit en direct le tableau de bord (menu, pages, filtres, niveaux territoriaux) : aucune extraction à tenir à jour.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | Page publique : installation pas à pas de l'assistant et générateur de liens directs vers des pages filtrées (sans assistant, hors tableaux personnalisés) |
| `admin.html` | 🔒 Administration (cadenas en bas à droite de la page publique) : scan du tableau de bord, choix des pages proposées, téléchargement de `data/liens-directs-data.js` |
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

## Mettre à jour la liste des pages

**Manuellement (administrateur)** : cadenas 🔒 en bas à droite de la page publique > `admin.html`.
1. Faire glisser le favori **🔎 Scanner le TdB RPE**, ouvrir le tableau de bord et cliquer sur le favori : toutes les pages sont parcourues.
2. À la fin, **Ouvrir la page d'administration** : cocher ou décocher les pages proposées dans le générateur de liens.
3. **Télécharger liens-directs-data.js** et remplacer `data/liens-directs-data.js` dans GitHub.

**Automatiquement (facultatif)** : workflow GitHub « Mise à jour de la liste des pages », chaque lundi, si le tableau de bord est joignable depuis GitHub. Il conserve les choix de pages faits dans l'administration.
