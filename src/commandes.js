import { existsSync } from 'node:fs';
import { importer, formaterBilan } from './importer.js';
import { ErreurDonnees, ErreurUsage } from './erreurs.js';
import { resoudreDomaines, domainesDe } from './domaines/domaines.js';
import { associerDomaines, formaterRecapitulatif } from './domaines/associerDomaines.js';
import { creerQuestionneurConsole, estInteractif } from './domaines/questionnaire.js';
import { consulterSuivi, formaterSuivi } from './historique/suivi.js';
import { construireChronologie, formaterChronologie, lireDateCLI } from './historique/chronologie.js';
import { detecterDoublonsImport, demanderActionDoublon, normaliserTexte } from './doublons.js';
import { traiterGroupes, creerComposeur, eclater, consolide } from './arbitrage.js';
import { chargerBase, preparerEcritures, appliquerEcritures } from './base.js';
import { selectionnerProspects, lignesTableau, rappelFiltre } from './consulter.js';
import { genererVcf } from './exporter.js';
import { ecrireAtomique } from './fichiers.js';
import { prompt, confirmer } from './interaction.js';

const nomComplet = (p) => [p.prenom, p.nom].filter(Boolean).join(' ');
const rl = { question: async (q) => prompt(q) ?? '' }; // adaptateur pour demanderActionDoublon

/* ---------- F-07 / F-08 ---------- */

export async function commandeSuivi({ base, courriel }) {
    const { fiches } = await chargerBase(base);
    return { sortie: formaterSuivi(consulterSuivi(fiches, courriel)), code: 0 };
}

export async function commandeChronologie({ base, prospect, domaine, du, au }) {
    const filtres = {
        prospects: [].concat(prospect ?? []),
        domaines: resoudreDomaines(domaine),
        du: du ? lireDateCLI(du, '--du') : null,
        au: au ? lireDateCLI(au, '--au') : null,
    };
    const { fiches } = await chargerBase(base);
    return { sortie: formaterChronologie(construireChronologie(fiches, filtres)), code: 0 };
}

/* ---------- F-03 ---------- */

export async function commandeConsulter({ base, domaine }) {
    const domaines = resoudreDomaines(domaine);
    const { fiches } = await chargerBase(base);
    const prospects = selectionnerProspects(fiches, domaines);
    console.log(rappelFiltre(domaines, prospects.length));
    if (!prospects.length) return { sortie: 'Aucun prospect pour ce filtre', code: 0 };
    const [entete, ...lignes] = lignesTableau(prospects);
    for (let i = 0; i < lignes.length; i += 20) {
        console.log([entete, ...lignes.slice(i, i + 20)].join('\n'));
        if (i + 20 < lignes.length && estInteractif()
            && (prompt('— Entrée pour la suite, q pour quitter — ') ?? 'q').trim().toLowerCase() === 'q') break;
    }
    return { code: 0 };
}

/* ---------- F-04 ---------- */

export async function commandeExporter({ base, domaine, sortie, simuler }) {
    const domaines = resoudreDomaines(domaine);
    const { fiches } = await chargerBase(base);
    const prospects = selectionnerProspects(fiches, domaines);
    if (!prospects.length) return { sortie: 'Aucun prospect pour ce filtre : aucun fichier créé', code: 0 };

    const fichier = sortie ?? `export_${new Date().toISOString().slice(0, 10).replaceAll('-', '')}.vcf`;
    console.log(`Aperçu : ${prospects.length} contact(s) à exporter vers ${fichier}`);
    console.log(`  premiers : ${prospects.slice(0, 3).map(nomComplet).join(', ')}`);
    if (simuler) return { sortie: 'Simulation : aucun fichier écrit', code: 0 };
    if (!confirmer(existsSync(fichier) ? `${fichier} existe déjà : l'écraser ?` : 'Écrire le fichier ?')) {
        return { sortie: 'Opération annulée : aucun fichier écrit', code: 3 };
    }
    try { await ecrireAtomique(fichier, genererVcf(prospects)); }
    catch (e) { throw new ErreurDonnees(`Écriture impossible : ${fichier} (${e.code ?? e.message})`); }
    return { sortie: `${prospects.length} contacts exportés vers ${fichier}`, code: 0 };
}

/* ---------- écriture commune à F-01 (import) et F-06 (doublons) ---------- */

