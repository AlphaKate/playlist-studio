# Playlist Studio ♫

A privacy-first, open-source web application (Hebrew RTL UI) for turning artist lists, topics, or screenshots into curated Spotify playlists.

- **Live App (GitHub Pages):** https://alphakate.github.io/playlist-studio/
- **Source Repository:** https://github.com/AlphaKate/playlist-studio

## Features

- **Artist / Track List Parser**: Paste numbered or bulleted artist lists or `Artist - Song` lines and fetch matching tracks from Spotify.
- **Topic & Image AI Curation (Optional BYOK)**: Enter an optional Gemini API key to generate playlists from free-form prompts or screenshots (e.g. Instagram Reels).
- **Built-in Presets**: Ready-to-use curated templates (including *German Folk Metal – Top 10*, *Nordic & Viking Folk Anthems*, *Israeli Rock Classics*, *Night Drive Synthwave*).
- **1-Click Spotify Playlist Creation**: Uses Spotify Web API OAuth 2.0 PKCE (`POST /me/playlists` and `POST /playlists/{id}/items`) directly from the browser.
- **Export & Portability**: Copy clean text lists, export formula-safe CSV files, or open any track directly in Spotify.
- **Privacy & Security Controls**: Defaults to private playlists, supports ephemeral session-only storage (`sessionStorage`), 1-click full data wipe, strict CSP, and OAuth `state` CSRF verification.

## Quick Setup

### Run Locally
Requires Node.js (no `npm install` needed — zero external dependencies):

```bash
node server.mjs
```

Then open `http://127.0.0.1:5173/`.

### Connect Spotify (OAuth 2.0 PKCE)
1. Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and click **Create app**.
2. Add your Redirect URI (e.g., `https://alphakate.github.io/playlist-studio/` or `http://127.0.0.1:5173/`).
3. Enable **Web API** and copy your **Client ID** into **⚙️ הגדרות**.
4. While your app is in Spotify **Development Mode**, add each tester's Spotify email under **Settings -> User Management**.

### Optional Gemini API Key
You may optionally enter a Gemini API key in **⚙️ הגדרות** to analyze uploaded screenshots or free-text prompts. For hosted deployments, restrict your key by **HTTP referrer** in Google Cloud / AI Studio.

## Legal, Trademark & Copyright Disclaimer

- **Open Source License**: Released under the [MIT License](./LICENSE). Provided `"AS IS"` without warranty of any kind.
- **No Affiliation**: Playlist Studio is an independent open-source project and is **not affiliated with, endorsed by, or sponsored by Spotify AB or Google LLC**. All product names, logos, and trademarks belong to their respective owners.
- **Copyright & Media**: This application does **not** host, store, copy, download, or stream copyrighted audio files. It interacts exclusively with official public APIs to retrieve track metadata and create playlists inside the user's own authorized Spotify account.
- **User Responsibility**: Users are responsible for the prompts, lists, and images they provide and for complying with Spotify's and Google's respective Terms of Service.
- **Privacy & Security**: See [PRIVACY.md](./PRIVACY.md) and [SECURITY.md](./SECURITY.md).
