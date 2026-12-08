# RegistreTPE — échange de prospects entre BaseProspect et les carnets vCard

Projet Node.js ≥ 18, modules ES (`import` / `export`). Les parseurs n'ont aucune dépendance ; la CLI utilise `@caporal/core` et `prompt-sync` (`npm install`).
Tests : `npm test`.

Périmètre : F-01 à F-08 et F-10 du cahier des charges. F-09 (vue par secteur, `vue-secteurs`) et l'export au format BaseProspect (`exporter-base`) ne sont **pas** implémentés (décision de l'équipe).

## Lancer l'outil

```
node src/registretpe.js                      # menu guidé (F-10)
node src/registretpe.js <commande> [options]
node src/registretpe.js <commande> --aide
```

|Commande|Rôle|Options|
|-|-|-|
|`importer <fichiers...>`|F-01, F-02, F-06, F-07 : lit des fichiers vCard / BaseProspect et met la base à jour|`--base`, `--domaine`, `--simuler`, `--debug`|
|`exporter`|F-04 : produit un fichier `.vcf` pour smartphone|`--base`, `--domaine`, `--sortie`, `--simuler`, `--debug`|
|`consulter`|F-03 : tableau des prospects, filtré par domaine|`--base`, `--domaine`, `--debug`|
|`doublons`|F-06 : détecte et arbitre les doublons de la base|`--base`, `--domaine`, `--simuler`, `--debug`|
|`suivi <courriel>`|F-07 : fiche et historique d'un prospect|`--base`, `--debug`|
|`chronologie`|F-08 : actions datées dans l'ordre du temps|`--base`, `--prospect`, `--domaine`, `--du`, `--au`, `--debug`|

* `--base <dossier>` : répertoire BaseProspect (défaut `./BaseProspect`).
* `--domaine "<nom>"` : répétable ; le nom est comparé au référentiel sans tenir compte de la casse ni des accents.
* `--simuler` : va jusqu'à l'aperçu des changements, sans rien écrire.
* `--debug` : affiche la trace des erreurs imprévues.
* `--aide` est un alias de l'aide générée par Caporal.

## Utilisation du code

### Code pour tester les fonctions importer et exporter
```js
import { importer, formaterBilan } from './importer.js';
import { genererVcf } from './exporter.js';

const { stockage, rapports, code } = await importer(process.argv.slice(2));
console.log(formaterBilan(rapports));
process.exitCode = code;
console.log(genererVcf(stockage.lister()));
```

### `importer(chemins, options)`

* `importer` est **asynchrone** : il faut écrire `await`.
* `chemins` : une chaîne ou un tableau de chaînes (fichiers `.vcf` et/ou `.bp`). Le format est détecté automatiquement.
* Elle renvoie `{ stockage, rapports, code }` :

  * `stockage` : le stockage temporaire contenant les contacts lus.
  * `rapports` : un objet par fichier, `{ fichier, format, lu, … }`. Si `lu` vaut `false`, le champ `motif` explique pourquoi (fichier introuvable, encodage invalide, format inconnu, version vCard non prise en charge…). Sinon, on trouve `contacts` (nombre), `rejets` et `avertissements`.
  * `code` : `0`, ou `2` si aucun fichier n'est lisible. À utiliser comme code de sortie du programme.
* Un fichier en erreur **ne lance pas d'exception** : il est signalé dans `rapports` et les autres fichiers sont quand même traités.
* `formaterBilan(rapports)` renvoie le bilan en texte.
* Cette fonction **n'écrit jamais** dans la base : l'écriture est faite par `commandeImporter` (voir « Écriture dans la base »).

### `genererVcf(prospects)` et `prospectVersVcard(prospect)`

