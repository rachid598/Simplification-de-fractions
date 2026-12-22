# Frac-Strike 1.1.0

[Jouer à Frac-Strike](https://rachid598.github.io/Simplification-de-fractions/)

## Deux modes de jeu

**Simplifier les fractions** propose dix fractions. Choisis un diviseur entier commun supérieur à 1 et valide au clavier ou sur le pavé. Plusieurs divisions successives sont acceptées. Après huit secondes sans saisie, un indice apparaît. Le bouton **Un autre indice** donne une décomposition.

**Je simplifie ou je m’arrête ?** mélange cinq fractions réductibles et cinq irréductibles. L’élève décide si la fraction peut encore être simplifiée. Chaque réponse est expliquée avant de passer à la suivante. Aucun délai n’est imposé.

Le bouton **?** met la partie en pause et affiche les critères de divisibilité. Ferme la fiche avec la croix ou la touche Échap pour reprendre.

## Comprendre le bilan

| Indicateur | Signification |
| --- | --- |
| Sans erreur | Nombre de fractions terminées sans diviseur refusé. Un champ vide ne compte pas comme un essai. |
| En une division | Nombre de fractions simplifiées avec une seule division acceptée, même après un essai refusé. |
| Avec aide | Nombre de fractions pour lesquelles l’élève a vu un indice ou consulté la fiche pendant la recherche. |
| Décisions justes | Nombre de bonnes décisions sur dix dans le second mode. |

Une série terminée rapporte une étoile. Six réussites sans erreur en rapportent deux, neuf en rapportent trois. En mode classique, une division directe sans erreur vaut 300 points et les autres simplifications terminées valent 100 points, avant application du multiplicateur de série. Un diviseur refusé remet la série à zéro.

## Profils sur un appareil partagé

Choisis un profil dans la liste ou saisis un prénom et une classe. Pour deux élèves de même prénom dans la même classe, sélectionne **Nouveau profil** depuis un profil existant. **Changer d’élève** vide les champs. **Jouer en invité** laisse les profils et leurs historiques intacts.

Chaque profil conserve ses records par niveau et par mode, ainsi que ses 50 parties les plus récentes. Le record de l’appareil inclut les parties invitées. Les profils sont accessibles aux autres utilisateurs du même navigateur. Le jeu n’envoie pas les résultats à un serveur.

## Anciennes sauvegardes

Avec le même navigateur et la même origine (protocole, domaine et port), l’application reprend les anciennes clés `fs_student` et `fs_hs` du stockage local. Les nouvelles données résident dans `fs_profiles_v1`. Les clés historiques sont conservées. Auparavant, le jeu enregistrait le dernier prénom et la dernière classe, avec un record commun par niveau. Il ne conservait aucun historique personnel. Les anciens records restent donc associés à l’appareil.

### Changement d’adresse

Un navigateur sépare les données de deux origines. Pour récupérer des records conservés sur un autre domaine, ouvrir l’ancienne adresse avec le navigateur d’origine. Dans les outils de développement, consulter le stockage local du site. Copier uniquement les valeurs de `fs_student` et `fs_hs` dans un fichier texte au format JSON, sur le modèle ci-dessous. Remplacer les exemples par ses données et enregistrer sous `frac-strike.json`.

```json
{
  "fs_student": { "name": "Camille", "classe": "5e A" },
  "fs_hs": { "1": 4200, "2": 13800, "3": 1200 }
}
```

Dans la nouvelle application, choisir **Mes données** puis **Importer une ancienne sauvegarde JSON**. Chaque clé peut être importée séparément. Si un record existe déjà, le plus élevé est gardé. L’import ne remplace aucun historique personnel. Conserver ce fichier sur l’appareil.

## Mode hors connexion et tests

Ouvrir d’abord le jeu avec une connexion pour installer les ressources. Le cache est propre à l’adresse d’installation. L’application fonctionne à la racine d’un site ou dans le sous-dossier GitHub Pages.

Ce dépôt est un site statique sans compilation ni dépendances externes. Pour tester les règles, exécuter `node --test tests/rules.test.cjs` depuis la racine avec Node.js 20 ou plus récent. Pour tester le mode hors connexion, utiliser un serveur local ou une adresse HTTPS.
