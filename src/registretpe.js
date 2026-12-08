import pkg from '@caporal/core';
const { Program } = pkg;
const cli = new Program();

import { importer, formaterBilan } from './importer.js';
import { StockageTemporaire } from './stockage.js';
import { consulter } from './consulter.js';
import promptSync from "prompt-sync";

const stockage = new StockageTemporaire();


cli
	.command('importer', 'Importer <file> en utilisant le bon parser')
	.argument('[file]', 'Le fichier à importer')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(async ({ args, options, logger }) => {
        if (options.aide) {
            console.log('blablabla');
            return;
        }
        const { rapports, code } = await importer(args.file, { stockage });

        console.log(formaterBilan(rapports));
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

            userInput = prompt("Entrez votre choix : ");

            switch(userInput) {
                case "1":
                    console.log("Vous aves choisi 2");
                    break;
                case "2":
                    console.log("Vous aves choisi 3");
                    break;
                case "3":
                    console.log("Vous aves choisi 4");
                    break;
                case "4":
                    console.log("Vous aves choisi 5");
                    break;
                case "5":
                    console.log("Vous aves choisi 6");
                    break;
                case "6":
                    console.log("Vous aves choisi 7");
                    break;
                default:
                    console.log("Vous n'avez pas choisi une des options");
            }
        } else {
            await consulter(args.chemin); // default option "../data_SujetB"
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

    .command('suivi', 'Comme son nom l indique')
	.argument('[file]', 'Le fichier à consulter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {
            
        }


    })

    .command('chronologie', 'Comme son nom l indique')
	.argument('[file]', 'Le fichier à consulter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {
            
        }


    })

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

