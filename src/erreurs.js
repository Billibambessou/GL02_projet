/** Erreur d'usage (option ou date invalide, domaine inconnu) : code de retour 1. */
export class ErreurUsage extends Error {
    constructor(message) { super(message); this.name = 'ErreurUsage'; this.code = 1; }
}

/** Erreur de données ou de fichier (base illisible) : code de retour 2. */
export class ErreurDonnees extends Error {
    constructor(message) { super(message); this.name = 'ErreurDonnees'; this.code = 2; }
}