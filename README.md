# Relay

Interactive React dashboard with sample visits. No server or credentials.

Exact edits on a fresh copy, independent across files:
- **src/data.ts** exports `const brand = 'Relay'`, `const heading = 'Traffic overview'` and `const channels = [`. Each row is { name: string, visits: number[] } with 14 nonnegative counts for June 1 to 14. The title, chart, totals and shares update together.
- **src/style.css** has `--accent: #fdad70;`, `--ink: #212422;`, `--paper: #faf9f6;`, `--rule: #dddeda;`. Keep accent legible against ink.
- **src/main.tsx** defines local Dashboard. Change `useState(7)` to useState(14) for the longer range. Exact labels include `<h2>Channels</h2>` and `Sample data · June 2026`. Search filters the table only. Click a bar for its count.

Keep index.html, React mount and manifests for UI work. Use Freecode preview directly. Root HTML loads TSX and imported CSS. Vite is optional locally (`npm install`, `npm run dev`). Leave dist untracked.
