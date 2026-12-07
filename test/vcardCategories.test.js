import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { lireVcard } from '../src/vcardParser.js';

describe('vcardParser : CATEGORIES', () => {
    it('conserve les catégories du contact', () => {
        const texte = 'BEGIN:VCARD\r\nVERSION:4.0\r\nN:Dupont;Jean;;;\r\nEMAIL:j@x.fr\r\nCATEGORIES:client,Portiques de sécurité\r\nEND:VCARD\r\n';
        const { contacts } = lireVcard(texte);
        assert.deepEqual(contacts[0].categories, ['client', 'Portiques de sécurité']);
    });

    it('renvoie un tableau vide sans CATEGORIES', () => {
        const texte = 'BEGIN:VCARD\r\nVERSION:4.0\r\nN:Dupont;Jean;;;\r\nEMAIL:j@x.fr\r\nEND:VCARD\r\n';
        assert.deepEqual(lireVcard(texte).contacts[0].categories, []);
    });
});