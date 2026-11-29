export const PRESETS = [
  {
    id: 'german-folk-metal',
    title: 'German Folk Metal – Top 10',
    description: '10 הלהיטים הגדולים של להקות הפולק מטאל הגרמניות מהרשימה',
    badge: '🇩🇪 מהתמונה שלך',
    tracks: [
      { artist: 'Saltatio Mortis', title: 'My Mother Told Me' },
      { artist: 'Faun', title: 'Tanz mit mir' },
      { artist: 'In Extremo', title: 'Vollmond' },
      { artist: 'dArtagnan', title: 'Was wollen wir trinken' },
      { artist: 'Versengold', title: 'Thekenmädchen' },
      { artist: 'Equilibrium', title: 'Blut im Auge' },
      { artist: 'Feuerschwanz', title: 'Berzerkermode' },
      { artist: 'Subway To Sally', title: 'Eisblumen' },
      { artist: 'Corvus Corax', title: 'Sverker' },
      { artist: 'Die Apokalyptischen Reiter', title: 'Friede sei mit dir' },
    ],
  },
  {
    id: 'nordic-viking',
    title: 'Nordic & Viking Folk Anthems',
    description: 'אווירה נורדית, תופים שבטיים ומוזיקה אפית',
    badge: '⚔️ אפּי',
    tracks: [
      { artist: 'Wardruna', title: 'Helvegen' },
      { artist: 'Heilung', title: 'Krigsgaldr' },
      { artist: 'SKÁLD', title: 'Rún' },
      { artist: 'Danheim', title: 'Ivar\'s Revenge' },
      { artist: 'Kalandra', title: 'Brave New World' },
      { artist: 'Myrkur', title: 'Leaves of Yggdrasil' },
      { artist: 'Eivør', title: 'Trøllabundin' },
      { artist: 'Amon Amarth', title: 'Twilight of the Thunder God' },
      { artist: 'Eluveitie', title: 'Inis Mona' },
      { artist: 'Korpiklaani', title: 'Vodka' },
    ],
  },
  {
    id: 'israeli-rock',
    title: 'קלאסיקות רוק ישראלי',
    description: 'השירים הגדולים של הרוק הישראלי לנסיעה',
    badge: '🇮🇱 ישראלי',
    tracks: [
      { artist: 'Mashina', title: 'רכבת לילה לקהיר' },
      { artist: 'HaYehudim', title: 'קח אותי' },
      { artist: 'Berry Sakharof', title: 'חלליות' },
      { artist: 'Monika Sex', title: 'מכה אפורה' },
      { artist: 'Eifo HaYeled', title: 'מה שעובר עלי' },
      { artist: 'Teapacks', title: 'יש לי חברה' },
      { artist: 'Aviv Geffen', title: 'עונות' },
      { artist: 'Shalom Hanoch', title: 'מחכים למשיח' },
      { artist: 'Kaveret', title: 'נתתי לה חיי' },
      { artist: 'Mercedes Band', title: 'תגידי לי את' },
    ],
  },
  {
    id: 'synthwave-drive',
    title: 'Night Drive Synthwave',
    description: "סינת'-ווייב ואלקטרוניקה רטרו לנהיגת לילה",
    badge: '🌃 נהיגה',
    tracks: [
      { artist: 'Kavinsky', title: 'Nightcall' },
      { artist: 'The Midnight', title: 'Sunset' },
      { artist: 'Gunship', title: 'Tech Noir' },
      { artist: 'Carpenter Brut', title: 'Turbo Killer' },
      { artist: 'Timecop1983', title: 'On the Run' },
      { artist: 'Perturbator', title: 'Future Club' },
      { artist: 'FM-84', title: 'Running in the Night' },
      { artist: 'M83', title: 'Midnight City' },
      { artist: 'Daft Punk', title: 'Veridis Quo' },
      { artist: 'Chromatics', title: 'Tick of the Clock' },
    ],
  },
];

const ARTIST_TYPO_FIXES = {
  'covus corax': 'Corvus Corax',
};

export function parseTextInput(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line) => {
    // Strip leading numbering or bullets: "1. ", "1) ", "- ", "* ", "• "
    const cleaned = line.replace(/^(?:\d+[.)]\s*|[-*•]\s*)/, '').trim();

    // Check "Artist - Song" or "Artist – Song"
    const separatorMatch = cleaned.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    if (separatorMatch) {
      const artist = normalizeArtist(separatorMatch[1].trim());
      return { type: 'track', artist, title: separatorMatch[2].trim() };
    }

    return { type: 'artist', artist: normalizeArtist(cleaned) };
  });
}

function normalizeArtist(name) {
  const lower = name.toLowerCase();
  return ARTIST_TYPO_FIXES[lower] || name;
}
