import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { trouverDomaine, resoudreDomaines, domainesDe } from '../../src/domaines/domaines.js';
import { ErreurUsage } from '../../src/erreurs.js';

describe('domaines', () => {
    it('ignore casse, accents et espaces de bord', () => {
        assert.equal(trouverDomaine('  PORTIQUES de securite '), 'Portiques de sécurité');
    });

    it('refuse un nom qui n\'est pas exactement un domaine', () => {
        assert.equal(trouverDomaine('Transport'), null);
    });

    it('resoudreDomaines lève une ErreurUsage (code 1) avec la liste valide', () => {
        assert.throws(() => resoudreDomaines(['Inconnu']), (e) => e instanceof ErreurUsage && e.code === 1 && e.message.includes('Nettoyage de locaux'));
    });

    it('domainesDe lit domaines ou domaine', () => {
        assert.deepEqual(domainesDe({ domaines: ['A', 'B'] }), ['A', 'B']);
        assert.deepEqual(domainesDe({ domaine: 'A' }), ['A']);
        assert.deepEqual(domainesDe({ domaine: '' }), []);
    });
});