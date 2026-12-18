# Mes pictos : tableaux de communication (CAA)

Application web pour la **communication alternative et améliorée** : tableaux de pictogrammes, séquences pas à pas et boutons programmables qui jouent des sons. Pensée pour les enfants en situation de handicap et leurs parents, sur tablette ou téléphone.

## Version bêta en ligne

Mise en ligne avec GitHub Pages, installation sur tablette et retours des testeurs : voir [`BETA.md`](BETA.md).

## Lancer en local

Fichiers statiques, sans installation :

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000/caa/. Sur tablette : « Ajouter à l'écran d'accueil » pour l'ouvrir en plein écran.

> Le micro (enregistrement de la voix) ne fonctionne que sur une adresse sécurisée (`https://…`) ou sur `localhost`.

## Fonctions

| Onglet | Ce qu'on y fait |
|---|---|
| **Parler** | Tableaux de pictogrammes colorés par catégorie (code de Fitzgerald). Chaque appui lit le mot et l'ajoute à la **barre de phrase** ; 🔊 lit la phrase entière. En mode parent : ajouter, déplacer, remplacer, retirer des cases ; choisir le nombre de colonnes (1 à 8). |
| **Séquences** | Suites de pictogrammes (se brosser les dents, s'habiller…) enregistrées en base. Déroulé plein écran : une image à la fois, « C'est fait », étapes cochées, « Bravo » à la fin. |
| **Boutons** | Gros boutons programmables. Action au choix : **jouer un son** (mp3 importé ou voix enregistrée au micro), **dire une phrase**, **lancer une séquence**, **ouvrir un tableau**. Image (pictogramme ou émoji) et couleur au choix. |
| **Bibliothèque** | Tous les pictogrammes (recherche, catégories) et tous les sons. Un pictogramme peut avoir une photo, une image ARASAAC ou un émoji, une phrase dite différente du mot affiché, et un son enregistré qui remplace la voix de synthèse. |
| **Réglages** | Voix, vitesse, hauteur ; affichage ; code parent ; export / import de sauvegarde ; crédits. |

### Mode parent / mode enfant

- **Mode parent** : tout est modifiable (onglets Bibliothèque et Réglages visibles).
- **Mode enfant** : rien ne peut être modifié ni supprimé. Pour revenir en mode parent : **maintenir le cadenas 2 secondes**, puis taper le code parent s'il y en a un.

## Base de données

Tout est stocké **sur l'appareil**, dans IndexedDB (base `caa-mes-pictos`), images et sons compris :

| Table | Contenu |
|---|---|
| `pictos` | `label`, `say` (phrase dite), `cat`, `emoji` ou `image` (Blob) ou `imageUrl`, `soundId`, `arasaacId` |
| `boards` | `name`, `cols`, `cells` (liste ordonnée d'identifiants de pictos) |
| `sequences` | `name`, `steps` (liste ordonnée d'identifiants de pictos) |
| `buttons` | `label`, `emoji` ou `pictoId`, `color`, `action` (`{type: 'sound', soundId}`, `{type: 'speak', text}`, `{type: 'sequence', sequenceId}`, `{type: 'board', boardId}`) |
| `sounds` | `name`, `blob` (mp3, m4a, webm…), `mime`, `duration` |

**Sauvegarde** : Réglages › Exporter produit un fichier `.json` qui contient tout (images et sons encodés). Il s'importe sur une autre tablette, par exemple celle de l'école.

## Pictogrammes

- Au départ : une soixantaine de mots courants, 3 tableaux, 3 séquences, 5 boutons.
- **Au premier lancement avec Internet**, l'application remplace les émojis de départ par des pictogrammes ARASAAC : les 62 images ont été choisies et vérifiées à la main (numéros dans `ARASAAC_IDS` de `app.js`) et sont enregistrées dans la base. Ensuite tout marche hors connexion. Sans Internet, les émojis restent et l'application réessaie au lancement suivant ; pour les autres pictogrammes en émoji, le bouton des réglages cherche le mot dans ARASAAC (résultat au mot-clé identique, sinon le premier) ; un mot sans résultat garde son émoji.
- Réglages › Pictogrammes ARASAAC : **Remplacer les émojis par ARASAAC** (aussi pour les pictogrammes créés avec un émoji) et **Revenir aux émojis**. Pour changer une image mal choisie : Bibliothèque, toucher l'image, ARASAAC.
- **ARASAAC** (Internet) : recherche en français dans la banque de pictogrammes de référence en CAA. L'image choisie est copiée dans la base pour l'usage hors connexion. Pictogrammes de Sergio Palao, origine ARASAAC (https://arasaac.org), licence CC BY-NC-SA, propriété du Gouvernement d'Aragon : **usage non commercial**.
- **Photo** : prise avec l'appareil ou choisie dans la galerie (réduite à 512 px).
