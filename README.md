# RegistreTPE — lecture de fichiers vCard et BaseProspect

Projet Node.js ≥ 18, modules ES (`import` / `export`). Les parseurs n'ont aucune dépendance ; la CLI utilise `@caporal/core` et `prompt-sync` (`npm install`).
Tests : `npm test`.

Pour créer la CLI, seuls `src/importer.js` et `src/stockage.js` sont utiles : il n'est pas nécessaire de lire le code des parseurs.

## Utilisation

### Code pour tester les fonctions importer et exporter
```js
import { importer, formaterBilan } from './importer.js';
import { exporter } from './exporter.js';
import { StockageTemporaire } from './stockage.js';


const { stockage, rapports, code } = await importer(process.argv.slice(2));
console.log(formaterBilan(rapports, code));
process.exitCode = code;
console.log("about to export")
await exporter(stockage.contacts[0]);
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

### `exporter(contact)`

* `exporter` est **asynchrone** : il faut écrire `await`.
* `contact` : un contact valide, déjà importé et mis sous le format de stockage (idéalement à récuperer depuis stockage)
* Elle renvoie `code` :
  * `code` : `0` si aucune erreur, `1` si erreur durant la préparation du contenu, et `2` si erreur pendant la création du fichier.
* Elle produit un fichier `export_aaaammjj.vcf` qui contient la carte de contact sous le format vCard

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
|`src/importer.js`|lit les fichiers, détecte le format, appelle le bon parseur, remplit le stockage|
|`src/stockage.js`|stockage temporaire en mémoire|
|`src/vcardParser.js`|lecture des fichiers vCard|
|`src/bpParser.js`|lecture des fichiers BaseProspect|
|`src/exporter.js`|exporte le contact passé en argument vers un fichier .vcf|
|`src/doublons.js`|gère le traitement des doublons à l'importation et dans le stockage|
|`src/menu.js`|commande line interface (cli)|
|`src/registretpe.js`|CLI (Caporal) : déclaration des commandes|
|`src/commandes.js`|chargement de la base (provisoire), commandes `suivi` et `chronologie`, `executer`|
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

Pour l'aperçu des changements, nous avons jugé qu'il était plus pertinent que les personnes qui implémentent les fonctionnalités correspondantes en ajoute un (adapté à la fonctionnalité, donc suppression des doublons pour la fonctionnalité gestion des doublons par exemple) avant d'effectuer des changements.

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

```
node src/registretpe.js importer exemples/contacts.vcf
node src/registretpe.js importer exemples/contacts.vcf --domaine "Portiques de sécurité"
```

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

## F-06 - Gestion des doublons

Ce module sert à détecter les fiches en doublon à l'importation (ou avec des fiches existantes), à les trier selon leur date (fraîcheur) et à proposer une action humaine en conséquence

### Explication des fonctions

|Fonction|Rôle|
|-|-|
|`normaliserTexte(valeur)`|retire les accents (NFD + diacritiques), passe en minuscules et réduit les suites d'espaces à un seul espace afin de comparer les textes de manière homogène|
|`calculerCleDoublon(fiche)`|calcule la clé d'équivalence d'une fiche :<br>- `email:courriel` si  courriel valide (minuscules/sans espaces)<br>- `id:nom/prenom/entreprise` si pas de courriel ou mal formé (ajout message d'avertissement).|
|`trierFichesDoublon(fiches)`|trie les fiches d'un même groupe en plaçant : <br>>>>la plus à jour (date la plus récente trouvée dans les remarques `jj/mm/aa`)<br>>>la plus complète (nombre de champs non vides)<br>>selon l'ordre d'arrivée.|
|`detecterDoublonsImport(fichesImportees, fichesExistantes)`|regroupe les fiches ayant la même clé dans une `Map`, ne garde que les groupes contenant au moins 2 fiches<br>Indique celle recommandée (`reference`), les champs différents(`differences`) et signal `aVerifier: true` si le même courriel apparaît sous des noms/prénoms différents|
|`listerDifferences(fiches)`|compare les champs(`CHAMPS_FICHE`) entre les fiches d'un groupe.<br>Renvoie ceux avec au moins 2 valeurs distinctes.
|`formaterGroupePourArbitrage(groupe, numeroGroupe, totalGroupes)`|Prépare un texte pour terminal, avec numéro de groupe, éventuelle alerte à vérifier, les champs différents marqués par `*`, les valeurs de chaque fiche et les actions disponibles(`R1`,`Sn`,`C`,`G`,`P`).
|`demanderActionDoublon(rl, groupe, numeroGroupe, totalGroupes)`|Lit le choix utilisateur (`R1` par défaut si saisie vide), redemande tant qu'il n'est pas valide.


### Code de test

```js
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { importer, formaterBilan } from './src/importer.js';
import { detecterDoublonsImport, demanderActionDoublon } from './src/doublons.js';

