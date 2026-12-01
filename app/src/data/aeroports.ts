// Quelques aéroports courants, uniquement pour pré-remplir la ville et le fuseau
// quand on tape un code dans le formulaire d'un vol. Tout reste modifiable.
export const AEROPORTS_CONNUS: Record<string, { ville: string; fuseau: string }> = {
  BRU: { ville: 'Bruxelles', fuseau: 'Europe/Brussels' },
  CRL: { ville: 'Charleroi', fuseau: 'Europe/Brussels' },
  CDG: { ville: 'Paris', fuseau: 'Europe/Paris' },
  AMS: { ville: 'Amsterdam', fuseau: 'Europe/Amsterdam' },
  AUH: { ville: 'Abu Dhabi', fuseau: 'Asia/Dubai' },
  DXB: { ville: 'Dubaï', fuseau: 'Asia/Dubai' },
  DWC: { ville: 'Dubaï (Al Maktoum)', fuseau: 'Asia/Dubai' },
  SHJ: { ville: 'Sharjah', fuseau: 'Asia/Dubai' },
  BKK: { ville: 'Bangkok', fuseau: 'Asia/Bangkok' },
  DMK: { ville: 'Bangkok (Don Mueang)', fuseau: 'Asia/Bangkok' },
  KBV: { ville: 'Krabi', fuseau: 'Asia/Bangkok' },
  HKT: { ville: 'Phuket', fuseau: 'Asia/Bangkok' },
  USM: { ville: 'Koh Samui', fuseau: 'Asia/Bangkok' },
  CNX: { ville: 'Chiang Mai', fuseau: 'Asia/Bangkok' },
  UTP: { ville: 'Pattaya (U-Tapao)', fuseau: 'Asia/Bangkok' },
};

// Positions approximatives des aéroports (degrés décimaux). Elles servent UNIQUEMENT à estimer la durée d'un trajet
// quand aucune durée n'est connue : elles ne s'affichent jamais comme un fait.
export const AEROPORTS_GPS: Record<string, { lat: number; lng: number }> = {
  BRU: { lat: 50.901, lng: 4.4844 },
  AUH: { lat: 24.433, lng: 54.6511 },
  DXB: { lat: 25.2528, lng: 55.3644 },
  BKK: { lat: 13.69, lng: 100.7501 },
  DMK: { lat: 13.9126, lng: 100.6067 },
  KBV: { lat: 8.0996, lng: 98.9862 },
  HKT: { lat: 8.1132, lng: 98.3169 },
  UTP: { lat: 12.6799, lng: 101.005 },
};
