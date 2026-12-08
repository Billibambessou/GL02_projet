
import { writeFile } from 'node:fs/promises';


function formatTel(tel) {
    let tempText = `+33 ${tel.slice(1,2)}`;
    let textLeft = tel.slice(2);
    for (let i = 1; i < tel.length; i+=2) {
        tempText += " ";
        tempText += textLeft.slice(0, 2);
        textLeft = textLeft.slice(2);
    }
    return tempText
}

function formatRemarque(remarque) {
    let lignes = [];
    let ligne = "";
    let octets = 0;

    for (const caractere of remarque) {
        let taille = new TextEncoder().encode(caractere).length;

        if (octets + taille > 75) {
            lignes.push(ligne);
            ligne = " " + caractere;
            octets = 1 + taille;
        } else {
            ligne += caractere;
            octets += taille;
        }
    }

    lignes.push(ligne);
    return lignes.join("\n");
}

function contactToText(contact) {
    let text = `BEGIN:VCARD\nVERSION:4.0\nFN:${contact.prenom} ${contact.nom}\nN:${contact.nom};${contact.prenom};;;\nORG:${contact.entreprise}\nTITLE:${contact.fonction}\nEMAIL:${contact.email}\nTEL;PREF=1:${formatTel(contact.telephone1)}\nTEL:${formatTel(contact.telephone2)}\nNOTE:${formatRemarque(contact.remarque)}\nEND:VCARD\n`;

    return text;
}

export async function exporter(contact) {
    try {
        const contactFormate = contactToText(contact);
        let date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
        let nomFichier = `export_${date}.vcf`;

        try{
            await writeFile(nomFichier, contactFormate, 'utf8');
        } catch(e){
            return 2;
        }

    } catch(e){
        return 1;
    }

    return 0;


}