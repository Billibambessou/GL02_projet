/**
 * Stockage temporaire (en mémoire) des contacts lus, quel que soit le format
 * d'origine. Chaque contact suit la grammaire BaseProspect :
 *   { domaine, nom, prenom, entreprise, fonction, email, telephone1, telephone2, remarque, source }
 * Rien n'est persisté : le contenu disparaît avec le programme.
 */
export class StockageTemporaire {
  #contacts = [];

  ajouter(contact) {
    this.#contacts.push(Object.freeze(structuredClone(contact)));
  }

  get contacts() {return Object.values(this.#contacts)}

  lister() { return [...this.#contacts]; }

  get taille() { return this.#contacts.length; }

  /** Rend tout le contenu et vide le stockage. */
  transmettre() { return this.#contacts.splice(0); }
}
