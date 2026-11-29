# Privacy Policy / מדיניות פרטיות

_Last updated: November 29, 2026_

## Summary (עברית)

- **ללא שרת אחורי וללא מעקב**: האפליקציה רצה במלואה בדפדפן שלך (Client-Side) ואינה אוספת, שומרת או מוכרת מידע אישי, ללא עוגיות מעקב (Tracking Cookies) וללא כלי אנליטיקה.
- **אחסון מקומי בלבד בדפדפן**: נתוני ההתחברות וההעדפות נשמרים מקומית אצלך בדפדפן תחת מפתחות `ps_*`. ניתן לעבור בהגדרות למצב **סשן בלבד (`sessionStorage`)** כדי שיימחקו בסגירת הדפדפן, או למחוק הכל בלחיצת כפתור.
- **תקשורת ישירה מול צד שלישי רק ביוזמתך**:
  - **Spotify AB**: בעת התחברות, חיפוש שירים ויצירת פלייליסטים (`accounts.spotify.com`, `api.spotify.com`).
  - **Google LLC (אופציונלי)**: שימוש ב-Gemini API (`generativelanguage.googleapis.com`) מתבצע רק אם הזנת מפתח API משלך ולחצת על יצירת פלייליסט חכם; גופנים נטענים מ-Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`).
- **ברירת מחדל פרטית**: פלייליסטים נוצרים כ**פרטיים (`public: false`)** כברירת מחדל (ניתן לשינוי בהגדרות).
- **ביטול הרשאות**: ניתן לבטל בכל עת את הגישה של האפליקציה לחשבון Spotify בכתובת https://www.spotify.com/account/apps/.

---

## Detailed Privacy Policy (English)

### 1. Zero Server Collection & Zero Tracking
Playlist Studio is a static web application hosted on GitHub Pages (or run locally via `server.mjs`). The application author does **not** operate any backend database, analytics service, advertising tracker, or logging server. No personal data, playlists, prompts, or uploaded images are ever sent to or stored by the author.

### 2. Local Browser Storage (`ps_*` Keys)
To function smoothly in your browser, Playlist Studio stores only the following local keys:

| Key | Purpose | Storage |
| --- | --- | --- |
| `ps_storage_mode` | Storage preference (`local` or `session`) | `localStorage` |
| `ps_playlist_private` | Default playlist privacy (`true` / `false`) | `localStorage` |
| `ps_spotify_client_id` | Spotify PKCE Client ID entered by user | `localStorage` |
| `ps_spotify_verifier` | Temporary PKCE verifier (removed after callback) | `localStorage` or `sessionStorage` |
| `ps_spotify_oauth_state` | Temporary OAuth CSRF state (removed after callback) | `localStorage` or `sessionStorage` |
| `ps_spotify_access_token` | Short-lived Spotify OAuth access token | `localStorage` or `sessionStorage` |
| `ps_spotify_refresh_token` | Spotify OAuth refresh token | `localStorage` or `sessionStorage` |
| `ps_spotify_expires_at` | Access token expiration timestamp | `localStorage` or `sessionStorage` |
| `ps_gemini_api_key` | Optional user-supplied Gemini API key | `localStorage` or `sessionStorage` |

You can switch to **Session-only storage** (`sessionStorage`) or delete every `ps_*` key from both `localStorage` and `sessionStorage` at any time from **⚙️ הגדרות -> פרטיות ואבטחה**.

### 3. Third-Party Services Contacted on User Action
- **Spotify Web API (`accounts.spotify.com`, `api.spotify.com`)**: Only contacted when you connect your Spotify account, search tracks, or create playlists. Governed by Spotify's Privacy Policy and Developer Terms.
- **Google Gemini API (`generativelanguage.googleapis.com`)**: Only contacted if you manually enter your own Gemini API key and click the smart generation button. Your text prompt and optional uploaded image are sent directly from your browser to Google's API. Governed by Google's API Terms and Privacy Policy.
- **Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`)**: Loaded for UI typography (`Heebo` and `Inter`).

### 4. Your Controls & Revocation
- **Default Private Playlists**: New playlists default to private (`public: false`).
- **Wipe Local Data**: Click **"מחק את כל הנתונים המקומיים מהדפדפן"** inside Settings to erase all stored tokens, keys, and preferences immediately.
- **Revoke Spotify Access**: Visit https://www.spotify.com/account/apps/ at any time to revoke OAuth permissions for this app.
