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


let userInput;

import { exec } from 'node:child_process';

do {

    userInput = prompt("Entrez votre choix : ");

    switch(userInput) {
        case "0":
            console.log("Vous aves choisi 0");
            break;
        case "1":
            //console.log("Vous aves choisi 1");
            exec('node otherScript.js', (error, stdout, stderr) => {
                if (error) {
                    console.error(`Execution error: ${error.message}`);
                    return;
                }
                if (stderr) {
                    console.error(`Error output: ${stderr}`);
                    return;
                }
                console.log(`Output: ${stdout}`);
                });
            break;
        case "2":
            console.log("Vous aves choisi 2");
            break;
        case "3":
            console.log("Vous aves choisi 3");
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
} while (!userInput.match(/[0-7]/));


