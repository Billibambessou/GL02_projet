import { importer, formaterBilan } from './importer.js';
import { readdir } from 'node:fs/promises';
import { StockageTemporaire } from './stockage.js';
//import { join } from 'node:path';

const stockage = new StockageTemporaire();
let base = {};

async function consulter(cheminDossier){
    //try {
        const domaines = await readdir(cheminDossier, { withFileTypes: true });
    

        for (const domaine of domaines) {
            if (domaine.isDirectory()) {
                //base[domaine.name]=[];
                const cheminDomaine = cheminDossier.concat("\\", domaine.name); // "\\" for windows and "/" for linux
                //const cheminDomaine = join(cheminDossier, domaine.name);
                const fichiers = await readdir(cheminDomaine, { withFileTypes: true });
                let contactsDomaine = [];
                for (const fiche of fichiers) {
                if (fiche.isFile()){
                        const cheminFichier = cheminDomaine.concat("\\", fiche.name);
                        //const cheminFichier = join(cheminDomaine, fiche.name);
                        const { rapports } = await importer(cheminFichier, { stockage });
                        contactsDomaine=stockage.transmettre();
                
                }

                const cleDomaine = contactsDomaine[0]?.["domaine"]??domaine.name;
                base[cleDomaine] = contactsDomaine;
                }
                console.log('Domaine enregistré :', domaine.name);
            }
        }
    /*} catch (err) {
        console.error('Erreur lors du chargement de la base');
    }*/
    console.log("%s", JSON.stringify(base, null, 2));
    return base;
}

/*
async function filtrer(cheminDossier){

}
*/


