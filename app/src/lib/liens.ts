// Adresses internes de l'app (#/…) utilisées par les calculs. Elles doivent rester identiques à celles de ui/routeur.ts
// (un test le vérifie).
export const lienCreneauHash = (id: string): string => `#/creneau/${encodeURIComponent(id)}`;
export const lienSourceHash = (genre: 'vol' | 'trajet' | 'logement' | 'creneau', id: string): string =>
  genre === 'vol' ? `#/vols/${encodeURIComponent(id)}` : genre === 'trajet' ? `#/trajets/${encodeURIComponent(id)}` : genre === 'creneau' ? lienCreneauHash(id) : `#/sejour/logement/${encodeURIComponent(id)}`;
