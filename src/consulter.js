import { normaliserTexte, trierFichesDoublon } from './doublons.js';
import { domainesDe, REFERENTIEL } from './domaines/domaines.js';
import { regrouperParProspect } from './historique/suivi.js';
import { reunirHistoriques, versJJMMAA } from './historique/remarques.js';
import { tableau } from './historique/chronologie.js';
import { absorber } from './arbitrage.js';

/** Un prospect par groupe de fiches équivalentes, trié par nom puis prénom. Même sélection pour F-03 et F-04. */
export function selectionnerProspects(fiches, domaines = []) {
    const cibles = new Set(domaines.map(normaliserTexte));
    const prospects = [];
    for (const groupe of regrouperParProspect(fiches).values()) {
        if (cibles.size && !groupe.some((f) => domainesDe(f).some((d) => cibles.has(normaliserTexte(d))))) continue;
        prospects.push(trierFichesDoublon(groupe).reduce(absorber));
    }
    return prospects.sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
}

export const rappelFiltre = (domaines, n) =>
    `Filtre : ${domaines.length ? `domaine = ${domaines.join(', ')} (${domaines.length} sur ${REFERENTIEL.length})` : 'aucun'} — ${n} prospect(s)`;

export function lignesTableau(prospects) {
    const lignes = prospects.map((p) => {
        const derniere = reunirHistoriques([p]).entrees.filter((e) => e.date).at(-1);
        return [p.nom, p.prenom, p.entreprise, p.fonction, p.email, p.telephone1,
            domainesDe(p).join(', '), derniere ? versJJMMAA(derniere.date) : '—'].map((c) => String(c ?? ''));
    });
    return tableau(['Nom', 'Prénom', 'Entreprise', 'Fonction', 'Courriel', 'Téléphone 1', 'Domaines', 'Dernière MàJ'], lignes);
}