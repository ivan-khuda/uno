# UNO Tabletop — Multiplayer Rooms over WebSockets

Real-time multiplayer UNO with shareable 5-letter rooms, live public lobby browser, house-rule toggles, optional AI bots, session reconnection, chat/reactions, color-blind friendly cards, and synthesized sound effects.

Built with **zero external npm dependencies** — just Node.js (`>=18`), a spec-compliant RFC 6455 WebSocket server (`server/ws.js`), and vanilla HTML/CSS/JS served from the same process.

## Quick Start

```bash
npm start
# Open http://localhost:3000
```

Open two browser tabs (each tab has its own `sessionStorage` session) or click **+ Add Bot** inside a room to play right away.

### Development & Tests

```bash
npm run dev   # auto-reload with node --watch
npm test      # unit + real WebSocket end-to-end tests
```

## Features

- **Rooms (2–10 players):** 5-character room codes, shareable `/?room=ABCDE` invite links, public lobby browser, or private code-only rooms.
- **Server-authoritative UNO engine:** Standard 108-card deck; opponents never receive your card faces (only `handCount`).
- **House rules (host-controlled):**
  - Stack `+2` on `+2` and `+4` on `+2/+4`
  - Draw until playable (vs single draw)
  - Turn timer (`Off / 20s / 30s / 45s`) with auto-draw
  - Public vs private room listing
- **UNO! & Catch:** Call `UNO!` (`U`) at 1 card (or pre-arm at 2 cards on your turn). Catch opponents who forget for a **+2 penalty**.
- **Reconnect support:** Refreshing or briefly disconnecting keeps your seat and hand for 60 seconds.
- **AI Bots:** Host can add bots in the lobby to test or fill empty seats.
- **Single-process deployment:** Serves static UI, `/health`, and WebSocket `/ws` on the same `PORT` — no CORS headaches.

## Where Can This Be Hosted?

Because WebSockets need a **persistent stateful connection** (rooms live in memory and broadcast instantly), **static/serverless hosts like GitHub Pages or standard Vercel Functions won't work directly** for the backend.

This app is ready to deploy as a single service on any WebSocket-capable host:

| Host | Cost / Free Tier | Cold Starts | Best For | Deploy |
| :--- | :--- | :--- | :--- | :--- |
| **Render** (Web Service) | Free tier available | Sleeps after ~15m idle (~30–60s wake) | Fastest zero-cost demo with friends | Push repo & use included [`render.yaml`](render.yaml) |
| **Fly.io** | Pay-as-you-go (pennies for small usage) | Always-on or fast auto-start (~1s) | Low-latency multiplayer near players | `fly launch` (auto-uses [`Dockerfile`](Dockerfile)) |
| **Railway** | Free trial, then ~$5/mo usage | No forced sleep on paid plans | Simplest GitHub auto-deploy | Connect repo; Railway runs `npm start` |
| **Koyeb / DigitalOcean App Platform** | Free nano / low fixed tier | Minimal | Predictable container hosting | Deploy from [`Dockerfile`](Dockerfile) |
| **VPS (Hetzner / Oracle Free Tier + Caddy)** | ~$4/mo (or Oracle free ARM) | None (always-on) | Full control, zero sleep, huge headroom | Run Node or Docker behind Caddy (`wss://` auto-TLS) |
| **Cloudflare Workers + Durable Objects** | Generous free tier | None (global edge) | Best long-term serverless scaling | Requires adapting the in-memory `Map` of rooms into 1 Durable Object per room code |

### Split Hosting (Optional)

If you want to host the frontend separately on Vercel/Netlify/Cloudflare Pages and only run the Node WebSocket server on Render/Fly/Railway, pass the WebSocket URL via `?ws=wss://your-server.example/ws` or define `window.UNO_WS_URL` before loading `app.js`.

### Scaling Beyond 1 Server Instance

Rooms are currently stored in process memory (`rooms = new Map()`), which easily handles thousands of concurrent players on a single Node instance. If you ever run multiple replicas:
- Enable **sticky sessions** per room code, or
- Move room state / pub-sub to **Redis** or **Cloudflare Durable Objects**.

### Health Check & Environment Variables

- `PORT` — HTTP & WebSocket port (defaults to `3000`).
- `HOST` — Bind address (defaults to `0.0.0.0`).
- `GET /health` — Returns `{ status: "ok", rooms, players, uptime }`.

## Project Structure

```
server/
  ws.js      # Zero-dependency RFC 6455 WebSocket server + heartbeat
  game.js    # Server-authoritative UNO engine & bot AI
  index.js   # Static server, /health endpoint, room & reconnect wiring
public/
  index.html # Lobby, waiting room, game table, native <dialog> modals
  styles.css # Emerald felt tabletop, crisp UNO cards, responsive layout
  app.js     # WebSocket client, auto-reconnect, sound synth, keyboard shortcuts
  favicon.svg
test/
  game.test.js # Unit tests for UNO rules & edge cases
  ws.test.js   # End-to-end tests with real WebSocket clients
```
