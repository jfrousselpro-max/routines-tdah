# TDAH : répercussions au quotidien et principes de design

Document de référence du projet. Toute décision d'interface doit pouvoir se rattacher à un besoin décrit ici.

---

## 1. Ce qu'est le TDAH (le modèle utile pour concevoir)

Le TDAH est un trouble du neurodéveloppement qui touche environ 5 à 7 % des enfants et 2,5 à 4 % des adultes. Il persiste à l'âge adulte dans la majorité des cas, souvent avec une hyperactivité moins visible et une agitation devenue intérieure.

Trois présentations (DSM-5) : **inattentive**, **hyperactive-impulsive**, **combinée**.

Le modèle le plus utile pour le design n'est pas « un manque d'attention » mais **un déficit des fonctions exécutives et de l'autorégulation** (Barkley, Brown) :

| Fonction exécutive | Ce qui se passe avec un TDAH |
|---|---|
| Mémoire de travail | Une info non visible est perdue (« loin des yeux, loin de l'esprit »). |
| Inhibition | Difficile de résister à une distraction ou de ne pas réagir tout de suite. |
| Activation / initiation | Savoir quoi faire ne suffit pas à commencer (paralysie de la tâche). |
| Planification / séquençage | Une tâche vague ou longue ne se découpe pas spontanément en étapes. |
| Flexibilité | Changer d'activité coûte cher ; interruption = perte du fil. |
| Régulation de l'attention | Pas « trop peu » d'attention : une attention **mal dirigée** (dispersion OU hyperfocus). |
| Régulation émotionnelle | Émotions intenses et rapides ; frustration et découragement immédiats. |
| Perception du temps | Le temps n'est pas ressenti de façon continue (« cécité temporelle »). |

Point clé : le TDAH est **un trouble de la performance, pas du savoir**. La personne sait ce qu'il faut faire ; l'outil doit l'aider *au moment où il faut le faire*.

### Le système motivationnel « basé sur l'intérêt »

Le cerveau TDAH (lié à une régulation différente de la dopamine) s'active surtout avec :
- **I**ntérêt — c'est intéressant ;
- **N**ouveauté — c'est nouveau ;
- **D**éfi / compétition ;
- **U**rgence — l'échéance est maintenant.

L'importance d'une tâche ou une récompense lointaine motive peu. Conséquence : un outil qui ne repose que sur « c'est important, fais-le » échoue. Il faut rendre les choses **concrètes, immédiates et un peu stimulantes**.

---

## 2. Répercussions concrètes au quotidien

### 2.1 Le temps
- **Cécité temporelle** : deux catégories seulement, « maintenant » et « pas maintenant ». Ce qui est dans 3 jours n'existe pas encore.
- **Sous-estimation chronique des durées** (« la douche, 5 min » → 25 min), d'où retards.
- **Mode attente** : un rendez-vous à 15 h peut bloquer toute la journée, on n'ose rien commencer avant.
- **Hyperfocus** : on perd la notion du temps sur une activité absorbante, on rate repas, rendez-vous, pauses.
- Procrastination jusqu'à l'urgence, qui devient le seul déclencheur fiable.

### 2.2 Organisation et tâches
- **Paralysie de la tâche** : devant une liste trop longue ou une tâche floue (« ranger l'appart »), on ne commence rien.
- Démarrer est le plus dur ; la tâche une fois lancée est souvent faisable.
- Difficulté à hiérarchiser : tout paraît aussi urgent ou aussi peu important.
- Tâches commencées puis abandonnées en cours.
- Oubli des tâches non visibles (rendez-vous, factures, médicaments, documents administratifs).
- **Cimetière d'applis** : enthousiasme pour un nouvel outil, puis abandon en 1 à 3 semaines quand la nouveauté s'estompe ou qu'on « casse la chaîne ».

### 2.3 Routines et habitudes
- Les habitudes s'automatisent mal : il faut parfois « rejouer » consciemment la routine du matin chaque jour.
- Une routine interrompue une fois est souvent abandonnée (pensée du tout ou rien).
- Les transitions (lever, coucher, partir de chez soi, passer du travail au repos) sont des moments critiques.
- Oubli fréquent des besoins de base : manger, boire, prendre son traitement, dormir.

### 2.4 Attention et environnement
- Sensibilité forte aux distractions visuelles et sonores ; une interface chargée épuise.
- Les notifications sont à double tranchant : utiles pour rappeler, mais ignorées si trop nombreuses (habituation) et sources d'interruption.
- Les tâches ennuyeuses et répétitives sont très coûteuses.
- Certains ont *besoin* d'un peu de stimulation (musique, bruit blanc, body doubling) pour se concentrer.

### 2.5 Émotions et estime de soi
- **Dysrégulation émotionnelle** : frustration rapide, découragement face à un échec mineur.
- **Dysphorie de sensibilité au rejet (RSD)** : douleur forte face à la critique ou à l'impression d'échouer, y compris face à une appli (« 0/7 cette semaine »).
- Honte et culpabilité accumulées (« paresseux », « pas fiable ») : l'outil ne doit pas en rajouter.
- Anxiété et dépression fréquemment associées.
- Variabilité forte d'un jour à l'autre : bons et mauvais jours, énergie imprévisible.

### 2.6 Mémoire et objets
- Oublis du quotidien : clés, rendez-vous, ce qu'on allait faire en entrant dans une pièce.
- Idées qui surgissent en pleine tâche et font perdre le fil si on ne peut pas les noter immédiatement.

### 2.7 Autres facteurs fréquents
- Troubles du sommeil (endormissement tardif, rythme décalé).
- Comorbidités : troubles dys, TSA, anxiété, troubles de l'humeur. Sensibilités sensorielles possibles (couleurs vives, animations, sons).
- Variation des effets du traitement au cours de la journée.
- Charge administrative et financière (oublis de paiement, paperasse).

---

## 3. Principes de design qui en découlent

### P1. Rendre le temps visible
- Minuteurs **visuels** (disque qui se vide, barre qui rétrécit) plutôt que des chiffres seuls.
- Afficher le temps restant (« encore 40 min avant de partir ») plutôt qu'une heure absolue.
- Timeline du jour avec un repère « maintenant » toujours visible.
- Proposer une estimation de durée pour chaque tâche, et comparer avec la durée réelle (sans jugement) pour recalibrer.
- Alertes de transition progressives (ex. 10 min, 5 min, 1 min avant).

### P2. Externaliser la mémoire de travail
- Ce qui compte aujourd'hui doit être **à l'écran sans rien chercher**.
- Une **capture rapide** (« vide-cerveau ») accessible partout en un geste, sans formulaire.
- L'état est sauvegardé automatiquement ; reprendre une tâche interrompue doit être immédiat (« tu en étais là »).

### P3. Réduire la charge cognitive
- **Une action principale par écran.** Peu de choix visibles à la fois.
- Divulgation progressive : options avancées cachées par défaut.
- Navigation peu profonde et stable : les choses restent toujours au même endroit.
- Pas de configuration obligatoire au démarrage : valeurs par défaut raisonnables, personnalisation plus tard.

### P4. Faciliter le démarrage
- Un bouton « **Je commence** » bien visible.
- Découper automatiquement ou facilement une tâche en micro-étapes ; n'afficher que **la prochaine étape**.
- Mode « juste 5 minutes » pour lancer la machine.
- Mode « Une seule chose » / focus qui masque tout le reste.
- Quand on hésite : l'appli propose une tâche (aide à la décision, éventuellement aléatoire).

### P5. Bienveillance : zéro culpabilisation
- Pas de séries (*streaks*) qui retombent à zéro. Préférer des totaux cumulés, des « jours joker », ou « 4 sur les 7 derniers jours ».
- Pas de rouge agressif ni de vocabulaire « en retard », « échoué », « manqué ».
- Reporter une tâche doit être un geste neutre et facile.
- Le retour après plusieurs jours d'absence doit être accueillant (« content de te revoir »), sans liste de tout ce qui a été raté.
- Un mode « journée difficile » qui allège les objectifs.

### P6. Récompense immédiate et dosée
- Feedback instantané et satisfaisant quand on coche (animation courte, son optionnel).
- Montrer le progrès accompli, pas seulement ce qui reste.
- Un peu de nouveauté (variations, petites surprises) pour contrer l'abandon, mais **sans** gamification envahissante ni distractions.

### P7. Calme visuel et contrôle sensoriel
- Palette sobre, peu saturée, couleur réservée au sens (catégorie, priorité, état).
- Animations courtes, utiles, et désactivables (respect de `prefers-reduced-motion`).
- Thèmes clair / sombre, taille du texte réglable, sons désactivables.
- Typographie très lisible, interligne généreux, textes courts.

### P8. Rappels intelligents, pas du bruit
- Peu de notifications, mais pertinentes, avec des actions directes (« Fait », « Dans 10 min », « Demain »).
- Varier légèrement la forme des rappels pour éviter l'habituation.
- Rappels liés au contexte (moment de la journée, routine) plutôt qu'en vrac.

### P9. Faible friction partout
- Ajouter une tâche en moins de 3 secondes.
- Interactions principales réalisables d'une main, grandes zones tactiles.
- Annulation facile (« Annuler ») plutôt que des confirmations bloquantes.
- Tout fonctionne hors ligne et s'ouvre vite : une appli lente est une appli abandonnée.

### P10. Souplesse et prévisibilité
- Adaptation au niveau d'énergie du jour (tâches « faible énergie » / « forte énergie »).
- Structure prévisible (mêmes repères, même disposition) mais contenu flexible.
- La personne garde le contrôle : rien d'imposé, tout est modifiable.

---

## 4. Application aux modules prévus

| Module | Besoins TDAH ciblés | Points de design clés |
|---|---|---|
| **Accueil « Aujourd'hui »** | Mémoire de travail, priorisation, démarrage | Prochaine action en grand, temps avant le prochain événement, 3 priorités max, capture rapide. |
| **Minuteurs visuels** | Cécité temporelle, hyperfocus, démarrage | Disque qui se vide, préréglages (5/15/25 min), Pomodoro souple, alerte de fin douce mais claire, rappel de pause pendant l'hyperfocus. |
| **Calendrier / planning** | Mode attente, estimation des durées, transitions | Vue timeline du jour, blocs dimensionnés à leur durée, temps de trajet et de préparation inclus, alertes de transition. |
| **Habit tracker** | Automatisation difficile, tout ou rien, RSD | Pas de streak punitive, objectif « X fois par semaine », jours joker, version minimale de l'habitude acceptée. |
| **Routines** | Transitions, séquençage | Checklists pas à pas avec durée par étape et minuteur intégré, une étape à l'écran à la fois. |
| **Tâches / vide-cerveau** | Paralysie, oubli, idées intrusives | Capture instantanée, découpage en micro-étapes, tri plus tard, filtre par énergie. |
| **Mode focus** | Distraction, démarrage | Une seule tâche visible, minuteur, bruit de fond optionnel, notes rapides pour garer les pensées parasites. |

---

## 5. Risques à surveiller

- **Trop de fonctionnalités** : l'appli devient elle-même source de surcharge. Chaque module doit pouvoir être masqué.
- **Configuration initiale lourde** : abandon avant le premier usage.
- **Gamification excessive** : distraction, ou pression supplémentaire.
- **Effet nouveauté** : prévoir dès le départ ce qui maintient l'usage après 3 semaines.
- **Hétérogénéité** : enfants / adultes, présentations différentes, comorbidités. Personnaliser plutôt qu'imposer un seul modèle.

---

## Sources de référence

- DSM-5-TR, critères diagnostiques du TDAH.
- R. A. Barkley, *Taking Charge of Adult ADHD* ; modèle de l'autorégulation et des fonctions exécutives.
- T. E. Brown, modèle des fonctions exécutives.
- W. Dodson, système nerveux basé sur l'intérêt et dysphorie de sensibilité au rejet.
- HAS (2024), recommandations sur le TDAH de l'adulte ; association HyperSupers TDAH France.
- W3C, *Cognitive Accessibility Guidance* (COGA) et WCAG 2.2.
