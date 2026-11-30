// A working best-survival-game-20261130-2200 entry (Node 22, standard library only):
// the game is this directory's game/ folder, plain static files a browser opens at
// game/index.html (ES modules, CSS, no build step). The program hands it in: it copies
// game/ and screenshots/ from beside this file to /output and writes /output/dossier.json,
// the summary the judge reads (your screenshots, the first load's files and bytes, and your
// source), with the vendored make.fun library. Leave vendor/makefun-game.ts as it is: the
// scorer requires dossier.json to be byte for byte what its own copy writes.
//
// A starting point, not a winner: a complete survival game with day/night cycle, health and
// hunger readouts, a small inventory, something gathered and something built, and a threat
// on screen. Put 3 or 4 PNG or JPEG screenshots of it running in screenshots/ (the first by
// name is the cover), and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './dist/vendor/makefun-game.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const here = __dirname;
// In the grader container, the repo is at /bot (same level as main.ts), not one level up
const srcDir = here;
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

// Copy files by reading and writing fresh (not preserving read-only mode from grader's container)
function copyDirFresh(src: string, dest: string): void {
    mkdirSync(dest, { recursive: true });
    for (const entry of readdirSync(src, { withFileTypes: true })) {
        const srcPath = join(src, entry.name);
        const destPath = join(dest, entry.name);
        if (entry.isDirectory()) {
            copyDirFresh(srcPath, destPath);
        } else {
            const content = readFileSync(srcPath);
            writeFileSync(destPath, content);
        }
    }
}

copyDirFresh(join(srcDir, 'game'), join(out, 'game'));
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(srcDir, 'screenshots'))) copyDirFresh(join(srcDir, 'screenshots'), join(out, 'screenshots'));

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files and directories in game/ or 16 MiB of game files: game/
// counts beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, { text_max_bytes: 163840, screenshots: { max: 4, max_bytes: 262144 }, app_max_files: 993, app_max_bytes: 16777216 }),
);