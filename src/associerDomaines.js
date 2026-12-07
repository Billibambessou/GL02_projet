import { REFERENTIEL, trouverDomaine } from './domaines.js';

export const MAX_TENTATIVES = 3;

/** Rapproche les catégories vCard du référentiel (correspondance exacte après normalisation). */
export function rapprocherCategories(categories = [], referentiel = REFERENTIEL) {
    if (!categories.length) return { domaines: [], ambigu: true };
    const domaines = [];
    let ambigu = false;
    for (const c of categories) {
        const d = trouverDomaine(c, referentiel);
        if (!d) ambigu = true;
        else if (!domaines.includes(d)) domaines.push(d);
    }
    return { domaines, ambigu };
}

/**
 * Interprète la saisie : « i » → 'i', « 2 5 » ou « 2,5 » → noms de domaines,
 * saisie vide ou hors liste → null (la question est reposée).
 */
export function analyserReponse(saisie, referentiel = REFERENTIEL) {
    const texte = String(saisie ?? '').trim();
    if (texte.toLowerCase() === 'i') return 'i';
    const jetons = texte.split(/[\s,;]+/).filter(Boolean);
    if (!jetons.length) return null;
    const domaines = [];
    for (const j of jetons) {
        if (!/^\d+$/.test(j) || Number(j) < 1 || Number(j) > referentiel.length) return null;
        const d = referentiel[Number(j) - 1];
        if (!domaines.includes(d)) domaines.push(d);
    }
    return domaines;
}

async function interroger(contact, demander, referentiel) {
    for (let essai = 0; essai < MAX_TENTATIVES; essai++) {
        const reponse = analyserReponse(await demander(contact, referentiel), referentiel);
        if (reponse === 'i') return null;
        if (reponse) return reponse;
    }
    return null; // trois saisies invalides : contact ignoré
}

// `domaine` (premier domaine) est conservé pour rester compatible avec le format BaseProspect.
const avecDomaines = (contact, domaines) => ({ ...contact, domaines, domaine: domaines[0] });

/**
 * F-02. `domaines` : valeur de --domaine (déjà validée), `demander(contact, referentiel)` :
 * fonction de saisie (absente en mode non interactif).
 * @returns {{retenus: object[], ignores: {contact, motif}[], recap: object}}
 */
export async function associerDomaines(contacts, { domaines = [], demander = null, referentiel = REFERENTIEL } = {}) {
    const retenus = [];
    const ignores = [];
    const recap = { automatiques: 0, parDecision: 0, ignores: 0 };

    for (const contact of contacts) {
        if (contact.domaine) { // déjà classé (fichier BaseProspect) : hors F-02
            retenus.push(avecDomaines(contact, [contact.domaine]));
            continue;
        }
        const { domaines: trouves, ambigu } = rapprocherCategories(contact.categories, referentiel);
        if (!ambigu) {
            retenus.push(avecDomaines(contact, trouves));
            recap.automatiques++;
            continue;
        }
        let choix = domaines.length ? domaines : null;
        if (!choix && demander) choix = await interroger(contact, demander, referentiel);

        if (choix) {
            retenus.push(avecDomaines(contact, choix));
            recap.parDecision++;
        } else {
            const motif = demander ? 'contact ignoré' : 'entrée non interactive et aucun --domaine';
            ignores.push({ contact, motif });
            recap.ignores++;
        }
    }
    return { retenus, ignores, recap };
}

export function formaterRecapitulatif(recap, ignores = []) {
    const l = [`Rattachements : ${recap.automatiques} automatique(s), ${recap.parDecision} par décision, ${recap.ignores} ignoré(s)`];
    for (const { contact, motif } of ignores) l.push(`  ignoré — ${[contact.prenom, contact.nom].filter(Boolean).join(' ')} : ${motif}`);
    return l.join('\n');
}