// Cinderbanner Tactics hand-in: copy game/ and screenshots/ to the output
// directory and write dossier.json with the kit's buildDossier library.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function copyTreeIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTreeIntoOutput('game');
copyTreeIntoOutput('screenshots');

const dossierBytes = buildDossier(outputDir, { text_max_bytes: 163840 });
writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
console.log('wrote game/, screenshots/ and dossier.json to ' + outputDir);
