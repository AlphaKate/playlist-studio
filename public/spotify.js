import { readSecretKey, removeSecretKey, writeSecretKey } from './privacy.js?v=11';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

const STORAGE_KEYS = {
  clientId: 'ps_spotify_client_id',
  verifier: 'ps_spotify_verifier',
  oauthState: 'ps_spotify_oauth_state',
  accessToken: 'ps_spotify_access_token',
  refreshToken: 'ps_spotify_refresh_token',
  expiresAt: 'ps_spotify_expires_at',
};

const DEFAULT_CLIENT_ID = '48082de665be45b4b44ddf567aa400cb';

export function getRedirectUri() {
  const path = window.location.pathname.endsWith('/')
    ? window.location.pathname
    : `${window.location.pathname}/`;
  return `${window.location.origin}${path}`;
}

export function getStoredClientId() {
  return localStorage.getItem(STORAGE_KEYS.clientId) || DEFAULT_CLIENT_ID;
}

export function saveClientId(clientId) {
  localStorage.setItem(STORAGE_KEYS.clientId, clientId.trim());
}

export function clearSpotifySession() {
  removeSecretKey(STORAGE_KEYS.verifier);
  removeSecretKey(STORAGE_KEYS.oauthState);
  removeSecretKey(STORAGE_KEYS.accessToken);
  removeSecretKey(STORAGE_KEYS.refreshToken);
  removeSecretKey(STORAGE_KEYS.expiresAt);
}

function generateRandomString(length) {
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, (x) => possible[x % possible.length]).join('');
}

async function sha256(plain) {
  const encoder = new TextEncoder();
  const data = encoder.encode(plain);
  return crypto.subtle.digest('SHA-256', data);
}

function base64UrlEncode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

export async function startSpotifyAuth(clientId) {
  const trimmedId = clientId.trim();
  if (!/^[a-zA-Z0-9]{16,64}$/.test(trimmedId)) {
    throw new Error('נא להזין Spotify Client ID תקין (אותיות ומספרים באורך 16–64 תווים)');
  }
  saveClientId(trimmedId);

  const verifier = generateRandomString(64);
  const oauthState = generateRandomString(32);
  const challenge = base64UrlEncode(await sha256(verifier));
  writeSecretKey(STORAGE_KEYS.verifier, verifier);
  writeSecretKey(STORAGE_KEYS.oauthState, oauthState);

  const params = new URLSearchParams({
    client_id: trimmedId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    state: oauthState,
    show_dialog: 'true',
    scope: 'playlist-modify-public playlist-modify-private user-read-private',
  });

  window.location.href = `${SPOTIFY_AUTH_URL}?${params.toString()}`;
}

export async function handleSpotifyCallbackIfPresent() {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  const returnedState = url.searchParams.get('state');

  if (error) {
    removeSecretKey(STORAGE_KEYS.verifier);
    removeSecretKey(STORAGE_KEYS.oauthState);
    window.history.replaceState({}, document.title, window.location.pathname);
    throw new Error(`התחברות ל-Spotify נדחתה: ${error}`);
  }

  if (!code) return false;

  const clientId = getStoredClientId();
  const verifier = readSecretKey(STORAGE_KEYS.verifier);
  const expectedState = readSecretKey(STORAGE_KEYS.oauthState);
  removeSecretKey(STORAGE_KEYS.verifier);
  removeSecretKey(STORAGE_KEYS.oauthState);

  if (!returnedState || !expectedState || returnedState !== expectedState) {
    window.history.replaceState({}, document.title, window.location.pathname);
    throw new Error('שגיאת אבטחה באימות ההתחברות (OAuth state mismatch). נסי להתחבר מחדש.');
  }

  if (!clientId || !verifier) {
    window.history.replaceState({}, document.title, window.location.pathname);
    throw new Error('חסר Client ID או Code Verifier להשלמת ההתחברות');
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(),
    code_verifier: verifier,
  });

  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await res.json();
  window.history.replaceState({}, document.title, window.location.pathname);

  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'שגיאה בקבלת אסימון מ-Spotify');
  }

  storeTokens(data);
  return true;
}

function storeTokens(data) {
  writeSecretKey(STORAGE_KEYS.accessToken, data.access_token);
  if (data.refresh_token) {
    writeSecretKey(STORAGE_KEYS.refreshToken, data.refresh_token);
  }
  const expiresAt = Date.now() + (data.expires_in - 60) * 1000;
  writeSecretKey(STORAGE_KEYS.expiresAt, String(expiresAt));
}

