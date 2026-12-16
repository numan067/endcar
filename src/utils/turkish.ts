/**
 * Formats a Turkish proper name with accurate apostrophe + genitive suffix
 * (e.g., Numan -> Numan'ın, Ali -> Ali'nin, Emre -> Emre'nin, Yusuf -> Yusuf'un, Ömer -> Ömer'in)
 */
export function capitalizeTurkishName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((word) => word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1))
    .join(' ');
}

export function formatTurkishGenitive(rawName: string): string {
  const name = capitalizeTurkishName(rawName);
  if (!name) return '';
  const lower = name.toLocaleLowerCase('tr-TR');
  const vowels = ['a', 'ı', 'e', 'i', 'o', 'u', 'ö', 'ü'];
  const lastChar = lower.slice(-1);
  const endsWithVowel = vowels.includes(lastChar);

  let lastVowel = 'a';
  for (let i = lower.length - 1; i >= 0; i--) {
    if (vowels.includes(lower[i])) {
      lastVowel = lower[i];
      break;
    }
  }

  let suffix = 'ın';
  if (lastVowel === 'a' || lastVowel === 'ı') suffix = 'ın';
  else if (lastVowel === 'e' || lastVowel === 'i') suffix = 'in';
  else if (lastVowel === 'o' || lastVowel === 'u') suffix = 'un';
  else if (lastVowel === 'ö' || lastVowel === 'ü') suffix = 'ün';

  return `${name}'${endsWithVowel ? 'n' : ''}${suffix}`;
}

export function buildWelcomeGreeting(rawName: string): string {
  const formatted = formatTurkishGenitive(rawName);
  if (!formatted) {
    return "ENDCAR'a hoş geldiniz. Ben asistanınız Endam.";
  }
  return `${formatted} aracına hoş geldiniz. Ben asistanınız Endam.`;
}

/**
 * Haversine distance in meters between two GPS coordinates
 */
export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistanceLabel(meters: number): string {
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}
