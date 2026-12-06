/**
 * Point d'entrée : lit les fichiers donnés, reconnaît leur format (vCard ou
 * BaseProspect), appelle le bon parseur et dépose les contacts lus dans le
 * stockage temporaire. Rien n'est écrit dans la base.
 */
import { readFile } from 'node:fs/promises';
import { lireVcard } from './vcardParser.js';
import { lireBP } from './bpParser.js';
import { StockageTemporaire } from './stockage.js';

const PARSEURS = { vcard: lireVcard, bp: lireBP };

/** Le format se reconnaît à la première ligne du fichier, pas à son extension. */
function detecterFormat(texte) {
  const debut = texte.trimStart();
  if (/^BEGIN:VCARD/i.test(debut)) return 'vcard';
  if (/^### Domaine/i.test(debut)) return 'bp';
  return null;
}

async function importerFichier(fichier, stockage, options) {
  let octets;
  try {
    octets = await readFile(fichier);
  } catch (e) {
    return { fichier, lu: false, motif: e.code === 'ENOENT' ? 'fichier introuvable' : `fichier illisible (${e.code ?? e.message})` };
  }

  let texte;
  try {
    texte = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(octets).replace(/^﻿/, '');
  } catch {
    return { fichier, lu: false, motif: 'encodage invalide (UTF-8 attendu)' };
  }

  const format = detecterFormat(texte);
  if (!format) return { fichier, lu: false, motif: 'format non reconnu (vCard ou BaseProspect attendu)' };

  const resultat = PARSEURS[format](texte, options);
  if (resultat.erreurFichier) return { fichier, format, lu: false, motif: resultat.erreurFichier };

  for (const c of resultat.contacts) stockage.ajouter({ ...c, source: { format, fichier, ...c.source } });
  return { fichier, format, lu: true, ...resultat, contacts: resultat.contacts.length };
}

/**
 * @param {string | string[]} chemins un ou plusieurs fichiers
 * @param {{stockage?: StockageTemporaire, dateImport?: string}} options dateImport : AAAA-MM-JJ (tests)
 * @returns {Promise<{stockage, rapports: object[], code: number}>}
 *   rapports : un par fichier ({ fichier, format, lu, motif | contacts, rejets, avertissements, … })
 *   code : 0, ou 2 si aucun fichier n'est lisible
 */
export async function importer(chemins, { stockage = new StockageTemporaire(), dateImport } = {}) {
  const rapports = [];
  for (const fichier of [chemins].flat()) rapports.push(await importerFichier(fichier, stockage, { dateImport }));
  return { stockage, rapports, code: rapports.some((r) => r.lu) ? 0 : 2 };
}

/** Bilan lisible : un bloc par fichier, avec rejets et avertissements. */
export function formaterBilan(rapports) {
  const l = [];
  for (const r of rapports) {
    if (!r.lu) { l.push(`${r.fichier} : fichier rejeté — ${r.motif}`, ''); continue; }
    l.push(`${r.fichier} (${r.format === 'vcard' ? 'vCard' : 'BaseProspect'}) : ${r.contacts} contact(s) lu(s)`);
    if (r.format === 'vcard') {
      l.push(`  cartes lues ${r.cartesLues} · reconnues ${r.reconnues} · avec avertissement ${r.reconnuesAvecAvertissement}`
        + ` · rejetées ${r.rejetees} · propriétés ignorées ${r.proprietesIgnorees}`);
    } else if (r.lectureSeule) {
      l.push('  lecture seule (END manquant ou contenu après END)');
    }
    for (const x of r.rejets) l.push(`  rejet — ${x.carte ? `carte ${x.carte}, ` : ''}ligne ${x.ligne} : ${x.motif}`);
    for (const x of r.avertissements) l.push(`  avertissement — ${x.carte ? `carte ${x.carte}, ` : ''}ligne ${x.ligne} : ${x.message}`);
    l.push('');
  }
  return l.join('\n').trimEnd();
}
