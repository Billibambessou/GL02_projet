import { importer, formaterBilan } from './importer.js'; // Fonctions d'importation et de formatage de bilan
import { readdir } from 'node:fs/promises'; // Lecture asynchrone du contenu des dossiers
import { StockageTemporaire } from './stockage.js'; // Zone tampon pour les contacts importés
import promptSync from "prompt-sync"; // Lecture synchrone de la saisie utilisateur dans le terminal

// Initialise prompt-sync avec gestion de Ctrl+C (sigint)
const prompt = promptSync({ sigint: true });
//import { join } from 'node:path';

// Instance partagée du stockage temporaire et objet représentant la base chargée
const stockage = new StockageTemporaire();
let base = {};

/**
 * Charge la base de contacts depuis un dossier de domaines et retourne l'objet `base`.
 * @param {string} cheminDossier - Chemin vers le répertoire racine de la base.
 * @returns {Promise<Object>} Dictionnaire associant chaque domaine à sa liste de contacts.
 */
export async function consulter(cheminDossier){
    //try {
        // Récupère les entrées (dossiers/fichiers) du répertoire cible
        const domaines = await readdir(cheminDossier, { withFileTypes: true });
    

        for (const domaine of domaines) {
            if (domaine.isDirectory()) {
                //base[domaine.name]=[];
                const cheminDomaine = cheminDossier.concat("\\", domaine.name); // "\\" for windows and "/" for linux
                //const cheminDomaine = join(cheminDossier, domaine.name);
                // Liste les fichiers présents dans le sous-dossier du domaine
                const fichiers = await readdir(cheminDomaine, { withFileTypes: true });
                let contactsDomaine = [];
                for (const fiche of fichiers) {
                if (fiche.isFile()){
                        const cheminFichier = cheminDomaine.concat("\\", fiche.name);
                        //const cheminFichier = join(cheminDomaine, fiche.name);
                        // Importe le fichier dans le stockage temporaire puis récupère et vide le tampon
                        const { rapports } = await importer(cheminFichier, { stockage });
                        contactsDomaine=stockage.transmettre();
                
                }

                // Utilise le domaine porté par le premier contact, ou le nom du dossier en repli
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

/**
 * Affiche un menu interactif pour filtrer et afficher les contacts d'un domaine choisi.
 * @param {string} cheminDossier - Chemin vers le répertoire de la base à consulter.
 */
export async function filtrer(cheminDossier){
    // Affiche les options de domaines disponibles
    console.log("1 Boissons et fontaine à eau");
    console.log("2 Cessions et transmission");
    console.log("3 Compatibilité et gestion");
    console.log("4 Imprimante multifonction photocopieur");
    console.log("5 Permanence téléphonique");
    console.log("6 Portiques de sécurité");

    // Charge la base complète avant de filtrer
    const base = await consulter(cheminDossier); // default option "../data_SujetB"
    let userInput; 
    let regexDomaine;
    let base_filtre;

    // Redemande tant que la saisie ne correspond pas à un choix entre 1 et 6
    do {
                userInput = prompt("Entrez votre choix : ");

                switch(userInput) {
                    case "1":
                        // Filtre les entrées correspondant au domaine 1 (avec ou sans espaces/casse)
                        regexDomaine = /^(?:Boissons et fontaine à eau|BoissonsEtFontaineAEau)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));

                        break;
                    case "2":
                        // Filtre les entrées correspondant au domaine 2
                        regexDomaine = /^(?:Cession et transmission entreprise|CessionEtTransmissionEntreprise)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "3":
                        // Filtre les entrées correspondant au domaine 3
                        regexDomaine = /^(?:Comptabilit et gestion|ComptabilitEtGestion)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "4":
                        // Filtre les entrées correspondant au domaine 4
                        regexDomaine = /^(?:Imprimante Multifonction & Photocopieur|ImprimanteMultifonctionPhotocopieur)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "5":
                        // Filtre les entrées correspondant au domaine 5
                        regexDomaine = /^(?:Permanence Téléphonique|PermanenceTelephonique)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    case "6":
                        // Filtre les entrées correspondant au domaine 6
                        regexDomaine = /^(?:Portiques de sécurité|PortiquesDeSecurite)$/i;
                        base_filtre = Object.fromEntries(
                            Object.entries(base).filter(([domaine]) => regexDomaine.test(domaine))
                        );
                        console.log("%s", JSON.stringify(base_filtre, null, 2));
                        break;
                    default:
                        // Signale une saisie hors options valides
                        console.log("Vous n'avez pas choisi une des options");
                }
        } while (!userInput.match(/[1-6]/));

}



