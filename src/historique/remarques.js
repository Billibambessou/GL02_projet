/** Entrée de remarque : « jj/mm/aa - texte » ou « jj/mm/aa : texte ». */
const RE_ENTREE = /^(\d{2})\/(\d{2})\/(\d{2}) ([:-]) (.+)$/;

/** jj/mm/aa → 'AAAA-MM-JJ' (20aa), ou null si le jour n'existe pas. */
export function dateISO(jj, mm, aa) {
    const [j, m, a] = [Number(jj), Number(mm), 2000 + Number(aa)];
    const d = new Date(Date.UTC(a, m - 1, j));
    const ok = d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === j;
    return ok ? `${a}-${mm}-${jj}` : null;
}

export const versJJMMAA = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

/**
 * Découpe une remarque sur « ; ».
 * Entrée : { date: 'AAAA-MM-JJ' | null, texte, brut }. `brut` garde le séparateur d'origine.
 * Une date impossible rend l'entrée non datée, conservée mot pour mot.
 */
export function analyserRemarque(remarque = '') {
    const entrees = [];
    const avertissements = [];
    for (const morceau of String(remarque).split(';')) {
        const brut = morceau.trim();
        if (!brut) continue;
        const m = RE_ENTREE.exec(brut);
        if (!m) { entrees.push({ date: null, texte: brut, brut }); continue; }
        const date = dateISO(m[1], m[2], m[3]);
        if (!date) {
            avertissements.push(`date de remarque impossible « ${m[1]}/${m[2]}/${m[3]} » : entrée conservée sans date`);
            entrees.push({ date: null, texte: brut, brut });
        } else {
            entrees.push({ date, texte: m[5].trim(), brut });
        }
    }
    return { entrees, avertissements };
}

// Deux entrées sont identiques si date et texte le sont (le séparateur ne compte pas).
const cleEntree = (e) => (e.date ? `${e.date}|${e.texte}` : `?|${e.brut}`);

/**
 * Historique d'un prospect : réunion des entrées de toutes ses fiches équivalentes,
 * sans doublon, par date croissante, entrées non datées en dernier.
 */
export function reunirHistoriques(fiches) {
    const vus = new Set();
    const entrees = [];
    const avertissements = new Set();
    for (const fiche of fiches) {
        const r = analyserRemarque(fiche.remarque);
        r.avertissements.forEach((a) => avertissements.add(a));
        for (const e of r.entrees) {
            const cle = cleEntree(e);
            if (!vus.has(cle)) { vus.add(cle); entrees.push(e); }
        }
    }
    const datees = entrees.filter((e) => e.date).sort((a, b) => a.date.localeCompare(b.date)); // tri stable
    const sansDate = entrees.filter((e) => !e.date);
    return { entrees: [...datees, ...sansDate], avertissements: [...avertissements] };
}

export const formaterRemarque = (entrees) => entrees.map((e) => e.brut).join('; ');

/** Chaîne `Remarque` d'une fiche fusionnée : à utiliser dans F-06 (choix R). */
export const fusionnerRemarques = (fiches) => formaterRemarque(reunirHistoriques(fiches).entrees);