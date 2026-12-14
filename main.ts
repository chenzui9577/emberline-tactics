// Emberline Tactics — hand-in program (make.fun
// best-turn-based-tactics-game-20261213-1600).
//
// The game is the static site under game/ (canvas tactics campaign,
// no libraries, no assets, no network). This program is what the
// grader runs under Node 22: copy game/ and screenshots/ to the
// output directory and write dossier.json with the vendored
// make.fun library, exactly as the kit starter does.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps, mirrored so a local run refuses exactly what
// the grader would refuse.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = existsSync(join(here, 'screenshots'))
    ? 'with screenshots'
    : 'WARNING: no screenshots directory';
  console.log(`Emberline Tactics handed in: game/ + dossier.json written to ${out} (${shots}).`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    console.error('Fix the named file, then run again — the grader keeps its own run output.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
