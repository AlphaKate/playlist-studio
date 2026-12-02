import { readSecretKey, removeSecretKey, writeSecretKey } from './privacy.js?v=11';

const GEMINI_KEY_STORAGE = 'ps_gemini_api_key';

export function getStoredGeminiKey() {
  return readSecretKey(GEMINI_KEY_STORAGE) || '';
}

export function saveGeminiKey(key) {
  const trimmed = key.trim();
  if (!trimmed) {
    removeSecretKey(GEMINI_KEY_STORAGE);
  } else {
    writeSecretKey(GEMINI_KEY_STORAGE, trimmed);
  }
}

export async function generatePlaylistWithGemini({ promptText, imageBase64, imageMimeType, trackCount = 10 }) {
  const apiKey = getStoredGeminiKey();
  if (!apiKey) {
    throw new Error('לא הוגדר מפתח Gemini API');
  }

  const parts = [];
  if (imageBase64 && imageMimeType) {
    parts.push({
      inline_data: {
        mime_type: imageMimeType,
        data: imageBase64,
      },
    });
  }

  const instruction = `
You are a music curator. Based on the user's request${imageBase64 ? ' and the attached image' : ''}, create a playlist of ${trackCount} great, real, well-known songs available on Spotify.
If the image contains a list of artists, pick the best/most iconic song(s) for each artist listed in the image. Fix obvious typos in band names (e.g. "Covus Corax" -> "Corvus Corax").
User request: "${promptText || 'Create a playlist from the image'}"

Return ONLY valid JSON matching this schema:
{
  "playlistTitle": "Short catchy playlist title",
  "playlistDescription": "Short description in Hebrew or English",
  "tracks": [
    { "artist": "Artist Name", "title": "Exact Song Title" }
  ]
}
`.trim();

  parts.push({ text: instruction });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.7,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'שגיאה בקריאה ל-Gemini API');
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('לא התקבלה תשובה תקינה מ-Gemini');
  }

  return JSON.parse(rawText);
}

export async function suggestPlaylistMetadataWithGemini(items) {
  const apiKey = getStoredGeminiKey();
  if (!apiKey) {
    throw new Error('לא הוגדר מפתח Gemini API');
  }

  const compactItems = (items || [])
    .slice(0, 25)
    .map((it) => `[${it.itemType === 'episode' ? 'podcast' : 'track'}] ${it.artist || ''} - ${it.title || ''}`)
    .join('\n');

  const prompt = `
Suggest a concise, catchy playlist title and a 1-sentence description based on these items.
Write in Hebrew (or match the dominant language of the items if mostly English).

Items:
${compactItems}

Return ONLY valid JSON:
{
  "playlistTitle": "...",
  "playlistDescription": "..."
}
`.trim();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.6,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'שגיאה בהצעת שם עם Gemini API');
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('לא התקבלה תשובה תקינה מ-Gemini');
  }

  return JSON.parse(rawText);
}