* Fonctions **synchrones** : elles renvoient le texte vCard 4.0 (une carte par prospect), sans rien écrire.
* Fins de ligne CRLF, lignes pliées à 75 octets, `\`, `,` et sauts de ligne échappés (et `;` dans `N` et `ORG`), pas de `REV`, champs vides omis.
* `CATEGORIES` reprend les domaines du prospect : un export se réimporte sans question de domaine.
* L'écriture du fichier (aperçu, confirmation, écriture atomique, code 3 si refus) est faite par `commandeExporter` dans `src/commandes.js`.

### Le stockage

Un nouveau stockage est créé à **chaque appel** d'`importer`. Pour accumuler plusieurs appels, il faut réutiliser le même objet :

```js
const stockage = new StockageTemporaire();
await importer('a.vcf', { stockage });
await importer('b.bp',  { stockage });   // les contacts des deux fichiers s'accumulent
```

|Utilisation|Rôle|
|-|-|
|`stockage.lister()`|liste de tous les contacts (ne vide pas)|
|`stockage.taille`|nombre de contacts (**propriété**, sans parenthèses)|
|`stockage.transmettre()`|rend la liste des contacts **et vide** le stockage|

Rien n'est écrit sur le disque : le stockage disparaît à la fin du programme.

### Forme d'un contact

```
{ domaine, nom, prenom, entreprise, fonction, email, telephone1, telephone2, remarque, categories, source }
```

Tous les champs sont des chaînes (`""` si absent), sauf `categories` (tableau de chaînes, vide si absent) et `source`. `source` indique d'où vient le contact : `{ format, fichier, ligne, … }`. Les contacts sont en lecture seule.
Un contact issu d'un vCard a `domaine: ""`, car le vCard ne fournit pas cette information. `categories` reprend la propriété `CATEGORIES` du vCard (vide pour un fichier BaseProspect).

Après le rattachement aux domaines (F-02, voir plus bas), un contact porte en plus `domaines` (tableau, au moins un domaine) et `domaine` (le premier d'entre eux, pour rester compatible avec BaseProspect).

## Fichiers

Le code de F-02 est regroupé dans `src/domaines/`, celui de F-07 et F-08 dans `src/historique/` (ces deux fonctionnalités partagent l'analyse des remarques). Les autres fichiers restent à la racine de `src/`.

|Fichier|Rôle|
|-|-|
|`src/registretpe.js`|CLI (Caporal) : déclaration des commandes ; sans argument, lance le menu|
|`src/menu.js`|menu guidé (F-10)|
|`src/commandes.js`|commandes `importer`, `exporter`, `consulter`, `doublons`, `suivi`, `chronologie` ; aperçu, confirmation et écriture ; `executer`|
|`src/importer.js`|lit les fichiers, détecte le format, appelle le bon parseur, remplit le stockage|
|`src/stockage.js`|stockage temporaire en mémoire|
|`src/vcardParser.js`|lecture des fichiers vCard|
|`src/bpParser.js`|lecture des fichiers BaseProspect|
|`src/base.js`|chargement de la base (`chargerBase`), calcul et écriture des fichiers `.bp` (`.bak`, écriture atomique)|
|`src/fichiers.js`|écriture atomique et copie `.bak`|
|`src/exporter.js`|F-04 : génération des cartes vCard 4.0|
|`src/consulter.js`|F-03 : sélection par domaine, regroupement par prospect, tableau|
|`src/doublons.js`|F-06 : détection des doublons, tri par fraîcheur, affichage et saisie du choix|
|`src/arbitrage.js`|F-06 : `absorber`, choix R/S/C/G/P, `traiterGroupes`, `consolide`|
|`src/interaction.js`|`prompt`, `confirmer`, `choisirDomaines`|
|`src/erreurs.js`|`ErreurUsage` (code 1) et `ErreurDonnees` (code 2)|
|`src/domaines/domaines.js`|F-02 : référentiel des 12 domaines (annexe A), normalisation, validation de `--domaine`|
|`src/domaines/associerDomaines.js`|F-02 : rattachement des contacts aux domaines|
|`src/domaines/questionnaire.js`|F-02 : questions posées en console|
|`src/historique/remarques.js`|F-07 : analyse et fusion des remarques datées|
|`src/historique/suivi.js`|F-07 : regroupement par prospect, consultation du suivi|
|`src/historique/chronologie.js`|F-08 : chronologie des contacts|
|`test/`|tests (`node --test`), organisés comme `src/` (`test/domaines/`, `test/historique/`)|
|`exemples/`|fichiers d'exemple pour essayer|

## Justification d'écarts au cahier des charges

* F-09 (`vue-secteurs`) et `exporter-base` ne sont pas implémentés (décision de l'équipe).
* L'aperçu, la confirmation (réponse par défaut « non »), la copie `.bak` et l'écriture atomique sont communs à l'import et aux doublons (`commandes.js`, `base.js`). L'aperçu est adapté à l'opération : `+ ~ = !` pour l'import, fiches retirées / écrites pour les doublons.
* Le format BaseProspect impose une fiche par domaine : après un choix R, un prospect de plusieurs domaines reste en une fiche par domaine, toutes identiques (`consolide`). F-06 parle d'« une seule fiche » ; nous lisons « un seul prospect ».
* À l'import, un groupe dont seules les remarques diffèrent est fusionné sans question (choix R), à condition que les fiches déjà en base ne soient pas elles-mêmes des doublons à arbitrer. Tout autre groupe est arbitré.
* Le lecteur vCard tolère `\;` (échappement valide du RFC 6350) et les paramètres sans `=` (`TEL;WORK`, vCard 3.0).
* Un fichier BaseProspect contenant des blocs rejetés n'est jamais réécrit, pour ne rien perdre (NF-03).
* `--aide` est un alias de l'aide générée par Caporal.

## Import (F-01, F-02, F-06, F-07)

```
node src/registretpe.js importer exemples/contacts.vcf --base ./BaseProspect
node src/registretpe.js importer exemples/contacts.vcf --base ./BaseProspect --domaine "Portiques de sécurité" --simuler
```

1. Lecture des fichiers et bilan (cartes lues, reconnues, rejetées…). Aucun fichier lisible : code 2.
2. Rattachement aux domaines (F-02).
3. Comparaison avec la base : les contacts sans équivalent sont des nouveaux prospects ; les autres forment des groupes de doublons (F-06).
4. Aperçu des changements : `+` nouveaux, `~` mis à jour (remarques ajoutées), `=` inchangés, `!` doublons arbitrés, puis liste des fichiers modifiés.
5. Confirmation « Appliquer ces changements ? [o/N] », puis écriture.

Une remarque n'est jamais perdue à l'import (F-07), sauf choix `S` explicite, dont les remarques écartées sont listées dans l'aperçu.

## Écriture dans la base

* Aucune écriture sans aperçu puis « o » explicite ; `--simuler` s'arrête à l'aperçu.
* Chaque fichier réécrit est copié en `.bak`, puis écrit via un fichier temporaire (jamais de fichier tronqué).
* Seuls les fichiers touchés sont régénérés : CRLF, une ligne `### Domaine :` par section, `Téléphone2` omis s'il est vide, `END` en dernière ligne.
* Un domaine sans fichier reçoit un nouveau dossier (`BoissonsEtFontaineAEau/prosp_1.bp`).
* Un refus à la confirmation donne le code 3 et aucune écriture.

