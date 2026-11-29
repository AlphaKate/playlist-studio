# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `main` (GitHub Pages) | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability in **Playlist Studio**, please report it privately rather than opening a public issue:

- Use GitHub Security Advisories:
  https://github.com/AlphaKate/playlist-studio/security/advisories/new

Please include a clear description of the vulnerability, reproduction steps, and potential impact.

## Security Architecture

Playlist Studio is a **100% static client-side Single-Page Application (SPA)** with zero backend database or server-side credential storage:

1. **OAuth 2.0 PKCE (`S256`) + CSRF `state` Validation**
   - Authentication uses Authorization Code Flow with PKCE (`S256` SHA-256 code challenge) and a single-use cryptographic `state` parameter verified on callback to prevent CSRF and token-replay attacks.
   - No `client_secret` is ever embedded or transmitted.
2. **Strict Content Security Policy (CSP) & Referrer Isolation**
   - Enforced via `<meta http-equiv="Content-Security-Policy">` (and HTTP headers in `server.mjs`) with `default-src 'self'`, `script-src 'self'`, `object-src 'none'`, and zero `'unsafe-inline'` scripts or styles.
   - `Referrer-Policy: no-referrer` prevents leaking page URLs or OAuth callback parameters to third-party origins.
3. **Ephemeral Session Storage Mode & 1-Click Wipe**
   - Users can toggle **Session-only storage** (`sessionStorage`) in Settings so OAuth tokens and optional Gemini API keys are automatically cleared when the browser tab/window closes.
   - Users can wipe all `ps_*` keys across both `localStorage` and `sessionStorage` in 1 click.
4. **Output & Export Hardening**
   - Dynamic track metadata rendered to HTML is escaped (`escapeHtml`).
   - External URLs are validated to allow only `https://open.spotify.com/` links and `https://` album art URLs.
   - CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
   - Uploaded images are size-capped at 5 MB before processing.
5. **Local Dev Server (`server.mjs`) Hardening**
   - Restricts HTTP methods to `GET`/`HEAD`, enforces strict `path.resolve` directory-traversal boundaries, and sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy`, `Referrer-Policy`, and `Content-Security-Policy`.

## Bring Your Own Key (BYOK) Guidance

- **Spotify Client ID**: In OAuth 2.0 PKCE for public SPAs, a `client_id` is a public identifier (never a secret). Forks or self-hosted deployments should register their own Spotify Developer App and Client ID at https://developer.spotify.com/dashboard.
- **Optional Gemini API Key**: Stored solely in the user's browser (`localStorage` or `sessionStorage`). If used on a hosted origin, we strongly recommend restricting the key in Google Cloud / AI Studio using **HTTP referrer restrictions** (e.g. `https://alphakate.github.io/*`) and API restrictions (`Generative Language API` only).
