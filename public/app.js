import {
  clearSpotifySession,
  createPlaylistWithTracks,
  getCurrentUser,
  getRedirectUri,
  getStoredClientId,
  handleSpotifyCallbackIfPresent,
  searchArtistTopTracks,
  searchPodcastEpisodes,
  searchSingleEpisode,
  searchSingleTrack,
  searchTracksByTopic,
  startSpotifyAuth,
  updatePlaylistDetails,
} from './spotify.js?v=10';
import {
  generatePlaylistWithGemini,
  getStoredGeminiKey,
  saveGeminiKey,
} from './ai.js?v=10';
import { PRESETS, parseTextInput } from './presets.js?v=10';
import {
  getPlaylistPrivateDefault,
  getStorageMode,
  setPlaylistPrivateDefault,
  setStorageMode,
  wipeAllAppData,
} from './privacy.js?v=10';

const APP_VERSION = 'v1.10.0';

const state = {
  tracks: [],
  podcastResults: [],
  spotifyUser: null,
  lastCreatedPlaylistId: null,
  uploadedImageBase64: null,
  uploadedImageMime: null,
};

const els = {
  appVersionBadge: document.getElementById('appVersionBadge'),
  statusPill: document.getElementById('spotifyStatusPill'),
  statusText: document.getElementById('spotifyStatusText'),
  quickConnectBtn: document.getElementById('quickConnectBtn'),
  openSettingsBtn: document.getElementById('openSettingsBtn'),
  authErrorBanner: document.getElementById('authErrorBanner'),
  authErrorText: document.getElementById('authErrorText'),
  closeAuthErrorBtn: document.getElementById('closeAuthErrorBtn'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  settingsModal: document.getElementById('settingsModal'),
  redirectUriDisplay: document.getElementById('redirectUriDisplay'),
  copyRedirectBtn: document.getElementById('copyRedirectBtn'),
  spotifyClientIdInput: document.getElementById('spotifyClientIdInput'),
  connectSpotifyBtn: document.getElementById('connectSpotifyBtn'),
  disconnectWrap: document.getElementById('disconnectWrap'),
  disconnectSpotifyBtn: document.getElementById('disconnectSpotifyBtn'),
  geminiKeyInput: document.getElementById('geminiKeyInput'),
  saveGeminiBtn: document.getElementById('saveGeminiBtn'),
  privatePlaylistToggle: document.getElementById('privatePlaylistToggle'),
  sessionOnlyToggle: document.getElementById('sessionOnlyToggle'),
  wipeAllDataBtn: document.getElementById('wipeAllDataBtn'),

  legalModal: document.getElementById('legalModal'),
  closeLegalBtn: document.getElementById('closeLegalBtn'),
  legalTabs: document.querySelectorAll('.legal-tab'),
  legalSections: document.querySelectorAll('.legal-section'),
  footerLegalBtns: document.querySelectorAll('[data-legal-tab]'),

  tabs: document.querySelectorAll('.tab'),
  tabContents: document.querySelectorAll('.tab-content'),

  listInput: document.getElementById('listInput'),
  songsPerArtist: document.getElementById('songsPerArtist'),
  parseListBtn: document.getElementById('parseListBtn'),

  topicInput: document.getElementById('topicInput'),
  imageDropZone: document.getElementById('imageDropZone'),
  imageInput: document.getElementById('imageInput'),
  imagePreviewWrap: document.getElementById('imagePreviewWrap'),
  imagePreview: document.getElementById('imagePreview'),
  imagePlaceholder: document.getElementById('imagePlaceholder'),
  clearImageBtn: document.getElementById('clearImageBtn'),
  aiTrackCount: document.getElementById('aiTrackCount'),
  generateAiBtn: document.getElementById('generateAiBtn'),

  presetsGrid: document.getElementById('presetsGrid'),

  podcastListInput: document.getElementById('podcastListInput'),
  episodesPerShow: document.getElementById('episodesPerShow'),
  parsePodcastListBtn: document.getElementById('parsePodcastListBtn'),
  podcastShowInput: document.getElementById('podcastShowInput'),
  podcastEpisodeInput: document.getElementById('podcastEpisodeInput'),
  searchPodcastsBtn: document.getElementById('searchPodcastsBtn'),
  podcastResultsHeader: document.getElementById('podcastResultsHeader'),
  podcastResultsCount: document.getElementById('podcastResultsCount'),
  addAllEpisodesBtn: document.getElementById('addAllEpisodesBtn'),
  podcastResults: document.getElementById('podcastResults'),

  playlistTitle: document.getElementById('playlistTitle'),
  focusTitleBtn: document.getElementById('focusTitleBtn'),
  playlistDesc: document.getElementById('playlistDesc'),
  trackCountBadge: document.getElementById('trackCountBadge'),
  customArtistInput: document.getElementById('customArtistInput'),
  customSongInput: document.getElementById('customSongInput'),
  addCustomTrackBtn: document.getElementById('addCustomTrackBtn'),
  tracksList: document.getElementById('tracksList'),

  createSpotifyBtn: document.getElementById('createSpotifyBtn'),
  copyListBtn: document.getElementById('copyListBtn'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  clearListBtn: document.getElementById('clearListBtn'),
  createdResultBanner: document.getElementById('createdResultBanner'),
  updateSpotifyNameBtn: document.getElementById('updateSpotifyNameBtn'),
  createdPlaylistLink: document.getElementById('createdPlaylistLink'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 3200);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSpotifySearchUrl(artist, title) {
  const query = [artist, title].filter(Boolean).join(' ');
  return `https://open.spotify.com/search/${encodeURIComponent(query)}`;
}

function sanitizeExternalUrl(url, allowedPrefix, fallback = '') {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (trimmed.startsWith(allowedPrefix)) return trimmed;
  return fallback;
}

function csvSafeCell(val) {
  const str = String(val ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function renderTracks() {
  els.trackCountBadge.textContent = String(state.tracks.length);

  if (state.tracks.length === 0) {
    els.tracksList.innerHTML = `
      <div class="empty-state">
        <p>עדיין אין שירים בפלייליסט.</p>
        <p>בחרי תבנית מוכנה או הדביקי רשימת אמנים מימין.</p>
      </div>
    `;
    return;
  }

  els.tracksList.innerHTML = state.tracks
    .map((track, idx) => {
      const linkUrl =
        sanitizeExternalUrl(track.spotifyUrl, 'https://open.spotify.com/') ||
        buildSpotifySearchUrl(track.artist, track.title);
      const safeArt = sanitizeExternalUrl(track.albumArt, 'https://');
      const artHtml = safeArt
        ? `<img class="track-art" src="${escapeHtml(safeArt)}" alt="" />`
        : `<div class="track-art">${track.itemType === 'episode' ? '🎙️' : '🎵'}</div>`;
      const typeBadge = track.itemType === 'episode' ? `<span class="episode-badge">🎙️ פודקאסט</span>` : '';

      return `
        <div class="track-row" data-index="${idx}">
          <span class="track-num">${idx + 1}</span>
          ${artHtml}
          <div class="track-info">
            <div class="track-title">${typeBadge}${escapeHtml(track.title || 'שיר מומלץ')}</div>
            <div class="track-artist">${escapeHtml(track.artist)}</div>
          </div>
          <div class="track-actions">
            <a class="btn-icon" href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer" title="פתח ב-Spotify">↗</a>
            <button class="btn-icon move-up" type="button" title="הזז למעלה" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button class="btn-icon move-down" type="button" title="הזז למטה" ${idx === state.tracks.length - 1 ? 'disabled' : ''}>↓</button>
            <button class="btn-icon remove-track" type="button" title="הסר">✕</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderPresets() {
  els.presetsGrid.innerHTML = PRESETS.map(
    (preset) => `
    <button class="preset-card" type="button" data-preset-id="${escapeHtml(preset.id)}">
      <div>
        <h4>${escapeHtml(preset.title)}</h4>
        <p>${escapeHtml(preset.description)}</p>
      </div>
      <span class="track-counter">${escapeHtml(preset.badge)}</span>
    </button>
  `
  ).join('');
}

function loadPreset(presetId) {
  const preset = PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  els.playlistTitle.value = preset.title;
  els.playlistDesc.value = preset.description;
  state.tracks = preset.tracks.map((t) => ({ ...t }));
  state.lastCreatedPlaylistId = null;
  els.createdResultBanner.classList.add('hidden');
  renderTracks();
  showToast(`נטען פלייליסט: ${preset.title}`);
}

function showAuthError(message) {
  els.authErrorText.textContent = message;
  els.authErrorBanner.classList.remove('hidden');
}

function hideAuthError() {
  els.authErrorText.textContent = '';
  els.authErrorBanner.classList.add('hidden');
}

async function refreshAuthStatus() {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch (err) {
    clearSpotifySession();
    state.spotifyUser = null;
    els.statusPill.classList.remove('connected');
    els.statusPill.classList.add('disconnected');
    els.statusText.textContent = 'לא מחובר ל-Spotify';
    els.quickConnectBtn.classList.remove('hidden');
    els.disconnectWrap.classList.add('hidden');

    if (err.status === 403) {
      showAuthError(
        `Spotify חסם את הגישה לחשבון (403). ודאו שכתובת האימייל המדויקת של חשבון ה-Spotify (כפי שמופיעה ב-spotify.com/account/overview) מופיעה ב-User Management ב-Spotify Developer Dashboard, ושבדפדפן בטלפון מחוברים לאותו חשבון בדיוק. פרטי שגיאה: ${err.message}`
      );
    } else {
      showAuthError(`לא ניתן לאמת את החיבור ל-Spotify: ${err.message}`);
    }
    return false;
  }

  state.spotifyUser = user;

  if (user) {
    hideAuthError();
    els.statusPill.classList.remove('disconnected');
    els.statusPill.classList.add('connected');
    els.statusText.textContent = `מחובר: ${user.display_name || user.id}`;
    els.quickConnectBtn.classList.add('hidden');
    els.disconnectWrap.classList.remove('hidden');
    return true;
  }

  els.statusPill.classList.remove('connected');
  els.statusPill.classList.add('disconnected');
  els.statusText.textContent = 'לא מחובר ל-Spotify';
  els.quickConnectBtn.classList.remove('hidden');
  els.disconnectWrap.classList.add('hidden');
  return false;
}

async function handleParseList() {
  const raw = els.listInput.value.trim();
  if (!raw) {
    showToast('הדביקי רשימת אמנים או שירים קודם');
    return;
  }

  const parsed = parseTextInput(raw);
  const perArtist = Number(els.songsPerArtist.value) || 1;
  els.parseListBtn.disabled = true;
  els.parseListBtn.textContent = 'מחפש שירים...';

  try {
    const newTracks = [];
    for (const item of parsed) {
      if (item.type === 'track') {
        if (state.spotifyUser) {
          const found = await searchSingleTrack(item.artist, item.title);
          newTracks.push(found || { artist: item.artist, title: item.title });
        } else {
          newTracks.push({ artist: item.artist, title: item.title });
        }
      } else if (state.spotifyUser) {
        const topTracks = await searchArtistTopTracks(item.artist, perArtist);
        if (topTracks.length > 0) {
          newTracks.push(...topTracks);
        } else {
          newTracks.push({ artist: item.artist, title: 'Top Track (חיפוש ידני)' });
        }
      } else {
        newTracks.push({ artist: item.artist, title: 'השיר המוביל (חברי Spotify לשליפה אוטומטית)' });
      }
    }

    state.tracks = newTracks;
    state.lastCreatedPlaylistId = null;
    els.createdResultBanner.classList.add('hidden');
    renderTracks();
    showToast(`נוספו ${newTracks.length} שירים לרשימה`);
  } catch (err) {
    showToast(`שגיאה: ${err.message}`);
  } finally {
    els.parseListBtn.disabled = false;
    els.parseListBtn.textContent = '🎵 בנה פלייליסט מהרשימה';
  }
}

async function handleGenerateAi() {
  const topic = els.topicInput.value.trim();
  const trackCount = Number(els.aiTrackCount.value) || 10;
  const hasGemini = Boolean(getStoredGeminiKey());

  if (!topic && !state.uploadedImageBase64) {
    showToast('הזיני נושא או העלי תמונה');
    return;
  }

  els.generateAiBtn.disabled = true;
  els.generateAiBtn.textContent = 'מייצר פלייליסט...';

  try {
    if (hasGemini) {
      const result = await generatePlaylistWithGemini({
        promptText: topic,
        imageBase64: state.uploadedImageBase64,
        imageMimeType: state.uploadedImageMime,
        trackCount,
      });

      if (result.playlistTitle) els.playlistTitle.value = result.playlistTitle;
      if (result.playlistDescription) els.playlistDesc.value = result.playlistDescription;

      const resolved = [];
      for (const item of result.tracks || []) {
        if (state.spotifyUser) {
          const match = await searchSingleTrack(item.artist, item.title);
          resolved.push(match || item);
        } else {
          resolved.push(item);
        }
      }
      state.tracks = resolved;
      state.lastCreatedPlaylistId = null;
      els.createdResultBanner.classList.add('hidden');
      renderTracks();
      showToast(`נוצר פלייליסט עם ${resolved.length} שירים!`);
    } else if (state.spotifyUser && topic) {
      const tracks = await searchTracksByTopic(topic, trackCount);
      els.playlistTitle.value = topic;
      state.tracks = tracks;
      state.lastCreatedPlaylistId = null;
      els.createdResultBanner.classList.add('hidden');
      renderTracks();
      showToast(`נמצאו ${tracks.length} שירים ב-Spotify`);
    } else {
      showToast('לניתוח תמונה/נושא חופשי הגדירי מפתח Gemini בהגדרות, או התחברי ל-Spotify');
      openSettingsModal();
    }
  } catch (err) {
    showToast(`שגיאה: ${err.message}`);
  } finally {
    els.generateAiBtn.disabled = false;
    els.generateAiBtn.textContent = '✨ צור פלייליסט חכם';
  }
}

function renderPodcastResults() {
  if (state.podcastResults.length === 0) {
    els.podcastResultsHeader.classList.add('hidden');
    els.podcastResults.innerHTML = `<p class="hint">לא נמצאו פרקים תואמים. נסי שם פודקאסט או פרק אחר.</p>`;
    return;
  }

  els.podcastResultsHeader.classList.remove('hidden');
  els.podcastResultsCount.textContent = `נמצאו ${state.podcastResults.length} פרקים`;
  els.podcastResults.innerHTML = state.podcastResults
    .map((ep, idx) => {
      const safeArt = sanitizeExternalUrl(ep.albumArt, 'https://');
      const artHtml = safeArt
        ? `<img class="track-art" src="${escapeHtml(safeArt)}" alt="" />`
        : `<div class="track-art">🎙️</div>`;
      const metaParts = [ep.releaseDate, ep.durationMins ? `${ep.durationMins} דק'` : ''].filter(Boolean).join(' · ');

      return `
        <div class="podcast-row">
          ${artHtml}
          <div class="track-info">
            <div class="track-title">${escapeHtml(ep.title)}</div>
            <div class="track-artist">${escapeHtml(ep.artist)}</div>
            ${metaParts ? `<div class="podcast-meta-sub">${escapeHtml(metaParts)}</div>` : ''}
          </div>
          <button class="btn btn-secondary btn-sm add-episode-btn" type="button" data-index="${idx}">+ הוסף</button>
        </div>
      `;
    })
    .join('');
}

async function handleSearchPodcasts() {
  const showName = els.podcastShowInput.value.trim();
  const episodeName = els.podcastEpisodeInput.value.trim();

  if (!showName && !episodeName) {
    showToast('הזיני שם פודקאסט או שם פרק לחיפוש');
    return;
  }

  if (!state.spotifyUser) {
    showToast('יש להתחבר ל-Spotify כדי לחפש פרקי פודקאסט');
    openSettingsModal();
    return;
  }

  els.searchPodcastsBtn.disabled = true;
  els.searchPodcastsBtn.textContent = 'מחפש פרקים...';
  try {
    state.podcastResults = await searchPodcastEpisodes(showName, episodeName, 10);
    renderPodcastResults();
  } catch (err) {
    showToast(`שגיאה בחיפוש פודקאסט: ${err.message}`);
  } finally {
    els.searchPodcastsBtn.disabled = false;
    els.searchPodcastsBtn.textContent = '🔍 חפש פרקים לבחירה';
  }
}

async function handleParsePodcastList() {
  const raw = els.podcastListInput.value.trim();
  if (!raw) {
    showToast('הדביקי רשימת פודקאסטים או פרקים קודם');
    return;
  }

  const parsed = parseTextInput(raw);
  const perShow = Number(els.episodesPerShow.value) || 1;
  els.parsePodcastListBtn.disabled = true;
  els.parsePodcastListBtn.textContent = 'מחפש פודקאסטים...';

  try {
    const newItems = [];
    for (const item of parsed) {
      if (item.type === 'track') {
        if (state.spotifyUser) {
          const found = await searchSingleEpisode(item.artist, item.title);
          newItems.push(found || { itemType: 'episode', artist: item.artist, title: item.title });
        } else {
          newItems.push({ itemType: 'episode', artist: item.artist, title: item.title });
        }
      } else if (state.spotifyUser) {
        const episodes = await searchPodcastEpisodes(item.artist, '', perShow);
        if (episodes.length > 0) {
          newItems.push(...episodes);
        } else {
          newItems.push({ itemType: 'episode', artist: item.artist, title: 'פרק אחרון (חיפוש ידני)' });
        }
      } else {
        newItems.push({
          itemType: 'episode',
          artist: item.artist,
          title: 'הפרק האחרון (חברי Spotify לשליפה אוטומטית)',
        });
      }
    }

    state.tracks = newItems;
    state.lastCreatedPlaylistId = null;
    els.createdResultBanner.classList.add('hidden');
    renderTracks();
    showToast(`נוספו ${newItems.length} פרקים לרשימה`);
  } catch (err) {
    showToast(`שגיאה בחיפוש פודקאסטים: ${err.message}`);
  } finally {
    els.parsePodcastListBtn.disabled = false;
    els.parsePodcastListBtn.textContent = '🎙️ בנה פלייליסט פודקאסטים';
  }
}

async function handleCreateInSpotify() {
  if (!state.spotifyUser) {
    showToast('יש להתחבר ל-Spotify דרך ההגדרות תחילה');
    openSettingsModal();
    return;
  }

  if (state.tracks.length === 0) {
    showToast('אין שירים בפלייליסט');
    return;
  }

  els.createSpotifyBtn.disabled = true;
  els.createSpotifyBtn.textContent = 'יוצר פלייליסט ב-Spotify...';
  els.createdResultBanner.classList.add('hidden');

  try {
    const uris = [];
    for (let i = 0; i < state.tracks.length; i++) {
      const track = state.tracks[i];
      if (track.uri) {
        uris.push(track.uri);
      } else {
        const found =
          track.itemType === 'episode'
            ? await searchSingleEpisode(track.artist, track.title)
            : await searchSingleTrack(track.artist, track.title);
        if (found) {
          state.tracks[i] = found;
          uris.push(found.uri);
        }
      }
    }

    renderTracks();

    if (uris.length === 0) {
      throw new Error('לא נמצאו שירים תואמים ב-Spotify');
    }

    const playlist = await createPlaylistWithTracks(
      els.playlistTitle.value.trim(),
      els.playlistDesc.value.trim(),
      uris,
      { isPublic: !getPlaylistPrivateDefault() }
    );

    const url = sanitizeExternalUrl(
      playlist?.external_urls?.spotify,
      'https://open.spotify.com/',
      'https://open.spotify.com'
    );
    state.lastCreatedPlaylistId = playlist.id;
    els.createdPlaylistLink.href = url;
    els.createdResultBanner.classList.remove('hidden');
    showToast(`הפלייליסט "${playlist.name}" נוצר בהצלחה!`);
  } catch (err) {
    showToast(`שגיאה ביצירת הפלייליסט: ${err.message}`);
  } finally {
    els.createSpotifyBtn.disabled = false;
    els.createSpotifyBtn.innerHTML = '<span class="spotify-icon">●</span> צור פלייליסט ב-Spotify';
  }
}

async function handleUpdateSpotifyName() {
  if (!state.spotifyUser) {
    showToast('יש להתחבר ל-Spotify דרך ההגדרות תחילה');
    return;
  }
  if (!state.lastCreatedPlaylistId) {
    showToast('צרי פלייליסט ב-Spotify קודם');
    return;
  }
  const title = els.playlistTitle.value.trim();
  if (!title) {
    showToast('נא להזין שם לפלייליסט');
    els.playlistTitle.focus();
    return;
  }

  els.updateSpotifyNameBtn.disabled = true;
  els.updateSpotifyNameBtn.textContent = 'מעדכן...';
  try {
    await updatePlaylistDetails(
      state.lastCreatedPlaylistId,
      title,
      els.playlistDesc.value.trim()
    );
    showToast('שם הפלייליסט עודכן בהצלחה ב-Spotify!');
  } catch (err) {
    showToast(`שגיאה בעדכון שם הפלייליסט: ${err.message}`);
  } finally {
    els.updateSpotifyNameBtn.disabled = false;
    els.updateSpotifyNameBtn.textContent = '✏️ עדכן שם ב-Spotify';
  }
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function handleImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  if (file.size > MAX_IMAGE_BYTES) {
    showToast('התמונה גדולה מדי (מקסימום 5MB)');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result);
    const [header, base64] = dataUrl.split(',');
    const mimeMatch = header.match(/data:(.*?);/);
    state.uploadedImageBase64 = base64;
    state.uploadedImageMime = mimeMatch ? mimeMatch[1] : file.type;
    els.imagePreview.src = dataUrl;
    els.imagePreviewWrap.classList.remove('hidden');
    els.imagePlaceholder.classList.add('hidden');
  };
  reader.readAsDataURL(file);
}

function clearUploadedImage(e) {
  if (e) e.stopPropagation();
  state.uploadedImageBase64 = null;
  state.uploadedImageMime = null;
  els.imageInput.value = '';
  els.imagePreview.src = '';
  els.imagePreviewWrap.classList.add('hidden');
  els.imagePlaceholder.classList.remove('hidden');
}

function openSettingsModal() {
  els.redirectUriDisplay.textContent = getRedirectUri();
  els.spotifyClientIdInput.value = getStoredClientId();
  els.geminiKeyInput.value = getStoredGeminiKey();
  els.privatePlaylistToggle.checked = getPlaylistPrivateDefault();
  els.sessionOnlyToggle.checked = getStorageMode() === 'session';
  els.settingsModal.classList.remove('hidden');
}

function closeSettingsModal() {
  els.settingsModal.classList.add('hidden');
}

function switchLegalTab(tabName) {
  els.legalTabs.forEach((t) => t.classList.toggle('active', t.dataset.legalPanel === tabName));
  els.legalSections.forEach((s) => s.classList.toggle('active', s.id === `legal-panel-${tabName}`));
}

function openLegalModal(tabName = 'privacy') {
  switchLegalTab(tabName);
  els.legalModal.classList.remove('hidden');
}

function closeLegalModal() {
  els.legalModal.classList.add('hidden');
}

function setupEventListeners() {
  els.tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      els.tabs.forEach((t) => t.classList.toggle('active', t === tab));
      els.tabContents.forEach((c) => c.classList.toggle('active', c.id === `tab-${target}`));
    });
  });

  els.presetsGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.preset-card');
    if (card) loadPreset(card.dataset.presetId);
  });

  els.parseListBtn.addEventListener('click', handleParseList);
  els.generateAiBtn.addEventListener('click', handleGenerateAi);
  els.parsePodcastListBtn.addEventListener('click', handleParsePodcastList);
  els.searchPodcastsBtn.addEventListener('click', handleSearchPodcasts);
  els.podcastShowInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearchPodcasts();
  });
  els.podcastEpisodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearchPodcasts();
  });
  els.addAllEpisodesBtn.addEventListener('click', () => {
    if (state.podcastResults.length === 0) return;
    state.tracks.push(...state.podcastResults.map((ep) => ({ ...ep })));
    renderTracks();
    showToast(`נוספו ${state.podcastResults.length} פרקים לפלייליסט`);
  });
  els.podcastResults.addEventListener('click', (e) => {
    const btn = e.target.closest('.add-episode-btn');
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    const ep = state.podcastResults[idx];
    if (!ep) return;
    state.tracks.push({ ...ep });
    renderTracks();
    showToast(`נוסף: ${ep.title}`);
  });
  els.createSpotifyBtn.addEventListener('click', handleCreateInSpotify);
  els.updateSpotifyNameBtn.addEventListener('click', handleUpdateSpotifyName);
  els.focusTitleBtn.addEventListener('click', () => {
    els.playlistTitle.focus();
    els.playlistTitle.select();
  });

  els.addCustomTrackBtn.addEventListener('click', () => {
    const artist = els.customArtistInput.value.trim();
    const title = els.customSongInput.value.trim();
    if (!artist || !title) {
      showToast('נא להזין אמן ושם שיר');
      return;
    }
    state.tracks.push({ artist, title });
    els.customArtistInput.value = '';
    els.customSongInput.value = '';
    renderTracks();
  });

  els.tracksList.addEventListener('click', (e) => {
    const row = e.target.closest('.track-row');
    if (!row) return;
    const idx = Number(row.dataset.index);

    if (e.target.closest('.remove-track')) {
      state.tracks.splice(idx, 1);
      renderTracks();
    } else if (e.target.closest('.move-up') && idx > 0) {
      [state.tracks[idx - 1], state.tracks[idx]] = [state.tracks[idx], state.tracks[idx - 1]];
      renderTracks();
    } else if (e.target.closest('.move-down') && idx < state.tracks.length - 1) {
      [state.tracks[idx], state.tracks[idx + 1]] = [state.tracks[idx + 1], state.tracks[idx]];
      renderTracks();
    }
  });

  els.copyListBtn.addEventListener('click', async () => {
    if (state.tracks.length === 0) return;
    const text = state.tracks.map((t, i) => `${i + 1}. ${t.artist} - ${t.title}`).join('\n');
    await navigator.clipboard.writeText(text);
    showToast('הרשימה הועתקה ללוח!');
  });

  els.exportCsvBtn.addEventListener('click', () => {
    if (state.tracks.length === 0) return;
    const rows = [['Artist', 'Title', 'Spotify URL']];
    state.tracks.forEach((t) => {
      const safeUrl =
        sanitizeExternalUrl(t.spotifyUrl, 'https://open.spotify.com/') ||
        buildSpotifySearchUrl(t.artist, t.title);
      rows.push([csvSafeCell(t.artist), csvSafeCell(t.title), csvSafeCell(safeUrl)]);
    });
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = `${(els.playlistTitle.value || 'playlist').replace(/[^\w\s-]/g, '')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  });

  els.clearListBtn.addEventListener('click', () => {
    state.tracks = [];
    state.lastCreatedPlaylistId = null;
    els.createdResultBanner.classList.add('hidden');
    renderTracks();
  });

  els.imageDropZone.addEventListener('click', () => els.imageInput.click());
  els.imageInput.addEventListener('change', (e) => handleImageFile(e.target.files?.[0]));
  els.clearImageBtn.addEventListener('click', clearUploadedImage);
  els.imageDropZone.addEventListener('dragover', (e) => e.preventDefault());
  els.imageDropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    handleImageFile(e.dataTransfer?.files?.[0]);
  });

  els.quickConnectBtn.addEventListener('click', async () => {
    try {
      await startSpotifyAuth(getStoredClientId());
    } catch (err) {
      showToast(err.message);
    }
  });

  els.closeAuthErrorBtn.addEventListener('click', hideAuthError);

  els.openSettingsBtn.addEventListener('click', openSettingsModal);
  els.closeSettingsBtn.addEventListener('click', closeSettingsModal);
  els.settingsModal.addEventListener('click', (e) => {
    if (e.target === els.settingsModal) closeSettingsModal();
  });

  els.copyRedirectBtn.addEventListener('click', async () => {
    await navigator.clipboard.writeText(getRedirectUri());
    showToast('הכתובת הועתקה!');
  });

  els.connectSpotifyBtn.addEventListener('click', async () => {
    try {
      await startSpotifyAuth(els.spotifyClientIdInput.value);
    } catch (err) {
      showToast(err.message);
    }
  });

  els.disconnectSpotifyBtn.addEventListener('click', async () => {
    clearSpotifySession();
    await refreshAuthStatus();
    showToast('התנתקת מ-Spotify');
  });

  els.saveGeminiBtn.addEventListener('click', () => {
    saveGeminiKey(els.geminiKeyInput.value);
    showToast(els.geminiKeyInput.value.trim() ? 'מפתח Gemini נשמר מקומית' : 'מפתח Gemini הוסר');
  });

  els.privatePlaylistToggle.addEventListener('change', () => {
    setPlaylistPrivateDefault(els.privatePlaylistToggle.checked);
    showToast(
      els.privatePlaylistToggle.checked
        ? 'פלייליסטים חדשים ייווצרו כפרטיים'
        : 'פלייליסטים חדשים ייווצרו כציבוריים'
    );
  });

  els.sessionOnlyToggle.addEventListener('change', () => {
    const mode = els.sessionOnlyToggle.checked ? 'session' : 'local';
    setStorageMode(mode);
    showToast(
      mode === 'session'
        ? 'מצב פרטיות: נתוני ההתחברות יימחקו בסגירת הדפדפן'
        : 'מצב שמירה מקומית פעיל'
    );
  });

  els.wipeAllDataBtn.addEventListener('click', async () => {
    wipeAllAppData();
    els.spotifyClientIdInput.value = getStoredClientId();
    els.geminiKeyInput.value = '';
    els.privatePlaylistToggle.checked = getPlaylistPrivateDefault();
    els.sessionOnlyToggle.checked = getStorageMode() === 'session';
    await refreshAuthStatus();
    showToast('כל הנתונים המקומיים והאסימונים נמחקו מהדפדפן');
  });

  els.footerLegalBtns.forEach((btn) => {
    btn.addEventListener('click', () => openLegalModal(btn.dataset.legalTab));
  });

  els.legalTabs.forEach((tab) => {
    tab.addEventListener('click', () => switchLegalTab(tab.dataset.legalPanel));
  });

  els.closeLegalBtn.addEventListener('click', closeLegalModal);
  els.legalModal.addEventListener('click', (e) => {
    if (e.target === els.legalModal) closeLegalModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSettingsModal();
      closeLegalModal();
    }
  });
}

async function init() {
  els.appVersionBadge.textContent = APP_VERSION;
  renderPresets();
  loadPreset('german-folk-metal');
  setupEventListeners();

  let justAuthed = false;
  try {
    justAuthed = await handleSpotifyCallbackIfPresent();
  } catch (err) {
    showAuthError(err.message);
    showToast(err.message);
  }

  const isConnected = await refreshAuthStatus();
  if (justAuthed && isConnected) {
    showToast('התחברת ל-Spotify בהצלחה!');
  }
}

init();
