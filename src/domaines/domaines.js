import { normaliserTexte } from '../doublons.js';
import { ErreurUsage } from '../erreurs.js';

/** Annexe A du cahier des charges. */
export const REFERENTIEL = [
    'Nettoyage de locaux',
    'Portiques de sécurité',
    'Sécurité électronique',
    'Transport (fret et express)',
    'Travaux et aménagement',
    'Véhicules Utilitaires Légers, Transport',
    'Comptabilité et gestion',
    'Cession et transmission entreprise',
    'Permanence Téléphonique',
    'Recouvrement amiable et judiciaire',
    'Boissons et fontaine à eau',
    'Imprimante Multifonction & Photocopieur',
];

/** Nom officiel du domaine (casse, accents et espaces de bord ignorés), ou null. */
export function trouverDomaine(nom, referentiel = REFERENTIEL) {
    const cible = normaliserTexte(nom);
    return referentiel.find((d) => normaliserTexte(d) === cible) ?? null;
}

/** Domaines d'une fiche : `domaines` (F-02) ou, à défaut, `domaine` (BaseProspect). */
export function domainesDe(fiche) {
    return fiche.domaines ?? (fiche.domaine ? [fiche.domaine] : []);
}

export function listerReferentiel(referentiel = REFERENTIEL) {
    return referentiel.map((d, i) => `  ${i + 1}. ${d}`).join('\n');
}

/** Valide les noms passés à --domaine ; code 1 avec la liste valide si l'un est inconnu. */
export function resoudreDomaines(noms = [], referentiel = REFERENTIEL) {
    return [].concat(noms ?? []).map((nom) => {
        const d = trouverDomaine(nom, referentiel);
        if (!d) throw new ErreurUsage(`Domaine inconnu : « ${nom} ». Domaines valides :\n${listerReferentiel(referentiel)}`);
        return d;
    });
}