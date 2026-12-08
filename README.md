# RegistreTPE — lecture de fichiers vCard et BaseProspect

Projet Node.js ≥ 18, modules ES (`import` / `export`). Les parseurs n'ont aucune dépendance ; la CLI utilise `@caporal/core` et `prompt-sync` (`npm install`).
Tests : `npm test`.

Pour créer la CLI, seuls `src/importer.js` et `src/stockage.js` sont utiles : il n'est pas nécessaire de lire le code des parseurs.

## Utilisation

```js
import { importer, formaterBilan } from './src/importer.js';
import { StockageTemporaire } from './src/stockage.js';

const stockage = new StockageTemporaire();   // optionnel, voir plus bas
const { rapports, code } = await importer(chemins, { stockage });

console.log(formaterBilan(rapports));        // bilan prêt à afficher
process.exitCode = code;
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



