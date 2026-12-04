import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Donnees } from '../data/types.ts';
import { langueDuJour } from '../lib/traduction.ts';
import { aujourdhuiIso } from '../lib/temps.ts';
import { AVERTISSEMENT_PHRASES, LANGUES_PHRASES, NOMS_LANGUES_PHRASES, NOTE_POLITESSE, PHRASES } from '../lib/phrases.ts';
import type { LanguePhrases, Phrase } from '../lib/phrases.ts';
import { Repli } from './commun.tsx';
import { BoutonsVoix } from './Voix.tsx';

// Phrases utiles, lisibles sans Internet. Touche une phrase pour l'afficher en grand et la montrer.
export function Phrases(props: { donnees: Donnees }) {
  const code = langueDuJour(props.donnees, aujourdhuiIso()).code;
  const [langue, definirLangue] = useState<LanguePhrases>(code === 'ar' ? 'ar' : 'th');
  const [grande, definirGrande] = useState<Phrase | null>(null);
  // Une vraie fenêtre « dialog » : elle s'affiche au-dessus de tout, même si la carte qui la contient a un fond flou
  const fenetre = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = fenetre.current;
    if (grande && d && !d.open) d.showModal();
  }, [grande]);
  return (
    <Repli titre="Phrases utiles" detail={`${NOMS_LANGUES_PHRASES[langue]}, hors ligne`}>
      <div class="chips" role="group" aria-label="Langue">
        {LANGUES_PHRASES.map((l) => (
          <button type="button" key={l} class={`chip${l === langue ? ' choisi' : ''}`} aria-pressed={l === langue} onClick={() => definirLangue(l)}>
            {NOMS_LANGUES_PHRASES[l]}
          </button>
        ))}
      </div>
      <p class="discret">{NOTE_POLITESSE[langue]}</p>
      <div class="phrases">
        {PHRASES.map((p) => (
          <button type="button" key={p.id} class="phrase" onClick={() => definirGrande(p)}>
            <span class="phrase-fr">{p.fr}</span>
            <span class="phrase-local" dir="auto">{p[langue].local}</span>
            <span class="phrase-prono discret">{p[langue].prononciation}</span>
          </button>
        ))}
      </div>
      <p class="discret">{AVERTISSEMENT_PHRASES}</p>
      {grande && (
        <dialog ref={fenetre} class="phrase-plein" aria-label={grande.fr} onClick={() => definirGrande(null)} onClose={() => definirGrande(null)}>
          <p class="discret">{grande.fr}</p>
          <p class="phrase-plein-local" dir="auto">{grande[langue].local}</p>
          <p class="phrase-plein-prono">{grande[langue].prononciation}</p>
          {grande.note?.[langue] && <p class="discret">{grande.note[langue]}</p>}
          <BoutonsVoix phrase={grande} langue={langue} />
          <button type="button" class="bouton" onClick={() => definirGrande(null)}>
            Fermer
          </button>
        </dialog>
      )}
    </Repli>
  );
}
