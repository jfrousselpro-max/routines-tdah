# Routines TDAH

Application web mobile pensée pour les adultes TDAH : **Accueil**, **Planning du jour**, **Minuteur visuel**, **Routines pas à pas**, **Habitudes**.

Le dossier [`caa/`](caa/) contient une seconde application, **Mes pictos** : tableaux de communication avec pictogrammes (CAA), séquences et boutons sonores programmables. Voir [`caa/README.md`](caa/README.md).

Les principes de design sont détaillés dans [`docs/01-tdah-fondations-design.md`](docs/01-tdah-fondations-design.md).

## Lancer en local

Aucune installation : ce sont des fichiers statiques (HTML, CSS, JavaScript sans dépendance).

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 (sur téléphone : l’adresse IP de l’ordinateur, même réseau Wi-Fi).

## Ce que fait chaque onglet

| Onglet | Fonctions | Besoin TDAH visé |
|---|---|---|
| Accueil | Heure + barre de la journée, prochain rendez-vous avec le temps libre avant de partir, énergie du jour, 3 priorités max, habitudes du jour, lancement rapide des routines, « Plus tard » (vide-cerveau) | Cécité temporelle, mémoire de travail, priorisation |
| Planning | Ligne du temps de la journée, blocs à la taille de leur durée, repère « maintenant », temps de préparation et de trajet, créneaux libres, alertes 10/5/1 min avant le départ (appli ouverte) | Mode attente, retards, sous-estimation des durées |
| Minuteur | Disque qui se vide, heure de fin, durées rapides, +1/+5 min, fin douce (son + vibration), note des idées parasites | Perception du temps, démarrage, distractions |
| Routines | Une étape à la fois en plein écran, durée par étape, « Ensuite : … », comparaison prévu / réel sans jugement | Séquençage, transitions |
| Habitudes | Objectif par semaine (pas de série), version mini pour les jours difficiles, total cumulé | Tout ou rien, sensibilité à l’échec |

Données stockées uniquement sur l’appareil (`localStorage`).

## Récompenses et personnalisation

- **Ciel d’étoiles** : chaque minuteur mené jusqu’au bout, chaque routine terminée et chaque priorité cochée allume une étoile, avec une courte célébration (message tiré au hasard, éclat lumineux). Les étoiles d’une même journée forment une constellation. Le ciel ne s’efface jamais : pas de série à casser.
- **Couleurs** : Lavande (suit le mode sombre du téléphone), Océan, Aube, Forêt, Nuit, dans Réglages.
