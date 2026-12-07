/** Questionneur console pour F-02. `prompt` : celui de prompt-sync (déjà utilisé dans menu.js). */
export function creerQuestionneurConsole(prompt) {
    return (contact, referentiel) => {
        const nom = [contact.prenom, contact.nom].filter(Boolean).join(' ');
        console.log(`\nDomaine à choisir pour ${nom}${contact.entreprise ? ` (${contact.entreprise})` : ''}`);
        if (contact.categories?.length) console.log(`  Catégories du carnet : ${contact.categories.join(', ')}`);
        referentiel.forEach((d, i) => console.log(`  ${i + 1}. ${d}`));
        return prompt('Numéro(s) séparés par des espaces, ou « i » pour ignorer : ');
    };
}

export const estInteractif = () => Boolean(process.stdin.isTTY && process.stdout.isTTY);