const { stockage, rapports, code } = await importer(process.argv.slice(2));
console.log(formaterBilan(rapports));

if (code === 0) {
  const { groupes, avertissements } = detecterDoublonsImport(stockage.lister());

  for (const av of avertissements) {
    console.warn(`Avertissement doublon : ${av.message}`);
  }

  if (groupes.length === 0) {
    console.log('Aucun doublon détecté.');
  } else {
    const rl = createInterface({ input, output });
    try {
      const decisions = [];
      for (let i = 0; i < groupes.length; i++) {
        const decision = await demanderActionDoublon(rl, groupes[i], i + 1, groupes.length);
        decisions.push({ groupe: groupes[i], decision });
      }
      console.log('Décisions enregistrées :', decisions);
    } finally {
      rl.close();
    }
  }
}

process.exitCode = code;
```
### Explications

`Imports` (readline, process, importer.js, doublons.js) : charge les outils pour lire au clavier dans le terminal, importer les fichiers passés en argument et détecter/arbitrer les doublons.

`Import des fichiers` : lance await importer(process.argv.slice(2)) pour lire les fichiers .vcf / .bp et affiche le bilan (formaterBilan).

`Détection des doublons` (if (code === 0)) : si l'import a réussi, récupère les contacts avec stockage.lister() et appelle detecterDoublonsImport(...). Les éventuels avertissements (ex. courriel mal formé) sont affichés avec console.warn.

`Arbitrage interactif` :

   S'il n'y a aucun doublon, affiche 'Aucun doublon détecté'..

   S'il y en a, ouvre une interface readline (createInterface), boucle sur chaque groupe de doublons pour poser la question à l'utilisateur (demanderActionDoublon), enregistre les réponses dans decisions, puis ferme proprement rl dans le bloc finally.

`Code de sortie` : affecte code à process.exitCode pour renvoyer le bon statut au système.



## F-07 - Préserver le suivi commercial

Une remarque est une suite d'entrées séparées par `;`. Une entrée s'écrit `jj/mm/aa - texte` ou `jj/mm/aa : texte`, ou bien c'est un texte sans date.

Pour un prospect (toutes ses fiches équivalentes), l'historique est formé ainsi :

1. on réunit les entrées de toutes les fiches ;
2. deux entrées sont identiques si leur date et leur texte le sont (le séparateur `-` ou `:` ne compte pas) ; on garde la première lue ;
3. tri par date croissante, entrées non datées en dernier ;
4. chaque entrée est réécrite avec son séparateur d'origine.

Une date impossible (ex. `31/02/25`) donne une entrée conservée mot pour mot, sans date, avec un avertissement.

```
node src/registretpe.js suivi smithd@centre.fr --base exemples/base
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
node src/registretpe.js chronologie --base exemples/base --prospect smithd@centre.fr
```

```
Chronologie : 2 événement(s)

Date      Prospect   Entreprise  Domaine                     Remarque
12/04/23  Smith Dan  Sodexim     Boissons et fontaine à eau  OK, transfert service contrat
20/05/23  Smith Dan  Sodexim     Boissons et fontaine à eau  Contrat