async function getValidAccessToken() {
  const token = readSecretKey(STORAGE_KEYS.accessToken);
  const expiresAt = Number(readSecretKey(STORAGE_KEYS.expiresAt) || 0);

  if (token && Date.now() < expiresAt) {
    return token;
  }

  const refreshToken = readSecretKey(STORAGE_KEYS.refreshToken);
  const clientId = getStoredClientId();
  if (!refreshToken || !clientId) {
    return null;
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!res.ok) {
    clearSpotifySession();
    return null;
  }

  const data = await res.json();
  storeTokens(data);
  return data.access_token;
}

async function spotifyFetch(endpoint, options = {}) {
  const token = await getValidAccessToken();
  if (!token) throw new Error('לא מחובר ל-Spotify');

  const res = await fetch(`${SPOTIFY_API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) return null;
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(
      `${data?.error?.message || text.trim() || res.statusText || 'Spotify API Error'} (${res.status} ${endpoint})`
    );
    err.status = res.status;
    err.endpoint = endpoint;
    throw err;
  }
  return data;
}

export async function getCurrentUser() {
  const token = await getValidAccessToken();
  if (!token) return null;
  return await spotifyFetch('/me');
}

export async function searchArtistTopTracks(artistName, limit = 1) {
  const capped = Math.min(Math.max(limit, 1), 10);
  const exactQ = encodeURIComponent(`artist:"${artistName}"`);
  let res = await spotifyFetch(`/search?q=${exactQ}&type=track&limit=${capped}`);
  let items = res?.tracks?.items || [];

  if (items.length === 0) {
    const fallbackQ = encodeURIComponent(artistName);
    res = await spotifyFetch(`/search?q=${fallbackQ}&type=track&limit=${capped}`);
    items = res?.tracks?.items || [];
  }

  return items.slice(0, capped).map(mapSpotifyTrack);
}

export async function searchSingleTrack(artist, title) {
  const queryText = title ? `track:${title} artist:${artist}` : artist;
  const q = encodeURIComponent(queryText);
  let res = await spotifyFetch(`/search?q=${q}&type=track&limit=1`);
  let item = res?.tracks?.items?.[0];

  if (!item && title) {
    const fallbackQ = encodeURIComponent(`${artist} ${title}`);
    res = await spotifyFetch(`/search?q=${fallbackQ}&type=track&limit=1`);
    item = res?.tracks?.items?.[0];
  }

  return item ? mapSpotifyTrack(item) : null;
}

export async function searchTracksByTopic(topic, limit = 10) {
  const target = Math.min(Math.max(limit, 1), 30);
  const q = encodeURIComponent(topic);
  const results = [];

  while (results.length < target) {
    const batchLimit = Math.min(target - results.length, 10);
    const res = await spotifyFetch(`/search?q=${q}&type=track&limit=${batchLimit}&offset=${results.length}`);
    const items = res?.tracks?.items || [];
    if (items.length === 0) break;
    results.push(...items.map(mapSpotifyTrack));
  }

  return results.slice(0, target);
}

export async function createPlaylistWithTracks(name, description, trackUris, options = {}) {
  const { isPublic = false } = options;
  const playlist = await spotifyFetch('/me/playlists', {
    method: 'POST',
    body: JSON.stringify({
      name: name || 'My Playlist',
      description: description || 'Created with Playlist Studio',
      public: Boolean(isPublic),
    }),
  });

  for (let i = 0; i < trackUris.length; i += 100) {
    const chunk = trackUris.slice(i, i + 100);
    await spotifyFetch(`/playlists/${playlist.id}/items`, {
      method: 'POST',
      body: JSON.stringify({ uris: chunk }),
    });
  }

  return playlist;
}

export async function updatePlaylistDetails(playlistId, name, description) {
  if (!playlistId) throw new Error('לא נמצא פלייליסט לעדכון');
  const trimmedName = (name || '').trim();
  if (!trimmedName) throw new Error('נא להזין שם לפלייליסט');
  await spotifyFetch(`/playlists/${encodeURIComponent(playlistId)}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: trimmedName,
      description: (description || '').trim(),
    }),
  });
}

