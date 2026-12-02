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
} from './spotify.js?v=11';
import {
  generatePlaylistWithGemini,
  getStoredGeminiKey,
  saveGeminiKey,
  suggestPlaylistMetadataWithGemini,
} from './ai.js?v=11';
import {
  PRESETS,
  deduplicateItems,
  isDuplicateItem,
  parsePodcastListInput,
  parseTextInput,
  suggestPlaylistMetadata,
} from './presets.js?v=11';
import {
  getPlaylistPrivateDefault,
  getStorageMode,
  setPlaylistPrivateDefault,
  setStorageMode,
  wipeAllAppData,
} from './privacy.js?v=11';

const APP_VERSION = 'v1.11.0';

const state = {
  tracks: [],
  podcastResults: [],
  logs: [],
  logFilter: 'all',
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
  openLogsBtn: document.getElementById('openLogsBtn'),
  logCountBadge: document.getElementById('logCountBadge'),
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
  podcastSeasonInput: document.getElementById('podcastSeasonInput'),
  podcastEpisodeNumInput: document.getElementById('podcastEpisodeNumInput'),
  podcastEpisodeInput: document.getElementById('podcastEpisodeInput'),
  podcastDescInput: document.getElementById('podcastDescInput'),
  searchPodcastsBtn: document.getElementById('searchPodcastsBtn'),
  podcastResultsHeader: document.getElementById('podcastResultsHeader'),
  podcastResultsCount: document.getElementById('podcastResultsCount'),
  addAllEpisodesBtn: document.getElementById('addAllEpisodesBtn'),
  podcastResults: document.getElementById('podcastResults'),

  playlistTitle: document.getElementById('playlistTitle'),
  suggestMetaBtn: document.getElementById('suggestMetaBtn'),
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
  logsPanel: document.getElementById('logsPanel'),
  logsSummaryBadge: document.getElementById('logsSummaryBadge'),
  logFilterAll: document.getElementById('logFilterAll'),
  logFilterWarn: document.getElementById('logFilterWarn'),
  clearLogsBtn: document.getElementById('clearLogsBtn'),
  logsList: document.getElementById('logsList'),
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

function formatTimeNow() {
  const d = new Date();
  return d.toLocaleTimeString('he-IL', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function renderLogs() {
  const warnErrorCount = state.logs.filter((l) => l.level === 'warn' || l.level === 'error').length;
  els.logsSummaryBadge.textContent = `${state.logs.length} הודעות`;

  if (warnErrorCount > 0) {
    els.logCountBadge.textContent = String(warnErrorCount);
    els.logCountBadge.classList.remove('hidden');
  } else {
    els.logCountBadge.textContent = '0';
    els.logCountBadge.classList.add('hidden');
  }

  const filtered =
    state.logFilter === 'warn'
      ? state.logs.filter((l) => l.level === 'warn' || l.level === 'error')
      : state.logs;

  if (filtered.length === 0) {
    els.logsList.innerHTML = `<p class="hint">${
      state.logFilter === 'warn'
        ? 'אין כרגע התראות או תקלות.'
        : 'כאן יופיעו התראות, פריטים שלא נמצאו, כפילויות שהוסרו ותקלות.'
    }</p>`;
    return;
  }

  const icons = { info: 'ℹ️', success: '✅', warn: '⚠️', error: '❌' };
  els.logsList.innerHTML = filtered
    .map(
      (entry) => `
      <div class="log-entry log-${escapeHtml(entry.level)}">
        <div class="log-entry-main">
          <div class="log-entry-msg">${icons[entry.level] || 'ℹ️'} ${escapeHtml(entry.message)}</div>
          ${entry.details ? `<div class="log-details">${escapeHtml(entry.details)}</div>` : ''}
        </div>
        <span class="log-time">${escapeHtml(entry.time)}</span>
      </div>
    `
    )
    .join('');
}

function addLog(level, message, details = '') {
  state.logs.unshift({
    time: formatTimeNow(),
    level,
    message,
    details,
  });
  if (state.logs.length > 100) {
    state.logs.length = 100;
  }
  renderLogs();
}

function applySuggestedMetadata(items) {
  const suggestion = suggestPlaylistMetadata(items);
  els.playlistTitle.value = suggestion.title;
  els.playlistDesc.value = suggestion.description;
  addLog('info', `הוצע שם אוטומטי לפלייליסט: "${suggestion.title}"`, suggestion.description);
}

async function handleSuggestMetadata() {
  if (state.tracks.length === 0) {
    showToast('הוסיפי שירים או פרקים קודם כדי להציע שם ותיאור');
    return;
  }

  const hasGemini = Boolean(getStoredGeminiKey());
  if (hasGemini) {
    els.suggestMetaBtn.disabled = true;
    els.suggestMetaBtn.textContent = 'מציע...';
    try {
      const res = await suggestPlaylistMetadataWithGemini(state.tracks);
      if (res?.playlistTitle) els.playlistTitle.value = res.playlistTitle;
      if (res?.playlistDescription) els.playlistDesc.value = res.playlistDescription;
      addLog('success', `הוצע שם חכם (Gemini): "${els.playlistTitle.value}"`, els.playlistDesc.value);
      showToast('שם ותיאור הפלייליסט עודכנו!');
      return;
    } catch (err) {
      addLog('warn', 'הצעת שם עם Gemini נכשלה – הופעלה הצעה אוטומטית מקומית', err.message);
    } finally {
      els.suggestMetaBtn.disabled = false;
      els.suggestMetaBtn.textContent = '✨ הצע שם';
    }
  }

  applySuggestedMetadata(state.tracks);
  showToast('הוצעו שם ותיאור לפי תוכן הפלייליסט!');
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
      const msg = `Spotify חסם את הגישה לחשבון (403). ודאו שכתובת האימייל המדויקת של חשבון ה-Spotify (כפי שמופיעה ב-spotify.com/account/overview) מופיעה ב-User Management ב-Spotify Developer Dashboard, ושבדפדפן בטלפון מחוברים לאותו חשבון בדיוק. פרטי שגיאה: ${err.message}`;
      showAuthError(msg);
      addLog('error', 'החיבור ל-Spotify נחסם (403)', err.message);
    } else {
      showAuthError(`לא ניתן לאמת את החיבור ל-Spotify: ${err.message}`);
      addLog('error', 'שגיאה באימות החיבור ל-Spotify', err.message);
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
    addLog('success', `מחובר ל-Spotify בתור ${user.display_name || user.id}`);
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
    const notFound = [];

    for (const item of parsed) {
      if (item.type === 'track') {
        if (state.spotifyUser) {
          const found = await searchSingleTrack(item.artist, item.title);
          if (found) {
            newTracks.push(found);
          } else {
            const label = `${item.artist} - ${item.title}`;
            notFound.push(label);
            addLog('warn', `לא נמצא שיר ב-Spotify: ${label}`);
          }
        } else {
          newTracks.push({ artist: item.artist, title: item.title });
        }
      } else if (state.spotifyUser) {
        const topTracks = await searchArtistTopTracks(item.artist, perArtist);
        if (topTracks.length > 0) {
          newTracks.push(...topTracks);
        } else {
          notFound.push(item.artist);
          addLog('warn', `לא נמצא אמן או שירים ב-Spotify: ${item.artist}`);
        }
      } else {
        newTracks.push({ artist: item.artist, title: 'השיר המוביל (חברי Spotify לשליפה אוטומטית)' });
      }
    }

    const { items: uniqueItems, removedCount } = deduplicateItems(newTracks);
    if (removedCount > 0) {
      addLog('info', `הוסרו ${removedCount} כפילויות מרשימת השירים`);
    }

    state.tracks = uniqueItems;
    state.lastCreatedPlaylistId = null;
    els.createdResultBanner.classList.add('hidden');
    if (uniqueItems.length > 0) {
      applySuggestedMetadata(uniqueItems);
    }
    renderTracks();

    if (notFound.length > 0) {
      addLog('warn', `${notFound.length} סעיפים מהרשימה לא נמצאו`, notFound.join(' | '));
      showToast(`נוספו ${uniqueItems.length} שירים (${notFound.length} לא נמצאו – ראי פירוט בלוגים)`);
    } else {
      addLog('success', `נבנתה רשימה של ${uniqueItems.length} שירים`);
      showToast(`נוספו ${uniqueItems.length} שירים לרשימה`);
    }
  } catch (err) {
    addLog('error', 'שגיאה בבניית רשימת השירים', err.message);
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
      const notFound = [];
      for (const item of result.tracks || []) {
        if (state.spotifyUser) {
          const match = await searchSingleTrack(item.artist, item.title);
          if (match) resolved.push(match);
          else {
            notFound.push(`${item.artist} - ${item.title}`);
            resolved.push(item);
          }
        } else {
          resolved.push(item);
        }
      }
      const { items: uniqueItems, removedCount } = deduplicateItems(resolved);
      if (removedCount > 0) addLog('info', `הוסרו ${removedCount} כפילויות מתוצאות ה-AI`);
      if (notFound.length > 0) addLog('warn', `${notFound.length} שירים מהמלצת AI לא נמצאו בחיפוש הראשוני`, notFound.join(' | '));
      state.tracks = uniqueItems;
      state.lastCreatedPlaylistId = null;
      els.createdResultBanner.classList.add('hidden');
      renderTracks();
      addLog('success', `נוצר פלייליסט חכם עם ${uniqueItems.length} שירים`);
      showToast(`נוצר פלייליסט עם ${uniqueItems.length} שירים!`);
    } else if (state.spotifyUser && topic) {
      const tracks = await searchTracksByTopic(topic, trackCount);
      const { items: uniqueItems, removedCount } = deduplicateItems(tracks);
      if (removedCount > 0) addLog('info', `הוסרו ${removedCount} כפילויות מחיפוש הנושא`);
      state.tracks = uniqueItems;
      state.lastCreatedPlaylistId = null;
      els.createdResultBanner.classList.add('hidden');
      if (uniqueItems.length > 0) applySuggestedMetadata(uniqueItems);
      else els.playlistTitle.value = topic;
      renderTracks();
      addLog('success', `נמצאו ${uniqueItems.length} שירים לנושא "${topic}"`);
      showToast(`נמצאו ${uniqueItems.length} שירים ב-Spotify`);
    } else {
      showToast('לניתוח תמונה/נושא חופשי הגדירי מפתח Gemini בהגדרות, או התחברי ל-Spotify');
      openSettingsModal();
    }
  } catch (err) {
    addLog('error', 'שגיאה ביצירת פלייליסט חכם', err.message);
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
  const criteria = {
    show: els.podcastShowInput.value.trim(),
    season: els.podcastSeasonInput.value.trim(),
    episodeNumber: els.podcastEpisodeNumInput.value.trim(),
    episodeTitle: els.podcastEpisodeInput.value.trim(),
    description: els.podcastDescInput.value.trim(),
  };

  if (!criteria.show && !criteria.season && !criteria.episodeNumber && !criteria.episodeTitle && !criteria.description) {
    showToast('הזיני לפחות פרט אחד לחיפוש (שם פודקאסט, פרק, עונה או תיאור)');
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
    state.podcastResults = await searchPodcastEpisodes(criteria, 10);
    renderPodcastResults();
    const summary = [
      criteria.show && `פודקאסט: ${criteria.show}`,
      criteria.season && `עונה: ${criteria.season}`,
      criteria.episodeNumber && `פרק: ${criteria.episodeNumber}`,
      criteria.episodeTitle && `שם: ${criteria.episodeTitle}`,
      criteria.description && `תיאור: ${criteria.description}`,
    ]
      .filter(Boolean)
      .join(' | ');
    if (state.podcastResults.length === 0) {
      addLog('warn', 'לא נמצאו פרקי פודקאסט בחיפוש הידני', summary);
      showToast('לא נמצאו פרקים תואמים (פרטים בלוגים)');
    } else {
      addLog('info', `נמצאו ${state.podcastResults.length} פרקי פודקאסט בחיפוש`, summary);
    }
  } catch (err) {
    addLog('error', 'שגיאה בחיפוש פודקאסט', err.message);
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

  const parsed = parsePodcastListInput(raw);
  const perShow = Number(els.episodesPerShow.value) || 1;
  els.parsePodcastListBtn.disabled = true;
  els.parsePodcastListBtn.textContent = 'מחפש פודקאסטים...';

  try {
    const newItems = [];
    const notFound = [];

    if (!state.spotifyUser) {
      addLog('info', 'מצב לא מחובר: נוספו רשומות פודקאסט במצב לא מקוון. חברי Spotify לשליפה אוטומטית.');
    }

    for (const entry of parsed) {
      if (state.spotifyUser) {
        if (entry.hasSpecificEpisode) {
          const found = await searchSingleEpisode(entry);
          if (found) {
            newItems.push(found);
          } else {
            notFound.push(`שורה ${entry.lineNumber}: ${entry.rawLine}`);
            addLog('warn', `פודקאסט/פרק לא נמצא (שורה ${entry.lineNumber})`, entry.rawLine);
          }
        } else {
          const episodes = await searchPodcastEpisodes(entry, perShow);
          if (episodes.length > 0) {
            newItems.push(...episodes);
          } else {
            notFound.push(`שורה ${entry.lineNumber}: ${entry.rawLine}`);
            addLog('warn', `פודקאסט לא נמצא (שורה ${entry.lineNumber})`, entry.rawLine);
          }
        }
      } else {
        const offlineTitle =
          entry.episodeTitle ||
          (entry.episodeNumber ? `פרק ${entry.episodeNumber}` : 'הפרק האחרון (חברי Spotify לשליפה אוטומטית)');
        newItems.push({
          itemType: 'episode',
          artist: entry.show || 'פודקאסט',
          title: offlineTitle,
          searchCriteria: entry,
        });
      }
    }

    const { items: uniqueItems, removedCount } = deduplicateItems(newItems);
    if (removedCount > 0) {
      addLog('info', `הוסרו ${removedCount} כפילויות מרשימת הפודקאסטים`);
    }

    state.tracks = uniqueItems;
    state.lastCreatedPlaylistId = null;
    els.createdResultBanner.classList.add('hidden');
    if (uniqueItems.length > 0) {
      applySuggestedMetadata(uniqueItems);
    }
    renderTracks();

    if (notFound.length > 0) {
      addLog('warn', `${notFound.length} סעיפי פודקאסט לא נמצאו`, notFound.join(' | '));
      showToast(`נמצאו ${uniqueItems.length} פרקים (${notFound.length} סעיפים לא נמצאו – ראי לוגים)`);
    } else {
      addLog('success', `נוספו ${uniqueItems.length} פרקי פודקאסט לפלייליסט`);
      showToast(`נוספו ${uniqueItems.length} פרקים לרשימה`);
    }
  } catch (err) {
    addLog('error', 'שגיאה בחיפוש רשימת פודקאסטים', err.message);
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
    const seenUris = new Set();
    let skippedDuplicates = 0;

    for (let i = 0; i < state.tracks.length; i++) {
      const track = state.tracks[i];
      if (track.uri) {
        if (seenUris.has(track.uri)) {
          skippedDuplicates += 1;
          continue;
        }
        seenUris.add(track.uri);
        uris.push(track.uri);
      } else {
        const found =
          track.itemType === 'episode'
            ? await searchSingleEpisode(
                track.searchCriteria || { show: track.artist, episodeTitle: track.title }
              )
            : await searchSingleTrack(track.artist, track.title);
        if (found) {
          state.tracks[i] = found;
          if (seenUris.has(found.uri)) {
            skippedDuplicates += 1;
            continue;
          }
          seenUris.add(found.uri);
          uris.push(found.uri);
        } else {
          addLog('warn', `לא נמצא ב-Spotify ולכן דולג: ${track.artist} - ${track.title}`);
        }
      }
    }

    const { items: uniqueTracks, removedCount } = deduplicateItems(state.tracks);
    state.tracks = uniqueTracks;
    if (skippedDuplicates > 0 || removedCount > 0) {
      addLog('info', `סוננו ${Math.max(skippedDuplicates, removedCount)} כפילויות לפני השליחה ל-Spotify`);
    }

    renderTracks();

    if (uris.length === 0) {
      throw new Error('לא נמצאו שירים או פרקים תואמים ב-Spotify');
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
    addLog('success', `הפלייליסט "${playlist.name}" נוצר ב-Spotify עם ${uris.length} פריטים`, url);
    showToast(`הפלייליסט "${playlist.name}" נוצר בהצלחה!`);
  } catch (err) {
    addLog('error', 'שגיאה ביצירת הפלייליסט ב-Spotify', err.message);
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
  els.podcastSeasonInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearchPodcasts();
  });
  els.podcastEpisodeNumInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearchPodcasts();
  });
  els.podcastEpisodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearchPodcasts();
  });
  els.podcastDescInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearchPodcasts();
  });
  els.addAllEpisodesBtn.addEventListener('click', () => {
    if (state.podcastResults.length === 0) return;
    let added = 0;
    let skipped = 0;
    for (const ep of state.podcastResults) {
      if (isDuplicateItem(state.tracks, ep)) {
        skipped += 1;
      } else {
        state.tracks.push({ ...ep });
        added += 1;
      }
    }
    renderTracks();
    if (skipped > 0) {
      addLog('info', `דולגו ${skipped} פרקים כפולים שכבר הופיעו בפלייליסט`);
    }
    showToast(
      skipped > 0
        ? `נוספו ${added} פרקים (${skipped} כפילויות דולגו)`
        : `נוספו ${added} פרקים לפלייליסט`
    );
  });
  els.podcastResults.addEventListener('click', (e) => {
    const btn = e.target.closest('.add-episode-btn');
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    const ep = state.podcastResults[idx];
    if (!ep) return;
    if (isDuplicateItem(state.tracks, ep)) {
      addLog('info', `דולגה הוספה כפולה: ${ep.title}`);
      showToast('הפרק כבר קיים בפלייליסט');
      return;
    }
    state.tracks.push({ ...ep });
    renderTracks();
    showToast(`נוסף: ${ep.title}`);
  });
  els.createSpotifyBtn.addEventListener('click', handleCreateInSpotify);
  els.updateSpotifyNameBtn.addEventListener('click', handleUpdateSpotifyName);
  els.suggestMetaBtn.addEventListener('click', handleSuggestMetadata);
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
    const candidate = { itemType: 'track', artist, title };
    if (isDuplicateItem(state.tracks, candidate)) {
      addLog('info', `דולגה הוספה כפולה: ${artist} - ${title}`);
      showToast('הפריט כבר קיים בפלייליסט');
      return;
    }
    state.tracks.push(candidate);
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

  els.openLogsBtn.addEventListener('click', () => {
    els.logsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  els.logFilterAll.addEventListener('click', () => {
    state.logFilter = 'all';
    els.logFilterAll.classList.add('active-filter');
    els.logFilterWarn.classList.remove('active-filter');
    renderLogs();
  });

  els.logFilterWarn.addEventListener('click', () => {
    state.logFilter = 'warn';
    els.logFilterWarn.classList.add('active-filter');
    els.logFilterAll.classList.remove('active-filter');
    renderLogs();
  });

  els.clearLogsBtn.addEventListener('click', () => {
    state.logs = [];
    renderLogs();
    showToast('הלוגים נוקו');
  });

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
  renderLogs();
  setupEventListeners();

  let justAuthed = false;
  try {
    justAuthed = await handleSpotifyCallbackIfPresent();
  } catch (err) {
    showAuthError(err.message);
    addLog('error', 'כשל באימות OAuth מ-Spotify', err.message);
    showToast(err.message);
  }

  const isConnected = await refreshAuthStatus();
  if (justAuthed && isConnected) {
    showToast('התחברת ל-Spotify בהצלחה!');
  }
}

init();