Période : 12/04/23 → 20/05/23
```

Les entrées non datées sont listées à part, dans « Sans date exploitable ». Les messages d'erreur sont ceux du cahier des charges : `--du` postérieure à `--au` ou date mal formée → erreur d'usage (code 1) ; courriel inconnu → message, les autres prospects sont traités ; aucune entrée → « Aucun contact daté sur cette période ».

## Codes de retour

|Code|Signification|Où|
|-|-|-|
|0|succès|toutes les commandes|
|1|erreur d'usage (`ErreurUsage`) : domaine inconnu, date invalide, `--du` > `--au`|`importer`, `chronologie`|
|2|erreur de données (`ErreurDonnees`) : répertoire de base absent ou illisible|`suivi`, `chronologie`|

`executer(commande)` (dans `src/commandes.js`) affiche le résultat ou le message d'erreur et positionne le code de retour. Il est prévu pour être réutilisé par les autres commandes.

## Pour réutiliser ce code (F-03, F-04, F-06, F-09…)

|Fonction|Fichier|Rôle|
|-|-|-|
|`regrouperParProspect(fiches)`|`src/historique/suivi.js`|`Map` clé d'équivalence → fiches équivalentes (même clé que `doublons.js`)|
|`reunirHistoriques(fiches)`|`src/historique/remarques.js`|entrées dédupliquées et triées, plus les avertissements|
|`fusionnerRemarques(fiches)`|`src/historique/remarques.js`|chaîne `Remarque` fusionnée : c'est le choix `[R]` de F-06|
|`domainesDe(fiche)`|`src/domaines/domaines.js`|domaines d'une fiche (`domaines` ou, à défaut, `domaine`)|
|`resoudreDomaines(noms)`|`src/domaines/domaines.js`|valide les noms donnés à `--domaine` (code 1 avec la liste valide)|
|`REFERENTIEL`|`src/domaines/domaines.js`|liste des 12 domaines|
|`associerDomaines(contacts, options)`|`src/domaines/associerDomaines.js`|rattachement F-02, renvoie `{ retenus, ignores, recap }`|
|`chargerFichesBase(base)`|`src/commandes.js`|lit tous les `prosp_<n>.bp` d'un répertoire (**provisoire**, à remplacer par le chargement de F-05)|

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

Pour créer la CLI ou le menu, `src/consulter.js` permet de charger et filtrer la base `BaseProspect` à partir d'un répertoire de domaines.

## Utilisation de consulter et filtrer

### Code pour tester les fonctions consulter et filtrer
```js
import { consulter, filtrer } from './consulter.js';

const base = await consulter('../data_SujetB');
console.log(JSON.stringify(base, null, 2));

await filtrer('../data_SujetB');
```

### `consulter(cheminDossier)`

- `consulter` est **asynchrone** : il faut écrire `await`.
- `cheminDossier` : chemin du dossier contenant les sous-répertoires de domaines (par exemple `../data_SujetB`).
- Elle **ne print rien** elle-même : elle parcourt le dossier, importe les fichiers lus via `importer(..., { stockage })` et `stockage.transmettre()`, puis **retourne l'objet `base`** (`{ [domaine]: contacts[] }`).
- Si aucun contact n'est trouvé pour un domaine, elle utilise le nom du répertoire (`domaine.name`) comme clé de repli.

### `filtrer(cheminDossier)`

- `filtrer` est **asynchrone** : il faut écrire `await`.
- `cheminDossier` : chemin du dossier de la base à charger.
- Elle appelle `await consulter(cheminDossier)`, affiche un menu numéroté (`1` à `6`), demande le choix de l'utilisateur via `prompt-sync`, filtre `base` selon l'expression régulière du domaine choisi et **affiche le résultat en JSON** (`console.log`) sans retourner de valeur (`undefined`).
- La boucle redemande un choix tant que la saisie ne correspond pas à `1`–`6`.

### Points d'attention dans `consulter.js`

| Utilisation / Comportement | Détail |
| - | - |
| `await consulter(cheminDossier)` | retourne `base` (`{ [domaine]: contacts[] }`) sans rien afficher |
| `await filtrer(cheminDossier)` | interactif (`prompt`) : affiche le JSON filtré mais ne retourne rien |
| `Object.values(base ?? {}).flat()` | aplatit la base en un seul tableau de contacts pour les autres traitements (`doublons`, `chronologie`, etc.) |
| `base` est une variable globale du module | réutiliser `consulter` sur un autre chemin met à jour/conserve les clés de `base` dans l'état du module |

