# Iron Circuit

Course de combat en 3D façon *Death Race*, jouable directement dans le navigateur :
voitures blindées, 7 armes principales (mitrailleuse, laser, lance-flammes, Gatling…),
8 armes secondaires (roquettes, harpon, EMP, mini trou noir…), objets largués (huile,
mines, fumée, flash) et plaques au sol. Six modes :

- **Course** : 3 tours d'un circuit de pénitencier de nuit, le premier sous le drapeau gagne.
  Dix circuits :
  - **Fort-Ardoise** : le circuit d'origine, équilibré (≈ 1,4 km) ;
  - **Les Docks** : longues lignes droites et épingles serrées, la vitesse de pointe compte (≈ 1,8 km) ;
  - **Le Canyon** : une route de montagne en lacets, huit épingles serrées et deux échappatoires tout droit par l'extérieur des épingles ; deux tours (≈ 2 km) ;
  - **Les Hauts-Fourneaux** : un circuit en 8 dans une aciérie, avec du relief (≈ 2 km), voir plus bas ;
  - **La Raffinerie** : rapide, avec du relief (≈ 1,5 km) : une bosse juste après le départ (on
    décolle), une montée dans la grande courbe jusqu'à une chicane perchée à 7 m sur les cuves, une
    descente raide où l'on décolle encore, un tunnel sous les tuyaux et un raccourci ;
  - **La Carrière** : départ sur un plateau à 6 m, longue descente au fond de la carrière, une bosse
    qui fait décoller, un tunnel dans la roche, puis une côte jusqu'à une crête à 9 m (≈ 1,4 km, pas de raccourci) ;
  - **L'Aérodrome** : rapide et coulé (≈ 2 km) : des enchaînements qui montent jusqu'à un plateau à
    8 m, une longue courbe perchée puis la descente. Dernier secteur à **deux itinéraires** : le S
    par l'est, ou la colline à l'ouest, qu'on monte en lacets (deux épingles) et dont on décolle au
    sommet ;
  - **Le Port** : circuit urbain (≈ 1,5 km) : une montée en virage jusqu'à la place haute à 9 m, une
    descente en lacets, un long tunnel le long des quais, et un raccourci par la vieille ville ;
  - **Le Plateau** : une très longue ligne droite, un grand virage en montée (7 m), puis au dernier
    secteur **deux itinéraires** : les chicanes, ou le grand tour par la crête à l'extérieur, plus
    long mais plus rapide, où l'on décolle (≈ 1,6 km) ;
  - **Le Karting** : un circuit en 8 (≈ 1,75 km) : on monte à 6,5 m et on passe sur un pont
    au-dessus de sa propre piste. Dans la boucle ouest, **deux itinéraires** : le grand tour rapide par
    l'extérieur (avec une bosse et des plaques), ou le slalom par l'intérieur, une épingle et des
    enchaînements serrés.
  - **La Corniche** : une route de falaise au coucher du soleil (≈ 1,8 km) : longue ligne droite
    de départ, un coin en chicane, un enchaînement de S serrés qui grimpe, une longue diagonale
    jusqu'à une grande courbe perchée à 9 m, puis une descente rapide qui finit en crochet ;
  - **L'Échangeur** : un échangeur routier de nuit qui se croise (≈ 1,6 km) : juste après le
    départ on passe sous le pont, on remonte dans la boucle et on repasse au-dessus de sa propre
    piste à 7 m. Après l'épingle du haut, un **grand tremplin** (lèvre à 13,5 m, longue pente de
    réception) fait voler les voitures sur environ 25 m.
  - **Le Grand Circuit** : le plus long (≈ 4,5 km, **2 tours**), le tracé d'un vrai circuit de
    Grand Prix, en pleine campagne. Il est **semi-ouvert** : pas de murs. Sortir de la route
    ralentit fort dans l'herbe ; le **lac** et le **ravin** détruisent la voiture ; plus loin, des
    collines boisées trop raides marquent la limite. Couper à travers champs ne fait pas avancer
    au classement. **Deux itinéraires** dans la grande ligne droite : la piste, ou la **voie des
    stands** (sans limitation, avec un S et quatre piliers), plus deux raccourcis à piliers (à
    travers le S du sud-ouest et un chemin de service au nord).

  **Itinéraires** : une deuxième route aussi large que la piste (16 m), signalée par un portique
  « ITINÉRAIRE B ». Elle compte comme piste (pas de piliers, même revêtement, dessinée comme la piste
  sur la mini-carte). Les deux voies prennent à peu près le même temps (moins d'une seconde d'écart) :
  l'une est rapide, l'autre plus courte mais plus technique, c'est à chacun de choisir. Les IA se
  partagent entre les deux.

  Les quatre premiers circuits ont **deux raccourcis** (un seul pour les Hauts-Fourneaux et la Raffinerie) signalés par un portique « RACCOURCI » : une voie
  bitumée étroite (9 m) qui coupe un enchaînement de virages, sans perte de vitesse ni
  d'adhérence. La difficulté, c'est le slalom entre des piliers en béton : une trajectoire
  propre fait gagner environ 1,5 s par passage, un pilier touché en coûte plus. Pas de plaques
  dedans. Les IA les
  prennent aussi, une fois sur deux environ. Autour des raccourcis, la voiture se cogne contre
  les murs exactement tels qu'ils sont dessinés (pas de mur invisible aux jonctions, même en
  revenant en marche arrière).

  **Barricades** : sur les circuits fermés, chaque raccourci étroit est fermé par une barricade
  (poteaux en acier, planches, bandeau jaune et noir). On l'ouvre en la détruisant : tirs
  (60 points de résistance), roquettes, ou en fonçant dedans à plus de ~80 km/h (la voiture
  perd 30 % de sa vitesse et 8 de blindage). Elle se reconstruit 25 s plus tard, quand plus
  personne n'est juste devant. Les IA tentent moins le raccourci quand elle est debout, et
  passent en force quand elles s'y engagent. Les routes larges (Grand Prix) n'en ont pas.

  **Portails de service** : sur trois circuits, un raccourci est fermé par un rideau de fer
  au lieu d'une barricade. On ne peut ni le casser ni le traverser. Il se lève quelques secondes
  juste après le passage du leader, et c'est donc surtout ceux qui le suivent qui en profitent.
  Quand il se referme, il remonte du sol en 2,5 s (on peut encore passer tant qu'il est à moins de
  mi-hauteur), et il attend que les voitures déjà engagées dans le raccourci soient passées. Les
  barricades reconstruites remontent de la même façon.

  **Bandes de boost** : des chevrons peints en travers d'une partie de la route, de quatre à six
  par circuit. Leur couleur dit ce qu'il faut faire pour les allumer (aussi expliqué dans
  Commandes, onglet Plaques au sol) : **verte**, passer à fond, bien au milieu, sans avoir touché
  de mur juste avant ; **orange**, passer en dérapage ; **blanche**, passer dans le sillage d'une
  voiture qui vient d'y passer (moins de 2 s) ; **rose**, juste après une autre bande allumée
  (moins de 6 s). Allumée, elle donne une courte poussée sans dépenser de turbo. Si tu passes
  sans remplir la condition, un message rappelle de temps en temps ce qu'il fallait faire.
  Les meilleures IA s'en servent plus que les autres.

  **Pièges à flammes** : deux grilles jaune et noir par circuit fermé, qui couvrent 40 % de la
  route contre un bord (le gauche sur l'un, le droit sur l'autre) : on peut toujours passer à
  côté. La première voiture qui roule dessus allume le feu rouge au bord ; une seconde plus
  tard, des jets de flammes couvrent la grille pendant 3 s et brûlent ceux qui suivent
  (comme un lance-flammes, crédité à celui qui l'a déclenché). Puis 10 s de recharge.

  **Les Hauts-Fourneaux** a du relief :
  - une **bosse** sur la ligne droite qui mène au croisement : à pleine vitesse on décolle
    (≈ 0,7 s en l'air au turbo) ;
  - le tracé en 8 passe **sous un pont métallique** puis, au second passage, **dessus**, après une
    longue montée en lacets (montées, petite descente, plateau à 10 m) et une descente rapide ;
  - un **tunnel** éclairé traverse une colline ; des **poches de fonte** posées sur la route forment
    une chicane juste après le départ ;
  - le **raccourci** passe par-dessus la colline : une rampe en acier sur piliers, un tremplin au
    sommet (≈ 1 s de vol, 30 m) et une descente ; plus court de 60 m que la route, mais la montée freine.

  La pente compte : on ralentit en montée et on accélère en descente. La voiture décolle là où la route
  plonge plus vite que la gravité ne la retient, et une réception très dure abîme un peu. Les tirs,
  roquettes, harpons et grenades suivent le relief ; on ne vise pas à travers le pont, et une voiture sur
  le pont ne percute pas celle qui passe dessous. Le choix de la carte affiche un **aperçu du
  tracé**, raccourcis compris.
- **Arène** : match à mort (2, 3, 5 ou 10 minutes au choix) chacun pour soi. Le premier à 100 points
  gagne, sinon le meilleur score à la fin du temps (points : voir « En mode Arène »). Cinq cartes :

  | Carte | Ce qu'on y trouve |
  |---|---|
  | **La Cour** | Grande cour de nuit : deux plateformes d'angle aux grilles brûlantes, bunkers à tunnels en L, colline centrale avec le bouclier, dos-d'âne, tremplins |
  | **Le Dépôt** | Murs de conteneurs en moulinet, passerelle centrale avec rampes, murets bas par-dessus lesquels on tire |
  | **La Fonderie** | Au crépuscule : deux longues passerelles qu'on franchit par-dessus (grilles brûlantes) ou par-dessous (tunnel), une fosse de coulée avec le bouclier au centre, des fourneaux pour se cacher |
  | **La Casse** | De jour : allées étroites entre des tas d'épaves empilées, deux grues en hauteur avec des roquettes, une butte de voitures broyées au centre, murs de pneus, tremplins vers le centre |
  | **Arène ronde** | Un grand cercle de 180 m sans aucun obstacle : tout se joue à l'esquive |

  Toutes ont des tonneaux explosifs. L'Arène ronde n'est plus un mode à part : c'est une carte
  d'arène comme les autres.

  Les obstacles sont de vrais objets, pas des blocs : conteneurs ondulés avec leurs portes,
  glissières en béton, rampes en tôle striée bordées de jaune et noir, tremplins en planches,
  plateformes sur échafaudage, passerelles à garde-corps, bunkers à meurtrière, fours en briques
  avec cheminée et bouche incandescente, piles d'épaves, murs de pneus, et un chalutier échoué
  à La Casse. Les formes de collision n'ont pas changé : seul l'habillage est nouveau, fusionné
  par matériau pour rester aussi léger qu'avant.

  Même chose sur les circuits : épaves de voitures avec leur vrai profil (couchées, sur le toit,
  capot ouvert), glissières en béton, conteneurs nervurés avec leurs portes aux docks, tombereaux
  de carrière chargés de pierres, portiques en treillis aux hauts-fourneaux, caisses en planches
  sur palette au port.
- **Balle** : façon foot en voitures. Deux équipes (orange contre bleu, 3 contre 3 avec
  les IA), un ballon géant et un but à chaque bout du stade. On pousse le ballon avec la
  voiture, et **tes tirs et tes roquettes le poussent aussi** (ils ne font pas de dégâts
  aux voitures, juste un recul). `Espace` = **sauter**. Munitions **illimitées** : pas de
  surchauffe et roquettes à volonté, avec la même cadence de tir (0,6 s entre deux
  roquettes). La **caméra balle** garde le ballon à l'écran (elle se tourne vers lui et
  lève les yeux quand il vole) ; `B` bascule entre caméra balle et caméra voiture.
  Le ballon roule surtout au sol : pour le lober, saute ou tire-lui une roquette dessous.
  Après chaque but, engagement au centre.
  À égalité à la fin du temps : **prolongation**, le prochain but gagne.
- **Roi de la colline** : sur les cartes d'arène, tenir seul une zone qui se déplace (voir « Pendant la course »).
- **Survie** : tous les joueurs ensemble contre des vagues d'IA, avec des vies partagées (voir « Pendant la course »).

En course, deux **variantes** se cochent à l'étape Carte : **Élimination** (le dernier saute toutes les 25 s)
et **Événements** (pluie, piste en feu, caisse spéciale).

- **Solo** contre 5 pilotes IA, ou seul pour s'entraîner : ouvre `solo/iron-circuit.html` dans un navigateur
  (connexion Internet nécessaire pour charger le moteur 3D).
- **Réseau local (LAN)** jusqu'à 6 pilotes + IA : un PC lance le serveur Node.js,
  les autres jouent dans leur navigateur. Le guide complet est ci-dessous.

### Les pilotes IA

Ils ne voient que ce qu'un pilote verrait :
- **Vision** : un cône devant eux en course (plus large en arène, où l'on peut regarder autour de soi),
  rien derrière un mur, plus une voiture collée sur le côté. Derrière, ils ne te connaissent que par le
  rétroviseur, et leur tourelle ne dépasse jamais 100° de chaque côté, comme ta caméra.
- **Temps de réaction** avant d'ouvrir le feu sur une voiture qu'ils viennent de repérer, et une visée
  qui se stabilise au fil des secondes.
- **Coup d'œil en arrière** : pour riposter à une voiture derrière eux (surtout si elle leur tire
  dessus), ils doivent se retourner un instant. Pendant ce temps ils conduisent à l'aveugle :
  volant figé, pas de turbo. Un mur peut les attendre.
- **Personnalités**, mélangées à chaque course : *chasseur* (traque, se retourne souvent), *pilote*
  (soigne sa trajectoire, se bat peu), *saboteur* (sème huile et mines), *brute* (fonce dans la voiture visée).

| Niveau | Vitesse | Vision | Réaction | Pilotage |
|---|---|---|---|---|
| Recrues | 90 % | ±46° | 0,75 s | freine tôt, fait des erreurs (freine tard, part large) |
| Détenus | 96 % | ±54° | 0,45 s | bonne trajectoire |
| Légendes | 100 % | ±63° | 0,25 s | corde des virages, freinage tardif, turbo dans les lignes droites |

Aucune IA ne dépasse la vitesse de pointe d'un humain avec la même voiture. Une IA très en retard
pousse un peu (+5 %), une IA très en avance lève le pied (à peine chez les Légendes, pas du tout chez les *pilotes*).

Technique : [three.js](https://threejs.org) r128 pour la 3D, un serveur Node.js sans
dépendance (HTTP + WebSocket écrits à la main), une simulation partagée entre serveur
et navigateur (`public/sim.js`) avec prédiction côté client.

## Développement

| Fichier | Rôle |
|---|---|
| `public/sim.js` | Simulation de la course (physique, IA, armes) : tourne sur le serveur, et dans le navigateur pour le solo et la prédiction |
| `public/index.html` | Le jeu : rendu 3D, sons, interface, salon, réseau |
| `server.js` | Serveur LAN : fichiers du jeu, WebSocket, boucle de simulation à 60 Hz |
| `tools/build-solo.py` | Regénère `solo/iron-circuit.html` (version solo en un fichier) après une modification |

Après avoir modifié `public/index.html` ou `public/sim.js`, lance `python3 tools/build-solo.py`
pour mettre à jour la version solo.

---

Course de combat en 3D jouable à plusieurs sur le même réseau (Wi-Fi ou câble).
Un PC fait tourner le serveur, et tout le monde joue dans son navigateur, y compris
la personne sur le PC hôte.

Jusqu'à **6 pilotes** par course. Les places libres sont prises par l'IA. Les joueurs
en plus regardent la course et rejoignent la suivante.

---

## En ligne (sans PC hôte) : Render, formule gratuite

**Pour l'instant, la version en ligne se joue en solo seulement** : depuis loin du serveur (Madagascar →
Francfort, voir les mesures plus bas), le décalage gêne trop pour courir ensemble. Sur Render, le
serveur sert donc la page en mode solo (la course tourne dans le navigateur, comme la version
autonome) et refuse les connexions multijoueur. L'accueil propose **Jouer à plusieurs**, qui
explique comment jouer en **réseau local** (sections 1 à 3 ci-dessous), sans décalage.
C'est la variable d'environnement `RENDER` (posée par Render) qui l'active ; `SOLO_ONLY=0` dans les
réglages du service remet le multijoueur en ligne, `SOLO_ONLY=1` force le solo n'importe où.

Le même serveur peut tourner sur [Render](https://render.com) : tout le monde ouvre une adresse fixe
(`https://….onrender.com`), sans PC hôte ni même réseau.

**Mise en place (une seule fois)** : créer un compte gratuit sur Render, puis **New → Blueprint**,
choisir le dépôt `iron-circuit`. Render lit `render.yaml` (service web gratuit, Francfort, branche `prod`).
Pour que Render redéploie tout seul à chaque push, son application GitHub doit être installée avec accès
au dépôt (GitHub → Settings → Applications → Installed GitHub Apps → Render).

**Mettre le jeu en ligne à jour** : on travaille sur `main`, et le jeu en ligne ne change que quand
on fait passer `main` sur `prod` (`git push origin main:prod`). Render redéploie tout seul en quelques
minutes ; une partie en cours à ce moment-là est coupée. Pour revenir en arrière : *Rollback* sur un
déploiement précédent dans le tableau de bord Render.

**Version** : un onglet resté ouvert sur une ancienne version affiche « Nouvelle version » et propose
de recharger, au lieu de jouer avec un jeu qui ne correspond plus au serveur.

**Limites du gratuit** : le serveur s'endort après 15 min sans joueur (environ 1 min de réveil à la
première visite), une seule partie à la fois, machine modeste (la simulation demande environ 8 % d'un
processeur, ça doit passer).


### Latence depuis Madagascar (mesures du 30/12/2026, wifi à la maison)

Le ping en jeu vers Render Francfort est de 220 à 260 ms : le serveur va bien (60 étapes/s, charge
autour de 2 %), le retard vient seulement de la distance. Mesures depuis le navigateur (cloudping.info,
checkping.io) :

| Destination | Ping |
|---|---|
| Johannesburg | **46 ms** |
| Émirats arabes unis | 158 ms |
| Londres | 175 ms |
| Francfort | 190 à 228 ms |
| Virginie | 254 ms |
| Singapour | 306 à 325 ms |

Aucune autre région Render ne fait mieux que Francfort. Pour diviser la latence par 4, il faudrait
un serveur à Johannesburg : Oracle Cloud « Always Free » (région principale Johannesburg, choix
définitif à l'inscription ; les machines ARM gratuites y sont parfois indisponibles, la petite
machine AMD gratuite suffit), sinon Fly.io (région `jnb`, payant). Le jeu n'a besoin que de Node.js
et du port du serveur ; un PC hôte à Madagascar reste aussi une option.

## 1. Préparer le PC hôte (une seule fois)

1. Installe **Node.js** en version **LTS** depuis https://nodejs.org (installation par défaut).
   Pas le droit d'installer de logiciel (PC du travail) ? Prends la version **ZIP portable**
   (« Windows Binary (.zip) ») : décompresse-la, puis lance `node.exe server.js` depuis le dossier
   du jeu, ou ajoute le dossier de Node au `PATH`.
2. Télécharge le projet depuis GitHub (bouton vert **Code**, puis **Download ZIP**) et décompresse-le où tu veux sur ce PC (le Bureau convient très bien).

Le jeu ne demande rien d'autre : aucun `npm install`, aucun compte, aucune connexion Internet.

## 2. Lancer le serveur

| Système | Ce qu'il faut faire |
|---|---|
| Windows | Double-clique sur `lancer-serveur-windows.bat` |
| macOS | Double-clique sur `lancer-serveur-mac.command`. La première fois : clic droit, **Ouvrir**, puis confirme. |
| Linux | `./lancer-serveur-linux.sh` dans un terminal |

Sinon, dans un terminal ouvert dans le dossier : `node server.js`

Une fenêtre s'ouvre et affiche par exemple :

```
  Sur ce PC        : http://localhost:3000
  Pour les autres  : http://192.168.1.23:3000
```

**Laisse cette fenêtre ouverte** pendant toute la partie. Pour arrêter le serveur,
ferme-la ou appuie sur `Ctrl+C`.

**Windows** : au premier lancement, le pare-feu demande d'autoriser Node.js.
Coche **Réseaux privés** et clique sur **Autoriser**. Sans ça, les autres PC ne
pourront pas se connecter.

### Héberger depuis un téléphone Android (sans PC)

Pratique quand le PC n'a pas le droit d'ouvrir le pare-feu (PC du travail) : un téléphone Android
peut faire tourner le serveur, les autres (PC, téléphones) le rejoignent sur le même Wi-Fi.

1. Installe **Termux** depuis **F-Droid** (https://f-droid.org). La version du Play Store est ancienne et ne marche plus.
2. Dans Termux, une seule fois :
   ```
   pkg update
   pkg install nodejs git
   git clone https://github.com/Krazy-Karl/iron-circuit
   ```
3. Pour lancer le serveur :
   ```
   cd iron-circuit
   git pull
   node server.js
   ```
4. Sur les autres appareils, ouvre `http://ADRESSE-DU-TÉLÉPHONE:3000`. L'adresse du téléphone se lit
   dans Paramètres, Wi-Fi, ton réseau, « Adresse IP » (par exemple `192.168.1.42`). Android interdit
   souvent à Termux de lister les adresses : le serveur ne peut alors pas l'afficher, mais le salon du
   jeu la montre dès que quelqu'un s'est connecté.

Garde Termux ouvert (ou sa notification active) et l'écran allumé de préférence : Android peut endormir
une appli en arrière-plan. Le téléphone hôte peut aussi jouer, dans son navigateur (`http://localhost:3000`),
mais un téléphone qui héberge et joue à la fois chauffe ; mieux vaut qu'il héberge seulement.
Le téléphone peut aussi servir de **point d'accès** : les autres se connectent à son Wi-Fi, même sans box.

## 3. Rejoindre la partie

- **Sur le PC hôte** : ouvre `http://localhost:3000` dans Chrome, Edge ou Firefox.
- **Sur les autres PC** : ouvre l'adresse « Pour les autres » affichée par le serveur.
  Elle est aussi écrite dans le salon du jeu.

Chacun entre son nom de pilote puis clique sur **Rejoindre**.

**Conseil** : le PC qui fait tourner le serveur n'a pas besoin de jouer. Sur un portable,
jouer et héberger en même temps peut le ralentir. Deux possibilités :
- ne pas ouvrir le jeu sur ce PC du tout (le serveur tourne seul, il consomme très peu) ;
- ou l'ouvrir et cocher **« Je regarde seulement »** dans le salon : il peut alors lancer
  les courses et suivre la partie en spectateur. Le spectateur suit **une voiture précise**
  (← → ou les boutons en bas pour changer), **V** passe de la caméra poursuite à la **caméra
  cinéma** (plans fixes au bord de la piste, qui pivotent et zooment au passage de la voiture),
  et **Échap** ouvre son menu (Réglages, Commandes, Quitter). À la manette : LB / RB, Y, Start.
  Au garage, il n'a rien à préparer : un bouton **Je veux piloter** le remet en piste.

Le **premier joueur arrivé est l'hôte**. La partie se prépare en **trois écrans**, que
tout le monde voit en même temps ; l'hôte passe de l'un à l'autre avec **Suivant** et **Retour** :

Ces trois écrans reprennent la mise en page de l'accueil : une colonne à gauche, la scène à droite, les boutons Suivant / Retour en bas de la colonne.

1. **Mode** : une liste rangée par genre (Course : Course, Course mécanique ; Combat : Arène,
   Roi de la colline, Balle ; Coop et entraînement : Survie, Entraînement), une ligne de résumé
   par mode ; celui qui est choisi déplie ses règles complètes. Puis **qui choisit** : l'hôte seul, ou **un vote**
   de tout le salon (chacun clique sur le mode qu'il veut ; en cas d'égalité, le vote de
   l'hôte l'emporte). Le résultat du vote est figé dès que l'hôte passe à l'écran suivant.
   La liste des joueurs est sous les étapes ; **Inviter des joueurs** ouvre l'adresse et le QR code.
2. **Carte** : le circuit ou l'arène, avec l'aperçu du tracé, ou **Aléatoire** : une carte
   tirée au hasard à chaque départ (jamais deux fois de suite la même). Les **options** tiennent sur une
   ligne (« 3 tours · IA jusqu'à 6 pilotes, niveau Détenus · visée auto autorisée ») ;
   **Modifier** ouvre la page des options : durée du match (Arène, Balle, Colline : 2, 3, 5
   ou 10 min), variantes de course, visée auto, pilotes IA et leur niveau. Les invités
   peuvent la consulter (**Voir**), seul l'hôte la change.
3. **Garage** : en **onglets** (Voiture, Arme, Secondaire, Objet, Atelier en Course
   mécanique, Peinture), un choix à la fois ; la ligne du haut rappelle toujours ce qui est
   monté (« Rôdeur · Mitrailleuse · Roquette · Mines »). À la manette, **LB / RB** changent
   d'onglet. Chacun choisit sa voiture, ses armes, son objet et sa couleur. Les voitures
   des autres pilotes apparaissent **en direct** derrière la tienne, et la liste à droite
   affiche le choix de chacun. Quand tu as fini, clique sur **Prêt** (le garage se verrouille ;
   « annuler » pour changer d'avis). **La course part 3 secondes après que tous les pilotes
   sont prêts.** L'hôte peut aussi **forcer le départ** sans attendre quelqu'un d'absent.
   En mode **Balle**, le garage affiche aussi les **deux équipes**, IA comprises, telles
   qu'elles joueront : chacun choisit **Orange**, **Bleu** ou **Peu importe** (placé dans
   l'équipe la moins nombreuse). Les IA complètent ensuite l'équipe la moins nombreuse.
   L'hôte peut **changer un joueur d'équipe** (bouton à côté de son nom) ou **mélanger les
   équipes** au hasard (équilibré). Les voitures prennent la couleur de leur équipe, aperçu compris.
   L'**arme principale n'est pas au choix en mode Balle** : tout le monde a la Mitrailleuse
   (clic gauche) pour pousser le ballon ; on choisit l'arme secondaire et l'objet. Ton arme
   principale habituelle reste mémorisée pour les autres modes.

**Après une partie**, les résultats restent affichés avec :
- **Prêt pour la suivante** : même mode, même carte, même voiture ; la course suivante part
  dès que tout le monde est prêt, sans repasser par le menu ;
- **Garage** : pour changer de voiture ou d'armes avant la suivante ;
- **Changer de mode ou de carte** (hôte) : retour à l'écran 1 pour tout le monde.

**Titres et classement de la soirée** : sous les résultats, jusqu'à cinq titres pour rire
(Chasseur, Gros bras, Roi des assistances, **Voleur de kills** — au moins 2 destructions avec
peu de dégâts —, Kamikaze, Tôle froissée, Buteur en Balle). En dessous, le **classement de la
soirée** additionne les parties tant que le serveur tourne (en solo : tant que la page est
ouverte) : 10, 8, 6, 5, 4 et 3 points selon la place ; en Balle 8 la victoire, 5 le nul,
3 la défaite, +1 par but. Les parties arrêtées par l'hôte ne comptent pas. L'hôte peut le
remettre à zéro.

**QR code** : **Inviter des joueurs** (dans le salon) affiche un QR code de l'adresse du jeu ; sur un téléphone, il suffit
de le scanner avec l'appareil photo (même Wi-Fi que le PC hôte).

**Exclure un joueur** : l'hôte a un bouton **Exclure** sur chaque joueur (dans la liste des
écrans 1 et 2, dans le garage et sous les résultats), deux clics pour confirmer. Le joueur
exclu voit un message et ne peut pas revenir pendant **2 minutes** depuis son PC. Si la
partie est en cours, l'IA prend sa voiture.

En solo, l'accueil propose **Course rapide** (directement sur la piste avec le dernier mode,
la dernière carte et la dernière voiture ; elle apparaît après une première partie), **Jouer**
(les mêmes écrans : Mode, Carte et Garage, puis **Démarrer**), **Commandes** et **Réglages**.
Ces deux derniers sont des pages à part, à la place de l'écran d'où on vient et dans la même mise en page, avec le chemin en haut (« Accueil / Réglages ») ; elles sont rangées en onglets ; ouverte depuis l'accueil, la page Réglages fait tourner à droite une **course d'IA en direct**, pour voir aussitôt l'effet de la qualité, du style Encre ou du flou (Clavier + souris,
Manette, Tactile, Plaques au sol ; Contrôles, Caméra, Graphismes) ; **Retour**, `Échap` ou B à la
manette ramènent à l'écran précédent. En course, **Échap** ouvre la pause : Reprendre, **Recommencer** (solo),
Réglages, Commandes, Plein écran, Abandonner.
Après la course : **Course suivante**, **Garage**, **Changer de mode ou de carte** ou **Menu**.
En solo, **Course suivante** ouvre le choix de la carte, puis lance la course directement,
sans repasser par le garage (en réseau, elle sert à se déclarer prêt).


### Jouer solo pendant que les autres jouent en multi

Sur la page du jeu (LAN ou en ligne), l'accueil propose **Jouer en multi** (le salon) ou **Jouer solo**.
Dans le salon, au garage et aux résultats, **Jouer solo en attendant** fait pareil à tout moment.
Le solo tourne entièrement dans le navigateur de ce PC, rien à télécharger ni à installer, et ne
charge ni le PC hôte ni le serveur : course avec IA, arène, survie, entraînement aux armes…
Dans le salon, le joueur apparaît « EN SOLO » : il ne compte pas parmi les pilotes attendus, la course
des autres part sans lui (et s'il était l'hôte, le rôle passe au joueur suivant). **Jouer en multi**
le ramène au salon ; si une course y est en cours, il la regarde puis joue la suivante.

## 4. Pendant la course

- Clique une fois dans le jeu pour que la souris contrôle la caméra et la tourelle.
  **Échap** libère la souris. Il n'y a pas de pause en multijoueur : la course continue.
- Une voiture détruite repart après 2,5 secondes, invincible pendant 2 secondes.
- Personne ne peut tirer pendant les 5 premières secondes.
- **Turbo mérité** : la jauge de turbo se remplit aussi en conduisant bien. Rouler dans
  l'aspiration d'une voiture (4 à 16 m derrière, bien aligné, à plus de 65 km/h) la remplit et
  donne +5 % de vitesse de pointe ; frôler une voiture en la doublant (2,4 à 3,4 m de côté) en
  donne un bon coup ; un long dérapage aussi. Un message le signale de temps en temps.
- **Coupe hors piste (Grand Prix)** : la progression ne compte qu'à petits pas tant qu'on est
  hors de la route. Couper à travers l'herbe ne fait donc jamais gagner de place au
  classement ; un message dit combien de mètres n'ont pas été comptés (« reviens sur la
  route »). La ligne d'arrivée est plus profonde, avec des damiers sur les bas-côtés.
