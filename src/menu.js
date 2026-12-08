//npm install prompt-sync
//npm install i child-process
console.log("RegistreTPE - prospects et carnets de contacts \n");
console.log("1 Importer un carnet vCard \n");
console.log("2 Exporter vers un smartphone \n");
console.log("3 Consulter / filtrer \n");
console.log("4 Arbitrer les doublons \n");
console.log("5 Chronologie des contacts \n");
console.log("6 Vue d'ensemble par secteur \n");
console.log("7 Exporter au format Baseprospect \n");
console.log("0 Quitter \n");


import promptSync from "prompt-sync";

const prompt = promptSync({ sigint: true });

import { importer, formaterBilan } from './importer.js';
import { StockageTemporaire } from './stockage.js';
<<<<<<< Updated upstream
import {exporter} from "./exporter.js";
=======
import { consulter } from './consulter.js';
>>>>>>> Stashed changes

let userInput;
let choixConsulter;
let choixBase;
let chemins;
let index;

const stockage = new StockageTemporaire();

//import { exec } from 'node:child_process';

do {

    userInput = prompt("Entrez votre choix : ");

    switch(userInput) {
        case "0":
            console.log("Quitter...");
            break;
        case "1":
            
            do{
                chemins = prompt("Entrez le chemin du fichier que vous souahitez importer :");
                
                const { rapports, code } = await importer(chemins, { stockage });

                console.log(formaterBilan(rapports));
                process.exitCode = code;


            }while(process.exitCode == 2);
            break;
        case "2":
            do{
                index = prompt("Entrez l'index du contact que vous souahitez exporter :");

                const code  = await exporter(stockage.lister()[parseInt(index)]);

                process.exitCode = code;


            }while(process.exitCode != 0);
            break;
        case "3":
            choixBase = prompt("Entrez le chemin de la base de données à consulter : ");
            const base = await consulter(choixBase);
            choixConsulter = prompt("Souhaitez vous 1 : consulter ou 2 : filtrer ? ");
            do {
                switch (choixConsulter){
                    case "1":
                        console.log("%s", JSON.stringify(base, null, 2));
                        break;
                    case "2": 
                        console.log("1 Boissons et fontaine à eau");
                        console.log("2 Cessions et transmission");
                        console.log("3 Compatibilité et gestion");
                        console.log("4 Imprimante multifonction photocopieur");
                        console.log("5 Permanence téléphonique");
                        console.log("6 Portiques de sécurité");

                        let choixFiltre; 
                        let regexDomaine;
                        let base_filtre;

                        do {
                            choixFiltre = prompt("Entrez votre choix : ");

                            switch(choixFiltre) {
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

                        break;
                    default : 
                        console.log("Vous n'avez pas choisi une des options valables");
                }
            }while(!choixConsulter.match(/[1-2]/));

            break;
        case "4":
            console.log("Vous aves choisi 4");
            break;
        case "5":
            console.log("Vous aves choisi 5");
            break;
        case "6":
            console.log("Vous aves choisi 6");
            break;
        case "7":
            console.log("Vous aves choisi 7");
            break;
        default:
            console.log("Vous n'avez pas choisi une des options");
    }
} while (userInput != '0');


