import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { importer } from './importer.js';
import { ErreurDonnees, ErreurUsage } from './erreurs.js';
import { resoudreDomaines } from './domaines/domaines.js';
import { consulterSuivi, formaterSuivi } from './historique/suivi.js';
import { construireChronologie, formaterChronologie, lireDateCLI } from './historique/chronologie.js';

async function fichiersBP(dossier) {
    const fichiers = [];
    for (const e of await readdir(dossier, { withFileTypes: true })) {
        const chemin = join(dossier, e.name);
        if (e.isDirectory()) fichiers.push(...await fichiersBP(chemin));
        else if (/^prosp_\d+\.bp$/i.test(e.name)) fichiers.push(chemin);
    }
    return fichiers;
}

/** Chargement provisoire de la base : à remplacer par celui de F-05 s'il existe. */
export async function chargerFichesBase(base = './BaseProspect') {
    let fichiers;
    try { fichiers = (await fichiersBP(base)).sort(); }
    catch { throw new ErreurDonnees(`Répertoire de base absent ou illisible : ${base}`); }
    const { stockage } = await importer(fichiers);
    return stockage.lister();
}

export async function commandeSuivi({ base, courriel }) {
    const fiches = await chargerFichesBase(base);
    return { sortie: formaterSuivi(consulterSuivi(fiches, courriel)), code: 0 };
}

export async function commandeChronologie({ base, prospect, domaine, du, au }) {
    const domaines = resoudreDomaines(domaine);
    const filtres = {
        prospects: [].concat(prospect ?? []),
        domaines,
        du: du ? lireDateCLI(du, '--du') : null,
        au: au ? lireDateCLI(au, '--au') : null,
    };
    const fiches = await chargerFichesBase(base);
    return { sortie: formaterChronologie(construireChronologie(fiches, filtres)), code: 0 };
}

/** Affiche le résultat ou l'erreur et positionne le code de retour (5.1) */
export async function executer(commande) {
    try {
        const { sortie, code } = await commande();
        console.log(sortie);
        process.exitCode = code;
    } catch (e) {
        if (!(e instanceof ErreurUsage || e instanceof ErreurDonnees)) throw e;
        console.error(e.message);
        process.exitCode = e.code;
    }
}