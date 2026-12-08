# RegistreTPE — lecture de fichiers vCard et BaseProspect

Projet Node.js ≥ 18, modules ES (`import` / `export`), aucune dépendance.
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
{ domaine, nom, prenom, entreprise, fonction, email, telephone1, telephone2, remarque, source }
```

Tous les champs sont des chaînes (`""` si absent). `source` indique d'où vient le contact : `{ format, fichier, ligne, … }`. Les contacts sont en lecture seule.
Un contact issu d'un vCard a `domaine: ""`, car le vCard ne fournit pas cette information.

## Fichiers

|Fichier|Rôle|
|-|-|
|`src/importer.js`|lit les fichiers, détecte le format, appelle le bon parseur, remplit le stockage|
|`src/stockage.js`|stockage temporaire en mémoire|
|`src/vcardParser.js`|lecture des fichiers vCard|
|`src/bpParser.js`|lecture des fichiers BaseProspect|
|`src/exporter.js`|exporte le contact passé en argument vers un fichier .vcf|
|`src/doublons.js`|gère le traitement des doublons à l'importation et dans le stockage|
|`src/menu.js`|commande line interface (cli)|
|`exemples/`|fichiers d'exemple pour essayer|

## Justification d'écarts au cahier des charges

Pour l'aperçu des changements, nous avons jugé qu'il était plus pertinent que les personnes qui implémentent les fonctionnalités correspondantes en ajoute un (adapté à la fonctionnalité, donc suppression des doublons pour la fonctionnalité gestion des doublons par exemple) avant d'effectuer des changements.


## Gestion des doublons

Ce module sert à détecter les fiches en doublon à l'importation (ou avec des fiches existantes), à les trier selon leur date (fraîcheur) et à proposer une action humaine en conséquence

### Explication des fonctions

|Fonction|Rôle|
|-|-|
|`normaliserTexte(valeur)`|retire les accents (NFD + diacritiques), passe en minuscules et réduit les suites d'espaces à un seul espace afin de comparer les textes de manière homogène|
|`calculerCleDoublon(fiche)`|calcule la clé d'équivalence d'une fiche :<br>- `email:courriel` si  courriel valide (minuscules/sans espaces)<br>- `id:nom/prenom/entreprise` si pas de courriel ou mal formé (ajout message d'avertissement)
|`trierFichesDoublon(fiches)`|trie les fiches d'un même groupe en plaçant : <br>>>>la plus à jour (date la plus récente trouvée dans les remarques jj/mm/aa)<br>>>la plus complète (nombre de champs non vides)<br>>selon l'ordre d'arrivée