function mapSpotifyTrack(item) {
  return {
    itemType: 'track',
    artist: item.artists?.map((a) => a.name).join(', ') || 'Unknown Artist',
    title: item.name,
    uri: item.uri,
    albumArt: item.album?.images?.[item.album.images.length - 1]?.url || '',
    spotifyUrl: item.external_urls?.spotify || '',
  };
}

function mapSpotifyEpisode(item, fallbackShowName = '') {
  const durationMins = item.duration_ms ? Math.round(item.duration_ms / 60000) : 0;
  return {
    itemType: 'episode',
    artist: item.show?.name || fallbackShowName || 'פודקאסט',
    title: item.name,
    uri: item.uri,
    albumArt:
      item.images?.[item.images.length - 1]?.url ||
      item.show?.images?.[item.show.images.length - 1]?.url ||
      '',
    spotifyUrl: item.external_urls?.spotify || '',
    releaseDate: item.release_date || '',
    durationMins,
    description: item.description || '',
  };
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractWords(text, minLen = 2) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= minLen);
}

function pickBestMatchingShow(shows, queryShow) {
  if (!shows || shows.length === 0) return null;
  const queryLower = queryShow.toLowerCase().trim();
  const queryWords = extractWords(queryShow, 2);

  let best = null;
  let bestScore = 0;

  for (const s of shows) {
    const nameLower = (s.name || '').toLowerCase();
    let score = 0;
    if (nameLower === queryLower) score = 10;
    else if (nameLower.includes(queryLower) || queryLower.includes(nameLower)) score = 7;
    else if (queryWords.length > 0) {
      const matchedWords = queryWords.filter((w) => nameLower.includes(w)).length;
      if (matchedWords / queryWords.length >= 0.5) {
        score = 4 + (matchedWords / queryWords.length) * 2;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
  }

  return bestScore > 0 ? best : null;
}

export async function searchPodcastEpisodes(criteriaOrShow, maybeEpisode, limit = 10) {
  const criteria =
    typeof criteriaOrShow === 'object' && criteriaOrShow !== null
      ? criteriaOrShow
      : { show: criteriaOrShow, episodeTitle: maybeEpisode };

  const effectiveLimit =
    typeof criteriaOrShow === 'object' && criteriaOrShow !== null && typeof maybeEpisode === 'number'
      ? maybeEpisode
      : limit;
  const capped = Math.min(Math.max(effectiveLimit, 1), 10);

  const show = String(criteria.show || '').trim();
  const season = String(criteria.season || '').trim();
  const episodeNumber = String(criteria.episodeNumber || '').trim();
  const episodeTitle = String(criteria.episodeTitle || '').trim();
  const description = String(criteria.description || '').trim();

  const hasSpecific = Boolean(season || episodeNumber || episodeTitle || description);
  if (!show && !hasSpecific) return [];

  let matchedShow = null;
  if (show) {
    const showRes = await spotifyFetch(`/search?q=${encodeURIComponent(show)}&type=show&limit=5`);
    matchedShow = pickBestMatchingShow(showRes?.shows?.items || [], show);

    if (!hasSpecific) {
      if (!matchedShow) return [];
      const epRes = await spotifyFetch(`/shows/${encodeURIComponent(matchedShow.id)}/episodes?limit=${capped}`);
      return (epRes?.items || []).map((item) => mapSpotifyEpisode(item, matchedShow.name));
    }
  }

  const candidateMap = new Map();
  const addCandidate = (item, fromMatchedShow = false, showName = '') => {
    if (!item?.uri) return;
    const existing = candidateMap.get(item.uri);
    if (existing) {
      if (fromMatchedShow) {
        existing._fromMatchedShow = true;
        existing._showName = showName || existing._showName;
      }
      return;
    }
    candidateMap.set(item.uri, {
      ...item,
      _fromMatchedShow: fromMatchedShow,
      _showName: item.show?.name || showName || '',
    });
  };

  if (matchedShow) {
    const showEpRes = await spotifyFetch(`/shows/${encodeURIComponent(matchedShow.id)}/episodes?limit=20`);
    (showEpRes?.items || []).forEach((item) => addCandidate(item, true, matchedShow.name));
  }

  const descKeywords = extractWords(description, 3).slice(0, 4);
  const focusedParts = [
    show,
    episodeTitle,
    episodeNumber ? String(episodeNumber) : '',
    season ? `season ${season}` : '',
    ...descKeywords,
  ].filter(Boolean);
  const focusedQuery = focusedParts.join(' ').slice(0, 120).trim();

  if (focusedQuery) {
    const res = await spotifyFetch(`/search?q=${encodeURIComponent(focusedQuery)}&type=episode&limit=10`);
    const searchItems = res?.episodes?.items || [];
    searchItems.forEach((item) => addCandidate(item, false, ''));

    if (searchItems.length < 3 && (episodeTitle || episodeNumber || description)) {
      const simpleParts = [show, episodeTitle || description.slice(0, 60) || episodeNumber].filter(Boolean);
      const simpleQuery = simpleParts.join(' ').trim();
      if (simpleQuery && simpleQuery !== focusedQuery) {
        const fallbackRes = await spotifyFetch(`/search?q=${encodeURIComponent(simpleQuery)}&type=episode&limit=10`);
        (fallbackRes?.episodes?.items || []).forEach((item) => addCandidate(item, false, ''));
      }
    }
  }

  const showLower = show.toLowerCase();
  const showWords = extractWords(show, 2);
  const epTitleLower = episodeTitle.toLowerCase();
  const epTitleWords = extractWords(episodeTitle, 2);
  const descWords = extractWords(description, 3);
  const epNumRegex = episodeNumber ? new RegExp(`(?<!\\d)${escapeRegExp(episodeNumber)}(?!\\d)`) : null;
  const seasonRegex = season
    ? new RegExp(`(?:עונה|season|s)\\s*[:#-]?0*${escapeRegExp(season)}(?!\\d)`, 'i')
    : null;

  const scored = [];
  for (const cand of candidateMap.values()) {
    const candShow = (cand._showName || '').toLowerCase();
    const candName = (cand.name || '').toLowerCase();
    const candDesc = (cand.description || '').toLowerCase();
    const combinedText = `${candName} ${candDesc}`;

    let showScore = 0;
    if (show) {
      if (cand._fromMatchedShow || (showLower && candShow.includes(showLower))) {
        showScore = 6;
      } else if (showWords.length > 0) {
        const matched = showWords.filter((w) => candShow.includes(w) || candName.includes(w)).length;
        if (matched / showWords.length >= 0.5) {
          showScore = 3;
        }
      }
    }

    let epTitleScore = 0;
    if (episodeTitle) {
      if (candName.includes(epTitleLower)) {
        epTitleScore = 8;
      } else if (epTitleWords.length > 0) {
        const nameRatio = epTitleWords.filter((w) => candName.includes(w)).length / epTitleWords.length;
        const descRatio = epTitleWords.filter((w) => candDesc.includes(w)).length / epTitleWords.length;
        if (nameRatio > 0) epTitleScore = Math.round(nameRatio * 6 * 10) / 10;
        else if (descRatio > 0) epTitleScore = Math.round(descRatio * 3 * 10) / 10;
      }
    }

    let epNumScore = 0;
    if (epNumRegex) {
      if (epNumRegex.test(candName)) epNumScore = 6;
      else if (epNumRegex.test(candDesc)) epNumScore = 3;
    }

    let seasonScore = 0;
    if (seasonRegex) {
      if (seasonRegex.test(candName)) seasonScore = 4;
      else if (seasonRegex.test(candDesc)) seasonScore = 2;
    }

    let descScore = 0;
    if (descWords.length > 0) {
      const descMatches = descWords.filter((w) => combinedText.includes(w)).length;
      if (descMatches > 0) {
        descScore = Math.round((descMatches / descWords.length) * 5 * 10) / 10;
      }
    }

    const specificSignalMatched = epTitleScore > 0 || epNumScore > 0 || seasonScore > 0 || descScore > 0;
    if (!specificSignalMatched) continue;
    if (show && showScore === 0 && epTitleScore < 6 && epNumScore < 6) continue;

    const totalScore = showScore + epTitleScore + epNumScore + seasonScore + descScore;
    scored.push({ cand, totalScore });
  }

  scored.sort((a, b) => b.totalScore - a.totalScore);
  return scored.slice(0, capped).map(({ cand }) => mapSpotifyEpisode(cand, cand._showName || show));
}

export async function searchSingleEpisode(criteriaOrShow, maybeEpisode) {
  const results = await searchPodcastEpisodes(criteriaOrShow, maybeEpisode, 1);
  return results[0] || null;
}
