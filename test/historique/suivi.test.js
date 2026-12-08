import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { consulterSuivi, formaterSuivi, regrouperParProspect } from '../../src/historique/suivi.js';

const fiche = (o) => ({ nom: 'Smith', prenom: 'Dan', entreprise: 'Sodexim', fonction: '', email: 'smithd@centre.fr', telephone1: '', remarque: '', domaine: 'Boissons et fontaine à eau', ...o });

describe('F-07 : suivi', () => {
    it('regroupe les fiches de même courriel sans tenir compte de la casse', () => {
        const groupes = regrouperParProspect([fiche({}), fiche({ email: ' SmithD@Centre.fr ' }), fiche({ email: 'autre@x.fr' })]);
        assert.equal(groupes.size, 2);
    });

    it('réunit les remarques de toutes les fiches du prospect', () => {
        const r = consulterSuivi([fiche({ remarque: '12/04/23 - OK' }), fiche({ remarque: '20/05/23 - Contrat' })], 'SMITHD@centre.fr');
        assert.equal(r.trouve, true);
        assert.equal(r.entrees.length, 2);
        assert.match(formaterSuivi(r), /Historique/);
    });

    it('signale « Sans suivi » pour une remarque vide', () => {
        const r = consulterSuivi([fiche({})], 'smithd@centre.fr');
        assert.equal(r.sansSuivi, true);
        assert.match(formaterSuivi(r), /Sans suivi/);
    });

    it('courriel inconnu : message et suggestion', () => {
        const r = consulterSuivi([fiche({})], 'smithd@centre.com');
        assert.equal(r.trouve, false);
        assert.match(r.message, /Aucun prospect avec ce courriel/);
        assert.match(r.message, /smithd@centre\.fr/);
    });
});