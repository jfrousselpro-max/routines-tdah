# Routines TDAH

Application web mobile pensée pour les adultes TDAH : **Aujourd’hui**, **Minuteur visuel**, **Routines pas à pas**, **Habitudes**.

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
| Aujourd’hui | Heure + barre de la journée, énergie du jour, 3 priorités max, habitudes du jour, lancement rapide des routines, « Plus tard » (vide-cerveau) | Cécité temporelle, mémoire de travail, priorisation |
| Minuteur | Disque qui se vide, heure de fin, durées rapides, +1/+5 min, fin douce (son + vibration), note des idées parasites | Perception du temps, démarrage, distractions |
| Routines | Une étape à la fois en plein écran, durée par étape, « Ensuite : … », comparaison prévu / réel sans jugement | Séquençage, transitions |
| Habitudes | Objectif par semaine (pas de série), version mini pour les jours difficiles, total cumulé | Tout ou rien, sensibilité à l’échec |

Données stockées uniquement sur l’appareil (`localStorage`).
