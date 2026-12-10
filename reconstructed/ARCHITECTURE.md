# Reconstructed Source Architecture (`frogiesarcade.win` v4.35.5)

Reconstructed from the live HTML, CSS, JavaScript, and WebSocket contracts streamed through the Cloudflare Worker reverse proxy (`https://frogiesarcade.win`).

## 1. Version & Differences from `FrogiesArcade/v3`

- **Live Version**: `4.35.5` (from `const version = "4.35.5"` in `client/index.html`)
- **Proxy Engine**: Replaced Ultraviolet (`1.0.11`) + TompHTTP Bare (`/bare/`) with **`FrogProxy`** (`client/1nd2h/uq079set.js`) powered by:
  - `$lumenjet` (`/toj9sr/xlsdptsb8u.js`): Scramjet-based client DOM/URL rewriter
  - `$lumenjetConductor` (`/6curt/6g43bmqi.js`, SW bundle `/za9eu/9jq8ere3.js`): Page &harr; Service Worker RPC bridge
  - `$lumenjetUtils` (`/rxcb2/ma9gw3zy.js`): `HttpCachePlugin`, `UrlWatcherPlugin`, `CatchEscapedLinksPlugin`
  - `FluxClient` (`/m3fhr/gtaaf7kh.mjs`): Libcurl/Epoxy Wisp WebSocket transport
  - Service Worker (`/l6xsg4.js`): Scope `/`, prefix `/7f5m14/171y8v/`, with `$keepalive$` and `$conductor$swrevive` session recovery
- **Regional Wisp Relays** (configured in `PATHS.relay` inside `client/1nd2h/uq079set.js`):
  - `default`: `/tvv4up/` (Dallas, Texas)
  - `nyc`: `/c0vsgo/` (NYC / Silicon Valley)
  - `sv`: `/0t425w/`
  - `stockholm`: `/9dyy9e/`
  - `tokyo`: `/fjmrut/`
  - `montreal`: `/v1bmez/`
  - `singapore`: `/tt198v/`
  - `telaviv`: `/29pdos/`

## 2. Reconstructed Client Structure (`reconstructed/client/`)

- **Pages**:
  - `index.html`: Home search bar, region selector (`localStorage.calculusregion`), quick apps, update modal, mobile sizer modal, Firebase Auth profile badge, and `/api/onlineusers` counter.
  - `calculus.html`: Proxy browser viewport (`/calculus` and `/calculus/<region>`) using `FrogProxy.createFrame` (`client/stuff/js/frame.js`).
  - `algebra.html` & `embed.html`: Fullscreen proxied app embed (`/embed.html#<url>` using `client/stuff/js/embed.js`).
  - `math/index.html` & `reading/index.html`: Games (240+ entries) and Apps catalogs, launching either proxied URLs via `/algebra.html?url=...` (including `https://nowgg.fun/...`) or self-hosted WebGL/HTML5 bundles via `/iframe.html?url=/stuff/selfhosted/...`.
  - `iframe.html`, `settings.html`, `partners.html`, `extras.html`, `extras/{credits,dmca,support}.html`, `privacy.html`, `profile/index.html`.
- **Cloak Fonts**:
  - `client/stuff/js/frontpage.js` writes `"RgOUnt'i wgYwAt X4"` and `"itwgYN wpJkNnpU..."`, which visually render as `"frogie's arcade v4"` and `"search freely..."` via custom glyph-remapped TTF fonts (`/stuff/fonts/cloakfont/title.ttf` and `search.ttf` in `client/stuff/css/styles.css`).
- **Core Client Scripts (`client/stuff/js/`)**:
  - `loading.js`: `MutationObserver` loading bar + saved theme/mobile setting initialization.
  - `settings.js`: Tab cloaking, panic key, `about:blank` cloaker, anti-Deledao toggle, and theme loader (`teto`, `miku`, `neru`, `mexi`, `pdidzy`, `purple`, `sakura`, `solo`, `szvy`, `truffled`).
  - `frame.js` & `embed.js`: `FrogProxy.createFrame` wrappers and navigation controls.
  - `alert.js`: Connects to `WS /api/announcements/` for toast announcements.
  - `exportindexeddb.js` / `importindexeddb.js`: IndexedDB game save backup/restore.

## 3. Reconstructed Backend (`reconstructed/server/index.js`)

Documents the Express + WebSocket routes observed from the streamed client:
- Static serving for all HTML/CSS/JS/assets
- `GET /calculus` and `GET /calculus/:region` serving `calculus.html`
- `WS /api/onlineusers` broadcasting `{ users: number }`
- `WS /api/announcements/` broadcasting announcement text
- Regional Wisp WebSocket relays on `/tvv4up/`, `/c0vsgo/`, `/0t425w/`, `/9dyy9e/`, `/fjmrut/`, `/v1bmez/`, `/tt198v/`, `/29pdos/`