## F-02 - Associer les contacts aux domaines

Un contact vCard n'a pas de domaine : on le déduit de sa propriété `CATEGORIES`.

1. Chaque catégorie est comparée au référentiel (annexe A), sans tenir compte de la casse, des accents ni des espaces de bord. Une correspondance exacte rattache le contact au domaine.
2. Le rattachement est **ambigu** si le contact n'a aucune catégorie, ou si une de ses catégories ne correspond à aucun domaine (par exemple « Transport » seul, qui n'est pas un nom de domaine).
3. Pour un contact ambigu :
* si `--domaine` est donné, il est appliqué ;
* sinon la liste numérotée des domaines est affichée et on saisit un ou plusieurs numéros (`2`, `1 3`, `1,3`), ou `i` pour ignorer le contact ;
* une saisie vide ou hors liste est reposée, trois fois au plus, puis le contact est ignoré ;
* sans terminal interactif et sans `--domaine`, les contacts ambigus sont ignorés et listés, jamais rattachés par défaut.
4. Un récapitulatif est affiché : rattachés automatiquement, par décision, ignorés.

Question posée pour un contact ambigu :

```
Domaine à choisir pour Jean Dupont (Boulangerie Dupont)
  Catégories du carnet : client, artisan
  1. Nettoyage de locaux
  2. Portiques de sécurité
  …
Numéro(s) séparés par des espaces, ou « i » pour ignorer :
```

Un `--domaine` qui n'est pas dans le référentiel arrête la commande avant toute question, avec la liste des noms valides (code 1).

Les contacts déjà classés (fichiers BaseProspect, qui ont une ligne `### Domaine :`) ne passent pas par F-02.

