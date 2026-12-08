import { ErreurUsage } from '../erreurs.js';
import { calculerCleDoublon, normaliserTexte } from '../doublons.js';
import { domainesDe } from '../domaines/domaines.js';
import { dateISO, reunirHistoriques, versJJMMAA } from './remarques.js';
import { regrouperParProspect, trouverFiches } from './suivi.js';

/** --du / --au : jj/mm/aa → 'AAAA-MM-JJ', sinon erreur d'usage (code 1). */
export function lireDateCLI(texte, option) {
    const m = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(String(texte ?? '').trim());
    const iso = m && dateISO(m[1], m[2], m[3]);
    if (!iso) throw new ErreurUsage(`${option} : date « ${texte} » invalide (format jj/mm/aa attendu)`);
    return iso;
}

/**
 * Sélection : prospects cités (courriel) OU prospects des domaines cités, sinon tous.
 * @param {{prospects?: string[], domaines?: string[], du?: string|null, au?: string|null}} filtres
 *   du / au : 'AAAA-MM-JJ' (voir lireDateCLI)
 */
export function construireChronologie(fiches, { prospects = [], domaines = [], du = null, au = null } = {}) {
    if (du && au && du > au) throw new ErreurUsage('--du est postérieure à --au');

    const inconnus = prospects.filter((c) => !trouverFiches(fiches, c).length);
    const clesCitees = new Set(prospects.flatMap((c) => trouverFiches(fiches, c)).map((f) => calculerCleDoublon(f).cle));
    const domainesCites = new Set(domaines.map(normaliserTexte));
    const filtre = prospects.length > 0 || domaines.length > 0;

    const evenements = [];
    const sansDate = [];
    const avertissements = new Set();
    let ordre = 0;

    for (const [cle, groupe] of regrouperParProspect(fiches)) {
        const choisi = !filtre
            || clesCitees.has(cle)
            || groupe.some((f) => domainesDe(f).some((d) => domainesCites.has(normaliserTexte(d))));
        if (!choisi) continue;

        const { entrees, avertissements: av } = reunirHistoriques(groupe);
        av.forEach((a) => avertissements.add(a));
        const ref = groupe[0];
        const infos = {
            nom: ref.nom,
            prenom: ref.prenom,
            entreprise: ref.entreprise,
            domaine: [...new Set(groupe.flatMap(domainesDe))].join(', '),
        };
        for (const e of entrees) {
            const ev = { ...infos, date: e.date, texte: e.date ? e.texte : e.brut, ordre: ordre++ };
            if (!e.date) sansDate.push(ev);
            else if ((!du || e.date >= du) && (!au || e.date <= au)) evenements.push(ev);
        }
    }

    evenements.sort((a, b) =>
        a.date.localeCompare(b.date)
        || a.nom.localeCompare(b.nom, 'fr')
        || a.prenom.localeCompare(b.prenom, 'fr')
        || a.ordre - b.ordre);

    return { evenements, sansDate, inconnus, avertissements: [...avertissements] };
}

export function tableau(entetes, lignes) {
    const largeurs = entetes.map((h, i) => Math.max(h.length, ...lignes.map((l) => l[i].length)));
    const formater = (l) => l.map((c, i) => c.padEnd(largeurs[i])).join('  ').trimEnd();
    return [formater(entetes), ...lignes.map(formater)];
}

const nomComplet = (e) => [e.nom, e.prenom].filter(Boolean).join(' ');

export function formaterChronologie({ evenements, sansDate, inconnus, avertissements }) {
    const l = inconnus.map((c) => `Aucun prospect avec le courriel ${c}`);

    if (!evenements.length) {
        l.push('Aucun contact daté sur cette période');
    } else {
        l.push(`Chronologie : ${evenements.length} événement(s)`, '');
        l.push(...tableau(
            ['Date', 'Prospect', 'Entreprise', 'Domaine', 'Remarque'],
            evenements.map((e) => [versJJMMAA(e.date), nomComplet(e), e.entreprise, e.domaine, e.texte]),
        ));
        l.push('', `Période : ${versJJMMAA(evenements[0].date)} → ${versJJMMAA(evenements.at(-1).date)}`);
    }

    if (sansDate.length) {
        l.push('', 'Sans date exploitable :');
        sansDate.forEach((e) => l.push(`  ${nomComplet(e)} (${e.entreprise}) — ${e.texte}`));
    }
    avertissements.forEach((a) => l.push(`Avertissement : ${a}`));
    return l.join('\n');
}