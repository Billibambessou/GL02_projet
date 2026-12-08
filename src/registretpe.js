import pkg from '@caporal/core';
const { Program } = pkg;
const cli = new Program();

import { importer, formaterBilan } from './importer.js';
import { StockageTemporaire } from './stockage.js';
<<<<<<< Updated upstream
import promptSync from 'prompt-sync';
import { consulter } from './consulter.js';
import { associerDomaines, formaterRecapitulatif } from './domaines/associerDomaines.js';
import { creerQuestionneurConsole, estInteractif } from './domaines/questionnaire.js';
import { resoudreDomaines } from './domaines/domaines.js';
import { executer, commandeSuivi, commandeChronologie } from './commandes.js';
=======
import { consulter, filtrer } from './consulter.js';
import { detecterDoublonsImport, demanderActionDoublon } from './doublons.js';

import promptSync from "prompt-sync";
>>>>>>> Stashed changes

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
    .option('--domaine', 'filtrer par domaine', { validator : cli.BOOLEAN, default: false })
    .action(async({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else if (options.domaine === true){
            const base_filtre = await filtrer(args.chemin);

        } else {
            const base = await consulter(args.chemin); // default option "../data_SujetB"
            console.log("%s", JSON.stringify(base, null, 2));
        }


    })

<<<<<<< Updated upstream
    .command('doublons', 'Comme son nom l indique')
    .argument('[file]', 'Le fichier à consulter')
    .option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
        if (options.aide === true){
            console.log('blablabla');
        } else {

=======
    .command('doublons', 'Comme son nom l indique') //jsp pourquoi ça marche pas
	.argument('[chemin]', 'Chemin du dossier consulter')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(async ({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {
            
            const baseActuelle = await consulter(args.chemin);// ../data_SujetB
            
            // Aplatir l'objet { [domaine]: fiches[] } en une liste de fiches existantes
            const fichesExistantes = Object.values(baseActuelle ?? {}).flat();
            const fichesImportees = stockage.lister() ?? []; // contacts issus d'un import si applicable

            const { groupes, avertissements } = detecterDoublonsImport(
                fichesImportees,
                fichesExistantes
            );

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
>>>>>>> Stashed changes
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