## F-03 - Consulter et filtrer / F-04 - Exporter vers un smartphone

```
node src/registretpe.js consulter --base ./BaseProspect --domaine "Portiques de sécurité"
node src/registretpe.js exporter --base ./BaseProspect --domaine "Portiques de sécurité" --sortie export.vcf
```

* `--domaine` est répétable : le filtre est l'union des domaines choisis. Sans filtre, tous les prospects sont retenus.
* Les fiches équivalentes sont regroupées en un seul prospect (domaines et remarques cumulés), trié par nom puis prénom. `consulter` et `exporter` utilisent la même sélection (`selectionnerProspects`).
* `consulter` affiche un tableau de 20 lignes par page, précédé du filtre actif :

```
Filtre : domaine = Portiques de sécurité (1 sur 12) — 2 prospect(s)
Nom       Prénom    Entreprise  Fonction  Courriel  Téléphone 1  Domaines  Dernière MàJ
```

* `exporter` produit une seule carte par prospect, même s'il a plusieurs domaines (ils deviennent les valeurs de `CATEGORIES`). Le fichier par défaut est `export_<aaaammjj>.vcf`. Un aperçu est affiché, puis une confirmation est demandée (y compris pour écraser un fichier existant).
* Aucun prospect pour le filtre : message, code 0, aucun fichier créé. Domaine inconnu : code 1. Base absente : code 2.

## F-06 - Gestion des doublons

Ce module sert à détecter les fiches en doublon à l'importation (ou dans la base), à les trier selon leur date (fraîcheur), à proposer une action humaine puis à l'appliquer.

```
node src/registretpe.js doublons --base ./BaseProspect
node src/registretpe.js doublons --base ./BaseProspect --domaine "Portiques de sécurité" --simuler
```

Pour chaque groupe, l'utilisateur choisit :

