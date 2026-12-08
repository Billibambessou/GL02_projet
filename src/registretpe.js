import pkg from '@caporal/core';
import { executer, commandeImporter, commandeExporter, commandeConsulter, commandeDoublons, commandeSuivi, commandeChronologie } from './commandes.js';
import { menu } from './menu.js';

const { Program } = pkg;
const cli = new Program();

const commun = (cmd) => cmd
    .option('--base <dossier>', 'Répertoire BaseProspect', { default: './BaseProspect' })
    .option('--debug', "Affiche la trace des erreurs imprévues", { validator: cli.BOOLEAN, default: false });
const simuler = (cmd) => cmd
    .option('--simuler', "Va jusqu'à l'aperçu, sans rien écrire", { validator: cli.BOOLEAN, default: false });
const domaine = (cmd) => cmd.option('--domaine <nom>', 'Domaine (répétable)');

const importerCmd = cli.command('importer', 'Importer des fichiers vCard dans la base').argument('<fichiers...>', 'Fichiers .vcf');
simuler(domaine(commun(importerCmd))).action(({ args, options }) =>
    executer(() => commandeImporter({ fichiers: [].concat(args.fichiers), base: options.base, domaine: options.domaine, simuler: options.simuler }), options));

simuler(domaine(commun(cli.command('exporter', 'Exporter des prospects en vCard (smartphone)'))))
    .option('--sortie <fichier>', 'Fichier .vcf de sortie')
    .action(({ options }) =>
        executer(() => commandeExporter({ base: options.base, domaine: options.domaine, sortie: options.sortie, simuler: options.simuler }), options));

domaine(commun(cli.command('consulter', 'Consulter et filtrer les prospects')))
    .action(({ options }) => executer(() => commandeConsulter({ base: options.base, domaine: options.domaine }), options));

simuler(domaine(commun(cli.command('doublons', 'Détecter et arbitrer les doublons'))))
    .action(({ options }) =>
        executer(() => commandeDoublons({ base: options.base, domaine: options.domaine, simuler: options.simuler }), options));

commun(cli.command('suivi', "Afficher la fiche et l'historique d'un prospect").argument('<courriel>', 'Courriel du prospect'))
    .action(({ args, options }) => executer(() => commandeSuivi({ base: options.base, courriel: args.courriel }), options));

domaine(commun(cli.command('chronologie', 'Afficher la chronologie des contacts')))
    .option('--prospect <courriel>', "Courriel d'un prospect (répétable)")
    .option('--du <date>', 'Date de début (jj/mm/aa)')
    .option('--au <date>', 'Date de fin (jj/mm/aa)')
    .action(({ options }) => executer(() => commandeChronologie(options), options));

// --aide = alias français de l'aide générée par Caporal (registretpe <commande> --aide)
const argv = process.argv.slice(2).map((a) => (a === '--aide' ? '--help' : a));
if (argv.length === 0) await menu(); // sans argument : menu guidé (F-10)
else await cli.run(argv);