- **Prime (Arène)** : quand un joueur mène avec au moins 30 points et 10 d'avance, sa tête est
  mise à prix (cible rouge « PRIME » au-dessus de lui, cercle rouge sur la mini-carte). Celui
  qui le détruit marque la destruction en double. Nouvelle prime 6 s plus tard au plus tôt.
- **Course mécanique** (mode à part, sur les circuits) : une course normale, mais chaque dégât
  touche une zone de la voiture selon d'où il vient : **moteur** (avant : vitesse de pointe
  jusqu'à −30 %), **transmission** (arrière : accélération jusqu'à −42 %), **flancs** (la voiture
  tire du côté abîmé et adhère moins). Un schéma de la voiture sous le blindage montre l'état
  de chaque zone, du vert au rouge. On roule toujours : la vitesse de pointe ne descend jamais
  sous 62 %, donc tout le monde peut finir. Chaque passage de la ligne est un passage au stand
  qui répare 40 % de chaque zone. Une voiture détruite revient rafistolée (30 % partout). Le
  blindage global et les destructions restent comme en course normale.

  **Atelier (garage, Course mécanique uniquement)** : chaque voiture a un budget de points
  (Frelon et Furet 6, Faucon, Anguille et Comète 7, Rôdeur 8, Bélier et Obusier 9, Mastodonte 10) à répartir :
  - **plaques de blindage** par zone (avant, arrière, gauche, droite ; 0 à 3, 1 point chacune) :
    chaque plaque retient 15 % des coups sur sa zone (dégâts de zone et, en partie, blindage) ;
  - **pièce spéciale** propre à la voiture (3 points) : Aileron du Furet (adhérence +12 %),
    Déflecteur du Faucon (avant −25 %), Jupes de l'Anguille (flancs −25 %), Arceau du Rôdeur
    (blindage +25), pics sur la lame du Bélier (avant −30 %, chocs +20 %), Plaques lourdes du
    Mastodonte (toutes les zones −10 %), Cage légère du Frelon (blindage +15), Becquet de la
    Comète (adhérence +8 %), Tablier arrière de l'Obusier (arrière −30 %) ;
  - **emplacement en plus** (2 points) : Soute (+3 munitions secondaires) ou Coffre (+1 charge
    d'objet E à chaque recharge).

  Tout pèse, avec la même pénalité que les armes (plus forte sur une voiture légère). Quatre
  préréglages en un clic : Équilibré, Blindé avant, Léger, Artilleur ; chaque IA en tire un au
  hasard. Plaques, pièces et soute se voient sur la voiture, et ne coûtent aucun appel de rendu
  en plus (fusionnées avec la carrosserie). L'hôte revérifie chaque équipement reçu : impossible
  de dépasser le budget. Dans les autres modes, l'atelier est ignoré.
- **Entraînement** (mode à part, sur les arènes) : les IA roulent au pas et ne tirent pas, ta
  voiture ne prend aucun dégât, roquettes et objets sont illimités, pas de limite de temps.
  Touches `1`, `2`, `3` : changer d'arme principale, de lanceur, d'objet E (liste à gauche
  de l'écran, avec la description de chaque arme).
- La course se termine quand tous les joueurs ont passé la ligne. Quand le premier
  joueur arrive, les autres ont **45 secondes** pour finir, sinon ils sont « non classés ».
- Si un joueur quitte la partie, l'IA prend le volant de sa voiture.
- **Ralenti de fin** : quand le match se termine, le moment décisif repasse au ralenti, avec
  les tirs, les roquettes, les obus et les mines
  (0,4×) pendant quelques secondes, caméra en orbite : la dernière destruction en arène,
  colline et survie, le dernier but en Balle. En course, c'est **le meilleur moment de toute la
  course** : une arrivée serrée (moins de 1,2 s d'écart) passe avant tout, puis un doublé, une
  destruction qui te concerne, le leader abattu, une voiture au lac ou au ravin. Une victoire
  avec beaucoup d'avance ne repasse que s'il ne s'est rien passé d'autre. `Échap`, `Entrée`, `Espace` ou « Passer » vont directement
  aux résultats ; Réglages → « Ralenti de fin » le coupe. Il est rejoué sur chaque écran à
  partir de ce qui y a été affiché : rien de plus ne passe par le réseau. Pas de ralenti si l'hôte arrête la partie.
- **L'hôte peut mettre en pause ou arrêter la partie** : `Échap` (ou `P`) ouvre son menu,
  avec « Mettre la partie en pause pour tous » (tout se fige chez tout le monde, un bandeau
  l'indique, le chrono s'arrête) et « Arrêter la partie » (deux clics pour confirmer) :
  on passe directement aux résultats, avec le classement du moment. Ça marche aussi
  quand l'hôte regarde en spectateur.

**Variantes de course** (étape Carte, l'hôte coche l'une, l'autre ou les deux)
- **Élimination** : pas de ligne d'arrivée. Toutes les **25 s**, la voiture la plus en
  retard explose et sort de la course ; le dernier survivant gagne. Un bandeau en haut
  donne le décompte et le nom du dernier (en rouge si c'est toi). Si tous les joueurs sont
  éliminés, le reste du classement est réglé tout de suite, dans l'ordre de la course.
- **Événements** : une fois toutes les 25 à 50 s, un événement au hasard (jamais deux fois
  le même à la suite) :
  - **pluie** (35 s) : la piste glisse (adhérence −28 %), des gouttes tombent autour de la
    caméra (moins nombreuses en qualité Basse) ;
  - **piste en feu** (25 s) : une portion devant le premier brûle (flammes et bande orange
    au sol) et fait 9 dégâts par seconde aux voitures qui roulent dedans, sauf en l'air ;
  - **caisse spéciale** (40 s) : une caisse verte avec un faisceau, plus loin devant le
    premier. La première voiture qui passe dessus fait le plein de roquettes, gagne un
    bouclier et répare tout.

**Roi de la colline** (sur toutes les cartes d'arène)
- Une **zone** lumineuse (13 m de rayon) commence au centre, puis change de place toutes
  les **40 s** (le bandeau donne le temps restant ; elle clignote 5 s avant de bouger).
- **1 point par seconde** quand tu es **seul** dans la zone : si deux voitures ou plus y
  sont, elle devient rouge et personne ne marque. Elle prend la couleur de celui qui la
  tient. **5 points** par destruction, −5 par suicide. Premier à **100**, sinon le meilleur
  score à la fin du temps.
- Les IA foncent vers la zone et tournent dedans ; elles vont d'abord réparer si elles sont très abîmées.

**Survie** (coopératif, sur toutes les cartes d'arène)
- Tous les joueurs sont dans la même équipe, sans tir ami, contre des **vagues d'IA** :
  vague 1 = 2 ennemis, puis un de plus à chaque vague (jusqu'à remplir les 6 places), avec
  12 % de blindage en plus par vague. Les ennemis chassent les joueurs où qu'ils soient.
- **Vies partagées** : 3 au départ. Chaque destruction d'un joueur en coûte une ; sans
  vie, le joueur détruit est hors jeu. Une vague repoussée rend **une vie**, répare les
  survivants, recharge leurs roquettes et ramène les joueurs hors jeu. 6 s de pause entre deux vagues.
- La partie s'arrête quand tous les joueurs sont hors jeu. Le score, c'est la vague
  atteinte (2 points par vague au classement de la soirée). Pas de limite de temps.

**En mode Arène**
- Match de **3 minutes** par défaut (réglable), chacun pour soi. Le premier à **100 points** gagne ; sinon,
  le meilleur score à la fin du temps (à égalité, celui qui a été le moins détruit).
- **Points** :

  | Action | Points |
  |---|---|
  | **Destruction** (le dernier coup prend la destruction) | +10 |
  | **Assistance** : au moins 20 dégâts sur la victime dans les 10 s avant sa destruction, sans le dernier coup | +5 |
  | **Dégâts** infligés aux adversaires | +1 par tranche de 50 |
  | **Suicide** | −10 |

  Le dernier coup garde la destruction : celui qui « vole » un kill prend les 10 points,
  mais ceux qui ont fait le travail avant lui gagnent une assistance et leurs points de dégâts.
  Si tu meurs contre un mur, dans un choc, sur une grille ou par un tonneau que
  personne n'a touché, la destruction va au dernier adversaire qui t'a touché dans les 6 secondes
  (il t'a poussé dedans) ; sinon, ou si c'est ta propre roquette, grenade ou mine,
  c'est un **suicide**. Un message « Assistance sur … · +5 » s'affiche quand tu en gagnes une.
  Le tableau final affiche points, destructions, assistances, morts, dégâts et suicides.
  Dans des matchs entre IA, les destructions font entre la moitié et les trois quarts du score.
- Les armes sont actives **dès le départ** (en course, elles ne s'activent qu'après 5 s).
  Les voitures détruites réapparaissent au point de départ le plus éloigné des adversaires.
- Le terrain a du relief :
  - deux **plateformes** dans des coins opposés, chacune avec **deux rampes** sur deux côtés
    différents (des roquettes t'y attendent). Leurs **grilles brûlent** : toutes les 20 s,
    elles clignotent en orange pendant 2 s, puis brûlent 3 s. Impossible d'y camper ;
  - au pied des plateformes, le tireur du haut **ne peut pas te toucher** (sa tourelle ne
    descend que de 10°) : les blocs bas qui s'y trouvent servent d'approche à couvert ;
  - une **colline centrale** accessible par les quatre côtés, avec le **bouclier** au sommet,
    à découvert ;
  - deux **bunkers** traversés par un **tunnel en L** : on entre d'un côté et on ressort
    d'un autre après un virage, sans longue ligne de tir. Une plaque de **réparation**
    attend au coude de chaque tunnel ;
  - un **tunnel court** (20 m) passe aussi sous chaque plateforme, à côté de sa rampe ;
  - des **dos-d'âne** qui font décoller si on les prend vite, et deux **tremplins** jaunes.
- **Bouclier** (plaque bleue) : +50 points qui encaissent les dégâts avant le blindage,
  pendant 15 s au maximum. Une bulle bleue entoure la voiture et clignote pendant les
  3 dernières secondes ; le HUD affiche les points et les secondes restantes
  (« 75 +50 · 9 s ») avec une fine ligne qui se vide sous la barre de blindage.
  Il réapparaît 25 s après avoir été pris.
- Les chocs contre les obstacles font moins de dégâts qu'en course.
- La tourelle vise aussi en hauteur (±10°) : utile pour tirer depuis le pont ou vers lui.
- Les **tonneaux rouges** explosent quand on leur tire dessus (et les explosions se
  propagent). Ils réapparaissent 20 secondes plus tard.

### Garage : voiture et armes

Le **Garage** est le troisième écran avant chaque partie (et un bouton des résultats). La voiture choisie tourne
en fond pendant que tu la configures, et le choix est mémorisé dans le navigateur.
Les IA reçoivent des configurations au hasard (arme principale, secondaire et objet compris).

Neuf voitures, neuf **atouts** en trois familles :

- **Pilotage** : Pointe (vitesse max), Relance (accélération), Adhérence ;
- **Armes** : Blindage, Puissance de feu (dégâts de l'arme principale), Cadence de tir ;
- **Turbo** (la même jauge pour tous) : Recharge (elle se remplit plus vite), Endurance (elle se
  vide moins vite), Poussée (le turbo accélère et pousse plus fort).

Chaque atout appartient à **deux voitures** : l'une l'a en **atout principal ★** (la meilleure du
jeu dans ce domaine), l'autre en atout secondaire, un cran en dessous. Chaque voiture a aussi
**deux faiblesses**, différentes de ses atouts ; tout le reste est dans la moyenne. Chaque
voiture penche vers le pilotage ou vers le combat.

| Véhicule | ★ Atout principal | Atout secondaire | Faiblesses | Penche vers |
|---|---|---|---|---|
| **Rôdeur** | Cadence de tir (+40 %) | Endurance du turbo | Poussée du turbo, Blindage | Combat |
| **Furet** | Relance (+50 %) | Cadence de tir | Pointe, Blindage | Pilotage |
| **Faucon** | Pointe (+2,5 %) | Puissance de feu | Relance, Adhérence | Pilotage |
| **Anguille** | Adhérence (+36 %) | Recharge du turbo | Puissance de feu, Endurance du turbo | Pilotage |
| **Bélier** | Poussée du turbo (+50 %) | Adhérence | Pointe, Cadence de tir | Combat |
| **Mastodonte** | Blindage (140 PV) | Poussée du turbo | Pointe, Recharge du turbo | Combat |
| **Frelon** | Recharge du turbo (+45 %) | Relance | Blindage, Puissance de feu | Pilotage |
| **Comète** | Endurance du turbo (+45 %) | Pointe | Relance, Cadence de tir | Pilotage |
| **Obusier** | Puissance de feu (+12 %) | Blindage | Adhérence, Recharge du turbo | Combat |

Valeurs : atout secondaire Pointe +1 %, Relance +18 %, Adhérence +14 %, Blindage 112 PV,
Puissance +5 %, Cadence +12 %, turbo +25 % ; faiblesses Pointe −1,7 %, Relance et Adhérence
−12 %, Blindage 88 PV, Puissance et Cadence −10 %, turbo −20 %. Le garage montre chaque
valeur sur la même échelle, avec la moyenne en repère et une ★ sur le meilleur. Le Bélier
garde sa lame (il encaisse moins ses propres coups d'éperon et frappe plus fort), et la masse
de chaque voiture reste celle de sa carrosserie.

L'accélération baisse à mesure qu'on prend de la vitesse : une forte relance compte surtout en
sortie de virage lent, la vitesse de pointe sur les longues lignes droites. Essais entre IA de
même niveau (courses de 6 voitures tirées parmi les 9, armes au hasard, 36 courses par
circuit) : places moyennes de 3,3 à 3,7 sur l'ensemble des circuits, les voitures qui penchent
vers le pilotage un peu devant en course, celles qui penchent vers le combat devant en arène.

**Musique** : six morceaux instrumentaux composés pour le jeu avec **ACE-Step 1.5** (modèle de
musique ouvert, licence MIT), un style par type de circuit pour qu'ils ne se ressemblent pas :
métal industriel de nuit (Ardoise, Karting, Échangeur, arènes de nuit), rock groove (Docks, Port), stoner
rock du désert (Canyon, Plateau, Carrière, Corniche, Casse), métal industriel mécanique (Fourneaux,
Raffinerie, Fonderie), drum and bass métal (Aérodrome, Grand Prix, Stade), et un thème sombre
pour les menus. Ils tournent en boucle et se fondent l'un dans l'autre quand on change d'écran ;
étouffés avant le départ et pendant la pause, un peu plus forts en combat et au dernier tour.
Fichiers : `public/audio/music/` (intégrés à la version solo).

**Effets sonores** : de vrais enregistrements, tous en licence **CC0** (domaine public) :
- tirs : *The Free Firearm Sound Library* (Still North Media, sur OpenGameArt) — AK-47 et AR-15
  pour la mitrailleuse, PPSh pour la gatling, Benelli Nova et Mossberg pour le fusil à pompe,
  Mosin-Nagant pour le canon ; prises de près, et prises à mi-distance pour les tirs lointains ;
- explosions : « Explosions » (EZduzziteh), « Chunky Explosion » (joth), « Muffled Distant
  Explosion » (Nenad Simic) ; roquette : « Missile sound » (mikeask) ; flammes : « Fireplace sound
  loop » (pagdev) ;
- impacts, débris et chocs : « 75 CC0 breaking / falling / hit sfx » (rubberduck), « Metal Impact
  Sounds » (bmaczero) ; laser : « 50 CC0 Sci-Fi SFX » (rubberduck) ; seul l'éclair de l'EMP est fabriqué.

Chaque son a plusieurs prises jouées au hasard avec une hauteur un peu différente. Les sons
lointains sont plus faibles, plus sourds et placés à gauche ou à droite ; une explosion
proche ajoute un grave et une pluie de débris, une explosion lointaine n'est plus qu'un grondement
étouffé. Fichiers : `public/audio/sfx/`, réunis dans `public/sounds.js` par
`python3 tools/build-audio.py`.
Réglages → **Son** : volume des effets et de la musique. Touche **M** : couper tout le son.

**Son des moteurs** : chaque voiture a son propre moteur.

| Voiture | Moteur | Caractère |
|---|---|---|
| **Rôdeur** | Six cylindres à plat | Aigu, métallique, léger sifflement |
| **Faucon** | V12 de supercar | Rugueux et grave, aboie au lever de pied, monte dans les tours (zone rouge 7 000 tr/min) |
| **Furet** | Quatre cylindres turbo | Râpeux, siffle, dump valve aux passages |
| **Anguille** | Rotatif bi-rotor | Bourdonnement « brap », monte à 9 200 tr/min, pétarade beaucoup |
| **Bélier** | Six cylindres turbo diesel | Grondement qui claque, zone rouge à 4 800 tr/min |
| **Mastodonte** | Gros V8 | Très grave, glougloute |
| **Frelon** | Quatre cylindres turbo | Aigu et nerveux |
| **Comète** | V12 | Long et filant |
| **Obusier** | Six cylindres turbo diesel | Grondement lourd |

Le son est fabriqué au chargement, sans fichier audio. Les explosions de
chaque cylindre, un peu inégales, passent par les résonances fixes de l'échappement, puis
quelques boucles à différents régimes sont mélangées selon les tours/minute. La boîte a 6
rapports serrés. Les voitures atteignent leur pointe en à peine plus d'une seconde, alors le son
suit sa propre montée, comme une vraie voiture : environ 1,2 s en 1re, puis 0,9 à 1,5 s par rapport
(5,7 s jusqu’à la 6e), plus lente
dans les hauts rapports. À chaque passage : coupure d'allumage, claquement d'échappement, dump
valve du turbo, et le régime redescend de 15 à 20 % en glissant (plus long sur les premiers
rapports) au lieu de sauter d'une note à l'autre. En
rétrogradant, il y a un coup de gaz et des pétarades. Au lever de pied, l'échappement crépite. À
fond, le 6e rapport tient le moteur près de la zone rouge et grimpe encore lentement. Avec le
turbo au-delà de la pointe, on tape le rupteur. S'y ajoutent le vent, qui augmente avec la
vitesse, et le moteur des deux voitures les plus proches, placé à gauche ou à droite, avec
l'effet Doppler quand elles te dépassent.

Chaque voiture a son propre look, purement visuel : la simulation, les collisions et la
hauteur des armes sont les mêmes qu'avant. Les caisses sont plus hautes et un peu plus
étroites, avec des roues plus grosses ; la tourelle, elle, ne bouge pas (les tirs partent
toujours du même point).

| Véhicule | Look |
|---|---|
| **Rôdeur** | Muscle car de guerre : quatre phares ronds, compresseur sur le capot, ailes élargies, jantes bronze |
| **Furet** | Buggy du désert : arceaux apparents, pilote casqué, pare-buffle à radiateur, moteur à l'air, grand aileron |
| **Faucon** | Coin bas et anguleux : phares en lame, lunette arrière à lamelles, becquet en escalier, prises d'air latérales |
| **Anguille** | Supercar tout-terrain : gros pneus à crampons, ailes boulonnées, lèvre et bas de caisse hérissés de pointes |
| **Bélier** | Chenillé de guerre : chenilles qui défilent, longue caisse basse, grand aileron arrière, vitres en X, lame de bouteur courbe sur bras et vérins |
| **Mastodonte** | Blindé à facettes : épaules biseautées, nez en V, phares en fente, ailes anguleuses, ailerons, antenne |
| **Frelon** | Petit bolide de sprint : nez pointu, pontons latéraux à prises d'air, grand aileron sur mâts, deux échappements |
| **Comète** | Profilé de record : long nez effilé, roues arrière carénées, haute dérive, deux tuyères arrière |
| **Obusier** | Camion d'artillerie : cabine avancée, plateau avec mortier sur tourelle, obus rangés, caisse de munitions |

Les armes aussi ont leur détail : tourelle blindée à huit pans avec lance-fumigènes ;
mitrailleuse à manchons de refroidissement, cache-flammes, caisse et bande de munitions et
bouclier ; fusil à pompe à canons superposés et pompe ; laser à ailettes et bobines ;
lance-flammes à réservoirs rayés, durite et garde ; lance-grenades à barillet de six ;
canon de char à évacuateur de fumée et frein de bouche ; Gatling avec tambour de munitions.
Les roquettes montrent leur ogive rouge (et l'œil du guidage sur la version guidée).

**Collisions** : les dégâts viennent de l'énergie du choc, ½·μ·v² (v : vitesse à laquelle
les deux voitures se rapprochent, μ = m₁m₂/(m₁+m₂) : la masse réduite). La voiture la plus
légère encaisse la plus grosse part. Les petits accrochages (moins de 7 m/s, environ 25 km/h)
ne font rien ; un gros choc frontal peut coûter jusqu'à 40 points. Frapper avec le nez
protège : on ne prend que 40 % des dégâts (20 % pour le Bélier, dont le chasse-neige frappe
aussi 15 % plus fort).

Aucune voiture n'écrase les autres en course : sur des courses simulées entre IA, les
cinq premières finissent dans un écart d'environ 3 %, le Mastodonte un peu derrière
(il est fait pour l'arène).

**Arme principale** (clic gauche, chauffe) : faite pour les dégâts. Chacune a un poids
(léger, moyen, lourd) et une monture : **tourelle** (±75°, suit la souris), **dôme** (360°)
ou **fixe** (dans l'axe de la voiture, on vise en braquant, avec une petite aide de ±8°).
Valeurs de base, avant le trait de la voiture :

| Arme | Poids | Monture | Dégâts/s | Portée | En bref |
|---|---|---|---|---|---|
| **Mitrailleuse** | Léger | Tourelle | 26 | 74 m | Polyvalente, environ 7 s de tir continu |
| **Fusil à pompe** | Moyen | Tourelle | 30 | 30 m | 7 plombs en cône, dévastateur au contact |
| **Laser** | Moyen | Dôme 360° | 22 | 85 m | Rayon instantané (pas de temps de vol), chauffe vite |
| **Lance-flammes** | Moyen | Tourelle | 14 + feu | 21 m | La cible brûle 3 s après (7/s) |
| **Lance-grenades** | Moyen | Tourelle | 38 (zone 6 m) | 7 à 68 m | Tir en cloche qui explose à l'impact : le viseur montre le point de chute, passe par-dessus le décor |
| **Canon** | Lourd | Tourelle | 26 | 100 m | Obus précis et lourds |
| **Gatling** | Lourd | Fixe | 43 | 77 m | Six canons dans l'axe, énorme cadence |

**Arme secondaire** (clic droit, munitions) : dégâts ou utilitaire.

| Arme | Poids | Munitions (arène) | En bref |
|---|---|---|---|
| **Roquette** | Moyen | 4 (8) | 36 de dégâts, zone 7 m, tir droit devant |
| **Roquette guidée** | Moyen | 4 (8) | 26 de dégâts. Maintiens le clic droit sur une voiture proche du viseur (≤ 100 m) : verrou en 0,6 s, relâche pour tirer. On peut l'esquiver en braquant fort |
| **Salve** | Moyen | 4 (8) | Quatre mini-roquettes en éventail (4 × 13) |
| **Bombe collante** | Léger | 3 (6) | Se colle à la voiture touchée (ou au sol) et explose 2 s plus tard : 34 de dégâts |
| **Harpon** | Léger | 4 (6) | 15 de dégâts et un câble de 2,5 s : la voiture la plus lourde tire l'autre. Pour ramener un fuyard ou l'envoyer dans un mur |
| **Impulsion EMP** | Moyen | 2 (4) | Éclair de 10 m : moteur et armes coupés jusqu'à 1,8 s, bouclier grillé |
| **Onde de choc** | Moyen | 3 (5) | Repousse tout dans 16 m autour de toi et **renvoie les roquettes** vers leur tireur |
| **Mini trou noir** | Lourd | 2 (3) | S'ouvre après 1 s, aspire les voitures proches (24 m) pendant 3,5 s, puis implose (30) |

**Objet** (touche `E`), choisi au garage : **Mines** (×3), **Huile** (×2), **Fumée** (5 s) ou
**Flash** (×2 : grenades éblouissantes larguées derrière, ceux qui arrivent face à elles
voient l'écran blanchir jusqu'à 2,5 s). Les plaques ambre « OBJET · E » le rechargent.

**Poids des armes** : n'importe quelle arme va sur n'importe quelle voiture, mais la charge
(0 à 4 : légère = 0, moyenne = 1, lourde = 2, principale + secondaire) ralentit, d'autant plus
que la voiture est légère. Au pire (Gatling + trou noir) : Furet −2,5 % de vitesse et −10 %
d'accélération, Mastodonte −0,9 % et −3,7 %. Le garage affiche la pénalité exacte.

Les atouts d'armes (Puissance de feu, Cadence de tir) s'appliquent à toutes les armes principales.

Équilibrage vérifié sur des arènes simulées entre IA (moitié avec l'arme testée, moitié
avec la référence) : la plupart des armes finissent entre 0,9 et 1,2 destruction par
destruction subie. Le lance-grenades, le harpon et le trou noir sont plus bas avec l'IA
(0,8 à 0,9) : ils demandent de viser le point de chute ou de bien choisir son moment.

**Peinture** : 18 couleurs prêtes à l'emploi (survole une case pour voir son nom), plus une case **« + »** qui ouvre le sélecteur de couleur du navigateur pour une teinte sur mesure. Deux joueurs peuvent choisir la même couleur.

### Style Encre

Réglages → Graphismes → Style graphique : **Encre**. Un rendu rotoscope en noir et blanc, dans
l'esprit d'une vidéo filmée puis redessinée à l'encre : deux tons francs, la couleur seulement en
accent, aucun contour dessiné. Ce sont la lumière et les reflets qui découpent les formes.

- **Voitures** : la carrosserie est un miroir. Elle reflète un monde en deux tons, ciel blanc au-dessus
  d'un horizon légèrement ondulé et sol noir en dessous, coupé net. Les pièces noires restent noires,
  avec seulement les éclats les plus forts. La **couleur de la voiture** suit la ligne d'horizon comme
  un filet, et couvre les faces au soleil qui reflètent le sol : chaque voiture se reconnaît en course.
  Les faces tournées à l'opposé du soleil sont noires, les feux gardent leur couleur.
- **Décor** : blanc là où le soleil tape, noir à l'ombre et sous les ombres portées (voitures, murs,
  décor). La piste est blanche, ses marquages deviennent des traits noirs ; le terrain autour est gris.
  Le rouge franc est la seule couleur gardée. Ciel noir ; au loin, le sol se fond dans le blanc.
- **Une seule lumière** qui suit la caméra de côté, pour qu'une partie de chaque volume tombe dans le noir.
- **Net à toute résolution** : pas de filtre sur l'image. Chaque matériau choisit son ton pixel par
  pixel, et le bord entre deux tons est adouci sur un pixel, sans escalier ni halo.

Coût : moins que le style classique, puisqu'il n'y a plus de passe plein écran. L'ancien rendu
papier et encre reste disponible pour comparaison (`localStorage['ironcircuit.inkOld'] = '1'`).

### Effets : feu, fumée, débris, reflets

- **Feu et fumée** : chaque particule est une volute découpée dans une texture de bruit
  générée au chargement (4 formes), qui tourne sur elle-même et grossit en ralentissant. Le
  feu change de couleur en vieillissant (blanc, jaune, orange, rouge sombre), la fumée
  apparaît vite puis se dissipe lentement et elle est éclairée par le haut.
- **Explosions en couches**, chacune avec son propre rythme : un flash blanc (un dixième de
  seconde), une onde de choc qui file au ras du sol, la boule de feu qui gonfle, monte et
  refroidit du blanc au rouge sombre (environ une seconde), un anneau de poussière poussé
  derrière l'onde, des gerbes de terre projetées en éventail, des débris enflammés qui volent
  en laissant une traînée de fumée, des braises et des mottes de terre qui retombent, une
  colonne de fumée qui monte et reste le plus longtemps, deux petits feux qui brûlent encore
  quelques secondes, et une trace noire au sol. Le feu est dessiné par-dessus la fumée pour
  rester lumineux. En qualité basse, gerbes, débris et mottes sont allégés ; au-delà de 90 m,
  seules les couches principales sont affichées.
- **Débris** : une voiture détruite (ou un baril en arène) éclate en morceaux qui volent,
  rebondissent, se couchent au sol puis disparaissent ; certains brûlent et laissent une
  traînée de fumée. Purement visuel : rien ne change dans la simulation ni en réseau.
- **Reflets et vernis** (Haute et Ultra) : une petite scène de nuit (ciel, horizon, rangées de
  lampes au sodium, lune) est floutée une fois en carte d'environnement ; la peinture des
  voitures reçoit un vernis qui y reflète des traînées de lumière chaude.

### Sensation de vitesse

- Le champ de vision s'élargit avec la vitesse (encore plus au turbo), la caméra recule
  et descend un peu, et elle vibre légèrement à haute vitesse.
- Des **lignes de vitesse noires au sol** apparaissent progressivement avec la vitesse
  (plus nombreuses et plus longues au turbo) et filent sous la voiture, dans le sens de la piste
  (dans l'arène, dans le sens où roulait la voiture quand elles apparaissent).
- Des **lignes de vitesse** partent du centre de l'écran, et de fines traînées d'air passent
  autour de la voiture. Ces effets sont coupés si le système demande de réduire les animations.
- **Flou de mouvement** (réglage « Flou de mouvement », activé par défaut sauf en qualité Basse) :
  à grande vitesse le décor et la piste filent, les voitures restent nettes pour pouvoir viser.
  Le flou vient de la profondeur de l'image et de l'avancée de la caméra d'une image à l'autre
  (pas de ses rotations : virages, roulis et secousses ne brouillent rien), il est d'autant plus
  fort que la voiture va vite (et au turbo). Le centre de l'écran reste net (route, panneaux,
  adversaires) ; le flou monte vers les bords. Pas en style Encre, coupé si le
  système demande de réduire les animations.
- **Moteur** : boîte à 5 rapports (5e vers 130 km/h, vitesse de pointe ~150 km/h, ~210 au turbo). Le régime monte dans chaque rapport et retombe au passage
  du suivant (coupure, claquement, petite détonation à l'échappement). Le rapport engagé
  s'affiche à côté de la vitesse (R en marche arrière).

### Caméra

Trois caméras, au choix dans les réglages (Échap) ou avec `V` en course :
- **Libre** (par défaut) : la souris tourne la caméra autour de la voiture, la tourelle vise le
  centre de l'écran.
- **Poursuite** : la caméra reste derrière la voiture comme dans un jeu de course ; la souris
  déplace le viseur à l'écran (jusqu'à ±45°), et il revient au centre quand on lâche la souris.
- **Poursuite + visée auto** : la caméra reste derrière, la tourelle vise toute seule l'adversaire
  le plus proche devant soi, à portée de l'arme et visible (pas derrière un mur) ; il n'y a plus
  qu'à tirer. Pratique sur téléphone et pour débuter. La roquette guidée verrouille ce qui est
  sous le viseur, où qu'il soit.

  Pour ne pas trop avantager : la visée auto ne regarde que dans un cône de ±35° devant la
  voiture (la tourelle va jusqu'à ±75°), à 70 m au plus ; elle met environ 0,4 s à s'accrocher
  à une nouvelle cible, prend un peu de retard sur une voiture qui passe vite en travers, et
  oscille légèrement (plus à grande vitesse). Les dégâts sont les mêmes. En réseau local,
  l'hôte peut l'**interdire** (étape Carte du salon, « Visée auto ») : ceux qui l'avaient choisie
  passent en caméra poursuite.

### Commandes

| Touche | Action |
|---|---|
| `Z Q S D` ou flèches | Conduire (les touches sont lues par position : sur un clavier anglais, ce sont `W A S D`, et l'aide du jeu l'affiche) |
| `V` | Changer de caméra : libre, poursuite, poursuite + visée auto |
| Souris | Viser : la tourelle suit (±75° de côté, 360° pour le laser, ±10° en hauteur ; avec le lance-grenades, le viseur règle la portée) |
| Clic gauche | Arme principale (surchauffe si tu tires trop longtemps) |
| Clic droit | Arme secondaire (avec une roquette guidée : maintenir pour verrouiller, relâcher pour tirer) |
| `Espace` | Dérapage (en mode Balle : saut) |
| `B` | Mode Balle : caméra balle ou caméra voiture |
| `Maj` | Turbo |
| `F` | Plein écran (aussi : bouton en haut à droite des menus, et « Plein écran » dans le menu Échap) |
| `E` | Objet choisi au garage : mines, huile, fumée ou flash |
| `C` | Recentrer la caméra derrière la voiture |
| `M` | Couper ou remettre le son |
| `Échap` | Pause (Reprendre, Recommencer, Réglages, Commandes…) ; dans les Réglages : sensibilité, suivi caméra, qualité et **style graphique** (Classique ou Encre : voir « Style Encre ») |
| `F3` | Mesures de performance (images/s, ping, délai des commandes, charge du serveur) avec un diagnostic |

Surchauffe : l'arme refroidit un peu même pendant le tir, et vite dès que tu
relâches ; une surchauffe bloque le tir 1,5 s. Munitions secondaires : voir le tableau
du garage (le maximum de l'arène entre parenthèses) ; au moins 2 après une réapparition.

**Plaques au sol** : chacune annonce son bonus par un hologramme coloré qui flotte au-dessus
d'elle (visible de loin) :

| Couleur | Bonus |
|---|---|
| Rouge | Munitions de l'arme secondaire (+3 roquettes, +2 bombes, +1 trou noir…) |
| Verte | Réparation (+35 de blindage) |
| Ambre | Objet `E` (recharge celui choisi au garage) |
| Bleue (arène) | Bouclier (+50 pendant 15 s) |

**En course, pas de cumul** : les munitions se rechargent jusqu'à leur nombre de départ, pas
au-delà, et l'objet jusqu'à une charge. Tant que tu es plein, la plaque reste en place pour
les autres. En arène, on peut monter au maximum de l'arme et à deux charges d'objet.

**Manette** (Xbox, PlayStation ou toute manette reconnue par le navigateur, en USB ou
Bluetooth) : branche-la et appuie sur un bouton, rien à installer.

| Manette | Action |
|---|---|
| `RT` / `LT` | Accélérer / freiner, marche arrière |
| Stick gauche | Diriger (analogique) |
| Stick droit | Viser (la vue revient vers l'avant si tu le lâches) |
| `RB` | Arme principale |
| `LB` | Arme secondaire (maintenir pour verrouiller une roquette guidée) |
| `A` | Dérapage (saut en mode Balle) |
| `X` | Turbo |
| `B` | Objet (`E`) |
| `Y` | Recentrer la vue (caméra balle en mode Balle) |
| `Start` | Pause |
| Menus | Croix ou stick gauche pour se déplacer, `A` pour valider, `B` pour revenir |

**Autres manettes** (ancienne manette PS2 sur adaptateur USB, manette PC générique…) : le
navigateur ne connaît pas leur disposition. Le jeu devine la plus courante (stick droit sur les
axes Z / Rz, croix sur un axe « chapeau »), mais le plus sûr est Réglages → Contrôles →
**Configurer la manette** : le jeu demande chaque commande (diriger, viser, accélérer, freiner,
tirer…) et tu appuies sur ce que tu veux. C'est retenu pour cette manette ; « Réglage
d'origine » l'efface. Sur une manette PS2, allume le mode **ANALOG** (voyant rouge), sinon le
stick droit ne répond pas et le gauche ne fait que la croix.

**Téléphone et tablette** (écran tactile, à tenir en paysage) : des commandes s'affichent à
l'écran pendant la course. Sur un PC portable tactile, choisis « Tactile » dans les réglages.

| Tactile | Action |
|---|---|
| Joystick (moitié gauche, il se place sous ton pouce) | Diriger · la voiture accélère tant que le pouce est dessus, même en braquant à fond (gaz auto) · vers le bas : frein, marche arrière |
| Glisser sur la moitié droite | Viser (la vue revient vers l'avant quand tu lâches) |
| `TIR` | Arme principale, et joystick de visée : garde le pouce dessus et pousse-le d'un côté, la vue tourne de ce côté tant que tu le tiens poussé (plus tu pousses, plus elle tourne vite) |
| `ROQ.` | Arme secondaire (maintenir pour verrouiller une roquette guidée) |
| `TURBO` · `DÉRAP.` | Turbo · dérapage (saut en mode Balle) |
| `OBJET` | Objet (`E`) |
| Double tap à droite | Recentrer la vue |
| Bouton pause (en haut) | Menu et réglages ; « Plein écran » s'y trouve si l'appareil le permet |

**Réglage « Contrôles »** (dans le menu) : *Auto* suit ce que tu touches en dernier (écran,
clavier et souris, ou manette) ; *Clavier + souris*, *Manette* et *Tactile* forcent un type
(les touches affichées dans le jeu suivent ce choix). **Joystick tactile** : *Gaz auto* (par
défaut) ou *Gaz vers le haut* (l'ancien réglage : pousser vers le haut pour accélérer). Sur petit écran, le menu et le HUD se
compactent ; en portrait, le jeu demande de tourner l'appareil.

---

## En cas de problème

**Les autres PC n'arrivent pas à se connecter**
- Vérifie que tout le monde est sur **le même réseau** (même box, même Wi-Fi).
  Un réseau « invité » isole souvent les appareils entre eux.
- Vérifie que le pare-feu autorise Node.js. Sous Windows : Paramètres, Confidentialité
  et sécurité, Sécurité Windows, Pare-feu, « Autoriser une application via le pare-feu »,
  puis coche **Node.js** sur **Privé**.
- Sous Windows, le réseau doit être en profil **Privé**, pas **Public**.
- Essaie depuis le PC hôte l'adresse « Pour les autres » : si elle ne marche pas non
  plus, ce n'est pas un problème de réseau mais de serveur.

**« Le port 3000 est déjà utilisé »**
Lance le serveur sur un autre port : `node server.js 3001`, puis utilise `:3001` dans les adresses.

**Plusieurs adresses s'affichent**
Le PC a plusieurs cartes réseau (Wi-Fi, câble, machine virtuelle…). Utilise celle qui
commence comme les adresses de ta box, en général `192.168.`.

**Les polices ne sont pas les bonnes**
Les polices viennent de Google Fonts. Sans Internet, le jeu utilise des polices de
secours et reste parfaitement jouable.

**Le clic gauche ne répond pas par moments**
- Sur un **pavé tactile** de portable, Windows ignore les clics pendant qu'une touche est
  enfoncée (protection contre les clics involontaires en tapant). Comme on tient `Z` pour
  rouler, les tirs sont perdus. Branche une **souris**, ou dans Windows : Paramètres,
  Bluetooth et appareils, Pavé tactile, Sensibilité du pavé tactile : **La plus sensible**.
- Appuie sur **F3** : la partie « Commandes » montre si le clic arrive au jeu et ce qui
  bloque le tir (surchauffe, début de course, voiture détruite…).

**Le jeu est bloqué à 30 images/s**
Si F3 affiche environ 30 images/s très régulières, c'est le navigateur ou Windows qui
économise la batterie : branche le chargeur, désactive le **mode efficacité** d'Edge
(Paramètres, Système et performances) et l'**économiseur de batterie** de Windows.

**Le jeu se fige**
- Un petit détecteur tourne à côté du jeu. Si l'image ne bouge plus pendant 2,5 s, il note à quelle
  étape le jeu était bloqué (calcul du jeu, dessin par la carte graphique, ou navigateur qui ne
  rappelle plus le jeu), sur quel circuit et à quel moment de la course. Il le garde même si la
  page doit être rechargée.
- Recharge la page, lance une course et appuie sur **F3** : la ligne « Dernier gel noté » et la
  ligne « Carte graphique » disent d'où vient le gel. Envoie-moi une capture de ce panneau.
- Si le pilote graphique est réinitialisé par Windows, le jeu l'annonce (« La carte graphique a
  décroché ») et reprend l'affichage quand le navigateur rend la carte graphique.

**Le jeu rame ou saccade**
- Appuie sur **F3** pendant la course : le panneau indique si le problème vient de
  l'affichage, du réseau ou du PC hôte, et quoi faire.
- La **Qualité graphique** est sur **Auto** par défaut : quand les images/s chutent, les ombres
  sautent d'abord, puis la résolution baisse (jamais sous 75 % sur téléphone, où l'image
  deviendrait floue et pixelisée ; un téléphone démarre directement sans ombres). Une ombre de contact douce reste toujours sous chaque
  voiture, plus marquée quand les ombres sont coupées, pour qu'elle ne paraisse pas flotter.
- **Images / s** (réglages) : *Auto* = 30 sur téléphone ou tablette, 60 ailleurs. À 30, le jeu
  fait deux fois moins de travail : le téléphone chauffe et se vide beaucoup moins, et l'image est
  plus nette (1,25 pixel par point au lieu de 1). Le jeu ne dépasse jamais 60, même sur un écran
  120 Hz, et les menus tournent à 30. Sur téléphone, il y a aussi moins de particules et des
  nuages plus simples. Si ça ne suffit pas, passe-la sur **Basse** (menu Échap) et recharge la page.
- **Ultra** (prototype) : sol mouillé qui reflète la scène, halos autour des lumières,
  étalonnage façon film. Il dessine la scène deux fois : réservé aux bonnes cartes graphiques.
- Sur le PC qui héberge, coche « Je regarde seulement » ou n'ouvre pas le jeu.
- Utilise Chrome ou Edge, ferme les autres onglets et vérifie que l'accélération
  matérielle du navigateur est activée.
- Si possible, branche le PC hôte en **câble** plutôt qu'en Wi-Fi.

---

## Contenu du dossier

```
iron-circuit/
├── server.js                    serveur : fichiers du jeu, connexions, simulation de la course
├── lancer-serveur-windows.bat   lanceur Windows
├── lancer-serveur-mac.command   lanceur macOS
├── lancer-serveur-linux.sh      lanceur Linux
├── README.md                    ce guide
├── package.json                 « npm start » lance le serveur
├── tools/build-solo.py          regénère la version solo
├── solo/iron-circuit.html       version solo en un seul fichier
└── public/
    ├── index.html               le jeu (affichage, sons, salon)
    ├── qrcode.js                QR code de l'adresse (bibliothèque qrcode-generator, licence MIT)
    ├── sim.js                   la simulation de course, partagée avec le serveur
    └── three.min.js             moteur 3D (three.js r128, licence MIT)
```

Le serveur calcule toute la course 60 fois par seconde : physique, IA, tirs, dégâts.
Chaque navigateur calcule aussi sa propre voiture à l'avance pour que la conduite réponde
instantanément, puis se recale sur le serveur.

**Volume réseau** : environ 5 Ko/s par joueur (au lieu d'environ 60 Ko/s avant). Le serveur
envoie l'état de la course 30 fois par seconde (réglable avec `SNAP_EVERY`, en pas de
simulation : 1 = 60 par seconde). Chaque message ne contient que ce qui a changé depuis le
précédent reçu par ce joueur (pour chaque voiture, seulement les valeurs qui ont bougé). Le
tout est compressé (permessage-deflate, compris par tous les navigateurs) avec un contexte
gardé d'un message à l'autre. `NO_DEFLATE=1` coupe la compression.

Le réseau s'adapte tout seul à la qualité de la connexion de chaque joueur :
- **Commandes** : le serveur garde une petite réserve de commandes par joueur (2 au départ,
  soit environ 50 ms). Si les commandes arrivent par à-coups, la réserve monte d'un cran
  (jusqu'à 5) ; quand ça se calme, elle redescend. Le navigateur accélère ou ralentit
  très légèrement l'envoi pour garder cette réserve pile au bon niveau, au lieu de la
  laisser gonfler après un à-coup.
- **Autres voitures** : elles sont affichées avec un petit retard qui suit l'irrégularité
  mesurée (environ 40 ms en câble, 70 ms en Wi-Fi correct). Si un message se perd, leur
  trajectoire est prolongée jusqu'à 80 ms au lieu de les figer.

- **Tirs (compensation de latence)** : chaque joueur voit les autres voitures avec un léger
  retard (environ 110 ms en câble, 145 ms en Wi-Fi, mesuré). Sans correction, il faudrait
  viser plusieurs mètres devant une voiture qui passe en travers. Le serveur garde donc
  l'historique des positions et vérifie chaque balle contre les voitures **là où le tireur
  les voyait**. Pour ne favoriser ni le tireur ni la cible :
  - le retour en arrière est limité à **150 ms** : au-delà (mauvaise connexion), le tireur doit
    viser un peu devant, une connexion lente n'est jamais un avantage ;
  - un tir « discutable » compte moins : si la cible était réellement à plus de 1,5 m de là où
    le tireur la voyait, les dégâts baissent progressivement (moitié à 5 m) ;
  - les impacts s'affichent **sur la voiture touchée**, chez tout le monde : la cible voit
    les étincelles sur sa carrosserie au lieu d'une balle qui semble passer derrière elle ;
  - le laser est compensé comme les balles ; les roquettes, grenades, bombes, mines et l'huile ne
    le sont pas : elles sont lentes et visibles,
    la cible doit pouvoir les esquiver.

  Mesure, cible qui tourne à 80 km/h devant un tireur parfait :

  | Retard du tireur | Sans compensation | Avec |
  |---|---|---|
  | 0 (référence) | 43 % de balles au but | — |
  | ~100 ms (câble) | 5 % | 42 % (≈ 90 % des dégâts) |
  | ~150 ms (Wi-Fi) | 2 % | 43 % (≈ 75 % des dégâts) |

Le panneau **F3** montre ces valeurs (délai des commandes, commandes perdues, décalage
des autres voitures). Mesures sur un réseau simulé, 4 joueurs :

| Réseau | Délai des commandes | Voitures figées | Recalages de plus de 50 cm |
|---|---|---|---|
| Câble | 33 ms (avant : 83 ms) | 0 % | 0,7 % |
| Wi-Fi correct | 50 ms (avant : 83 ms) | 0 % (avant : 1,5 %) | 2,4 % |
| Wi-Fi mauvais | 100 ms (avant : 117 ms) | 0 % (avant : 18 %) | 12 % (avant : 24 %) |
