import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { associerDomaines, analyserReponse, MAX_TENTATIVES } from '../../src/domaines/associerDomaines.js';
import { REFERENTIEL } from '../../src/domaines/domaines.js';

const contact = (o = {}) => ({ nom: 'Dupont', prenom: 'Jean', entreprise: 'X', email: 'j@x.fr', domaine: '', categories: [], ...o });

describe('F-02 : analyserReponse', () => {
    it('accepte un ou plusieurs numéros', () => {
        assert.deepEqual(analyserReponse('2'), [REFERENTIEL[1]]);
        assert.deepEqual(analyserReponse('1, 3'), [REFERENTIEL[0], REFERENTIEL[2]]);
    });
    it('accepte « i » pour ignorer', () => assert.equal(analyserReponse(' I '), 'i'));
    it('refuse vide, hors liste et texte', () => {
        for (const s of ['', '0', '13', 'abc', '1 x']) assert.equal(analyserReponse(s), null);
    });
});

describe('F-02 : associerDomaines', () => {
    it('rattache automatiquement quand toutes les catégories correspondent', async () => {
        const c = contact({ categories: ['portiques de securite ', 'Sécurité électronique'] });
        const { retenus, recap } = await associerDomaines([c]);
        assert.deepEqual(retenus[0].domaines, ['Portiques de sécurité', 'Sécurité électronique']);
        assert.equal(recap.automatiques, 1);
    });

    it('demande une décision quand une catégorie ne correspond à aucun domaine', async () => {
        const { retenus, recap } = await associerDomaines([contact({ categories: ['Transport'] })], { demander: async () => '2' });
        assert.deepEqual(retenus[0].domaines, ['Portiques de sécurité']);
        assert.equal(recap.parDecision, 1);
    });

    it('demande une décision quand il n\'y a aucune catégorie', async () => {
        const { retenus } = await associerDomaines([contact()], { demander: () => '1 2' });
        assert.equal(retenus[0].domaines.length, 2);
    });

    it('applique --domaine sans poser de question', async () => {
        const demander = () => { throw new Error('ne doit pas être appelé'); };
        const { retenus } = await associerDomaines([contact()], { domaines: ['Comptabilité et gestion'], demander });
        assert.equal(retenus[0].domaine, 'Comptabilité et gestion');
    });

    it('ignore et liste les contacts ambigus en mode non interactif', async () => {
        const { retenus, ignores, recap } = await associerDomaines([contact()]);
        assert.equal(retenus.length, 0);
        assert.equal(ignores.length, 1);
        assert.equal(recap.ignores, 1);
    });

    it('abandonne après trois saisies invalides', async () => {
        let appels = 0;
        const { ignores } = await associerDomaines([contact()], { demander: () => { appels++; return 'zzz'; } });
        assert.equal(appels, MAX_TENTATIVES);
        assert.equal(ignores.length, 1);
    });

    it('« i » ignore le contact', async () => {
        const { retenus, ignores } = await associerDomaines([contact()], { demander: () => 'i' });
        assert.equal(retenus.length, 0);
        assert.equal(ignores.length, 1);
    });

    it('ne touche pas un contact déjà classé (BaseProspect)', async () => {
        const { retenus, recap } = await associerDomaines([contact({ domaine: 'Hors référentiel' })]);
        assert.deepEqual(retenus[0].domaines, ['Hors référentiel']);
        assert.equal(recap.automatiques + recap.parDecision + recap.ignores, 0);
    });
});