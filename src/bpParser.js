/**
 * Lecture d'un fichier BaseProspect (F-05) : grammaire 5.3.3 puis contrôles
 * sémantiques.
 *
 *   fichier-bp      = 1*section-domaine ligne-fin
 *   section-domaine = "### Domaine : " nom *bloc-prospect
 *   bloc-prospect   = Nom Prénom Entreprise Fonction Email Téléphone1 [Téléphone2] Remarque
 *
 * lireBP(texte) → { contacts, rejets, avertissements, lectureSeule }
 *   ou { erreurFichier: motif } si le fichier ne commence pas par « ### Domaine : ».
 *
 * Une ligne hors grammaire rejette le bloc (motif + numéro de ligne) ; la
 * lecture reprend à la fiche suivante (prochaine ligne « Nom »).
 * Une anomalie sémantique donne un avertissement et la valeur est conservée telle quelle.
 */
import { normaliserTelephone } from './vcardParser.js';

const LIBELLES = ['Nom', 'Prénom', 'Entreprise', 'Fonction', 'Email', 'Téléphone1', 'Téléphone2', 'Remarque'];
const CLES = ['nom', 'prenom', 'entreprise', 'fonction', 'email', 'telephone1', 'telephone2', 'remarque'];

// separateur = *SP ":" *SP ; les littéraux ABNF sont insensibles à la casse
const RE_DOMAINE = /^### Domaine *: *(.*)$/i;
const RE_CHAMP = new RegExp(`^(${LIBELLES.join('|')}) *: *(.*)$`, 'i');
const RE_COURRIEL = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
const RE_TELEPHONE = /^\+?[0-9 .-]+$/;
const RE_DATE = /^(\d{2})\/(\d{2})\/(\d{2}) [:-] /;

// valeur = *car-texte : tout sauf les caractères de contrôle
const caractereInterdit = (s) => [...s].find((c) => c.charCodeAt(0) < 0x20 && c !== '\t' || c.charCodeAt(0) === 0x7f);

/** jj 01-31, mm 01-12, jour existant dans le mois, aa = 20aa. */
function dateExiste(jj, mm, aa) {
  const d = new Date(Date.UTC(2000 + Number(aa), Number(mm) - 1, Number(jj)));
  return d.getUTCMonth() === Number(mm) - 1 && d.getUTCDate() === Number(jj);
}

/** Champs admis après le champ d'indice `i` (Téléphone2 est facultatif). */
const attendus = (i) => (i === -1 ? [0] : i === 5 ? [6, 7] : [i + 1]);
const noms = (indices) => indices.map((i) => `« ${LIBELLES[i]} »`).join(' ou ');

