import { domainesDe } from './domaines/domaines.js';

const texte = (t = '') => String(t).replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const composant = (t = '') => texte(t).replace(/;/g, '\\;');

/** Pliage à 75 octets au plus (RFC 6350, 3.2), sans couper un caractère. */
function plier(ligne) {
    const enc = new TextEncoder();
    const lignes = [];
    let courante = '';
    let octets = 0;
    for (const c of ligne) {
        const t = enc.encode(c).length;
        if (octets + t > 75) { lignes.push(courante); courante = ` ${c}`; octets = 1 + t; }
        else { courante += c; octets += t; }
    }
    lignes.push(courante);
    return lignes.join('\r\n');
}

export function prospectVersVcard(p) {
    const domaines = domainesDe(p);
    const l = ['BEGIN:VCARD', 'VERSION:4.0',
        `FN:${texte([p.prenom, p.nom].filter(Boolean).join(' '))}`,
        `N:${composant(p.nom)};${composant(p.prenom)};;;`];
    if (p.entreprise) l.push(`ORG:${composant(p.entreprise)}`);
    if (p.fonction) l.push(`TITLE:${texte(p.fonction)}`);
    if (p.email) l.push(`EMAIL;TYPE=work:${texte(p.email)}`);
    if (p.telephone1) l.push(`TEL;TYPE=work:${texte(p.telephone1)}`);
    if (p.telephone2) l.push(`TEL;TYPE=work:${texte(p.telephone2)}`);
    if (p.remarque) l.push(`NOTE:${texte(p.remarque)}`);
    if (domaines.length) l.push(`CATEGORIES:${domaines.map(texte).join(',')}`);
    l.push('END:VCARD');
    return l.map(plier).join('\r\n') + '\r\n';
}

export const genererVcf = (prospects) => prospects.map(prospectVersVcard).join('');