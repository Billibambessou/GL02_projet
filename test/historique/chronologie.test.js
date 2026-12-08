import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { construireChronologie, formaterChronologie, lireDateCLI } from '../../src/historique/chronologie.js';
import { ErreurUsage } from '../../src/erreurs.js';

const parc = (remarque) => ({ nom: 'Parc', prenom: 'Marie', entreprise: 'OpenClose', email: 'marie.parc@direct.com.uk', domaine: 'Portiques de sécurité', remarque });
const fiches = [
    parc('10/09/25 - Prise de contact septembre 2025'),
    parc('01/09/24 - Prise de contact septembre 2024'),
    parc('08/09/23 - Prise de contact septembre 2023'),
    { nom: 'Smith', prenom: 'Dan', entreprise: 'Sodexim', email: 'smithd@centre.fr', domaine: 'Boissons et fontaine à eau', remarque: '01/09/24 - OK; relancer' },
];

describe('F-08 : construireChronologie', () => {
    it('trie les événements d\'un prospect par date croissante', () => {
        const r = construireChronologie(fiches, { prospects: ['marie.parc@direct.com.uk'] });
        assert.deepEqual(r.evenements.map((e) => e.date), ['2023-09-08', '2024-09-01', '2025-09-10']);
    });

    it('chaque entrée datée apparaît une seule fois', () => {
        const doublons = [parc('01/09/24 - X'), parc('01/09/24 : X')];
        assert.equal(construireChronologie(doublons).evenements.length, 1);
    });

    it('à date égale, trie par nom puis prénom', () => {
        const r = construireChronologie(fiches);
        const memeJour = r.evenements.filter((e) => e.date === '2024-09-01').map((e) => e.nom);
        assert.deepEqual(memeJour, ['Parc', 'Smith']);
    });

    it('filtre sur la période (bornes incluses)', () => {
        const r = construireChronologie(fiches, { prospects: ['marie.parc@direct.com.uk'], du: '2024-09-01', au: '2025-09-10' });
        assert.equal(r.evenements.length, 2);
    });

    it('filtre par domaine (casse et accents ignorés)', () => {
        const r = construireChronologie(fiches, { domaines: ['portiques de securite'] });
        assert.ok(r.evenements.every((e) => e.nom === 'Parc'));
    });

    it('place les entrées non datées dans « Sans date exploitable »', () => {
        const r = construireChronologie(fiches, { prospects: ['smithd@centre.fr'] });
        assert.equal(r.evenements.length, 1);
        assert.equal(r.sansDate.length, 1);
        assert.match(formaterChronologie(r), /Sans date exploitable/);
    });

    it('un courriel inconnu est signalé sans bloquer les autres', () => {
        const r = construireChronologie(fiches, { prospects: ['inconnu@x.fr', 'smithd@centre.fr'] });
        assert.deepEqual(r.inconnus, ['inconnu@x.fr']);
        assert.equal(r.evenements.length, 1);
    });

    it('--du postérieure à --au : erreur d\'usage', () => {
        assert.throws(() => construireChronologie(fiches, { du: '2025-01-01', au: '2024-01-01' }), ErreurUsage);
    });

    it('aucune entrée dans la période : message dédié', () => {
        const r = construireChronologie(fiches, { du: '2030-01-01' });
        assert.match(formaterChronologie(r), /Aucun contact daté sur cette période/);
    });
});

describe('F-08 : lireDateCLI', () => {
    it('convertit jj/mm/aa', () => assert.equal(lireDateCLI('08/09/23', '--du'), '2023-09-08'));
    it('refuse un format ou une date impossible', () => {
        assert.throws(() => lireDateCLI('2023-09-08', '--du'), ErreurUsage);
        assert.throws(() => lireDateCLI('31/02/25', '--au'), ErreurUsage);
    });
});