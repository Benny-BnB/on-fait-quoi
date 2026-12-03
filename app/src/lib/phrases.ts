// Phrases utiles hors ligne, en écriture locale avec une prononciation à la française (simplifiée : les tons du thaï et
// certaines lettres de l'arabe ne se rendent pas à l'écrit). Écrites par l'app, pas relues par une personne qui parle la langue :
// l'écran le dit, et on peut toujours montrer l'écriture locale à la personne.

export const LANGUES_PHRASES = ['th', 'ar'] as const;
export type LanguePhrases = (typeof LANGUES_PHRASES)[number];

export const NOMS_LANGUES_PHRASES: Record<LanguePhrases, string> = { th: 'Thaï', ar: 'Arabe' };

export type Version = { local: string; prononciation: string };
export type Phrase = { id: string; fr: string; th: Version; ar: Version; note?: Partial<Record<LanguePhrases, string>> };

export const PHRASES: Phrase[] = [
  { id: 'bonjour', fr: 'Bonjour', th: { local: 'สวัสดี', prononciation: 'sa-wat-di' }, ar: { local: 'مرحبا', prononciation: 'marhaba' } },
  { id: 'merci', fr: 'Merci', th: { local: 'ขอบคุณ', prononciation: 'khop-khoun' }, ar: { local: 'شكراً', prononciation: 'choukran' } },
  {
    id: 'svp',
    fr: "S'il vous plaît",
    th: { local: 'ขอ…หน่อย', prononciation: 'kho … noï (avant ce que l\'on demande)' },
    ar: { local: 'من فضلك', prononciation: 'min fadlak' },
    note: { ar: "À une femme : « min fadlik »." },
  },
  { id: 'oui', fr: 'Oui', th: { local: 'ใช่', prononciation: 'tchaï' }, ar: { local: 'نعم', prononciation: "na'am" } },
  { id: 'non', fr: 'Non', th: { local: 'ไม่ใช่', prononciation: 'maï tchaï' }, ar: { local: 'لا', prononciation: 'la' } },
  { id: 'prix', fr: 'Combien ça coûte ?', th: { local: 'ราคาเท่าไหร่', prononciation: 'ra-kha thao-raï' }, ar: { local: 'بكم هذا؟', prononciation: 'bikam hada' } },
  { id: 'cher', fr: "C'est trop cher", th: { local: 'แพงไป', prononciation: 'phèng paï' }, ar: { local: 'غالي جداً', prononciation: 'ghali jiddan' } },
  { id: 'toilettes', fr: 'Où sont les toilettes ?', th: { local: 'ห้องน้ำอยู่ที่ไหน', prononciation: 'hong-nam you thi-naï' }, ar: { local: 'أين الحمّام؟', prononciation: 'ayna al-hammam' } },
  { id: 'addition', fr: "L'addition, s'il vous plaît", th: { local: 'เช็คบิลด้วย', prononciation: 'tchek-bin douay' }, ar: { local: 'الحساب من فضلك', prononciation: 'al-hissab min fadlak' } },
  { id: 'eau', fr: "De l'eau, s'il vous plaît", th: { local: 'ขอน้ำหน่อย', prononciation: 'kho nam noï' }, ar: { local: 'ممكن ماء من فضلك؟', prononciation: 'moumkin maa min fadlak' } },
  { id: 'pas-epice', fr: 'Pas épicé', th: { local: 'ไม่เผ็ด', prononciation: 'maï phèt' }, ar: { local: 'بدون حار', prononciation: 'bidoun har' } },
  { id: 'aide', fr: 'Aidez-moi', th: { local: 'ช่วยด้วย', prononciation: 'tchouay douay' }, ar: { local: 'ساعدني', prononciation: 'sa-idni' } },
  { id: 'comprends-pas', fr: 'Je ne comprends pas', th: { local: 'ไม่เข้าใจ', prononciation: 'maï khao-taï' }, ar: { local: 'لا أفهم', prononciation: 'la afham' } },
  { id: 'anglais', fr: 'Parlez-vous anglais ?', th: { local: 'พูดภาษาอังกฤษได้ไหม', prononciation: 'phout pha-sa ang-krit daï maï' }, ar: { local: 'هل تتكلم الإنجليزية؟', prononciation: 'hal tatakallam al-inglizia' } },
  { id: 'hotel', fr: "Emmenez-moi à l'hôtel", th: { local: 'ไปโรงแรม', prononciation: 'paï rong-raem' }, ar: { local: 'خذني إلى الفندق', prononciation: 'khoudhni ila al-founduq' } },
  { id: 'arreter', fr: 'Arrêtez-vous ici', th: { local: 'จอดที่นี่', prononciation: 'tchot thi-ni' }, ar: { local: 'قف هنا', prononciation: 'qif houna' } },
  { id: 'compteur', fr: 'Mettez le compteur (taxi)', th: { local: 'เปิดมิเตอร์', prononciation: 'peut mi-teur' }, ar: { local: 'شغّل العدّاد', prononciation: 'chaghghil al-addad' } },
];

export const NOTE_POLITESSE: Record<LanguePhrases, string> = {
  th: "Pour être poli en thaï, on ajoute « khrap » (un homme parle) ou « kha » (une femme parle) à la fin de la phrase.",
  ar: "En arabe, certaines formes changent selon que l'on s'adresse à un homme ou à une femme.",
};

export const AVERTISSEMENT_PHRASES =
  "Ces phrases ont été écrites par l'app, pas relues par une personne qui parle la langue. La prononciation est simplifiée. En cas de doute, montre simplement l'écriture locale à la personne.";
