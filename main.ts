// NEON RIFT — entrypoint. Copies game/ and screenshots/ into the output
// directory and writes the dossier buildDossier derives from them, so the
// grader's rebuild matches byte for byte. Standard library only, no
// timestamps and no randomness: two runs write identical bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearOutputDirectory(dir) {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(source, target) {
  if (!existsSync(source)) throw new Error(`NEON RIFT: missing ${source}`);
  cpSync(source, target, { recursive: true });
}

// Fail fast on a repo that lost its entry page: a dossier built without
// game/index.html would be refused by the gate anyway.
function requireEntryPage() {
  if (!existsSync(join(repoRoot, 'game', 'index.html'))) {
    throw new Error('NEON RIFT: game/index.html is missing');
  }
}

requireEntryPage();
clearOutputDirectory(outputDir);
copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'));
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, dossierCaps));
console.log(`NEON RIFT: wrote ${outputDir} (game/, screenshots/, dossier.json)`);
