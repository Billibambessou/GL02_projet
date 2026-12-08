//npm install prompt-sync
//npm install i child-process


import promptSync from "prompt-sync";

const prompt = promptSync({ sigint: true });

import { importer, formaterBilan } from './importer.js';
import { StockageTemporaire } from './stockage.js';
<<<<<<< Updated upstream
import { exporter } from "./exporter.js";
import { consulter } from './consulter.js';
=======

import { detecterDoublonsImport, demanderActionDoublon } from './doublons.js';

import {exporter} from "./exporter.js";

import { consulter, filtrer } from './consulter.js';



>>>>>>> Stashed changes

let userInput;
let choixConsulter;
let choixBase;
let chemins;
let index;

const stockage = new StockageTemporaire();

//import { exec } from 'node:child_process';

do {
    console.log("RegistreTPE - prospects et carnets de contacts \n");
    console.log("1 Importer un carnet vCard \n");
    console.log("2 Exporter vers un smartphone \n");
    console.log("3 Consulter / filtrer \n");
    console.log("4 Arbitrer les doublons \n");
    console.log("5 Chronologie des contacts \n");
    console.log("6 Vue d'ensemble par secteur \n");
    console.log("7 Exporter au format Baseprospect \n");
    console.log("0 Quitter \n");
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
                        const base_filtre = await filtrer(choixBase);
                        break;
                    default :
                        console.log("vous n'avez pas choisi une option valable");
                }
            }while(!choixConsulter.match(/[1-2]/));
            break;
        case "4":
            const cheminBaseDoublons = prompt("Chemin de la base [./BaseProspect] : ").trim(); // ../data_SujetB
            const baseActuelle = await consulter(cheminBaseDoublons);
            
            // Aplatir l'objet { [domaine]: fiches[] } en une liste de fiches existantes
            const fichesExistantes = Object.values(baseActuelle ?? {}).flat();
            const fichesImportees = stockage.lister() ?? []; // contacts issus d'un import si applicable

            const { groupes, avertissements } = detecterDoublonsImport(
                fichesImportees,
                fichesExistantes
            );

            console.log(avertissements);//jsp pourquoi ça ne les affiche pas 

            if (!groupes || groupes.length === 0) {
                console.log("Aucun doublon détecté.");
            }

            //adapter readline/promise demandé comme argument dans demanderActionDoublon en prompt-async utilisé partout dans ce code
            const rlPrompt = {
            question: async (q) => prompt(q),
            };

            const decisions = [];
            for (let i = 0; i < groupes.length; i++) {
                const action = await demanderActionDoublon( rlPrompt, groupes[i], i + 1, groupes.length);
                decisions.push({ groupe: groupes[i], action });
            }
            //résumé des décisions prises suite à l'arbitrage des doublons
            console.log(decisions);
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


