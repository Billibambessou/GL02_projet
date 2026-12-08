import { executer, commandeImporter, commandeExporter, commandeConsulter, commandeDoublons, commandeChronologie } from './commandes.js';
import { prompt, choisirDomaines } from './interaction.js';

const saisir = (question, defaut = '') =>
    (prompt(`${question}${defaut ? ` [${defaut}]` : ''} : `) ?? '').trim() || defaut;

export async function menu() {
    let choix;
    do {
        console.log('\nRegistreTPE — Prospects et carnets de contacts\n');
        console.log('  1  Importer un carnet vCard');
        console.log('  2  Exporter vers un smartphone');
        console.log('  3  Consulter / filtrer');
        console.log('  4  Arbitrer les doublons');
        console.log('  5  Chronologie des contacts');
        console.log('  0  Quitter\n');
        choix = saisir('Votre choix');

        if (!['0', '1', '2', '3', '4', '5'].includes(choix)) { console.log('Choix invalide.'); continue; }
        if (choix === '0') break;

        const base = saisir('Répertoire de la base', './BaseProspect');
        switch (choix) {
            case '1': {
                const fichiers = saisir('Fichier(s) vCard (séparés par des espaces)').split(/\s+/).filter(Boolean);
                await executer(() => commandeImporter({ fichiers, base, domaine: [], simuler: false }));
                break;
            }
            case '2': {
                const domaine = choisirDomaines();
                const sortie = saisir('Fichier de sortie (vide = export_<date>.vcf)') || undefined;
                await executer(() => commandeExporter({ base, domaine, sortie, simuler: false }));
                break;
            }
            case '3':
                await executer(() => commandeConsulter({ base, domaine: choisirDomaines() }));
                break;
            case '4':
                await executer(() => commandeDoublons({ base, domaine: choisirDomaines(), simuler: false }));
                break;
            case '5': {
                const prospect = saisir('Courriel du prospect (vide = tous)');
                const domaine = choisirDomaines();
                const du = saisir('Du (jj/mm/aa, vide = sans limite)');
                const au = saisir('Au (jj/mm/aa, vide = sans limite)');
                await executer(() => commandeChronologie({ base, prospect: prospect || undefined, domaine, du, au }));
                break;
            }
        }
    } while (choix !== '0');
    process.exitCode = 0;
}