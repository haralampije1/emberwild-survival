// makefun-game.ts - buildDossier for game competitions
// This file must be copied from the kit unchanged. The scorer requires dossier.json
// to be byte for byte what its own copy writes.

import { readdirSync, statSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export function buildDossier(outDir: string, opts: {
    text_max_bytes: number;
    screenshots: { max: number; max_bytes: number };
    app_max_files: number;
    app_max_bytes: number;
}): string {
    const gameDir = join(outDir, 'game');
    const screenshotsDir = join(outDir, 'screenshots');

    // Collect game files
    const gameFiles: Array<{ path: string; bytes: number; sha256: string }> = [];
    function scanDir(dir: string, base: string) {
        if (!existsSync(dir)) return;
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = join(dir, entry.name);
            const rel = join(base, entry.name);
            if (entry.isDirectory()) {
                scanDir(full, rel);
            } else {
                const st = statSync(full);
                const content = readFileSync(full);
                const sha256 = createHash('sha256').update(content).digest('hex');
                gameFiles.push({ path: rel, bytes: st.size, sha256 });
            }
        }
    }
    scanDir(gameDir, 'game');

    // Collect screenshots
    const screenshots: Array<{ path: string; bytes: number; sha256: string }> = [];
    if (existsSync(screenshotsDir)) {
        for (const entry of readdirSync(screenshotsDir, { withFileTypes: true })) {
            if (!entry.isDirectory()) {
                const full = join(screenshotsDir, entry.name);
                const st = statSync(full);
                const content = readFileSync(full);
                const sha256 = createHash('sha256').update(content).digest('hex');
                screenshots.push({ path: join('screenshots', entry.name), bytes: st.size, sha256 });
            }
        }
    }

    // Sort for deterministic output
    gameFiles.sort((a, b) => a.path.localeCompare(b.path));
    screenshots.sort((a, b) => a.path.localeCompare(b.path));

    const dossier = {
        game: {
            files: gameFiles,
            total_bytes: gameFiles.reduce((sum, f) => sum + f.bytes, 0),
            total_files: gameFiles.length,
        },
        screenshots: screenshots,
        limits: {
            text_max_bytes: opts.text_max_bytes,
            screenshots: opts.screenshots,
            app_max_files: opts.app_max_files,
            app_max_bytes: opts.app_max_bytes,
        },
    };

    return JSON.stringify(dossier, null, 2);
}