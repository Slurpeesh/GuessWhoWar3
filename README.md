# GuessWhoWar3

A multiplayer Warcraft III voice quiz with rooms, rounds, scores, chat, and audio replay.

**Stack:** React 19, Redux Toolkit, Tailwind CSS 4, Vite 8, Node.js, Socket.IO, TypeScript 6, and Vitest 5.

## Local setup

Requires **Node.js 24.x**, npm, and a browser with AAC support. Run these commands from the project root:

```sh
npm ci --prefix Backend
npm ci --prefix Frontend
```

Create `Frontend/.env.development.local`:

```dotenv
VITE_BACKEND_URL=http://127.0.0.1:6122
```

Start each service in a separate terminal:

```sh
npm start --prefix Backend
```

```sh
npm run dev --prefix Frontend
```

Open <http://127.0.0.1:3000>. Backend health check: <http://127.0.0.1:6122/healthz> returns `200 OK`. Both services restart or update on changes; stop with `Ctrl+C`.

## Playing

1. Choose **Host**, enter your name, round count, round time (1-300 seconds), and player limit (including the host).
2. Share the room ID. Other players choose **Join** and enter it; separate browser tabs work for local testing.
3. Press **Start**, listen, and select a unit. Answers are submitted when the timer expires. **Repeat sound** replays the clip.
4. Each correct answer earns one point. After the results, the host can select **To lobby**.

The host chooses the round time; defaults are 5 seconds in development builds and 20 seconds in production builds. Players cannot join an active game. Host disconnection closes the room; restarting Backend clears all rooms and scores.

## Configuration

| Variable | Purpose |
| --- | --- |
| `VITE_BACKEND_URL` | Frontend's Backend URL; highest priority. |
| `DEV_BACKEND_URL` | Legacy fallback URL in development. |
| `BACKEND_URL` | Legacy fallback URL in other modes. |
| `PORT` | Backend port, default `6122`; set in the process environment. Backend does not load `.env` files. |

Restart Vite after changing its environment. If you change Backend's port, update the Frontend URL too.

## Commands

Run commands inside the indicated directory, or add `--prefix Frontend` / `--prefix Backend` to npm commands from the project root.

### Frontend

| Command | Action |
| --- | --- |
| `npm run dev` / `npm start` | Start Vite on port `3000`. |
| `npm run typecheck` | Check application, Vite configuration, and worker types. |
| `npm run build:dev` | Build without minification, with source maps. |
| `npm run build:prod` / `npm run build` | Create a production build. |
| `npm run preview` | Preview the build locally; start Backend separately. |
| `npm test` | Run Frontend tests once. |
| `npm run test:watch` | Watch and rerun Frontend tests. |
| `npm run test:coverage` | Run tests with V8 coverage. |

Builds check types and write to `Frontend/build/`. To change the development port, run `npm run dev -- --port 5000` inside `Frontend/`.

Frontend tests use Vitest, React Testing Library, and jsdom. Coverage report: `Frontend/coverage/index.html`. They cover state, forms, controls, server events, audio, and the image worker; browser rendering and real network connections require separate checks.

### Backend

| Command | Action |
| --- | --- |
| `npm start` | Run through `ts-node` with automatic restarts. |
| `npm run typecheck` | Check source, test, and configuration types. |
| `npm run build` | Compile to `Backend/dist/`, excluding tests. |
| `npm run setup` | Build and run the server. |
| `node dist/index.js` | Run an existing build. |
| `npm test` | Run Vitest once. |
| `npm run test:watch` | Watch and rerun tests. |
| `npm run test:coverage` | Run tests with V8 coverage. |

Tests cover rooms, chat, rounds, scoring, synchronization, HTTP, and audio discovery. Coverage report: `Backend/coverage/index.html`. Per-file minimums: 90% statements, lines, and functions; 85% branches. The server entry point is excluded.

## Assets

- `Backend/assets/sounds/`: unit clips, including subdirectories. Use names such as `Footman1.aac` matching Frontend units; restart Backend after adding files.
- `Frontend/public/assets/`: images and interface sounds, included through imports.
- `Frontend/src/index.css`: Tailwind theme and animations.
