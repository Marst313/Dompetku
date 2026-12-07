#!/usr/bin/env node
/**
 * Hasilkan src/components/icons/figma-icons.ts dari JSON file Figma.
 *
 * Ikon dirender sebagai bentuk terisi dari `strokeGeometry` (outline goresan yang
 * dihitung Figma), sehingga ketebalan, ujung, dan sambungan garis identik dengan desain.
 *
 * Pakai:
 *   curl -H "X-Figma-Token: $TOKEN" \
 *     "https://api.figma.com/v1/files/<key>?geometry=paths" -o figma.json
 *   node scripts/gen-figma-icons.mjs figma.json
 *
 * Tambah ikon: tambahkan `nama: 'nodeId'` (frame `icon/*` di Figma) ke ICON_NODES.
 * Varian ukuran lain dari ikon yang sama: `'nama@22': 'nodeId'` — Figma menggambar ulang
 * goresan 2px pada tiap ukuran, jadi bukan sekadar diperbesar.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ICON_NODES = {
  // Bottom Nav (2:23)
  home: '2:26',
  chart: '2:33',
  list: '2:43',
  wallet: '2:48',
  plus: '2:53',
  // 03 Tambah Transaksi · Light (8:202)
  back: '8:217',
  food: '8:240',
  transport: '8:245',
  social: '8:250',
  monthly: '8:257',
  charity: '8:263',
  health: '8:268',
  clothes: '8:273',
  other: '8:278',
  plusSm: '8:294',
  walletSm: '8:299',
  chevronRight: '8:304',
  calendar: '8:308',
  note: '8:317',
  zap: '8:326',
  // 02 Catat Cepat (sheet) · Light (6:102)
  close: '6:232',
  check: '6:244',
  backspace: '6:294',
  edit: '6:263',
  'calendar@16': '6:253',
  'walletSm@16': '6:258',
  'transport@24': '6:226',
  // 04 Statistik – Bulanan · Light (9:220)
  chevronDown: '9:240',
  'arrowDown@14': '9:260',
  'arrowUp@14': '9:267',
  // 01 Beranda · Light (5:2)
  bell: '5:31',
  eye: '5:39',
  arrowDown: '5:47',
  arrowUp: '5:54',
  'zap@18': '5:63',
  // Ikon kategori 22px (daftar transaksi) — 06 Kategori · Light (10:380)
  'food@22': '10:448',
  'charity@22': '10:462',
  'social@22': '10:476',
  'transport@22': '10:492',
  'other@22': '10:506',
  'health@22': '10:523',
  'monthly@22': '10:537',
  'clothes@22': '10:551',
  // Link "Kelola" — 06 Kategori (10:442)
  settings: '10:442',
};

const [, , input] = process.argv;
if (!input) {
  console.error('Pakai: node scripts/gen-figma-icons.mjs <figma-file.json>');
  process.exit(1);
}

const file = JSON.parse(readFileSync(input, 'utf8'));
const index = new Map();
(function walk(node) {
  index.set(node.id, node);
  node.children?.forEach(walk);
})(file.document);

const round = (n) => Math.round(n * 1000) / 1000;
const fmt = (d) => d.replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, (m) => String(round(Number(m))));

function collect(node, ox, oy, out) {
  const [[, , tx], [, , ty]] = node.relativeTransform ?? [[1, 0, 0], [0, 1, 0]];
  const x = ox + tx;
  const y = oy + ty;
  for (const g of [...(node.fillGeometry ?? []), ...(node.strokeGeometry ?? [])]) {
    if (!g.path) continue;
    out.push({ d: fmt(g.path), x: round(x), y: round(y), evenOdd: g.windingRule === 'EVENODD' });
  }
  node.children?.forEach((c) => collect(c, x, y, out));
}

const icons = {};
for (const [name, id] of Object.entries(ICON_NODES)) {
  const frame = index.get(id);
  if (!frame) throw new Error(`Node ${id} (${name}) tidak ada di file`);
  const shapes = [];
  frame.children?.forEach((c) => collect(c, 0, 0, shapes));
  if (!shapes.length) throw new Error(`Node ${id} (${name}) tidak punya geometri`);
  icons[name] = { size: round(frame.absoluteBoundingBox.width), shapes };
}

const out = `// DIHASILKAN oleh scripts/gen-figma-icons.mjs dari Figma — jangan edit manual.
export type FigmaShape = { d: string; x: number; y: number; evenOdd: boolean };
export type FigmaIcon = { size: number; shapes: FigmaShape[] };

export const FIGMA_ICONS = ${JSON.stringify(icons, null, 2)} satisfies Record<string, FigmaIcon>;
`;
const target = fileURLToPath(new URL('../src/components/icons/figma-icons.ts', import.meta.url));
writeFileSync(target, out);
console.log(`${Object.keys(icons).length} ikon → ${target}`);
