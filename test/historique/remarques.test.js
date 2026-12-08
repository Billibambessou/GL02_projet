import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { analyserRemarque, reunirHistoriques, fusionnerRemarques, dateISO } from '../../src/historique/remarques.js';

describe('F-07 : analyserRemarque', () => {
    it('découpe sur « ; » et garde le séparateur d\'origine', () => {
        const { entrees } = analyserRemarque('12/04/23 - OK, transfert service contrat; 20/05/23 : Contrat');
        assert.equal(entrees.length, 2);
        assert.equal(entrees[0].date, '2023-04-12');
        assert.equal(entrees[0].texte, 'OK, transfert service contrat');
        assert.equal(entrees[1].brut, '20/05/23 : Contrat');
    });

    it('une entrée sans date reste telle quelle', () => {
        const { entrees } = analyserRemarque('03/01/24 : Devis envoyé - en attente; relancer');
        assert.equal(entrees[0].texte, 'Devis envoyé - en attente');
        assert.equal(entrees[1].date, null);
        assert.equal(entrees[1].texte, 'relancer');
    });

    it('une date impossible donne une entrée non datée et un avertissement', () => {
        const r = analyserRemarque('31/02/25 - Rappeler en mars');
        assert.equal(r.entrees[0].date, null);
        assert.equal(r.entrees[0].brut, '31/02/25 - Rappeler en mars');
        assert.equal(r.avertissements.length, 1);
    });

    it('une remarque vide ne donne aucune entrée', () => {
        assert.deepEqual(analyserRemarque('').entrees, []);
    });

    it('dateISO gère les années bissextiles', () => {
        assert.equal(dateISO('29', '02', '24'), '2024-02-29');
        assert.equal(dateISO('29', '02', '25'), null);
    });
});

describe('F-07 : reunirHistoriques', () => {
    const f1 = { remarque: '20/05/23 - Contrat; 12/04/23 - OK' };
    const f2 = { remarque: '12/04/23 : OK; 01/09/24 - Relance; à rappeler' };

    it('élimine les entrées identiques même avec un autre séparateur', () => {
        const { entrees } = reunirHistoriques([f1, f2]);
        assert.equal(entrees.filter((e) => e.date === '2023-04-12').length, 1);
    });

    it('trie par date croissante et place les entrées non datées en dernier', () => {
        const { entrees } = reunirHistoriques([f1, f2]);
        assert.deepEqual(entrees.map((e) => e.brut), ['12/04/23 - OK', '20/05/23 - Contrat', '01/09/24 - Relance', 'à rappeler']);
    });

    it('ne perd aucune entrée', () => {
        const { entrees } = reunirHistoriques([f1, f2]);
        assert.equal(entrees.length, 4);
    });

    it('est idempotent', () => {
        const une = fusionnerRemarques([f1, f2]);
        assert.equal(fusionnerRemarques([{ remarque: une }]), une);
        assert.equal(fusionnerRemarques([{ remarque: une }, f1, f2]), une);
    });
});