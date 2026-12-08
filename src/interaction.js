import promptSync from 'prompt-sync';
import { listerReferentiel } from './domaines/domaines.js';
import { analyserReponse } from './domaines/associerDomaines.js';

export const prompt = promptSync({ sigint: true });

/** Réponse vide = « non ». */
export const confirmer = (question) => /^(o|oui)$/i.test((prompt(`${question} [o/N] `) ?? '').trim());

/** Liste numérotée des domaines ; vide = tous. Retourne des noms officiels. */
export function choisirDomaines() {
    console.log(listerReferentiel());
    while (true) {
        const saisie = (prompt('Numéro(s) de domaine(s), vide pour tous : ') ?? '').trim();
        if (!saisie) return [];
        const r = analyserReponse(saisie);
        if (Array.isArray(r)) return r;
        console.log('Saisie invalide.');
    }
}