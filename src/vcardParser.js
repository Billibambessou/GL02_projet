/**
 * Lecture d'un fichier vCard 3.0 / 4.0 (F-01) : grammaire 5.3.2 (RFC 6350,
 * paramètres décodés selon RFC 6868) puis correspondance 5.3.4.
 *
 * lireVcard(texte) → { contacts, rejets, avertissements, cartesLues, reconnues,
 *   reconnuesAvecAvertissement, rejetees, proprietesIgnorees }
 *   ou { erreurFichier: motif } si le fichier entier est rejeté (VERSION).
 */

class ErreurGrammaire extends Error {
  constructor(motif, ligne) { super(motif); this.ligne = ligne; }
}

/* ---------- Classes de caractères de la grammaire (tout code > 0x7F = NON-ASCII) ---------- */

const wsp = (c) => c === 0x20 || c === 0x09;
const dans = (c, a, b) => c >= a && c <= b;
const carParam = (c) => wsp(c) || c === 0x21 || dans(c, 0x23, 0x2b) || dans(c, 0x2d, 0x39) || dans(c, 0x3c, 0x7e) || c > 0x7f;
const carParamQuote = (c) => wsp(c) || c === 0x21 || dans(c, 0x23, 0x7e) || c > 0x7f;
const carTexte = (c) => wsp(c) || c > 0x7f || dans(c, 0x21, 0x2b) || dans(c, 0x2d, 0x5b) || dans(c, 0x5d, 0x7e);
const carComposant = (c) => wsp(c) || c > 0x7f || dans(c, 0x21, 0x2b) || dans(c, 0x2d, 0x3a) || dans(c, 0x3c, 0x5b) || dans(c, 0x5d, 0x7e);
const carAutre = (c) => wsp(c) || dans(c, 0x21, 0x7e) || c > 0x7f;

const decrire = (s, i) => `U+${s.codePointAt(i).toString(16).toUpperCase().padStart(4, '0')}`;

/* ---------- 1. Dépliage et découpage en cartes ---------- */

/** Supprime tout saut de ligne suivi d'un espace ou d'une tabulation. LF seul toléré. */
function deplier(texte) {
  const physiques = texte.split(/\r\n|\n/);
  if (physiques.at(-1) === '') physiques.pop();
  const logiques = [];
  physiques.forEach((p, i) => {
    if ((p[0] === ' ' || p[0] === '\t') && logiques.length) logiques.at(-1).texte += p.slice(1);
    else logiques.push({ texte: p, ligne: i + 1 });
  });
  return logiques;
}

/** Cartes BEGIN:VCARD … END:VCARD ; une carte non terminée est marquée `incomplete`. */
function decouperCartes(lignes) {
  const cartes = [];
  const horsCarte = [];
  let courante = null;
  for (const l of lignes) {
    const maj = l.texte.toUpperCase();
    if (maj === 'BEGIN:VCARD') {
      if (courante) { courante.incomplete = `END:VCARD absent (nouvelle carte ligne ${l.ligne})`; cartes.push(courante); }
      courante = { numero: cartes.length + 1, debut: l.ligne, lignes: [l], incomplete: null };
    } else if (maj === 'END:VCARD' && courante) {
      courante.lignes.push(l);
      cartes.push(courante);
      courante = null;
    } else if (courante) {
      courante.lignes.push(l);
    } else if (l.texte !== '') {
      horsCarte.push({ ligne: l.ligne, message: 'ligne hors carte ignorée' });
    }
  }
  if (courante) { courante.incomplete = 'END:VCARD absent avant la fin du fichier'; cartes.push(courante); }
  return { cartes, horsCarte };
}

/* ---------- 2. Analyse d'une ligne de propriété ---------- */

