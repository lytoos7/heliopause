// HELIOPAUSE — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ beside this file: plain files a
// desktop browser loads fully offline. This program delivers it: it copies
// game/ and screenshots/ into the output directory (MAKEFUN_OUTPUT_DIR when
// set, /output inside the grader) and writes dossier.json there with the
// vendored make.fun library, so the judge reads exactly what was handed in.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty, mirrored so a local run refuses anything
// the grader would refuse: at most 4 screenshots of 256 KiB, at most 993
// entries and 48 MiB under game/, no game path over 1000 bytes.
const HAND_IN_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(rootDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(rootDir, 'screenshots'))) {
  cpSync(join(rootDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, HAND_IN_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`main.ts: handed in game/ and screenshots/ to ${outputDir}, dossier.json written (${dossier.length} bytes)`);
  console.log(`main.ts: inventory — ${inventoryReport(outputDir)}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}

// A one-line census of the delivered tree, so a local run shows at a glance
// that the game files and the screenshots all made the trip.
function inventoryReport(dir: string): string {
  const census = (sub: string): { files: number; bytes: number } => {
    let files = 0;
    let bytes = 0;
    const walk = (path: string): void => {
      for (const entry of readdirSync(path, { withFileTypes: true })) {
        const full = join(path, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile()) {
          files += 1;
          bytes += statSync(full).size;
        }
      }
    };
    walk(join(dir, sub));
    return { files, bytes };
  };
  const game = census('game');
  const shots = census('screenshots');
  const kib = (n: number): string => `${(n / 1024).toFixed(1)} KiB`;
  return `game ${game.files} files (${kib(game.bytes)}), screenshots ${shots.files} files (${kib(shots.bytes)})`;
}
