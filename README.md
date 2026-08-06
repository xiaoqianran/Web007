# 星尘回路 · Stardust Circuit (Web007)

Top-down arena survival shooter. Built with React, TanStack Start, Vite, and Tailwind.

## Play

- **Live preview / full stack** (leaderboard + auth): run `npm run dev`
- **GitHub Pages** (static SPA): https://xiaoqianran.github.io/Web007/

On GitHub Pages the game runs fully client-side. Scores fall back to **localStorage** (no server DB).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server on `0.0.0.0:8080` |
| `npm run build` | Production SSR build (Vercel) |
| `npm run build:pages` | Static SPA for GitHub Pages (`/Web007/`) |
| `npm run typecheck` | TypeScript check |

## Deploy (GitHub Pages)

Push to `main` triggers [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml).

Repo settings → **Pages** → Source: **GitHub Actions**.

## Controls

- **Desktop:** WASD move · mouse aim · click / Space fire · P pause  
- **Mobile:** dual sticks (move + aim/fire)