/** RFC 6868 : ^n → saut de ligne, ^^ → ^, ^' → " ; tout autre ^x reste tel quel. */
const decoderCaret = (v) => v.replace(/\^([nN^'])/g, (_, c) => (c === '^' ? '^' : c === "'" ? '"' : '\n'));

/** Découpe sur un séparateur non échappé. */
function decouper(v, sep) {
  const parts = [''];
  for (let i = 0; i < v.length; i++) {
    if (v[i] === '\\' && i + 1 < v.length) parts[parts.length - 1] += v[i] + v[++i];
    else if (v[i] === sep) parts.push('');
    else parts[parts.length - 1] += v[i];
  }
  return parts;
}

/** Vérifie une valeur (règle texte ou composant) et décode ses échappements. */
function decoderValeur(v, { nom, ligne, composant = false, virguleLibre = false }) {
  const admis = composant ? carComposant : carTexte;
  let sortie = '';
  for (let i = 0; i < v.length; i++) {
    const ch = v[i];
    if (ch === '\\') {
      const s = v[++i];
      if (s === '\\' || s === ',' || s === ';') sortie += s;
      else if (s === 'n' || s === 'N') sortie += '\n';
      else throw new ErreurGrammaire(`${nom} : séquence d'échappement « \\${s ?? ''} » non admise`, ligne);
    } else if (ch === ',' && !virguleLibre) {
      throw new ErreurGrammaire(`${nom} : virgule non échappée`, ligne);
    } else if (ch === ',' || admis(v.charCodeAt(i))) {
      sortie += ch;
    } else {
      throw new ErreurGrammaire(`${nom} : caractère interdit ${decrire(v, i)}`, ligne);
    }
  }
  return sortie;
}

const RE_NOM = /[A-Za-z0-9-]+/y;
const RE_HORODATAGE = /^(\d{4})-?(\d{2})-?(\d{2})(?:T\d{2}:?\d{2}(?::?\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;
const VIRGULE_TOLEREE = new Set(['NOTE', 'FN', 'TITLE', 'ORG']); // précision (2)

/** [groupe "."] nom *(";" parametre) ":" valeur → { nom, parametres, valeur, ignoree, ligne }. */
function analyserPropriete(texte, ligne) {
  let i = 0;
  const erreur = (motif) => new ErreurGrammaire(motif, ligne);
  const lireNom = () => {
    RE_NOM.lastIndex = i;
    const m = RE_NOM.exec(texte);
    if (m) i += m[0].length;
    return m?.[0] ?? null;
  };

  let nom = lireNom();
  if (nom === null) throw erreur(texte === '' ? 'ligne vide dans la carte' : 'nom de propriété attendu');
  if (texte[i] === '.') { // groupe
    i++;
    nom = lireNom();
    if (nom === null) throw erreur('nom de propriété attendu après le groupe');
  }
  nom = nom.toUpperCase();

  const lireValeurParam = () => {
    let v = '';
    if (texte[i] === '"') {
      for (i++; i < texte.length && texte[i] !== '"'; i++) {
        if (!carParamQuote(texte.charCodeAt(i))) throw erreur(`${nom} : caractère interdit ${decrire(texte, i)} dans un paramètre`);
        v += texte[i];
      }
      if (texte[i++] !== '"') throw erreur(`${nom} : guillemet fermant manquant`);
    } else {
      while (i < texte.length && carParam(texte.charCodeAt(i))) v += texte[i++];
    }
    return decoderCaret(v);
  };

  const parametres = [];
  while (texte[i] === ';') {
    i++;
    const p = lireNom();
    if (p === null) throw erreur(`${nom} : nom de paramètre attendu`);
    if (texte[i] !== '=') { parametres.push({ nom: 'TYPE', valeurs: [p.toUpperCase()] }); continue; } // 3.0 : TEL;WORK
    i++;
    const valeurs = [lireValeurParam()];
    while (texte[i] === ',') { i++; valeurs.push(lireValeurParam()); }
    parametres.push({ nom: p.toUpperCase(), valeurs });
  }
  if (texte[i] !== ':') throw erreur(i >= texte.length ? `${nom} : « : » manquant` : `${nom} : caractère inattendu avant « : »`);

  const brut = texte.slice(i + 1);
  const o = { nom, ligne };
  const base = { nom, parametres, ligne, ignoree: false };
  switch (nom) {
    case 'FN': case 'TITLE': case 'EMAIL': case 'TEL': case 'NOTE':
      return { ...base, valeur: decoderValeur(brut, { ...o, virguleLibre: VIRGULE_TOLEREE.has(nom) }) };
    case 'N': {
      const parts = decouper(brut, ';');
      if (parts.length !== 5) throw erreur(`N : 5 composants attendus, ${parts.length} trouvé(s)`);
      const [famille, prenom] = parts.map((p) => decoderValeur(p, { ...o, composant: true }));
      return { ...base, valeur: { famille, prenom } };
    }
    case 'ORG':
      return { ...base, valeur: decouper(brut, ';').map((p) => decoderValeur(p, { ...o, composant: true, virguleLibre: true })) };
    case 'CATEGORIES':
      decouper(brut, ',').forEach((p) => decoderValeur(p, o)); // vérification seule
      return { ...base, valeur: brut };
    case 'REV': {
      const m = RE_HORODATAGE.exec(brut);
      if (!m) throw erreur(`REV : horodatage « ${brut} » non conforme`);
      return { ...base, valeur: `${m[1]}-${m[2]}-${m[3]}` };
    }
    default: // ligne-autre : propriété non décrite, ignorée et comptée
      for (let k = 0; k < brut.length; k++) {
        if (!carAutre(brut.charCodeAt(k))) throw erreur(`${nom} : caractère interdit ${decrire(brut, k)}`);
      }
      return { ...base, valeur: brut, ignoree: true };
  }
}

/** Contrôle la structure d'une carte et analyse ses propriétés. */
function analyserCarte(carte) {
  if (carte.incomplete) throw new ErreurGrammaire(carte.incomplete, carte.debut);
  if (carte.lignes.length < 4) throw new ErreurGrammaire('carte vide : VERSION et au moins une propriété attendues', carte.debut);
  if (!/^VERSION:(4\.0|3\.0)$/i.test(carte.lignes[1].texte)) {
    throw new ErreurGrammaire('« VERSION:4.0 » ou « VERSION:3.0 » attendu juste après BEGIN:VCARD', carte.lignes[1].ligne);
  }
  return carte.lignes.slice(2, -1).map((l) => analyserPropriete(l.texte, l.ligne));
}

/* ---------- 3. Correspondance 5.3.4 : propriétés → contact ---------- */

export const normaliserCourriel = (v) => v.trim().toLowerCase();

/** Préfixe tel: retiré, séparateurs supprimés, +33 converti en 0. */
export function normaliserTelephone(v) {
  const s = v.trim().replace(/^tel:/i, '');
  const chiffres = s.replace(/\D/g, '');
  return s.startsWith('+') && /^33\d{9}$/.test(chiffres) ? '0' + chiffres.slice(2) : chiffres;
}

const aujourdhui = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const jjmmaa = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
const RE_DATEE = /^\s*\d{2}\/\d{2}\/\d{2} [:-] /;

const param = (p, nom) => p.parametres.filter((x) => x.nom === nom).flatMap((x) => x.valeurs).map((v) => v.trim().toLowerCase());
const estPref = (p) => param(p, 'PREF').length > 0 || param(p, 'TYPE').includes('pref');
const estWork = (p) => param(p, 'TYPE').includes('work');
const prioriser = (props, critere) => [...props].sort((a, b) => Number(critere(b)) - Number(critere(a)));

/** @returns {{contact?: object, motif?: string, avertissements: object[]}} */
function versContact(proprietes, carte, dateImport) {
  const avertissements = [];
  const par = (nom) => proprietes.filter((p) => p.nom === nom);

  // Nom / Prénom : N, à défaut FN (tout le FN devient le nom, prénom vide, avertissement).
  const [n] = par('N');
  const [fn] = par('FN');
  let nom = n?.valeur.famille.trim() ?? '';
  const prenom = n?.valeur.prenom.trim() ?? '';
  if (!nom && !prenom && fn?.valeur.trim()) {
    nom = fn.valeur.trim();
    avertissements.push({ ligne: fn.ligne, message: 'pas de N exploitable : FN pris comme nom, prénom vide' });
  }
  if (!nom && !prenom) return { motif: 'carte sans nom (N et FN absents ou vides)', avertissements };

  // Courriel : le premier, priorité à PREF. Téléphones : les deux premiers, priorité à TYPE=work.
  const courriels = prioriser(par('EMAIL'), estPref).map((p) => ({ p, v: normaliserCourriel(p.valeur) })).filter((x) => x.v);
  const tels = prioriser(par('TEL'), estWork).map((p) => ({ p, v: normaliserTelephone(p.valeur) })).filter((x) => x.v);
  if (!courriels.length && !tels.length) return { motif: 'carte sans courriel ni téléphone', avertissements };
  for (const { p, v } of courriels.slice(1)) avertissements.push({ ligne: p.ligne, message: `courriel supplémentaire non retenu : ${v}` });
  for (const { p, v } of tels.slice(2)) avertissements.push({ ligne: p.ligne, message: `téléphone supplémentaire non retenu : ${v}` });

  // Remarques : chaque NOTE sans date en tête reçoit la date de REV, à défaut celle du jour.
  const rev = par('REV')[0]?.valeur;
  const datee = jjmmaa(rev ?? dateImport);
  const remarque = par('NOTE')
    .map((p) => p.valeur.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
    .map((r) => (RE_DATEE.test(r) ? r : `${datee} - ${r}`))
    .join('; ');

  const categories = par('CATEGORIES')
      .flatMap((p) => decouper(p.valeur, ','))
      .map((c) => c.replace(/\\(.)/g, '$1').trim())
      .filter(Boolean);
  return {
    avertissements,
    contact: {
      domaine: '', // à renseigner plus tard (F-02) : le vCard ne fournit pas le domaine
      nom, prenom,
      entreprise: par('ORG')[0]?.valeur[0]?.trim() ?? '', // unités suivantes ignorées
      fonction: par('TITLE')[0]?.valeur.trim() ?? '',
      email: courriels[0]?.v ?? '',
      telephone1: tels[0]?.v ?? '',
      telephone2: tels[1]?.v ?? '',
      remarque, categories,
      source: { carte: carte.numero, ligne: carte.debut, version: carte.lignes[1].texte.slice(8), miseAJour: rev ?? null },
    },
  };
}

/* ---------- Point d'entrée ---------- */

export function lireVcard(texte, { dateImport = aujourdhui() } = {}) {
  const { cartes, horsCarte } = decouperCartes(deplier(texte));
  if (!cartes.length) return { erreurFichier: 'aucune carte BEGIN:VCARD trouvée' };

  // VERSION absente ou autre que 3.0 / 4.0 : fichier entier rejeté.
  for (const c of cartes) {
    const m = c.lignes.map((l) => /^VERSION(?:;[^:]*)?:(.*)$/i.exec(l.texte)).find(Boolean);
    if (!m) return { erreurFichier: `VERSION absente (carte ${c.numero}, ligne ${c.debut})` };
    if (!['4.0', '3.0'].includes(m[1].trim())) {
      return { erreurFichier: `VERSION ${m[1]} non prise en charge, 3.0 ou 4.0 attendue (carte ${c.numero})` };
    }
  }

  const r = {
    contacts: [], rejets: [], proprietesIgnorees: 0,
    avertissements: horsCarte.map((h) => ({ carte: null, ...h })),
    cartesLues: cartes.length, reconnues: 0, reconnuesAvecAvertissement: 0, rejetees: 0,
  };
  for (const carte of cartes) {
    let res;
    try {
      const proprietes = analyserCarte(carte);
      r.proprietesIgnorees += proprietes.filter((p) => p.ignoree).length;
      res = versContact(proprietes, carte, dateImport);
      if (res.motif) res.ligne = carte.debut;
    } catch (e) {
      if (!(e instanceof ErreurGrammaire)) throw e;
      res = { motif: e.message, ligne: e.ligne, avertissements: [] };
    }

    if (res.motif) {
      r.rejetees++;
      r.rejets.push({ carte: carte.numero, ligne: res.ligne, motif: res.motif });
    } else {
      if (res.avertissements.length) r.reconnuesAvecAvertissement++; else r.reconnues++;
      r.avertissements.push(...res.avertissements.map((a) => ({ carte: carte.numero, ...a })));
      r.contacts.push(res.contact);
    }
  }
  return r;
}
