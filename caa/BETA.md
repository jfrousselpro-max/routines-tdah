# Version bêta en ligne : mise en route et retours

## 1. Mettre en ligne (une seule fois)

L'application est publiée avec **GitHub Pages** depuis la branche `claude/busy-wright-we9zi0`.

> Avec un compte GitHub gratuit, GitHub Pages ne marche que si le dépôt est **public**. Pour garder le dépôt privé, il faut GitHub Pro. Dans les deux cas, **le site lui-même est visible par toute personne qui a le lien** (les données des familles, elles, restent sur leur appareil).

1. Sur GitHub, ouvrir le dépôt `routines-tdah`, puis **Settings › Pages**.
2. *Source* : **Deploy from a branch**.
3. *Branch* : `claude/busy-wright-we9zi0`, dossier `/ (root)`, puis **Save**.
4. Après une à deux minutes, l'adresse s'affiche en haut de la page. L'application CAA est à :
   **https://jfrousselpro-max.github.io/routines-tdah/caa/**

L'adresse est en `https` : le micro fonctionne sur tablette et téléphone.

## 2. Installer sur une tablette

- **iPad / iPhone (Safari)** : ouvrir l'adresse, bouton Partager, **Sur l'écran d'accueil**.
- **Android (Chrome)** : ouvrir l'adresse, menu ⋮, **Ajouter à l'écran d'accueil**.

L'application s'ouvre alors en plein écran, comme une appli.

## 3. Ce qu'il faut dire aux testeurs

- C'est une **version de test** : il peut y avoir des bugs.
- Les tableaux, sons et photos restent **sur leur appareil**. Rien n'est envoyé sur Internet (sauf la recherche d'images ARASAAC).
- Pensez à **exporter une sauvegarde** de temps en temps (Réglages › Sauvegarde).
- Pour donner un avis : **Réglages › Donner mon avis** (ou le badge « Bêta » en haut, en mode parent). Le message contient automatiquement la version, le type d'appareil et le navigateur. **Ne pas écrire le nom de l'enfant ni d'information de santé.**

## 4. Recevoir les retours

Le formulaire propose :
- **Partager** (téléphones et tablettes) : le testeur choisit e-mail, SMS, WhatsApp… et vous l'envoie ;
- **Copier** : le testeur colle le message où il veut ;
- **Envoyer par e-mail** : bouton direct, si une adresse est indiquée dans `FEEDBACK_EMAIL` en haut de `caa/app.js`.

## 5. Faire évoluer l'application

À chaque série de retours :
1. Transmettre les messages reçus (copier-coller) dans une session Claude Code sur ce dépôt.
2. Les modifications sont poussées sur la branche ; GitHub Pages met le site à jour en une à deux minutes.
3. Mettre à jour `APP_VERSION` et ajouter une entrée dans `CHANGELOG` (en haut de `caa/app.js`) : les testeurs voient les nouveautés via le badge « Bêta ».

Les données des testeurs sont conservées lors des mises à jour (même adresse).