export function lireBP(texte) {
  const lignes = texte.split(/\r\n|\n/);
  if (lignes.at(-1) === '') lignes.pop(); // END n'exige pas de saut de ligne

  if (!RE_DOMAINE.test((lignes[0] ?? '').normalize('NFC'))) {
    return { erreurFichier: 'fichier sans ligne « ### Domaine : » en tête' };
  }

  const contacts = [];
  const rejets = [];
  const avertissements = [];
  const avertir = (ligne, message) => avertissements.push({ ligne, message });

  let domaine = '';
  let fiche = null;      // { ligne, valeurs, dernier } : fiche en cours de lecture
  let ignorer = false;   // après une erreur : on saute jusqu'à la prochaine fiche
  let fin = null;        // numéro de la ligne END
  let apresFin = null;   // première ligne non vide après END

  const rejeter = (ligne, motif) => {
    rejets.push({ ligne, motif });
    fiche = null;
    ignorer = true;
  };
  const interrompre = (ligne) => { // fiche abandonnée avant sa fin
    if (fiche) rejeter(ligne, `fiche incomplète : ${noms(attendus(fiche.dernier))} attendu`);
    ignorer = false;
  };

  const terminer = () => {
    const { valeurs: v, lignes: l } = fiche;
    if (v.email && !RE_COURRIEL.test(v.email)) avertir(l.email, `courriel mal formé : « ${v.email} »`);
    for (const i of [5, 6]) {
      const [cle, libelle] = [CLES[i], LIBELLES[i]];
      if (!v[cle]) continue;
      const chiffres = normaliserTelephone(v[cle]).length;
      if (!RE_TELEPHONE.test(v[cle])) avertir(l[cle], `${libelle} mal formé : « ${v[cle]} » (conservé tel quel)`);
      else if (chiffres !== 10) avertir(l[cle], `${libelle} : ${chiffres} chiffres au lieu de 10 : « ${v[cle]} » (conservé tel quel)`);
    }
    for (const entree of v.remarque.split(';')) {
      const m = RE_DATE.exec(entree.trimStart());
      if (m && !dateExiste(m[1], m[2], m[3])) {
        avertir(l.remarque, `date de remarque impossible « ${m[1]}/${m[2]}/${m[3]} » : entrée conservée comme non datée`);
      }
    }
    contacts.push({
      domaine,
      nom: v.nom, prenom: v.prenom, entreprise: v.entreprise, fonction: v.fonction,
      email: v.email, telephone1: v.telephone1, telephone2: v.telephone2 ?? '', remarque: v.remarque,
      source: { ligne: fiche.ligne },
    });
    fiche = null;
  };

  lignes.forEach((brut, k) => {
    const n = k + 1;
    const t = brut.normalize('NFC'); // « é » composé ou décomposé

    if (fin !== null) { // après END : ignoré
      if (t.trim() && apresFin === null) apresFin = n;
      return;
    }

    let m = RE_DOMAINE.exec(t);
    if (m && m[1].trim()) {
      interrompre(n);
      domaine = m[1].trim();
      return;
    }
    if (/^END$/i.test(t)) {
      interrompre(n);
      fin = n;
      return;
    }

    m = RE_CHAMP.exec(t);
    const i = m ? LIBELLES.findIndex((x) => x.toLowerCase() === m[1].toLowerCase()) : -1;
    if (ignorer) {
      if (i !== 0) return;
      ignorer = false;
    }
    if (!m) return rejeter(n, t === '' ? 'ligne vide non admise par la grammaire' : 'ligne non conforme (« Champ : valeur » attendu)');

    const dernier = fiche ? fiche.dernier : -1;
    if (!attendus(dernier).includes(i)) {
      if (fiche && i === 0) interrompre(n); // nouveau Nom : la fiche en cours était incomplète
      else return rejeter(n, `${noms(attendus(dernier))} attendu, « ${LIBELLES[i]} » trouvé`);
    }
    fiche ??= { ligne: n, valeurs: {}, lignes: {}, dernier: -1 };

    const valeur = m[2].replace(/ +$/, ''); // espaces finaux ignorés
    const interdit = caractereInterdit(valeur);
    if (interdit) return rejeter(n, `${LIBELLES[i]} : caractère interdit U+${interdit.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`);
    if (i === 7 && valeur !== '' && valeur.split(';').some((e) => e.trim() === '')) {
      return rejeter(n, 'Remarque : entrée vide (« ; » en trop ?)');
    }

    fiche.valeurs[CLES[i]] = valeur;
    fiche.lignes[CLES[i]] = n;
    fiche.dernier = i;
    if (i === 7) terminer();
  });

  // END manquant ou contenu après END : fichier chargé, mais en lecture seule.
  let lectureSeule = false;
  if (fin === null) {
    interrompre(lignes.length);
    avertir(lignes.length, 'END manquant : fichier peut-être tronqué, chargé en lecture seule');
    lectureSeule = true;
  } else if (apresFin !== null) {
    avertir(apresFin, 'contenu après END ignoré : fichier chargé en lecture seule');
    lectureSeule = true;
  }

  return { contacts, rejets, avertissements, lectureSeule };
}
