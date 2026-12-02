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

function normalizeKeyText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isDuplicateItem(list, candidate) {
  if (!candidate) return false;
  const candType = candidate.itemType || 'track';
  const candUri = candidate.uri || '';
  const candArtist = normalizeKeyText(candidate.artist);
  const candTitle = normalizeKeyText(candidate.title);

  return list.some((item) => {
    if (candUri && item.uri && candUri === item.uri) return true;
    const itemType = item.itemType || 'track';
    if (itemType !== candType) return false;
    if (!candTitle) return false;
    return normalizeKeyText(item.artist) === candArtist && normalizeKeyText(item.title) === candTitle;
  });
}

export function deduplicateItems(items) {
  const uniqueList = [];
  let removedCount = 0;

  for (const item of items || []) {
    if (isDuplicateItem(uniqueList, item)) {
      removedCount += 1;
    } else {
      uniqueList.push(item);
    }
  }

  return { items: uniqueList, removedCount };
}

function stripSeasonEpisodeTokens(text) {
  return String(text || '')
    .replace(/\bS\d{1,3}\s*E\d{1,4}\b/gi, ' ')
    .replace(/(?:^|\s)(?:עונה|season)\s*[:#-]?\s*\d+\b/gi, ' ')
    .replace(/(?:^|\s)(?:מספר\s+פרק|פרק|episode|ep\.?)\s*[:#-]?\s*\d+\b/gi, ' ')
    .replace(/(?:^|\s)#\d+\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPureSeasonOrEpisodeSegment(seg) {
  return stripSeasonEpisodeTokens(seg) === '';
}

export function parsePodcastListInput(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((rawLine, index) => {
    const lineNumber = index + 1;
    const cleaned = rawLine.replace(/^(?:\d+[.)]\s*|[-*•]\s*)/, '').trim();

    let show = '';
    let season = '';
    let episodeNumber = '';
    let episodeTitle = '';
    let description = '';

    // Extract SxxEyy anywhere
    const seMatch = cleaned.match(/\bS(\d{1,3})\s*E(\d{1,4})\b/i);
    if (seMatch) {
      season = String(Number(seMatch[1]));
      episodeNumber = String(Number(seMatch[2]));
    }

    if (!season) {
      const seasonMatch = cleaned.match(/(?:עונה|season)\s*[:#-]?\s*(\d+)/i);
      if (seasonMatch) season = String(Number(seasonMatch[1]));
    }

    if (!episodeNumber) {
      const epMatch = cleaned.match(/(?:(?:מספר\s+פרק|פרק|episode|ep\.?)\s*[:#-]?\s*(\d+)|#(\d+))/i);
      if (epMatch) episodeNumber = String(Number(epMatch[1] || epMatch[2]));
    }

    // Check labeled fields separated by |, ;, ,, or " - "
    const labelChunks = cleaned.split(/\s*(?:\||;|,|\s[-–—]\s)\s*/).filter(Boolean);
    let matchedLabels = 0;

    for (const chunk of labelChunks) {
      let m;
      if ((m = chunk.match(/^(?:פודקאסט|שם\s+פודקאסט|תוכנית|podcast|show)\s*:\s*(.+)$/i))) {
        show = m[1].trim();
        matchedLabels += 1;
      } else if ((m = chunk.match(/^(?:עונה|season)\s*:\s*(\d+)$/i))) {
        season = String(Number(m[1]));
        matchedLabels += 1;
      } else if ((m = chunk.match(/^(?:מספר\s+פרק|פרק\s+מס(?:'|פר)?|ep(?:isode)?\s*(?:num(?:ber)?|#))\s*:\s*(\d+)$/i)) || (m = chunk.match(/^(?:פרק|episode)\s*:\s*(\d+)$/i))) {
        episodeNumber = String(Number(m[1]));
        matchedLabels += 1;
      } else if ((m = chunk.match(/^(?:שם\s+פרק|פרק|כותרת|episode\s*title|episode|title)\s*:\s*(.+)$/i))) {
        episodeTitle = m[1].trim();
        matchedLabels += 1;
      } else if ((m = chunk.match(/^(?:תיאור|תקציר|נושא|description|desc|summary)\s*:\s*(.+)$/i))) {
        description = m[1].trim();
        matchedLabels += 1;
      }
    }

    if (matchedLabels === 0) {
      let segments;
      if (cleaned.includes('|')) {
        segments = cleaned.split(/\s*\|\s*/).map((s) => s.trim()).filter(Boolean);
      } else {
        segments = cleaned.split(/\s+[-–—]\s+/).map((s) => s.trim()).filter(Boolean);
      }

      if (segments.length === 1 && /^[^:]{2,60}:\s+.+/.test(segments[0]) && !/^https?:/i.test(segments[0])) {
        const colonIdx = segments[0].indexOf(':');
        segments = [segments[0].slice(0, colonIdx).trim(), segments[0].slice(colonIdx + 1).trim()];
      }

      show = stripSeasonEpisodeTokens(segments[0] || '');
      const remaining = segments.slice(1).filter((seg) => !isPureSeasonOrEpisodeSegment(seg));

      if (remaining.length > 0) {
        let titleCandidate = stripSeasonEpisodeTokens(remaining[0]);
        if (!titleCandidate) titleCandidate = remaining[0];
        const parenMatch = titleCandidate.match(/^(.+?)\s*\(([^()]{8,})\)\s*$/);
        if (parenMatch && remaining.length === 1) {
          episodeTitle = parenMatch[1].trim();
          description = parenMatch[2].trim();
        } else {
          episodeTitle = titleCandidate;
        }
        if (remaining.length > 1) {
          const extraDesc = remaining.slice(1).join(' ').trim();
          description = description ? `${description} ${extraDesc}` : extraDesc;
        }
      }
    } else {
      show = stripSeasonEpisodeTokens(show);
    }

    return {
      lineNumber,
      rawLine,
      show,
      season,
      episodeNumber,
      episodeTitle,
      description,
      hasSpecificEpisode: Boolean(season || episodeNumber || episodeTitle || description),
    };
  });
}

export function suggestPlaylistMetadata(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      title: 'פלייליסט חדש',
      description: 'נוצר באמצעות Playlist Studio',
    };
  }

  const episodes = items.filter((it) => it.itemType === 'episode');
  const tracks = items.filter((it) => it.itemType !== 'episode');
  const count = items.length;

  const uniqueNames = (arr) => {
    const seen = new Set();
    const out = [];
    for (const it of arr) {
      const name = String(it.artist || '').trim();
      const key = normalizeKeyText(name);
      if (name && !seen.has(key)) {
        seen.add(key);
        out.push(name);
      }
    }
    return out;
  };

  if (episodes.length > 0 && tracks.length === 0) {
    const shows = uniqueNames(episodes);
    const first3Titles = episodes
      .slice(0, 3)
      .map((ep) => String(ep.title || '').trim())
      .filter(Boolean);

    if (shows.length === 1) {
      return {
        title: `🎙️ ${shows[0]} – ${count} פרקים נבחרים`,
        description: `מבחר ${count} פרקים מתוך הפודקאסט "${shows[0]}"${first3Titles.length ? `: ${first3Titles.join(' · ')}` : ''}.`,
      };
    }
    if (shows.length <= 3) {
      return {
        title: `🎙️ פודקאסטים: ${shows.join(', ')}`,
        description: `${count} פרקים נבחרים מתוך ${shows.join(', ')} להאזנה ברצף.`,
      };
    }
    return {
      title: `🎙️ מיקס פודקאסטים (${count} פרקים)`,
      description: `לקט של ${count} פרקים מ-${shows.length} פודקאסטים, כולל ${shows.slice(0, 3).join(', ')} ועוד.`,
    };
  }

  if (tracks.length > 0 && episodes.length === 0) {
    const artists = uniqueNames(tracks);
    if (artists.length === 1) {
      return {
        title: `🎵 המיטב של ${artists[0]}`,
        description: `מבחר ${count} שירים נבחרים של ${artists[0]}.`,
      };
    }
    if (artists.length <= 3) {
      return {
        title: `🎵 מיקס: ${artists.join(' & ')}`,
        description: `${count} שירים נבחרים של ${artists.join(', ')}.`,
      };
    }
    return {
      title: `🎵 מיקס: ${artists.slice(0, 3).join(', ')} ועוד`,
      description: `אוסף של ${count} שירים מ-${artists.length} אמנים: ${artists.slice(0, 5).join(', ')}${artists.length > 5 ? ' ועוד' : ''}.`,
    };
  }

  const artists = uniqueNames(tracks);
  const shows = uniqueNames(episodes);
  return {
    title: `🎧 מיקס שירים ופודקאסטים (${tracks.length} שירים, ${episodes.length} פרקים)`,
    description: `שילוב של מוזיקה (${artists.slice(0, 3).join(', ')}) ופודקאסטים (${shows.slice(0, 3).join(', ')}) בפלייליסט אחד.`,
  };
}
