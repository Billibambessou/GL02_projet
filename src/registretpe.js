import pkg from '@caporal/core';
const { Program } = pkg;
const cli = new Program();

import { importer, formaterBilan } from './src/importer.js';
import { StockageTemporaire } from './src/stockage.js';



cli
	.command('importer', 'Importer <file> en utilisant le bon parser')
	.argument('[file]', 'Le fichier à importer')
	.option('--aide', 'donne plus d info sur la commande', { validator : cli.BOOLEAN, default: false })
    .action(({args, options, logger}) => {
		if (options.aide === true){
            console.log('blablabla');
        } else {
            const stockage = new StockageTemporaire();   // optionnel, voir plus bas
            const { rapports, code } = importer(args.file, { stockage });

            console.log(formaterBilan(rapports));        // bilan prêt à afficher
            process.exitCode = code;
            
        }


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


cli.run(process.argv.slice(2));
   
