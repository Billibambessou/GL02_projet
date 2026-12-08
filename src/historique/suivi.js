import { calculerCleDoublon } from '../doublons.js';
import { domainesDe } from '../domaines/domaines.js';
import { reunirHistoriques } from './remarques.js';
import { normaliserCourriel } from '../vcardParser.js';

const cleCourriel = (c = '') => normaliserCourriel(c).replace(/\s+/g, '');

/** Regroupe les fiches équivalentes (clé de F-06) : Map clé → fiches, dans l'ordre de lecture. */
export function regrouperParProspect(fiches) {
    const groupes = new Map();
    for (const fiche of fiches) {
        const { cle } = calculerCleDoublon(fiche);
        if (!groupes.has(cle)) groupes.set(cle, []);
        groupes.get(cle).push(fiche);
    }
    return groupes;
}

export function trouverFiches(fiches, courriel) {
    const cible = cleCourriel(courriel);
    return fiches.filter((f) => cleCourriel(f.email) === cible);
}

function distance(a, b) { // Levenshtein
    let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const cour = [i];
        for (let j = 1; j <= b.length; j++) {
            cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        }
        prec = cour;
    }
    return prec[b.length];
}

/** Courriels connus les plus proches de `courriel` (pour la suggestion). */
export function courrielsProches(courriel, fiches, max = 3) {
    const cible = cleCourriel(courriel);
    const connus = [...new Set(fiches.map((f) => cleCourriel(f.email)).filter(Boolean))];
    return connus
        .map((c) => ({ c, d: distance(cible, c) }))
        .filter((x) => x.d <= 4)
        .sort((a, b) => a.d - b.d)
        .slice(0, max)
        .map((x) => x.c);
}

export function consulterSuivi(fiches, courriel) {
    const trouvees = trouverFiches(fiches, courriel);
    if (!trouvees.length) {
        const proches = courrielsProches(courriel, fiches);
        const suite = proches.length ? ` — courriels proches : ${proches.join(', ')}` : '';
        return { trouve: false, message: `Aucun prospect avec ce courriel${suite}` };
    }
    const { entrees, avertissements } = reunirHistoriques(trouvees);
    return {
        trouve: true,
        fiche: trouvees[0],
        domaines: [...new Set(trouvees.flatMap(domainesDe))],
        entrees,
        avertissements,
        sansSuivi: entrees.length === 0,
    };
}

export function formaterSuivi(r) {
    if (!r.trouve) return r.message;
    const f = r.fiche;
    const l = [
        `${[f.prenom, f.nom].filter(Boolean).join(' ')}${f.entreprise ? ` — ${f.entreprise}` : ''}`,
        `  Fonction : ${f.fonction || '(vide)'}`,
        `  Courriel : ${f.email || '(vide)'}`,
        `  Téléphone : ${f.telephone1 || '(vide)'}`,
        `  Domaines : ${r.domaines.join(', ') || '(aucun)'}`,
        '',
    ];
    if (r.sansSuivi) l.push('Sans suivi');
    else { l.push('Historique :'); r.entrees.forEach((e) => l.push(`  - ${e.brut}`)); }
    r.avertissements.forEach((a) => l.push(`Avertissement : ${a}`));
    return l.join('\n');
}