async function appliquer({ base, fiches, rapports, supprimees, ajoutees, apercu, simuler }) {
    if (!supprimees.length && !ajoutees.length) return { sortie: 'Aucun changement à écrire', code: 0 };
    const ecritures = preparerEcritures(base, fiches, rapports, supprimees, ajoutees);
    console.log('Aperçu des changements :');
    apercu.forEach((l) => console.log(`  ${l}`));
    ecritures.forEach((e) => console.log(`  fichier modifié : ${e.fichier}`));
    if (simuler) return { sortie: 'Simulation : aucun fichier écrit', code: 0 };
    if (!confirmer('Appliquer ces changements ?')) return { sortie: 'Opération annulée : aucune écriture', code: 3 };
    try { await appliquerEcritures(ecritures); }
    catch (e) { throw new ErreurDonnees(`Écriture impossible : ${e.path ?? ''} (${e.code ?? e.message})`); }
    return { sortie: ['Fait :', ...ecritures.map((e) => `  ${e.fichier} (copie : ${e.fichier}.bak)`)].join('\n'), code: 0 };
}

/* ---------- F-01 + F-02 + F-06 + F-07 : import ---------- */

export async function commandeImporter({ fichiers, base, domaine, simuler }) {
    if (!fichiers.length) throw new ErreurUsage('Indiquez au moins un fichier à importer');
    const domaines = resoudreDomaines(domaine); // avant toute question (code 1)

    const { stockage, rapports: rapportsImport, code } = await importer(fichiers);
    console.log(formaterBilan(rapportsImport));
    if (code === 2) return { code: 2 };

    const interactif = estInteractif();
    const { retenus, ignores, recap } = await associerDomaines(stockage.lister(), {
        domaines,
        demander: interactif ? creerQuestionneurConsole(prompt) : null,
    });
    console.log(formaterRecapitulatif(recap, ignores));

    const { fiches, rapports } = await chargerBase(base);
    const enBase = new Set(fiches);
    const candidats = new Set(retenus);
    const { groupes } = detecterDoublonsImport(retenus, fiches);
    const concernes = groupes.filter((g) => g.fiches.some((f) => candidats.has(f)));
    const dansGroupe = new Set(concernes.flatMap((g) => g.fiches));
    const nouveaux = retenus.filter((c) => !dansGroupe.has(c));

    const r = await traiterGroupes(concernes, {
        enBase, interactif, auto: true,
        demanderAction: (g, i, n) => demanderActionDoublon(rl, g, i, n),
        composer: creerComposeur(prompt),
    });
    const apercu = [
        `+ ${nouveaux.length} nouveau(x) prospect(s)`,
        `~ ${r.bilan.modifies} prospect(s) mis à jour (remarques ajoutées)`,
        `= ${r.bilan.inchanges} prospect(s) inchangé(s)`,
        `! ${r.bilan.arbitres} doublon(s) arbitré(s)`,
    ];
    if (r.perdues.length) apercu.push(`remarques écartées : ${r.perdues.join(' | ')}`);
    return appliquer({
        base, fiches, rapports, simuler, apercu,
        supprimees: r.supprimees,
        ajoutees: [...nouveaux.flatMap(eclater), ...r.ajoutees],
    });
}

/* ---------- F-06 : doublons de la base ---------- */

export async function commandeDoublons({ base, domaine, simuler }) {
    const domaines = resoudreDomaines(domaine).map(normaliserTexte);
    const { fiches, rapports } = await chargerBase(base);
    const tous = detecterDoublonsImport([], fiches).groupes.filter((g) => !consolide(g.fiches));
    const groupes = domaines.length
        ? tous.filter((g) => g.fiches.some((f) => domainesDe(f).some((d) => domaines.includes(normaliserTexte(d)))))
        : tous;
    if (!groupes.length) return { sortie: 'Aucun doublon détecté', code: 0 };
    if (!estInteractif()) throw new ErreurUsage('Arbitrage impossible sans terminal interactif');

    const r = await traiterGroupes(groupes, {
        enBase: new Set(fiches), interactif: true, auto: false,
        demanderAction: (g, i, n) => demanderActionDoublon(rl, g, i, n),
        composer: creerComposeur(prompt),
    });
    const apercu = [
        `${groupes.length} groupe(s) examiné(s), ${r.bilan.arbitres} résolu(s)`,
        `${r.supprimees.length} fiche(s) retirée(s), ${r.ajoutees.length} fiche(s) écrite(s)`,
    ];
    if (r.perdues.length) apercu.push(`remarques perdues : ${r.perdues.join(' | ')}`);
    return appliquer({ base, fiches, rapports, simuler, apercu, supprimees: r.supprimees, ajoutees: r.ajoutees });
}

/* ---------- affichage / codes de retour (5.1) ---------- */

export async function executer(commande, { debug = false } = {}) {
    try {
        const { sortie, code } = await commande();
        if (sortie) console.log(sortie);
        process.exitCode = code;
    } catch (e) {
        if (e instanceof ErreurUsage || e instanceof ErreurDonnees) {
            console.error(e.message);
            process.exitCode = e.code;
            return;
        }
        if (debug) throw e;
        console.error(`Erreur imprévue : ${e.message} (relancer avec --debug pour la trace)`);
        process.exitCode = 2;
    }
}