|Choix|Effet|
|-|-|
|`R n` (défaut `R1`)|retient la fiche n et lui reporte les remarques et domaines des autres|
|`S n`|retient la fiche n seule ; les autres sont écartées avec leurs remarques (listées dans l'aperçu)|
|`C`|compose la fiche champ par champ|
|`G`|garde tout|
|`P`|passe, rien ne change|

Un aperçu global est affiché, puis une confirmation unique est demandée avant toute écriture. Sans terminal interactif, la commande `doublons` s'arrête avec le code 1. Un groupe déjà consolidé (mêmes données, un exemplaire par domaine) n'est pas proposé à nouveau.

### Explication des fonctions de `doublons.js`

|Fonction|Rôle|
|-|-|
|`normaliserTexte(valeur)`|retire les accents (NFD + diacritiques), passe en minuscules et réduit les suites d'espaces à un seul espace afin de comparer les textes de manière homogène|
|`calculerCleDoublon(fiche)`|calcule la clé d'équivalence d'une fiche :<br>- `email:courriel` si courriel valide (minuscules/sans espaces)<br>- `id:nom\|prenom\|entreprise` si pas de courriel ou courriel mal formé (avec message d'avertissement).|
|`trierFichesDoublon(fiches)`|trie les fiches d'un même groupe en plaçant : <br>>>>la plus à jour (date la plus récente trouvée dans les remarques `jj/mm/aa`)<br>>>la plus complète (nombre de champs non vides)<br>>selon l'ordre d'arrivée.|
|`detecterDoublonsImport(fichesImportees, fichesExistantes)`|regroupe les fiches ayant la même clé dans une `Map`, ne garde que les groupes contenant au moins 2 fiches.<br>Indique celle recommandée (`reference`), les champs différents (`differences`) et signale `aVerifier: true` si le même courriel apparaît sous des noms/prénoms différents|
|`listerDifferences(fiches)`|compare les champs (`CHAMPS_FICHE`) entre les fiches d'un groupe.<br>Renvoie ceux avec au moins 2 valeurs distinctes.|
|`formaterGroupePourArbitrage(groupe, numeroGroupe, totalGroupes)`|prépare un texte pour terminal, avec numéro de groupe, éventuelle alerte à vérifier, les champs différents marqués par `*`, les valeurs de chaque fiche et les actions disponibles (`R1`, `Sn`, `C`, `G`, `P`).|
|`demanderActionDoublon(rl, groupe, numeroGroupe, totalGroupes)`|lit le choix utilisateur (`R1` par défaut si saisie vide), redemande tant qu'il n'est pas valide.|

### Fonctions de `arbitrage.js`

|Fonction|Rôle|
|-|-|
|`absorber(p, q)`|garde les valeurs de p, complète les champs vides avec ceux de q, réunit domaines et remarques (5.4)|
|`eclater(fiche)`|une fiche par domaine (format BaseProspect)|
|`creerComposeur(prompt)`|saisie du choix `C`, champ par champ|
|`resoudreGroupe(groupe, action, options)`|applique un choix à un groupe : renvoie fiches supprimées, ajoutées, remarques perdues|
|`traiterGroupes(groupes, options)`|enchaîne les groupes ; `auto: true` fusionne sans question les groupes où seules les remarques diffèrent|
|`consolide(fiches)`|vrai si les fiches ont le même contenu et un seul exemplaire par domaine|

## F-07 - Préserver le suivi commercial

Une remarque est une suite d'entrées séparées par `;`. Une entrée s'écrit `jj/mm/aa - texte` ou `jj/mm/aa : texte`, ou bien c'est un texte sans date.

Pour un prospect (toutes ses fiches équivalentes), l'historique est formé ainsi :

1. on réunit les entrées de toutes les fiches ;
2. deux entrées sont identiques si leur date et leur texte le sont (le séparateur `-` ou `:` ne compte pas) ; on garde la première lue ;
3. tri par date croissante, entrées non datées en dernier ;
4. chaque entrée est réécrite avec son séparateur d'origine.

Une date impossible (ex. `31/02/25`) donne une entrée conservée mot pour mot, sans date, avec un avertissement.

```
node src/registretpe.js suivi smithd@centre.fr --base ./data_SujetB
```

```
Dan Smith — Sodexim
  Fonction : Conseiller clientèle
  Courriel : smithd@centre.fr
  Téléphone : 0612001133
  Domaines : Boissons et fontaine à eau

Historique :
  - 12/04/23 - OK, transfert service contrat
  - 20/05/23 - Contrat
```

* Courriel inconnu : « Aucun prospect avec ce courriel », avec les courriels les plus proches s'il y en a.
* Remarque vide : le prospect est signalé « Sans suivi » (ce n'est pas une erreur).
* Le courriel est comparé sans tenir compte de la casse ni des espaces.

## F-08 - Chronologie des contacts

Affiche dans l'ordre du temps les entrées datées des historiques (F-07).

|Option|Effet|
|-|-|
|`--base <dossier>`|répertoire BaseProspect (défaut `./BaseProspect`)|
|`--prospect <courriel>`|prospect à afficher|
|`--domaine "<nom>"`|prospects de ce domaine|
|`--du jj/mm/aa`|date de début (incluse)|
|`--au jj/mm/aa`|date de fin (incluse)|

Sans `--prospect` ni `--domaine`, tous les prospects sont concernés ; avec les deux, on prend les prospects cités **ou** ceux des domaines cités. Les événements sont triés par date, puis nom, puis prénom, puis ordre de lecture. Chaque entrée datée apparaît une seule fois.

```
node src/registretpe.js chronologie --base ./data_SujetB --prospect smithd@centre.fr
```

```
Chronologie : 2 événement(s)

Date      Prospect   Entreprise  Domaine                     Remarque
12/04/23  Smith Dan  Sodexim     Boissons et fontaine à eau  OK, transfert service contrat
20/05/23  Smith Dan  Sodexim     Boissons et fontaine à eau  Contrat

Période : 12/04/23 → 20/05/23
```

Les entrées non datées sont listées à part, dans « Sans date exploitable ». Les messages d'erreur sont ceux du cahier des charges : `--du` postérieure à `--au` ou date mal formée → erreur d'usage (code 1) ; courriel inconnu → message, les autres prospects sont traités ; aucune entrée → « Aucun contact daté sur cette période ».

## F-10 - Menu guidé

`node src/registretpe.js` sans argument ouvre le menu : importer, exporter, consulter / filtrer, arbitrer les doublons, chronologie, quitter (0). Le menu reste disponible après chaque opération. Les paramètres manquants (fichiers, domaines, base) sont demandés avec leur valeur par défaut visible. Les entrées « vue d'ensemble par secteur » et « export BaseProspect » du cahier des charges n'y figurent pas (hors périmètre).

## Codes de retour

|Code|Signification|Où|
|-|-|-|
|0|succès|toutes les commandes|
|1|erreur d'usage (`ErreurUsage`) : domaine inconnu, date invalide, `--du` > `--au`, aucun fichier à importer, arbitrage sans terminal|toutes les commandes|
|2|erreur de données (`ErreurDonnees`) : répertoire de base absent ou illisible, écriture impossible, aucun fichier d'import lisible, erreur imprévue|toutes les commandes|
|3|opération annulée (réponse « non » à la confirmation)|`importer`, `exporter`, `doublons`|

`executer(commande, { debug })` (dans `src/commandes.js`) affiche le résultat ou le message d'erreur et positionne le code de retour. Une erreur imprévue est affichée sans trace d'appel, sauf avec `--debug`.

## Pour réutiliser ce code

|Fonction|Fichier|Rôle|
|-|-|-|
|`chargerBase(base)`|`src/base.js`|lit tous les `prosp_<n>.bp`, renvoie `{ fiches, rapports }`|
|`preparerEcritures(...)` / `appliquerEcritures(...)`|`src/base.js`|calcule les fichiers à réécrire / les écrit avec `.bak`|
|`regrouperParProspect(fiches)`|`src/historique/suivi.js`|`Map` clé d'équivalence → fiches équivalentes (même clé que `doublons.js`)|
|`reunirHistoriques(fiches)`|`src/historique/remarques.js`|entrées dédupliquées et triées, plus les avertissements|
|`fusionnerRemarques(fiches)`|`src/historique/remarques.js`|chaîne `Remarque` fusionnée : c'est le choix `[R]` de F-06|
|`selectionnerProspects(fiches, domaines)`|`src/consulter.js`|prospects fusionnés (un par clé), filtrés par domaine, triés|
|`absorber(p, q)`, `eclater(f)`, `consolide(fiches)`|`src/arbitrage.js`|fusion de deux fiches, une fiche par domaine, test « déjà consolidé »|
|`traiterGroupes(groupes, options)`|`src/arbitrage.js`|applique les décisions R/S/C/G/P|
|`genererVcf(prospects)`|`src/exporter.js`|texte vCard 4.0|
|`domainesDe(fiche)`|`src/domaines/domaines.js`|domaines d'une fiche (`domaines` ou, à défaut, `domaine`)|
|`resoudreDomaines(noms)`|`src/domaines/domaines.js`|valide les noms donnés à `--domaine` (code 1 avec la liste valide)|
|`REFERENTIEL`|`src/domaines/domaines.js`|liste des 12 domaines|
|`associerDomaines(contacts, options)`|`src/domaines/associerDomaines.js`|rattachement F-02, renvoie `{ retenus, ignores, recap }`|

Exemple d'import (depuis la racine du projet ; depuis un fichier de `src/`, adapter le chemin relatif) :

```js
import { fusionnerRemarques } from './src/historique/remarques.js';
import { domainesDe } from './src/domaines/domaines.js';
```

## Tests

`npm test` lance `node --test`, qui parcourt `test/`.

|Fichier|Ce qui est vérifié|
|-|-|
|`vcardCategories.test.js`|les `CATEGORIES` d'un vCard sont conservées|
|`domaines/domaines.test.js`|normalisation, `--domaine` inconnu, `domainesDe`|
|`domaines/associerDomaines.test.js`|rattachement automatique, par décision, `--domaine`, mode non interactif, trois saisies invalides|
|`historique/remarques.test.js`|découpage des entrées, dates impossibles, déduplication, tri, idempotence de la fusion|
|`historique/suivi.test.js`|regroupement par courriel, historique, « Sans suivi », courriel inconnu|
|`historique/chronologie.test.js`|tri, déduplication, période, filtre par domaine, entrées non datées, erreurs d'usage|

Pas encore de tests pour `base.js`, `arbitrage.js`, `exporter.js`, `consulter.js` et `commandes.js` : les propriétés P1 à P10 de la section 5.4 du cahier des charges et l'aller-retour export → import sont les premiers candidats.