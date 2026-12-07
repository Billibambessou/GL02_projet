// Récuperation de la fonction de normalisation des courriels à analyser
import { normaliserCourriel } from './vcardParser.js';

// Définition des normes attendues
const RE_COURRIEL_VALIDE = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const CHAMPS_FICHE = ['nom', 'prenom', 'entreprise', 'fonction', 'email', 'telephone1', 'telephone2', 'remarque'];

// Normalise un texte (casse, accents, espaces) pour comparer les clés (critères à analyser)
export function normaliserTexte(valeur = '') {
  return String(valeur)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Calculer la clé d'équivalence d'une fiche : courriel normalisé ou (nom, prénom, entreprise)
export function calculerCleDoublon(fiche) {
  const email = normaliserCourriel(fiche.email ?? '').replace(/\s+/g, '');
  if (email) {
    if (RE_COURRIEL_VALIDE.test(email)) {
      return { cle: `email:${email}`, avertissement: null };
    }
    return {
      cle: `id:${normaliserTexte(fiche.nom)}|${normaliserTexte(fiche.prenom)}|${normaliserTexte(fiche.entreprise)}`,
      avertissement: `Courriel mal formé (« ${fiche.email} ») : regroupement par nom, prénom et entreprise.`,
    };
  }
  return {
    cle: `id:${normaliserTexte(fiche.nom)}|${normaliserTexte(fiche.prenom)}|${normaliserTexte(fiche.entreprise)}`,
    avertissement: null,
  };
}

//Assurer la "fraîcheur" de la fiche : Extraire la date la plus récente (jj/mm/aa -> timestamp) trouvée dans les remarques
function dateDerniereMaj(fiche) {
  let max = -Infinity;
  for (const part of String(fiche.remarque ?? '').split(';')) {
    const m = /(\d{2})\/(\d{2})\/(\d{2})\s*[:-]/.exec(part.trim());
    if (!m) continue;
    const jj = Number(m[1]);
    const mm = Number(m[2]);
    const aa = 2000 + Number(m[3]);
    const ts = Date.UTC(aa, mm - 1, jj);
    const d = new Date(ts);
    // Vérifier la cohérence avec la date réelle (getUTC...)
    if (d.getUTCFullYear() === aa && d.getUTCMonth() === mm - 1 && d.getUTCDate() === jj && ts > max) {
      max = ts;
    }
  }
  return max;
}

//Compte le nombre de champs renseignés (sert à départager à date égale)
function scoreCompletude(fiche) {
  return CHAMPS_FICHE.reduce((total, champ) => total + (String(fiche[champ] ?? '').trim() ? 1 : 0), 0);
}

// Trie les fiches d'un groupe : la plus à jour d'abord, puis la plus complète, puis par ordre d'arrivée
export function trierFichesDoublon(fiches) {
  return fiches
    .map((fiche, ordre) => ({
      fiche,
      ordre,
      maj: dateDerniereMaj(fiche),
      completude: scoreCompletude(fiche),
    }))
    .sort((a, b) => {
      if (b.maj !== a.maj) return b.maj - a.maj;
      if (b.completude !== a.completude) return b.completude - a.completude;
      return a.ordre - b.ordre;
    })
    .map((item) => item.fiche);
}

// Détecte les groupes d'au moins 2 fiches équivalentes (dans la liste importée ou avec la base)
export function detecterDoublonsImport(fichesImportees, fichesExistantes = []) {
  // rassembler les fiches existantes et celles pour lesquelles on fait importer()
  const toutes = [...fichesExistantes, ...fichesImportees];
  // Liaison entre une fiche et une clé pour rassembler les fiches ayant la même clé
  const parCle = new Map();
  const avertissements = [];

  // On parcours l'ensemble des fiches
  toutes.forEach((fiche, index) => {
    const { cle, avertissement } = calculerCleDoublon(fiche);
    // Si une fiche a un avertissement, enregistrer l'index, la fiche concerné et le message généré
    if (avertissement) avertissements.push({ index, fiche, message: avertissement });
    // Si la fiche ciblé n'a pas de clé, lui attribuer un tableau vide
    if (!parCle.has(cle)) parCle.set(cle, []);
    // Récupérer le tableau vide correspondant à la clé, puis y ajouter la fiche à la fin
    parCle.get(cle).push(fiche);
  });

  const groupes = [];
  for (const [cle, fiches] of parCle.entries()) {
    // Ignorer les fiches trouvées 1 seule fois (donc sans doublon)
    if (fiches.length < 2) continue;

    // Trier les fiches
    const tries = trierFichesDoublon(fiches);
    // Création d'un tableau sans doublon contenant le nom et prénom de chaque fiche
    const identites = new Set(fiches.map((f) => `${normaliserTexte(f.nom)} ${normaliserTexte(f.prenom)}`).filter(Boolean));

    // Construit les groupes avec les fiches triées, les conditions à vérifier et les potentielles
    // Différences trouvées lors du tri
    groupes.push({
      cle,
      fiches: tries,
      reference: tries[0],
      aVerifier: cle.startsWith('email:') && identites.size > 1,
      differences: listerDifferences(tries),
    });
  }

  return { groupes, avertissements };
}

// Liste les champs qui diffèrent entre au moins deux fiches d'un groupe
export function listerDifferences(fiches) {
  return CHAMPS_FICHE.filter((champ) => {
    const valeurs = new Set(fiches.map((f) => String(f[champ] ?? '').trim()));
    return valeurs.size > 1;
  });
}

// Formate un groupe pour l'affichage "humain" et propose une action
export function formaterGroupePourArbitrage(groupe, numeroGroupe, totalGroupes) {
  const lignes = [];
  lignes.push(`=== Groupe ${numeroGroupe}/${totalGroupes} : ${groupe.cle} ===`);
  if (groupe.aVerifier) {
    lignes.push('! À VÉRIFIER : même courriel mais noms/prénoms différents');
  }
  if (groupe.differences.length > 0) {
    lignes.push(`Champs différents (*) : ${groupe.differences.join(', ')}`);
  }

  groupe.fiches.forEach((f, idx) => {
    const tag = idx === 0 ? ' [RECOMMANDÉE - plus à jour]' : '';
    const origine = f.source?.fichier ? `${f.source.fichier}${f.source.ligne ? `:${f.source.ligne}` : ''}` : 'mémoire';
    lignes.push(`  Fiche ${idx + 1}${tag} (${origine}) :`);
    for (const champ of CHAMPS_FICHE) {
      const marque = groupe.differences.includes(champ) ? '*' : ' ';
      lignes.push(`   ${marque} ${champ} : ${f[champ] || '(vide)'}`);
    }
  });

  // Indiquer les choix disponibles
  lignes.push('Actions possibles :');
  lignes.push('  [R1] retenir la fiche 1 et reporter les remarques/domaines des autres (défaut)');
  lignes.push('  [Sn] retenir uniquement la fiche n (ex: S1)');
  lignes.push('  [C]  composer champ par champ');
  lignes.push('  [G]  tout garder');
  lignes.push('  [P]  passer');

  return lignes.join('\n');
}

// Demande à l'utilisateur quelle action appliquer pour un groupe de doublons.  
// `rl` est une interface `readline/promises` (outil pour lire ce que tape l'utilisateur)

export async function demanderActionDoublon(rl, groupe, numeroGroupe, totalGroupes) {
  console.log('\n' + formaterGroupePourArbitrage(groupe, numeroGroupe, totalGroupes));

  while (true) {
    const brute = (await rl.question('Votre choix [R1] : ')).trim();
    const choix = brute === '' ? 'R1' : brute.toUpperCase();

    if (choix === 'G' || choix === 'P' || choix === 'C') {
      return { type: choix };
    }

    const mR = /^R(\d+)$/.exec(choix);
    if (mR) {
      const index = Number(mR[1]) - 1;
      if (index >= 0 && index < groupe.fiches.length) {
        return { type: 'R', index };
      }
    }

    const mS = /^S(\d+)$/.exec(choix);
    if (mS) {
      const index = Number(mS[1]) - 1;
      if (index >= 0 && index < groupe.fiches.length) {
        return { type: 'S', index };
      }
    }

    // à afficher en cas de mauvaise saisie
    console.log('Saisie invalide. Exemples valides : R1, S1, C, G, P, ou Entrée pour R1.');
  }
}
