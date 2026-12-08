import pkg from '@caporal/core';
const { Program } = pkg;
const cli = new Program();

import { importer, formaterBilan } from './importer.js';
import { StockageTemporaire } from './stockage.js';
import promptSync from 'prompt-sync';
import { consulter } from './consulter.js';
import { associerDomaines, formaterRecapitulatif } from './domaines/associerDomaines.js';
import { creerQuestionneurConsole, estInteractif } from './domaines/questionnaire.js';
import { resoudreDomaines } from './domaines/domaines.js';
import { executer, commandeSuivi, commandeChronologie } from './commandes.js';

const prompt = promptSync({ sigint: true });

const stockage = new StockageTemporaire();


cli
	.command('importer', 'Importer <file> en utilisant le bon parser')
	.argument('[file]', 'Le fichier à importer')
    .option('--domaine <nom>', 'Domaine à appliquer aux contacts sans domaine')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(async ({ args, options }) => {
        if (options.aide === true) {
            console.log('blablabla');
            return;
        }

        const { rapports, code } = await importer(args.file, { stockage });
        console.log(formaterBilan(rapports));

        const { retenus, ignores, recap } = await associerDomaines(stockage.lister(), {
            domaines: resoudreDomaines(options.domaine),
            demander: estInteractif() ? creerQuestionneurConsole(prompt) : null,
        });
        console.log(formaterRecapitulatif(recap, ignores));

        // 'retenus' partira vers F-06 (doublons) puis l'écriture dans la base
        process.exitCode = code;
    })

    .command('exporter', "Exporter le fichier à l'index <index>")
	.argument('index', "L'index du fichier à exporter dans le stockage")
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {

        }


    })

    .command('consulter', 'Comme son nom l indique')
    .argument('[chemin]', 'Chemin du dossier à consulter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .option('--domaine [nomDomaine]', 'filtrer par domaine', { validator : cli.BOOLEAN, default: false })
    .action(async({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else if (options.domaine === true){
            console.log("1 Boissons et fontaine à eau");
            console.log("2 Cessions et transmission");
            console.log("3 Compatibilité et gestion");
            console.log("4 Imprimante multifonction photocopieur");
            console.log("5 Permanence téléphonique");
            console.log("6 Portiques de sécurité");

            const base = await consulter(args.chemin); // default option "../data_SujetB"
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

        } else {
            const base = await consulter(args.chemin); // default option "../data_SujetB"
            console.log("%s", JSON.stringify(base, null, 2));
        }


    })

    .command('doublons', 'Comme son nom l indique')
    .argument('[file]', 'Le fichier à consulter')
    .option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
        if (options.aide === true){
            console.log('blablabla');
        } else {

        }
    })

    .command('suivi', 'Afficher la fiche et l\'historique d\'un prospect')
    .argument('<courriel>', 'Courriel du prospect')
    .option('--base <dossier>', 'Répertoire BaseProspect', { default: './BaseProspect' })
    .action(({ args, options }) => executer(() => commandeSuivi({ base: options.base, courriel: args.courriel })))

    .command('chronologie', 'Afficher la chronologie des contacts')
    .option('--base <dossier>', 'Répertoire BaseProspect', { default: './BaseProspect' })
    .option('--prospect <courriel>', 'Courriel d\'un prospect (répétable)')
    .option('--domaine <nom>', 'Domaine (répétable)')
    .option('--du <date>', 'Date de début (jj/mm/aa)')
    .option('--au <date>', 'Date de fin (jj/mm/aa)')
    .action(({ options }) => executer(() => commandeChronologie(options)))

    .command('vue-secteurs', 'Comme son nom l indique')
	.argument('[file]', 'Le fichier à consulter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {

        }


    })

    .command('exporter-base', 'Comme son nom l indique')
	.argument('[file]', 'Le fichier à consulter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {

        }


    })


await cli.run(process.argv.slice(2));

