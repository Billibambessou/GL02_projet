import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { importer } from './importer.js';
import { ErreurDonnees } from './erreurs.js';
import { normaliserTexte } from './doublons.js';
import { ecrireAvecSauvegarde } from './fichiers.js';

async function fichiersBP(dossier) {
    const fichiers = [];
    for (const e of await readdir(dossier, { withFileTypes: true })) {
        const chemin = join(dossier, e.name);
        if (e.isDirectory()) fichiers.push(...await fichiersBP(chemin));
        else if (/^prosp_\d+\.bp$/i.test(e.name)) fichiers.push(chemin); // ignore .bak, .tmp…
    }
    return fichiers;
}

/** @returns {{fiches: object[], rapports: object[]}} */
export async function chargerBase(base = './BaseProspect') {
    let fichiers;
    try { fichiers = (await fichiersBP(base)).sort(); }
    catch { throw new ErreurDonnees(`Répertoire de base absent ou illisible : ${base}`); }
    const { stockage, rapports } = await importer(fichiers);
    return { fiches: stockage.lister(), rapports };
}

const CHAMPS = [['nom', 'Nom'], ['prenom', 'Prénom'], ['entreprise', 'Entreprise'],
    ['fonction', 'Fonction'], ['email', 'Email'], ['telephone1', 'Téléphone1']];

/** Bloc prospect (5.3.3). Téléphone2 n'est écrit que s'il est renseigné. */
export function ficheVersBP(f) {
    const l = CHAMPS.map(([c, libelle]) => `${libelle} : ${f[c] ?? ''}`.trimEnd());
    if (f.telephone2) l.push(`Téléphone2 : ${f.telephone2}`);
    l.push(`Remarque : ${f.remarque ?? ''}`.trimEnd());
    return l.join('\r\n');
}

/** Nom de dossier : mots accolés sans accent ni ponctuation. */
export const nomDossier = (domaine) => domaine.normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .split(/[^A-Za-z0-9]+/).filter(Boolean).map((m) => m[0].toUpperCase() + m.slice(1)).join('');

/**
 * Calcule les fichiers à réécrire. Seuls les fichiers touchés sont régénérés ;
 * les autres ne sont jamais ouverts en écriture.
 */
export function preparerEcritures(base, fiches, rapports, supprimees, ajoutees) {
    const sup = new Set(supprimees);
    const cibles = new Map();   // domaine normalisé → fichier
    const touches = new Set();
    for (const f of fiches) {
        const k = normaliserTexte(f.domaine);
        if (!cibles.has(k)) cibles.set(k, f.source.fichier);
        if (sup.has(f)) touches.add(f.source.fichier);
    }
    const ajouts = new Map();   // fichier → fiches à ajouter
    for (const f of ajoutees) {
        const k = normaliserTexte(f.domaine);
        if (!cibles.has(k)) cibles.set(k, join(base, nomDossier(f.domaine), 'prosp_1.bp'));
        const fichier = cibles.get(k);
        touches.add(fichier);
        ajouts.set(fichier, [...(ajouts.get(fichier) ?? []), f]);
    }

    return [...touches].map((fichier) => {
        if (rapports.find((r) => r.fichier === fichier)?.rejets?.length) {
            throw new ErreurDonnees(`${fichier} contient des blocs rejetés : réécriture refusée pour ne rien perdre`);
        }
        const dansFichier = fiches.filter((f) => f.source.fichier === fichier);
        const nouvelles = ajouts.get(fichier) ?? [];
        const gardees = [...dansFichier.filter((f) => !sup.has(f)), ...nouvelles];
        const domaines = [...new Set([...dansFichier, ...nouvelles].map((f) => f.domaine))];
        const lignes = domaines.flatMap((d) => [`### Domaine : ${d}`, ...gardees.filter((f) => f.domaine === d).map(ficheVersBP)]);
        return { fichier, texte: [...lignes, 'END'].join('\r\n') };
    });
}

export async function appliquerEcritures(ecritures) {
    for (const e of ecritures) await ecrireAvecSauvegarde(e.fichier, e.texte);
}