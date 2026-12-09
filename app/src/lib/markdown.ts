// Une mise en forme minimale pour les réponses de Claude : paragraphes, listes à puces ou numérotées, gras, italique, code et liens.
// Rien n'est jamais injecté comme du HTML : on produit une petite structure que l'écran dessine, et seuls les liens https s'ouvrent.

export type Noeud =
  | { t: 'texte'; v: string }
  | { t: 'gras'; n: Noeud[] }
  | { t: 'italique'; n: Noeud[] }
  | { t: 'code'; v: string }
  | { t: 'lien'; href: string; n: Noeud[] };

export type Bloc = { t: 'paragraphe'; n: Noeud[] } | { t: 'puces'; items: Noeud[][] } | { t: 'numeros'; items: Noeud[][]; debut: number } | { t: 'code'; v: string };

const lienSur = (url: string): boolean => {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
};

// Les liens collés tels quels dans le texte : l'adresse sans la ponctuation de fin de phrase
const RE_ADRESSE_NUE = /https:\/\/[^\s<>()[\]]+[^\s<>()[\].,;:!?'"»”]/y;

export function analyserLigne(texte: string): Noeud[] {
  const sortie: Noeud[] = [];
  let tampon = '';
  const vider = () => {
    if (tampon !== '') {
      sortie.push({ t: 'texte', v: tampon });
      tampon = '';
    }
  };
  let i = 0;
  while (i < texte.length) {
    const c = texte[i] ?? '';
    // `code`
    if (c === '`') {
      const fin = texte.indexOf('`', i + 1);
      if (fin > i + 1) {
        vider();
        sortie.push({ t: 'code', v: texte.slice(i + 1, fin) });
        i = fin + 1;
        continue;
      }
    }
    // **gras**
    if (c === '*' && texte[i + 1] === '*') {
      const fin = texte.indexOf('**', i + 2);
      if (fin > i + 2) {
        vider();
        sortie.push({ t: 'gras', n: analyserLigne(texte.slice(i + 2, fin)) });
        i = fin + 2;
        continue;
      }
    }
    // *italique* (un astérisque collé au mot, pas une puce ni une multiplication)
    if (c === '*' && texte[i + 1] !== undefined && texte[i + 1] !== ' ' && texte[i + 1] !== '*') {
      const fin = texte.indexOf('*', i + 1);
      if (fin > i + 1 && texte[fin - 1] !== ' ') {
        vider();
        sortie.push({ t: 'italique', n: analyserLigne(texte.slice(i + 1, fin)) });
        i = fin + 1;
        continue;
      }
    }
    // [texte](https://…)
    if (c === '[') {
      const milieu = texte.indexOf('](', i + 1);
      const fin = milieu > i ? texte.indexOf(')', milieu + 2) : -1;
      if (milieu > i + 1 && fin > milieu + 2) {
        const href = texte.slice(milieu + 2, fin).trim();
        if (lienSur(href)) {
          vider();
          sortie.push({ t: 'lien', href, n: analyserLigne(texte.slice(i + 1, milieu)) });
          i = fin + 1;
          continue;
        }
      }
    }
    // https://… collé tel quel
    if (c === 'h') {
      RE_ADRESSE_NUE.lastIndex = i;
      const m = RE_ADRESSE_NUE.exec(texte);
      if (m && lienSur(m[0])) {
        vider();
        sortie.push({ t: 'lien', href: m[0], n: [{ t: 'texte', v: m[0].replace(/^https:\/\/(www\.)?/, '') }] });
        i += m[0].length;
        continue;
      }
    }
    tampon += c;
    i += 1;
  }
  vider();
  return sortie;
}

const RE_PUCE = /^\s*(?:[-*•–])\s+(.*)$/;
const RE_NUMERO = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const RE_TITRE = /^\s*#{1,6}\s+(.*)$/;
const RE_FILET = /^\s*(?:-{3,}|_{3,}|\*{3,})\s*$/;

export function analyserMarkdown(texte: string): Bloc[] {
  const blocs: Bloc[] = [];
  const lignes = texte.replace(/\r\n?/g, '\n').split('\n');
  let paragraphe: string[] = [];
  let liste: { genre: 'puces' | 'numeros'; items: Noeud[][]; debut: number } | null = null;

  const fermerParagraphe = () => {
    if (paragraphe.length > 0) {
      const n: Noeud[] = [];
      paragraphe.forEach((l, k) => {
        if (k > 0) n.push({ t: 'texte', v: '\n' });
        n.push(...analyserLigne(l));
      });
      blocs.push({ t: 'paragraphe', n });
      paragraphe = [];
    }
  };
  const fermerListe = () => {
    if (liste) {
      blocs.push(liste.genre === 'puces' ? { t: 'puces', items: liste.items } : { t: 'numeros', items: liste.items, debut: liste.debut });
      liste = null;
    }
  };

  for (let k = 0; k < lignes.length; k++) {
    const ligne = lignes[k] ?? '';
    // ``` bloc de code ``` : gardé tel quel
    if (/^\s*```/.test(ligne)) {
      fermerParagraphe();
      fermerListe();
      const code: string[] = [];
      k += 1;
      while (k < lignes.length && !/^\s*```/.test(lignes[k] ?? '')) {
        code.push(lignes[k] ?? '');
        k += 1;
      }
      blocs.push({ t: 'code', v: code.join('\n') });
      continue;
    }
    if (ligne.trim() === '') {
      fermerParagraphe();
      fermerListe();
      continue;
    }
    if (RE_FILET.test(ligne)) {
      fermerParagraphe();
      fermerListe();
      continue;
    }
    const titre = RE_TITRE.exec(ligne);
    if (titre) {
      fermerParagraphe();
      fermerListe();
      blocs.push({ t: 'paragraphe', n: [{ t: 'gras', n: analyserLigne((titre[1] ?? '').trim()) }] });
      continue;
    }
    const puce = RE_PUCE.exec(ligne);
    if (puce) {
      fermerParagraphe();
      if (!liste || liste.genre !== 'puces') {
        fermerListe();
        liste = { genre: 'puces', items: [], debut: 1 };
      }
      liste.items.push(analyserLigne((puce[1] ?? '').trim()));
      continue;
    }
    const numero = RE_NUMERO.exec(ligne);
    if (numero) {
      fermerParagraphe();
      if (!liste || liste.genre !== 'numeros') {
        fermerListe();
        liste = { genre: 'numeros', items: [], debut: Number(numero[1]) };
      }
      liste.items.push(analyserLigne((numero[2] ?? '').trim()));
      continue;
    }
    // Une ligne qui suit une puce, décalée vers la droite, continue cette puce
    if (liste && /^\s{2,}\S/.test(ligne) && liste.items.length > 0) {
      const dernier = liste.items[liste.items.length - 1];
      dernier?.push({ t: 'texte', v: ' ' }, ...analyserLigne(ligne.trim()));
      continue;
    }
    fermerListe();
    paragraphe.push(ligne.trim());
  }
  fermerParagraphe();
  fermerListe();
  return blocs;
}
