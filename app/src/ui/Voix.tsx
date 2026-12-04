import { useEffect, useState } from 'preact/hooks';
import type { LanguePhrases, Phrase } from '../lib/phrases.ts';
import { NOMS_LANGUES_PHRASES } from '../lib/phrases.ts';
import { CODE_VOIX, VITESSE_LENTE, VITESSE_NORMALE, choisirVoix, etatVoix, texteAPrononcer } from '../lib/voix.ts';

const disponible = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

// Les voix du téléphone : certaines ne sont listées qu'après un instant, d'où l'écoute de « voiceschanged »
function useVoix(): SpeechSynthesisVoice[] {
  const [voix, definirVoix] = useState<SpeechSynthesisVoice[]>(() => (disponible() ? window.speechSynthesis.getVoices() : []));
  useEffect(() => {
    if (!disponible()) return;
    const synth = window.speechSynthesis;
    const maj = () => definirVoix(synth.getVoices());
    maj();
    synth.addEventListener('voiceschanged', maj);
    return () => synth.removeEventListener('voiceschanged', maj);
  }, []);
  return voix;
}

// Deux boutons pour entendre la phrase : normal et lentement. La lecture s'arrête quand on ferme la phrase.
export function BoutonsVoix(props: { phrase: Phrase; langue: LanguePhrases }) {
  const voix = useVoix();
  const [enCours, definirEnCours] = useState(false);
  const [echec, definirEchec] = useState(false);
  useEffect(
    () => () => {
      if (disponible()) window.speechSynthesis.cancel();
    },
    [],
  );
  if (!disponible()) return <p class="discret">La lecture à voix haute n'est pas disponible sur cet appareil : montre l'écran à la personne.</p>;
  const etat = etatVoix(voix, props.langue);
  const nom = NOMS_LANGUES_PHRASES[props.langue].toLowerCase();

  const lire = (vitesse: number) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    definirEchec(false);
    const u = new SpeechSynthesisUtterance(texteAPrononcer(props.phrase, props.langue));
    u.lang = CODE_VOIX[props.langue];
    const v = choisirVoix(voix, props.langue);
    if (v) u.voice = v;
    u.rate = vitesse;
    u.onstart = () => definirEnCours(true);
    u.onend = () => definirEnCours(false);
    u.onerror = () => {
      definirEnCours(false);
      definirEchec(true);
    };
    synth.speak(u);
  };

  const sansPropager = (f: () => void) => (e: Event) => {
    e.stopPropagation(); // la fenêtre se ferme au toucher : ces boutons ne doivent pas la fermer
    f();
  };

  return (
    <div class="voix">
      <div class="boutons-ligne">
        <button type="button" class="bouton secondaire petit" disabled={etat === 'absente'} onClick={sansPropager(() => lire(VITESSE_NORMALE))}>
          {enCours ? 'Lecture…' : 'Écouter'}
        </button>
        <button type="button" class="bouton secondaire petit" disabled={etat === 'absente'} onClick={sansPropager(() => lire(VITESSE_LENTE))}>
          Plus lentement
        </button>
      </div>
      {etat === 'absente' && (
        <p class="discret">
          Ce téléphone n'a pas de voix en {nom} : montre l'écriture. Tu peux en ajouter une dans Réglages › Accessibilité › Contenu énoncé › Voix.
        </p>
      )}
      {etat === 'inconnue' && <p class="discret">La voix dépend du téléphone. Si tu n'entends rien, montre l'écriture.</p>}
      {echec && <p class="discret">La lecture n'a pas démarré : montre l'écriture.</p>}
    </div>
  );
}
