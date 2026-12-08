import { domainesDe } from './domaines/domaines.js';
import { analyserRemarque, fusionnerRemarques } from './historique/remarques.js';
import { ficheVersBP } from './base.js';

const SIMPLES = ['nom', 'prenom', 'entreprise', 'fonction', 'email', 'telephone1', 'telephone2'];
const vide = (v) => !String(v ?? '').trim();
const memeContenu = (a, b) => a.domaine === b.domaine && ficheVersBP(a) === ficheVersBP(b);

/** Une fiche par domaine (une fiche de base reste telle quelle). */
export const eclater = (f) => (f.domaines?.length
    ? f.domaines.map((d) => ({ ...f, domaine: d, domaines: [d] }))
    : [f]);

/** 5.4 : garde les valeurs de p, complète avec q, réunit domaines et remarques. */
export function absorber(p, q) {
    const r = { ...p };
    for (const c of SIMPLES) r[c] = vide(p[c]) ? (q[c] ?? '') : p[c];
    r.domaines = [...new Set([...domainesDe(p), ...domainesDe(q)])];
    r.domaine = r.domaines[0] ?? '';
    r.remarque = fusionnerRemarques([p, q]);
    return r;
}

/** Choix [C] : champ par champ. `prompt` = celui de prompt-sync. */
export function creerComposeur(prompt) {
    return (fiches) => {
        const r = { ...fiches[0] };
        for (const c of SIMPLES) {
            const valeurs = [...new Set(fiches.map((f) => f[c] ?? ''))];
            if (valeurs.length === 1) { r[c] = valeurs[0]; continue; }
            console.log(`\n${c} :`);
            valeurs.forEach((v, i) => console.log(`  ${i + 1}. ${v || '(vide)'}`));
            let n;
            do { n = Number((prompt(`Numéro à retenir [1] : `) ?? '') || 1); } while (!Number.isInteger(n) || n < 1 || n > valeurs.length);
            r[c] = valeurs[n - 1];
        }
        r.domaines = [...new Set(fiches.flatMap(domainesDe))];
        r.domaine = r.domaines[0] ?? '';
        r.remarque = fusionnerRemarques(fiches);
        return r;
    };
}

const entrees = (fiches) => new Set(analyserRemarque(fiches.map((f) => f.remarque ?? '').join(';')).entrees.map((e) => e.brut));

/** Applique le choix du responsable à un groupe : retourne ce qui disparaît et ce qui est ajouté. */
export function resoudreGroupe(groupe, action, { enBase, composer }) {
    const fiches = groupe.fiches;
    const fusion = (ref) => [ref, ...fiches.filter((f) => f !== ref)].reduce(absorber);
    let finales;
    switch (action.type) {
        case 'R': finales = eclater(fusion(fiches[action.index])); break;
        case 'S': finales = eclater(fiches[action.index]); break;
        case 'C': finales = eclater(composer(fiches)); break;
        case 'G': finales = fiches.flatMap(eclater); break;
        default: finales = fiches.filter((f) => enBase.has(f)); // P : rien ne change
    }
    const avant = fiches.filter((f) => enBase.has(f));
    const restantes = [...avant];
    finales = finales.map((f) => { // une fiche inchangée garde son identité
        if (enBase.has(f)) return f;
        const i = restantes.findIndex((a) => memeContenu(a, f));
        return i >= 0 ? restantes.splice(i, 1)[0] : f;
    });
    let perdues = [];
    if (action.type === 'S') {
        const gardees = entrees(finales);
        perdues = [...entrees(fiches)].filter((e) => !gardees.has(e));
    }
    return {
        supprimees: avant.filter((f) => !finales.includes(f)),
        ajoutees: finales.filter((f) => !enBase.has(f)),
        perdues,
    };
}

/**
 * auto : à l'import, un groupe dont seules les remarques diffèrent est fusionné
 * sans question (choix R, aucune remarque perdue).
 */
export async function traiterGroupes(groupes, { enBase, interactif, auto = false, demanderAction, composer }) {
    const supprimees = [];
    const ajoutees = [];
    const perdues = [];
    const bilan = { arbitres: 0, modifies: 0, inchanges: 0 };
    for (const [i, groupe] of groupes.entries()) {
        let action;
        const dejaEnBase = groupe.fiches.filter((f) => enBase.has(f));
        const fusionSure = dejaEnBase.length === 0 || consolide(dejaEnBase);
        if (auto && fusionSure && !groupe.aVerifier && groupe.differences.every((c) => c === 'remarque')) {
            action = { type: 'R', index: 0 };
        } else if (!interactif) {
            action = { type: 'P' };
        } else {
            action = await demanderAction(groupe, i + 1, groupes.length);
            if (action.type !== 'P') bilan.arbitres++;
        }
        const r = resoudreGroupe(groupe, action, { enBase, composer });
        supprimees.push(...r.supprimees);
        ajoutees.push(...r.ajoutees);
        perdues.push(...r.perdues);
        if (r.supprimees.length || r.ajoutees.length) bilan.modifies++; else bilan.inchanges++;
    }
    return { supprimees, ajoutees, perdues, bilan };
}

/** Fiches déjà consolidées : même contenu, un seul exemplaire par domaine. */
export const consolide = (fiches) =>
    new Set(fiches.map((f) => f.domaine)).size === fiches.length
    && new Set(fiches.map(ficheVersBP)).size === 1;