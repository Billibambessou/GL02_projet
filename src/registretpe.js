import pkg from '@caporal/core';
const { Program } = pkg;
const cli = new Program();

import { importer, formaterBilan } from './importer.js';
import { StockageTemporaire } from './stockage.js';
import promptSync from 'prompt-sync';
import { associerDomaines, formaterRecapitulatif } from './domaines/associerDomaines.js';
import { creerQuestionneurConsole, estInteractif } from './domaines/questionnaire.js';
import { resoudreDomaines } from './domaines/domaines.js';
import { executer, commandeSuivi, commandeChronologie} from './commandes.js';

const prompt = promptSync({ sigint: true });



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

        const stockage = new StockageTemporaire();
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

    .command('exporter', 'Exporter <file> en utilisant le bon parser')
	.argument('[file]', 'Le fichier à exporter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {

        }


    })

    .command('consulter', 'Comme son nom l indique')
	.argument('[file]', 'Le fichier à consulter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {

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


cli.run(process.argv.slice(2));
   
