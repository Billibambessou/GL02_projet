import { writeFile, rename, copyFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Fichier temporaire puis renommage : jamais de fichier tronqué. */
export async function ecrireAtomique(chemin, texte) {
    await mkdir(dirname(chemin), { recursive: true });
    const tmp = `${chemin}.tmp`;
    await writeFile(tmp, texte, 'utf8');
    await rename(tmp, chemin);
}

/** Copie .bak (si le fichier existe) puis écriture atomique. */
export async function ecrireAvecSauvegarde(chemin, texte) {
    try { await copyFile(chemin, `${chemin}.bak`); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
    await ecrireAtomique(chemin, texte);
}