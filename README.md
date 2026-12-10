# FrogiesArcade Multi-Worker Mesh & Reconstructed Source

Cloudflare Workers architecture for [FrogiesArcade/FrogiesArcade-v3-Portable](https://github.com/FrogiesArcade/FrogiesArcade-v3-Portable) and the live `frogiesarcade.win` (`v4.35.5`) site, spreading load across **7 Workers** connected via **Cloudflare Service Bindings**.

## Multi-Worker Architecture

1. **`frogie-arcade-worker`** (`src/index.ts`, `cloudflare.config.ts`) — Public Gateway Router:
   - Handles `/redirect2` &rarr; `/class?domain=roblox`, `/redirect10` &rarr; `/uv/education/...`, and `/index.html` &rarr; `404`.
   - Routes `/api/onlineusers` and `/api/announcements/` &rarr; `REALTIME_WORKER`.
   - Routes core UI, HTML, CSS, JS, proxy engine bundles, and `cloakfont` requests &rarr; `UI_WORKER` (serving directly from Cloudflare Edge Static Assets).
   - Routes missing assets, 209 self-hosted games (`/stuff/selfhosted/*`, `/cdn/*`), and the 8 regional Wisp relays (`/tvv4up/`, `/c0vsgo/`, `/0t425w/`, `/9dyy9e/`, `/fjmrut/`, `/v1bmez/`, `/tt198v/`, `/29pdos/`) deterministically across 4 proxy shards (`PROXY_SHARD_1`..`PROXY_SHARD_4`).
2. **`frogie-ui-worker`** (`workers/ui-worker/src/index.ts`) — Serves the 59 reconstructed core HTML/CSS/JS/font/`$lumenjet` files from Workers Static Assets and handles `/calculus/:region` rewrites.
3. **`frogie-realtime-worker`** (`workers/realtime-worker/src/index.ts`) — SQLite Durable Object (`OnlineUsersHub`) with WebSocket Hibernation API serving `/api/onlineusers` and `/api/announcements/`.
4. **`frogie-proxy-shard-1` .. `frogie-proxy-shard-4`** (`workers/proxy-shard/src/index.ts`) — 4 dedicated upstream proxy Workers handling heavy media/games and Wisp WebSocket relays (2 regions per shard).

## Decompiled & Reconstructed Reference

- **`decompiled/portable-index.js`**: Deobfuscated Node.js/Express source code of `FrogiesArcade-v3-Portable/index.js`.
- **`reconstructed/ARCHITECTURE.md`**: Architectural breakdown of `frogiesarcade.win` (`v4.35.5`).
- **`reconstructed/client/`**: 59 streamed client HTML, CSS, first-party JS, `$lumenjet`/`FluxClient` bundles, Service Worker (`l6xsg4.js`), and `cloakfont` TTF fonts.
- **`reconstructed/server/index.js`**: Reconstructed Express + WebSocket server layout inferred from the client contracts.

## Development

```bash
npm run dev        # Start local Workers dev server (cf dev)
npm test           # Run Vitest suite in the Workers runtime
npm run check      # Generate binding types and run format/lint/typecheck
npm run build      # Build production Worker bundle (cf build)
npm run deploy     # Deploy to Cloudflare (cf deploy)
```
