import { importer, formaterBilan } from './importer.js';
import { readdir } from 'node:fs/promises';
import { StockageTemporaire } from './stockage.js';
import promptSync from "prompt-sync";

const prompt = promptSync({ sigint: true });
//import { join } from 'node:path';

const stockage = new StockageTemporaire();
let base = {};

export async function consulter(cheminDossier){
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
                //console.log('Domaine enregistré :', domaine.name);
            }
        }
    /*} catch (err) {
        console.error('Erreur lors du chargement de la base');
    }*/
    return base;
}


export async function filtrer(cheminDossier){
    console.log("1 Boissons et fontaine à eau");
    console.log("2 Cessions et transmission");
    console.log("3 Compatibilité et gestion");
    console.log("4 Imprimante multifonction photocopieur");
    console.log("5 Permanence téléphonique");
    console.log("6 Portiques de sécurité");

    const base = await consulter(cheminDossier); // default option "../data_SujetB"
    let userInput; 
    let regexDomaine;
    let base_filtre;

    do {
                userInput = prompt("Entrez votre choix : ");

                switch(userInput) {
                    case "1":
                        regexDomaine = /^(?:Boissons et fontaine à eau|BoissonsEtFontaineAEau)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));

                        break;
                    case "2":
                        regexDomaine = /^(?:Cession et transmission entreprise|CessionEtTransmissionEntreprise)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "3":
                        regexDomaine = /^(?:Comptabilit et gestion|ComptabilitEtGestion)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "4":
                        regexDomaine = /^(?:Imprimante Multifonction & Photocopieur|ImprimanteMultifonctionPhotocopieur)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "5":
                        regexDomaine = /^(?:Permanence Téléphonique|PermanenceTelephonique)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "6":
                        regexDomaine = /^(?:Portiques de sécurité|PortiquesDeSecurite)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    default:
                        console.log("Vous n'avez pas choisi une des options");
                }
        } while (!userInput.match(/[1-6]/));

}



