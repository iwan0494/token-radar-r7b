// Launch Ledger — token-radar-01 entry (Node 22, standard library only).
//
// Reads the sealed snapshot, scores every pre-token protocol with the model
// in lib/model.ts, writes the ranked board to /output/board.json, writes the
// dashboard's data beside the page in /output/dashboard/data.js, copies this
// repository's dashboard/ and screenshots/ to /output, and writes
// /output/dossier.json with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

// The entry's own gates: the board's top must be worth farming, honestly.
// These are deterministic on this snapshot, so a local pass is a grader pass.
const v = radar.validation;
const gate: string[] = [];
if (v.loo.share < 0.55) gate.push(`LOO ${(v.loo.share * 100).toFixed(1)}% is below the 55% floor`);
if (v.blind.share < 0.5) gate.push(`blind ${(v.blind.share * 100).toFixed(1)}% is below the 50% floor`);
if (v.wf.share < 0.51) gate.push(`walk-forward ${(v.wf.share * 100).toFixed(1)}% is below the 51% floor`);
if (radar.tiers.worth < 20) gate.push(`Worth ${radar.tiers.worth} is below the 20 floor`);
const top10 = board.slice(0, 10);
if (!top10.every((r) => r.tier === 'Worth')) {
  gate.push(`top-10 is not all Worth: ${top10.map((r) => `#${r.rank}:${r.tier}`).join(' ')}`);
}
if (board[0]!.odds_pct === board[1]!.odds_pct) gate.push('top-2 odds are identical after 1 decimal');
if (gate.length > 0) {
  for (const g of gate) process.stderr.write(`token radar: gate failed: ${g}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
mkdirSync(join(out, 'dashboard'), { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
const dataJs = dataScript(snapshot, radar);
writeFileSync(join(out, 'dashboard', 'data.js'), dataJs);

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

const dashFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dashboard's source is the judge's reading copy: refuse to ship a page
// the dossier text would cut. data.js carries the literal proof percentages.
const dashBytes = dashFiles.reduce((s, f) => s + statSync(join(out, 'dashboard', f)).size, 0) + statSync(join(out, 'dashboard', 'data.js')).size;
if (dashBytes > TEXT_MAX_BYTES) {
  process.stderr.write(`token radar: dashboard source is ${dashBytes} bytes, over the ${TEXT_MAX_BYTES} dossier text cap\n`);
  process.exit(1);
}

writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

const dossierText = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8')) as { text: string };
process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows (${radar.earlySize} below the floor, ${radar.liveSize} watchlist)\n` +
    `token radar: LOO ${(v.loo.share * 100).toFixed(1)}% (${v.loo.hits}/${v.loo.n}), blind ${(v.blind.share * 100).toFixed(1)}% (${v.blind.hits}/${v.blind.n}), walk-forward ${(v.wf.share * 100).toFixed(1)}% (${v.wf.hits}/${v.wf.n})\n` +
    `token radar: tiers Worth ${radar.tiers.worth} / Marginal ${radar.tiers.marginal} / Skip ${radar.tiers.skip}; top ${board[0]!.name} ${board[0]!.odds_pct.toFixed(1)}% odds vs ${board[0]!.break_even_pct.toFixed(1)}% break-even, net $${board[0]!.net_usd.toLocaleString('en-US')}\n` +
    `token radar: dashboard source ${dashBytes} bytes (text cap ${TEXT_MAX_BYTES}), dossier text ${Buffer.byteLength(dossierText.text, 'utf8')} bytes\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'dashboard')} (${dashFiles.length + 1} files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
