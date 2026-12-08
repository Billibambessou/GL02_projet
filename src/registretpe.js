import pkg from '@caporal/core'; // Importe le module Caporal pour construire la CLI
const { Program } = pkg; 
const cli = new Program(); // Crée l'instance principale de l'application en ligne de commande

import { importer, formaterBilan } from './importer.js'; // Fonctions d'import de fichiers et de formatage du bilan
import { StockageTemporaire } from './stockage.js'; // Stockage tampon des contacts importés

import { associerDomaines, formaterRecapitulatif } from './domaines/associerDomaines.js'; // Rattachement aux domaines et affichage récapitulatif
import { creerQuestionneurConsole, estInteractif } from './domaines/questionnaire.js'; // Saisie interactive console et détection du mode interactif
import { resoudreDomaines } from './domaines/domaines.js'; // Validation et résolution des noms de domaines
import { executer, commandeSuivi, commandeChronologie } from './commandes.js'; // Exécuteur de commandes et handlers suivi / chronologie

import { consulter, filtrer } from './consulter.js'; // Consultation et filtrage de la base
import { detecterDoublonsImport, demanderActionDoublon } from './doublons.js'; // Détection et arbitrage interactif des doublons

import promptSync from "prompt-sync"; // Lecture synchrone des entrées utilisateur dans le terminal


const prompt = promptSync({ sigint: true }); 

const stockage = new StockageTemporaire(); // Instancie le stockage temporaire partagé par la CLI


cli
	.command('importer', 'Importer <file> en utilisant le bon parser') 
	.argument('[file]', 'Le fichier à importer') 
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false }) 
    .action(async ({ args, options }) => {
        if (options.aide === true) {
            console.log('importer <chemin du fichier> \n')
            return;
        }

        // Importe le fichier dans le stockage temporaire et récupère le bilan ainsi que le code retour
        const { rapports, code } = await importer(args.file, { stockage });
        console.log(formaterBilan(rapports));

        // Associe les contacts importés aux domaines
        const { retenus, ignores, recap } = await associerDomaines(stockage.lister(), {
            domaines: resoudreDomaines(options.domaine),
            demander: estInteractif() ? creerQuestionneurConsole(prompt) : null,
        });
        console.log(formaterRecapitulatif(recap, ignores));

        
        process.exitCode = code;
    })

    .command('exporter', "Exporter le fichier à l'index <index>") // Déclare la sous-commande exporter
	.argument('index', "L'index du fichier à exporter dans le stockage") // Index cible dans le stockage temporaire
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false }) // Option d'aide locale
    .action(async({args, options, logger}) => {
		if (options.aide === true){
            console.log('exporter <index du fichier à exporter>'); // Affiche l'aide de la commande exporter
        } else {
             do{
                args.index = prompt("Entrez l'index du contact que vous souhaitez exporter :");

                const code  = await exporter(stockage.lister()[parseInt(args.index)]);

                process.exitCode = code;


            }while(process.exitCode != 0);
        }


    })

    .command('consulter', 'Comme son nom l indique') 
    .argument('[chemin]', 'Chemin du dossier à consulter') 
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false }) 
    .option('--domaine', 'filtrer par domaine', { validator : cli.BOOLEAN, default: false }) // Active le mode filtrage interactif par domaine
    .action(async({args, options, logger}) => {
		if (options.aide === true){
            console.log('pour consulter : consulter <chemin du fichier> \n'); 
            console.log('pour filtrer : consulter <chemin du fichier> --domaine \n'); 
        } else if (options.domaine === true){
            // Lance le filtrage interactif sur le chemin donné
            const base_filtre = await filtrer(args.chemin);
            console.log("%s", JSON.stringify(base_filtre, null, 2));

        } else {
            const base = await consulter(args.chemin); // default option "../data_SujetB"
            // Affiche la base complète au format JSON
            console.log("%s", JSON.stringify(base, null, 2));
        }


    })

    .command('doublons', 'Comme son nom l indique') 
	.argument('[chemin]', 'Chemin du dossier consulter') 
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false }) 
    .action(async ({args, options, logger}) => {
		if (options.aide === true){
            console.log('doublons <chemin du fichier ou de la base de données>'); 
        } else {
            
            const baseActuelle = await consulter(args.chemin);// ../data_SujetB
            
            // aplatir l'objet { [domaine]: fiches[] } en une liste de fiches existantes
            const fichesExistantes = Object.values(baseActuelle ?? {}).flat();
            const fichesImportees = stockage.lister() ?? []; // contacts issus d'un import si applicable

            // détecte les groupes de doublons et les éventuels avertissements
            const { groupes, avertissements } = detecterDoublonsImport(
                fichesImportees,
                fichesExistantes
            );

            // informe l'utilisateur si aucun doublon n'est trouvé
            if (!groupes || groupes.length === 0) {
                console.log("Aucun doublon détecté.");
            }

            //adapter readline/promise demandé comme argument dans demanderActionDoublon en prompt-async utilisé partout dans ce code
            const rlPrompt = {
            question: async (q) => prompt(q),
            };

            // collecte les décisions d'arbitrage groupe par groupe
            const decisions = [];
            for (let i = 0; i < groupes.length; i++) {
                const action = await demanderActionDoublon( rlPrompt, groupes[i], i + 1, groupes.length);
                decisions.push({ groupe: groupes[i], action });
            }
            //résumé des décisions prises suite à l'arbitrage des doublons
            console.log(decisions);

        }
    })

    .command('suivi', 'Afficher la fiche et l\'historique d\'un prospect') 
    .argument('<courriel>', 'Courriel du prospect') // Courriel obligatoire du prospect ciblé
    .option('--base <dossier>', 'Répertoire BaseProspect', { default: '../data_SujetB' }) // Répertoire de la base
    .action(({ args, options }) => executer(() => commandeSuivi({ base: options.base, courriel: args.courriel }))) 

    .command('chronologie', 'Afficher la chronologie des contacts') 
    .option('--base <dossier>', 'Répertoire BaseProspect', { default: '../data_SujetB' }) // Répertoire de la base
    .option('--prospect <courriel>', 'Courriel d\'un prospect (répétable)') 
    .option('--domaine <nom>', 'Domaine (répétable)') 
    .option('--du <date>', 'Date de début (jj/mm/aa)') 
    .option('--au <date>', 'Date de fin (jj/mm/aa)') 
    .action(({ options }) => executer(() => commandeChronologie(options))) 
    /* A IMPLEMENTER
    .command('vue-secteurs', 'Comme son nom l indique') 
	.argument('[file]', 'Le fichier à consulter') 
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false }) // Option d'aide locale
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('vide'); // Aide de vue-secteurs
        } else {
            // Logique de vue par secteurs à compléter
        }


    })
    A IMPLEMENTER
    .command('exporter-base', 'Comme son nom l indique') // Déclare la sous-commande exporter-base
	.argument('[file]', 'Le fichier à consulter') // Argument optionnel
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false }) // Option d'aide locale
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('vide'); // Aide d'exporter-base
        } else {
            // Logique d'export de base à compléter
        }


    })*/


await cli.run(process.argv.slice(2)); // Lance Caporal avec les arguments passés au script

