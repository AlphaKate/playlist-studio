const STORAGE_MODE_KEY = 'ps_storage_mode';
const PLAYLIST_PRIVATE_KEY = 'ps_playlist_private';

const SENSITIVE_KEYS = [
  'ps_spotify_access_token',
  'ps_spotify_refresh_token',
  'ps_spotify_expires_at',
  'ps_spotify_verifier',
  'ps_spotify_oauth_state',
  'ps_gemini_api_key',
];

export function getStorageMode() {
  return localStorage.getItem(STORAGE_MODE_KEY) === 'session' ? 'session' : 'local';
}

export function getSecretStorage() {
  return getStorageMode() === 'session' ? sessionStorage : localStorage;
}

export function setStorageMode(mode) {
  if (mode !== 'session' && mode !== 'local') {
    throw new Error('Invalid storage mode');
  }

  const prevMode = getStorageMode();
  if (prevMode !== mode) {
    const oldStore = prevMode === 'session' ? sessionStorage : localStorage;
    const newStore = mode === 'session' ? sessionStorage : localStorage;

    for (const key of SENSITIVE_KEYS) {
      const val = oldStore.getItem(key);
      if (val !== null) {
        newStore.setItem(key, val);
      }
      oldStore.removeItem(key);
    }
  }

  localStorage.setItem(STORAGE_MODE_KEY, mode);
}

export function getPlaylistPrivateDefault() {
  return localStorage.getItem(PLAYLIST_PRIVATE_KEY) !== 'false';
}

export function setPlaylistPrivateDefault(isPrivate) {
  localStorage.setItem(PLAYLIST_PRIVATE_KEY, isPrivate ? 'true' : 'false');
}

export function readSecretKey(key) {
  const activeVal = getSecretStorage().getItem(key);
  if (activeVal !== null) return activeVal;
  if (getStorageMode() === 'session') {
    return localStorage.getItem(key);
  }
  return null;
}

export function writeSecretKey(key, value) {
  const otherStore = getStorageMode() === 'session' ? localStorage : sessionStorage;
  otherStore.removeItem(key);
  getSecretStorage().setItem(key, value);
}

export function removeSecretKey(key) {
  localStorage.removeItem(key);
  sessionStorage.removeItem(key);
}

function removePsKeysFrom(storage) {
  const keysToRemove = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith('ps_')) {
      keysToRemove.push(k);
    }
  }
  keysToRemove.forEach((k) => storage.removeItem(k));
}

export function wipeAllAppData() {
  removePsKeysFrom(localStorage);
  removePsKeysFrom(sessionStorage);
}
