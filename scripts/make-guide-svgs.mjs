// npm run guide-svgs — writes the original knot and closure illustrations used by the
// "Sutures and knots" reference (content/instruments/suture-guide.json → entry.svg).
// Everything is drawn from simple geometry here; no traced or copied artwork.
// Colors are attribute fallbacks for viewing a file on its own; in the app, classes pick up
// the theme variables in src/styles/app.css (.ill …), so light and dark modes both work.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'content', 'instruments', 'svg');
const C = {
  epi: '#e8c4a0', derm: '#f1b6a6', fat: '#f6e09a', a: '#1d3f9e', b: '#a8470f', wound: '#9b2c20',
  text: '#14191c', muted: '#4c5a61', bg: '#ffffff', glove: '#d9e6df', border: '#d5dde0', good: '#1d6b33', bad: '#a3261b',
};
const SW = 3.5; // suture stroke width
const r1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function svg(w, h, label, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" class="ill" font-family="system-ui, sans-serif">\n${body.join('\n')}\n</svg>\n`;
}

// ---------- primitives ----------
const suture = (d, s = 'a', { dash = false, w = SW } = {}) =>
  `<path class="s${s}" d="${d}" fill="none" stroke="${C[s]}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;
const halo = (d, w = SW) => `<path class="halo" d="${d}" fill="none" stroke="${C.bg}" stroke-width="${w + 5}" stroke-linecap="butt"/>`;
const over = (d, s = 'a', opts) => halo(d, opts?.w) + suture(d, s, opts);
const text = (x, y, str, { size = 12.5, anchor = 'start', bold = false, cls = 't' } = {}) =>
  `<text class="${cls}" x="${r1(x)}" y="${r1(y)}" font-size="${size}" text-anchor="${anchor}"${bold ? ' font-weight="700"' : ''} fill="${C[cls === 'm' ? 'muted' : cls === 'gd' ? 'good' : cls === 'bd' ? 'bad' : 'text']}">${esc(str)}</text>`;
const knot = (x, y, s = 'a', tails = [[-7, -8], [7, -8]]) =>
  tails.map(([dx, dy]) => suture(`M${r1(x)},${r1(y)} l${dx},${dy}`, s, { w: 2.5 })).join('') +
  `<circle class="f${s}" cx="${r1(x)}" cy="${r1(y)}" r="4.5" fill="${C[s]}"/>`;
const dot = (x, y, r = 2) => `<circle class="fink" cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="${C.text}"/>`;
const line = (d, cls = 'ink', w = 1.5, extra = '') =>
  `<path class="${cls}" d="${d}" fill="none" stroke="${cls === 'wd' ? C.wound : cls === 'mk' ? C.muted : C.text}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
function arrow(x1, y1, x2, y2) {
  const a = Math.atan2(y2 - y1, x2 - x1), L = 8, s = 0.45;
  const p = (ang) => `${r1(x2 - L * Math.cos(ang))},${r1(y2 - L * Math.sin(ang))}`;
  return line(`M${x1},${y1} L${r1(x2 - 4 * Math.cos(a))},${r1(y2 - 4 * Math.sin(a))}`, 'ink', 2) +
    `<path class="fink" d="M${x2},${y2} L${p(a - s)} L${p(a + s)} Z" fill="${C.text}"/>`;
}
function marker(x, y, n) {
  return `<circle class="bg ink" cx="${x}" cy="${y}" r="8.5" fill="${C.bg}" stroke="${C.text}" stroke-width="1.5"/>` +
    text(x, y + 4.2, String(n), { size: 11.5, anchor: 'middle', bold: true });
}
// A gloved finger: a round-capped stroke with an outline.
const finger = (x1, y1, x2, y2, r = 6.5) =>
  `<path class="ink" d="M${x1},${y1} L${x2},${y2}" stroke="${C.text}" stroke-width="${2 * r + 3}" stroke-linecap="round"/>` +
  `<path class="gs" d="M${x1},${y1} L${x2},${y2}" stroke="${C.glove}" stroke-width="${2 * r}" stroke-linecap="round"/>`;

// Skin in cross-section: epidermis 8, dermis 40, fat 36. Optional everted ridge and layer labels.
function xsec(x0, y0, w, { labels = true, ridge = false, wound = true, h = [8, 40, 36] } = {}) {
  const cx = x0 + w / 2, [e, d, f] = h;
  const out = [
    `<rect class="fat" x="${x0}" y="${y0 + e + d}" width="${w}" height="${f}" fill="${C.fat}"/>`,
    `<rect class="derm" x="${x0}" y="${y0 + e}" width="${w}" height="${d}" fill="${C.derm}"/>`,
    ridge
      ? `<path class="epi" d="M${x0},${y0} L${cx - 16},${y0} Q${cx},${y0 - 9} ${cx + 16},${y0} L${x0 + w},${y0} L${x0 + w},${y0 + e} L${x0},${y0 + e} Z" fill="${C.epi}"/>`
      : `<rect class="epi" x="${x0}" y="${y0}" width="${w}" height="${e}" fill="${C.epi}"/>`,
  ];
  if (wound) out.push(line(`M${cx},${y0 - (ridge ? 6 : 0)} L${cx},${y0 + e + d + 6}`, 'wd', 1.5));
  if (labels) {
    out.push(text(x0 + w + 8, y0 + 7, 'Epidermis', { size: 11.5, cls: 'm' }));
    out.push(text(x0 + w + 8, y0 + e + d / 2 + 4, 'Dermis', { size: 11.5, cls: 'm' }));
    out.push(text(x0 + w + 8, y0 + e + d + f / 2 + 4, 'Fat', { size: 11.5, cls: 'm' }));
  }
  return out.join('\n');
}
// Skin seen from above, with the wound running left to right.
const skinTop = (x, y, w, h, wx1, wx2) =>
  `<rect class="epi" x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${C.epi}"/>` +
  line(`M${wx1},${y + h / 2} L${wx2},${y + h / 2}`, 'wd', 2.5);
const legend = (y) =>
  suture(`M14,${y - 4} l24,0`, 'a', { w: 3 }) + text(44, y, 'on top of the skin', { size: 11.5, cls: 'm' }) +
  suture(`M170,${y - 4} l24,0`, 'a', { w: 3, dash: true }) + text(200, y, 'under the skin', { size: 11.5, cls: 'm' });

// ---------- knots: exploded side view ----------
// Two ends of one suture rise from a stitch in the skin and twist around each other.
// One throw (half knot) around the tissue is three half-twists; a double throw is five.
// sign +1: the strand moving left→right passes in front.
function twistKnot(cx, yBase, throws, bracketLabels) {
  const xL = cx - 12, xR = cx + 12, h = 18, gap = 14, skinY = yBase + 30;
  const out = [];
  // skin and the stitch through it
  out.push(`<rect class="derm" x="${cx - 70}" y="${skinY + 6}" width="140" height="24" fill="${C.derm}"/>`);
  out.push(`<rect class="epi" x="${cx - 70}" y="${skinY}" width="140" height="6" fill="${C.epi}"/>`);
  out.push(line(`M${cx},${skinY} L${cx},${skinY + 30}`, 'wd', 1.5));
  out.push(suture(`M${cx - 34},${skinY} C${cx - 34},${skinY + 20} ${cx - 12},${skinY + 20} ${cx},${skinY + 20}`, 'a'));
  out.push(suture(`M${cx},${skinY + 20} C${cx + 12},${skinY + 20} ${cx + 34},${skinY + 20} ${cx + 34},${skinY}`, 'b'));
  out.push(suture(`M${cx - 34},${skinY} C${cx - 34},${skinY - 14} ${xL},${yBase + 14} ${xL},${yBase}`, 'a'));
  out.push(suture(`M${cx + 34},${skinY} C${cx + 34},${skinY - 14} ${xR},${yBase + 14} ${xR},${yBase}`, 'b'));
  let left = 'a', right = 'b', y = yBase;
  throws.forEach((t, ti) => {
    const yStart = y;
    for (let k = 0; k < t.n; k++) {
      const y2 = y - h, ym = y - h / 2;
      const lr = `M${xL},${y} C${xL},${ym} ${xR},${ym} ${xR},${y2}`; // carries the left strand to the right
      const rl = `M${xR},${y} C${xR},${ym} ${xL},${ym} ${xL},${y2}`;
      if (t.sign > 0) out.push(suture(rl, right), over(lr, left));
      else out.push(suture(lr, left), over(rl, right));
      [left, right] = [right, left];
      y = y2;
    }
    const bx = cx + 28;
    out.push(line(`M${bx - 4},${y + 2} L${bx},${y + 2} L${bx},${yStart - 2} L${bx - 4},${yStart - 2}`, 'mk', 1.5));
    const lines = bracketLabels[ti];
    const mid = (y + yStart) / 2 - ((lines.length - 1) * 14) / 2 + 4;
    lines.forEach((s, i) => out.push(text(bx + 6, mid + i * 14, s, { size: 11.5, cls: 'm' })));
    if (ti < throws.length - 1) {
      out.push(suture(`M${xL},${y} L${xL},${y - gap}`, left), suture(`M${xR},${y} L${xR},${y - gap}`, right));
      y -= gap;
    }
  });
  out.push(suture(`M${xL},${y} C${xL},${y - 10} ${xL - 14},${y - 12} ${xL - 18},${y - 22}`, left));
  out.push(suture(`M${xR},${y} C${xR},${y - 10} ${xR + 14},${y - 12} ${xR + 18},${y - 22}`, right));
  return { body: out.join('\n'), bottom: skinY + 30 };
}

const files = {};

{
  const sq = twistKnot(85, 206, [{ n: 3, sign: 1 }, { n: 3, sign: -1 }], [['Throw 1'], ['Throw 2']]);
  const gr = twistKnot(255, 206, [{ n: 3, sign: 1 }, { n: 3, sign: 1 }], [['Throw 1'], ['Throw 2']]);
  files['knot-square.svg'] = svg(340, 318, 'Square knot, with two throws in opposite directions, beside a granny knot, with two throws in the same direction', [
    text(85, 24, 'Square knot', { size: 15, bold: true, anchor: 'middle' }),
    text(85, 42, 'Opposite directions', { size: 12, anchor: 'middle', cls: 'm' }),
    text(255, 24, 'Granny knot', { size: 15, bold: true, anchor: 'middle' }),
    text(255, 42, 'Same direction twice', { size: 12, anchor: 'middle', cls: 'm' }),
    sq.body, gr.body,
    text(85, 288, '✓ Lies flat and holds', { size: 12.5, anchor: 'middle', bold: true, cls: 'gd' }),
    text(255, 288, '✗ Can slip', { size: 12.5, anchor: 'middle', bold: true, cls: 'bd' }),
    text(170, 310, 'Throws pulled apart to show their direction', { size: 11, anchor: 'middle', cls: 'm' }),
  ]);
}
{
  const k = twistKnot(110, 238, [{ n: 5, sign: 1 }, { n: 3, sign: -1 }], [['Double throw:', 'wraps twice'], ['Single throw,', 'opposite way']]);
  files['knot-surgeons.svg'] = svg(340, 330, "Surgeon's knot: a double throw followed by a single throw in the opposite direction", [
    text(170, 24, "Surgeon's knot", { size: 15, bold: true, anchor: 'middle' }),
    k.body,
    text(236, 214, 'The extra wrap adds', { size: 11.5, cls: 'm' }),
    text(236, 228, 'friction, so the first', { size: 11.5, cls: 'm' }),
    text(236, 242, 'throw holds while', { size: 11.5, cls: 'm' }),
    text(236, 256, 'you lay the next', { size: 11.5, cls: 'm' }),
    text(170, 318, 'Throws pulled apart to show their direction', { size: 11, anchor: 'middle', cls: 'm' }),
  ]);
}

// ---------- instrument tie: 4 steps ----------
function driver(tx, ty, deg, wraps = null) {
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const P = (x, y) => [r1(tx + x * c - y * s), r1(ty + x * s + y * c)];
  const g = (inner) => `<g transform="translate(${tx},${ty}) rotate(${deg})">${inner}</g>`;
  const steel = (d, w = 3) =>
    `<path class="halo" d="${d}" fill="none" stroke="${C.bg}" stroke-width="${w + 4}" stroke-linecap="round"/>` +
    `<path class="ink" d="${d}" fill="none" stroke="${C.text}" stroke-width="${w}" stroke-linecap="round"/>`;
  const back = wraps ? wraps.map((x) => suture(`M${x},-8 A3.5 8 0 0 0 ${x},8`, 'a', { w: 2.8 })).join('') : '';
  const front = wraps ? wraps.map((x) => halo(`M${x},-8 A3.5 8 0 0 1 ${x},8`, 2.8) + suture(`M${x},-8 A3.5 8 0 0 1 ${x},8`, 'a', { w: 2.8 })).join('') : '';
  const body =
    steel('M0,-1.5 L26,-3.5 M0,1.5 L26,3.5', 3) + steel('M33,-3 L82,-8 M33,3 L82,8', 3) +
    `<circle class="bg ink" cx="30" cy="0" r="3.5" fill="${C.bg}" stroke="${C.text}" stroke-width="2"/>` +
    `<circle class="ink" cx="90" cy="-11" r="8" fill="none" stroke="${C.text}" stroke-width="3"/>` +
    `<circle class="ink" cx="90" cy="11" r="8" fill="none" stroke="${C.text}" stroke-width="3"/>`;
  return { back: g(back), body: g(body), front: g(front), P };
}
{
  const scene = (extra) => [
    `<rect class="derm" x="20" y="124" width="190" height="16" fill="${C.derm}"/>`,
    `<rect class="epi" x="20" y="120" width="190" height="5" fill="${C.epi}"/>`,
    line('M115,120 L115,140', 'wd', 1.5),
    suture('M95,120 C98,134 108,136 115,136', 'a'),
    suture('M115,136 C122,136 132,134 135,120', 'b'),
    ...extra,
  ];
  // One step per row (readable on a phone): the scene on the left, the caption on the right.
  const panel = (gy, content, cap) =>
    `<g transform="translate(0,${gy})">` +
    `<rect class="frame" x="2" y="2" width="336" height="146" rx="10" fill="none" stroke="${C.border}" stroke-width="1.5"/>` +
    `<g transform="translate(-6,4)">${content.join('')}</g>` +
    cap.map((s, i) => text(218, 58 + i * 17 - (cap.length - 3) * 8, s, { size: 13, bold: i === 0 })).join('') + '</g>';
  const shortEnd = suture('M135,120 C144,112 156,110 170,108', 'b');

  const d1 = driver(60, 86, -22);
  const p1 = scene([suture('M95,120 C88,95 60,62 34,22', 'a'), shortEnd, d1.body,
    text(40, 18, 'long end', { size: 11.5, cls: 'm' }), text(150, 100, 'short end', { size: 11.5, cls: 'm' })]);

  const d2 = driver(60, 86, -22, [10, 17]);
  const [w1x, w1y] = d2.P(10, 8), [w2x, w2y] = d2.P(17, -8);
  const p2 = scene([shortEnd, suture(`M95,120 C92,104 ${w1x + 4},${w1y + 8} ${w1x},${w1y}`, 'a'), d2.back, d2.body, d2.front,
    suture(`M${w2x},${w2y} C${w2x - 6},${w2y - 20} 44,40 34,22`, 'a')]);

  const d3 = driver(168, 106, 208, [16, 23]);
  const [v1x, v1y] = d3.P(16, 8), [v2x, v2y] = d3.P(23, -8);
  const p3 = scene([suture('M135,120 C144,113 156,110 168,107', 'b'), suture(`M95,120 C100,108 ${v1x - 8},${v1y + 6} ${v1x},${v1y}`, 'a'), d3.back, d3.body, d3.front,
    suture(`M${v2x},${v2y} C${v2x - 20},${v2y - 10} 50,50 34,22`, 'a')]);

  const p4 = scene([
    suture('M95,120 C98,117 108,116 115,116', 'a'), suture('M135,120 C132,117 122,116 115,116', 'b'),
    suture('M115,116 C100,113 70,112 34,112', 'b'), suture('M115,116 C130,113 160,112 196,112', 'a'),
    knot(115, 116, 'a', []), arrow(60, 96, 26, 96), arrow(170, 96, 204, 96),
    text(26, 86, 'short end', { size: 11.5, cls: 'm' }), text(150, 86, 'long end', { size: 11.5, cls: 'm' }),
  ]);
  files['knot-instrument-tie.svg'] = svg(340, 606, 'Instrument tie in four steps: lay the needle driver over the long end, wrap the long end around it, grasp the short end, and pull the ends apart flat to the skin', [
    panel(0, p1, ['1. Lay the driver', 'on top of the', 'long end']),
    panel(152, p2, ['2. Wrap the long', 'end around it', '(twice for a', "surgeon's knot)"]),
    panel(304, p3, ['3. Grasp the short', 'end with the', 'driver tips']),
    panel(456, p4, ['4. Pull the ends', 'apart, flat to the', 'skin. They swap', 'sides.']),
  ]);
}

// ---------- hand ties ----------
function handScene() {
  return [
    `<rect class="derm" x="10" y="156" width="320" height="22" fill="${C.derm}"/>`,
    `<rect class="epi" x="10" y="150" width="320" height="6" fill="${C.epi}"/>`,
    line('M170,150 L170,178', 'wd', 1.5),
    suture('M152,150 C152,166 168,168 170,168', 'a'), suture('M170,168 C172,168 188,166 188,150', 'b'),
    suture('M152,150 C156,146 164,146 170,146', 'a'), suture('M188,150 C184,146 176,146 170,146', 'b'),
  ].join('\n');
}
const pinch = (x, y, dir) => {
  const px = dir > 0 ? x + 24 : x - 50;
  return `<rect class="ink" x="${px - 1.5}" y="${y - 28.5}" width="29" height="45" rx="12" fill="${C.text}"/>` +
    `<rect class="glove" x="${px}" y="${y - 27}" width="26" height="42" rx="11" fill="${C.glove}"/>` +
    finger(x + dir * 30, y - 18, x + dir * 2, y - 5) + finger(x + dir * 30, y + 10, x + dir * 2, y + 5);
};
{
  files['knot-two-hand-tie.svg'] = svg(340, 236, 'Two-handed tie: an index fingertip pushes each throw down to the tissue while the hands pull the ends apart, level with the skin', [
    handScene(),
    suture('M170,146 L64,141', 'b'), suture('M170,146 L276,141', 'a'),
    knot(170, 146, 'a', []),
    pinch(64, 141, -1), pinch(276, 141, 1),
    finger(201, 132, 246, 78, 7),
    arrow(188, 96, 188, 128), arrow(128, 124, 92, 124), arrow(222, 124, 258, 124),
    text(254, 74, 'index', { size: 11.5, cls: 'm' }), text(254, 88, 'fingertip', { size: 11.5, cls: 'm' }),
    text(170, 206, 'Push each throw down to the tissue with a fingertip.', { size: 12, anchor: 'middle' }),
    text(170, 224, 'Pull in opposite directions, level with the skin.', { size: 12, anchor: 'middle' }),
  ]);
}
{
  // A gloved hand seen palm-down: palm plus four fingers and a thumb. hi = finger index (0 = index) to highlight.
  function hand(x, y, hi) {
    const fingers = [[0, 26], [12, 30], [24, 28], [36, 22]]; // x offset, length (index → little)
    let s = `<rect class="ink" x="${x - 7}" y="${y}" width="50" height="34" rx="12" fill="${C.text}"/>` +
      `<rect class="glove" x="${x - 5.5}" y="${y + 1.5}" width="47" height="31" rx="11" fill="${C.glove}"/>`;
    fingers.forEach(([dx, len], i) => {
      if (i !== hi) s += finger(x + dx, y + 4, x + dx, y - len, 5.5);
    });
    s += finger(x - 4, y + 24, x - 22, y + 6, 5.5); // thumb
    const [dx, len] = fingers[hi];
    s += finger(x + dx, y + 4, x + dx, y - len, 5.5);
    // the strand hooked over the working fingertip
    const fx = x + dx, fy = y - len;
    s += suture(`M${fx - 30},${fy + 22} C${fx - 14},${fy + 10} ${fx - 12},${fy - 14} ${fx},${fy - 12} C${fx + 12},${fy - 10} ${fx + 12},${fy + 8} ${fx + 30},${fy + 22}`, 'a', { w: 3 });
    return s;
  }
  files['knot-one-hand-tie.svg'] = svg(340, 330, 'One-handed tie: one hand holds steady tension while the other makes each throw, alternating an index-finger throw with a middle-finger throw', [
    handScene(),
    suture('M170,146 L64,141', 'b'), suture('M170,146 L276,141', 'a'),
    knot(170, 146, 'a', []),
    pinch(64, 141, -1), pinch(276, 141, 1),
    text(16, 86, 'Holding hand:', { size: 12, bold: true }), text(16, 101, 'steady tension', { size: 12, cls: 'm' }),
    text(324, 86, 'Tying hand:', { size: 12, bold: true, anchor: 'end' }), text(324, 101, 'makes each throw', { size: 12, cls: 'm', anchor: 'end' }),
    text(170, 24, 'Alternate the two throws', { size: 14, bold: true, anchor: 'middle' }),
    hand(78, 262, 0), hand(236, 262, 1),
    arrow(150, 270, 186, 270),
    text(92, 316, 'Index-finger throw', { size: 12, anchor: 'middle' }),
    text(250, 316, 'Middle-finger throw', { size: 12, anchor: 'middle' }),
    text(170, 44, 'The same throw twice ties a granny knot.', { size: 12, anchor: 'middle', cls: 'm' }),
  ]);
}

// ---------- knot tension ----------
{
  const y0 = 64, h = [6, 32, 30];
  const mini = (x0, title, cls, note, kind) => {
    const cx = x0 + 50, o = [xsec(x0, y0, 100, { labels: false, ridge: kind === 'right', wound: kind !== 'loose', h })];
    if (kind === 'loose') {
      o.push(`<path class="bg" d="M${cx - 9},${y0 - 0.5} L${cx},${y0 + 30} L${cx + 9},${y0 - 0.5} Z" fill="${C.bg}"/>`);
      o.push(suture(`M${cx - 20},${y0} C${cx - 26},${y0 + 22} ${cx - 12},${y0 + 30} ${cx},${y0 + 30} C${cx + 12},${y0 + 30} ${cx + 26},${y0 + 22} ${cx + 20},${y0}`));
      o.push(suture(`M${cx - 20},${y0} C${cx - 20},${y0 - 34} ${cx + 20},${y0 - 34} ${cx + 20},${y0}`), knot(cx, y0 - 25));
    } else if (kind === 'right') {
      o.push(suture(`M${cx - 18},${y0} C${cx - 24},${y0 + 22} ${cx - 12},${y0 + 30} ${cx},${y0 + 30} C${cx + 12},${y0 + 30} ${cx + 24},${y0 + 22} ${cx + 18},${y0}`));
      o.push(suture(`M${cx - 18},${y0} Q${cx},${y0 - 18} ${cx + 18},${y0}`), knot(cx + 10, y0 - 7));
    } else {
      o.push(`<ellipse class="pale" cx="${cx}" cy="${y0 + 12}" rx="22" ry="12" fill="#ffffff" fill-opacity="0.6"/>`);
      for (const sx of [-1, 1]) o.push(`<path class="bg" d="M${cx + sx * 24},${y0 - 0.5} L${cx + sx * 17},${y0 + 6} L${cx + sx * 12},${y0 - 0.5} Z" fill="${C.bg}"/>`);
      o.push(suture(`M${cx - 17},${y0 + 6} C${cx - 18},${y0 + 22} ${cx - 8},${y0 + 26} ${cx},${y0 + 26} C${cx + 8},${y0 + 26} ${cx + 18},${y0 + 22} ${cx + 17},${y0 + 6}`));
      o.push(suture(`M${cx - 17},${y0 + 6} L${cx + 17},${y0 + 6}`), knot(cx + 8, y0 + 2));
    }
    o.push(text(cx, 26, title, { size: 13.5, bold: true, anchor: 'middle', cls }));
    note.forEach((s, i) => o.push(text(cx, y0 + 88 + i * 15, s, { size: 11.5, anchor: 'middle', cls: 'm' })));
    return o.join('\n');
  };
  files['knot-tension.svg'] = svg(340, 186, 'How tight to tie: too loose leaves a gap, just right brings the edges together, too tight pinches and blanches the edges', [
    mini(8, 'Too loose', 'bd', ['Gap between', 'the edges'], 'loose'),
    mini(120, 'Just right', 'gd', ['Edges just', 'touch'], 'right'),
    mini(232, 'Too tight', 'bd', ['Edges pinched', 'and pale'], 'tight'),
  ]);
}

// ---------- closures ----------
const flask = (cx, y0, half, depth, s = 'a') =>
  suture(`M${cx - half},${y0} C${cx - half - 12},${y0 + depth * 0.7} ${cx - half + 2},${y0 + depth} ${cx},${y0 + depth} C${cx + half - 2},${y0 + depth} ${cx + half + 12},${y0 + depth * 0.7} ${cx + half},${y0}`, s);

{
  const xs = [72, 132, 192, 252].map((x) =>
    suture(`M${x},52 L${x},98`) + dot(x, 52) + dot(x, 98) + knot(x, 90, 'a', [[-8, 9], [8, 9]])).join('');
  const y0 = 182, cx = 127;
  files['closure-simple-interrupted.svg'] = svg(340, 312, 'Simple interrupted sutures from above and in cross-section', [
    text(12, 22, 'From above', { size: 12, cls: 'm', bold: true }),
    skinTop(12, 30, 316, 90, 32, 308), xs,
    text(12, 156, 'Cross-section', { size: 12, cls: 'm', bold: true }),
    xsec(12, y0, 230, { ridge: true }),
    flask(cx, y0, 26, 44),
    suture(`M${cx - 26},${y0} Q${cx},${y0 - 12} ${cx + 26},${y0}`), knot(cx + 16, y0 - 5),
    text(12, 290, 'Each stitch is tied on its own. The loop is wider at the', { size: 12 }),
    text(12, 306, 'base than at the surface, so the edges evert.', { size: 12 }),
  ]);
}
{
  const pts = [50, 90, 130, 170, 210, 250, 290];
  const parts = [];
  pts.forEach((x, i) => {
    parts.push(suture(`M${x},98 L${x},52`, 'a', { dash: true }));
    if (i < pts.length - 1) parts.push(suture(`M${x},52 L${pts[i + 1]},98`));
    parts.push(dot(x, 52), dot(x, 98));
  });
  files['closure-simple-running.svg'] = svg(340, 182, 'Simple running suture from above: one continuous strand, knotted only at the start and the end', [
    skinTop(12, 30, 316, 90, 30, 310), ...parts,
    knot(50, 102, 'a', [[-8, 8], [8, 8]]), knot(290, 48, 'a', [[-8, -8], [8, -8]]),
    text(50, 22, 'knot', { size: 11.5, cls: 'm', anchor: 'middle' }), arrow(50, 26, 50, 36),
    text(290, 22, 'knot', { size: 11.5, cls: 'm', anchor: 'middle' }), arrow(290, 26, 290, 36),
    legend(144),
    text(12, 172, 'One strand, tied only at the first and last stitch.', { size: 12 }),
  ]);
}
{
  const y0 = 56, cx = 127;
  files['closure-vertical-mattress.svg'] = svg(340, 226, 'Vertical mattress suture in cross-section: a wide deep far-far bite, then a narrow shallow near-near bite back, tied on one side', [
    xsec(12, y0, 230, { ridge: true }),
    flask(cx, y0, 50, 64),
    suture(`M${cx + 50},${y0} Q${cx + 33},${y0 - 16} ${cx + 16},${y0}`),
    suture(`M${cx + 16},${y0} C${cx + 18},${y0 + 12} ${cx + 8},${y0 + 16} ${cx},${y0 + 16} C${cx - 8},${y0 + 16} ${cx - 18},${y0 + 12} ${cx - 16},${y0}`),
    suture(`M${cx - 50},${y0} Q${cx - 33},${y0 - 16} ${cx - 16},${y0}`), knot(cx - 33, y0 - 8),
    marker(cx + 62, y0 + 58, 1), marker(cx + 30, y0 + 22, 2),
    text(12, 170, '1  Far-far: a wide, deep bite across the wound', { size: 12 }),
    text(12, 188, '2  Near-near: a narrow, shallow bite back', { size: 12 }),
    text(12, 210, 'Tied on one side. Everts the edges well.', { size: 12, cls: 'm' }),
  ]);
}
{
  const parts = [];
  for (const [a, b] of [[80, 130], [210, 260]]) {
    parts.push(suture(`M${a},98 L${a},52`, 'a', { dash: true }), suture(`M${b},52 L${b},98`, 'a', { dash: true }));
    parts.push(suture(`M${a},52 L${b},52`));
    const m = (a + b) / 2;
    parts.push(suture(`M${a},98 Q${a + 12},104 ${m},104`), suture(`M${b},98 Q${b - 12},104 ${m},104`), knot(m, 104, 'a', [[-8, 8], [8, 8]]));
    parts.push(dot(a, 52), dot(b, 52), dot(a, 98), dot(b, 98));
  }
  files['closure-horizontal-mattress.svg'] = svg(340, 196, 'Horizontal mattress sutures from above: two bites side by side, joined by a loop parallel to the wound on one side and tied on the other', [
    skinTop(12, 30, 316, 90, 30, 310), ...parts,
    text(105, 44, 'loop', { size: 11.5, cls: 'm', anchor: 'middle' }),
    text(235, 44, 'loop', { size: 11.5, cls: 'm', anchor: 'middle' }),
    legend(144),
    text(12, 170, 'Two bites side by side: the loop lies on one side', { size: 12 }),
    text(12, 186, 'of the wound and the knot on the other.', { size: 12 }),
  ]);
}
{
  const parts = [], far = 64, near = 86;
  let x = 52, y = far;
  const d = [`M40,75 L${x},${y}`];
  while (x + 26 <= 292) {
    d.push(`L${x + 26},${y}`);
    const ny = y === far ? near : far;
    d.push(`L${x + 24},${ny}`);
    x += 24; y = ny;
  }
  d.push('L300,75');
  parts.push(suture(d.join(' '), 'a', { dash: true, w: 2.8 }));
  parts.push(suture('M40,75 C34,70 30,62 22,58', 'a', { w: 2.8 }), suture('M300,75 C306,80 310,88 318,92', 'a', { w: 2.8 }));
  const y0 = 186, cx = 127;
  files['closure-subcuticular.svg'] = svg(340, 304, 'Running subcuticular closure: from above, buried bites alternate sides of the wound in the dermis; in cross-section the strand sits just under the epidermis', [
    text(12, 22, 'From above', { size: 12, cls: 'm', bold: true }),
    skinTop(12, 30, 316, 90, 50, 290), ...parts,
    legend(140),
    text(12, 166, 'Cross-section', { size: 12, cls: 'm', bold: true }),
    xsec(12, y0, 230),
    `<circle class="fa" cx="${cx - 12}" cy="${y0 + 14}" r="3.5" fill="${C.a}"/>`, `<circle class="fa" cx="${cx + 12}" cy="${y0 + 14}" r="3.5" fill="${C.a}"/>`,
    text(12, 292, 'Bites run in the dermis, parallel to the skin surface.', { size: 12 }),
  ]);
}
{
  const y0 = 40, cx = 127, k = y0 + 46;
  files['closure-deep-dermal.svg'] = svg(340, 212, 'Buried deep dermal suture in cross-section: the loop runs from deep to superficial on one side and superficial to deep on the other, with the knot buried at the bottom', [
    xsec(12, y0, 230),
    suture(`M${cx - 4},${k} C${cx - 34},${k} ${cx - 38},${y0 + 16} ${cx - 3},${y0 + 14} L${cx + 3},${y0 + 14} C${cx + 38},${y0 + 16} ${cx + 34},${k} ${cx + 4},${k}`),
    knot(cx, k, 'a', [[-5, 6], [5, 6]]),
    marker(cx - 46, y0 + 30, 1), marker(cx + 46, y0 + 30, 2),
    text(cx + 12, y0 + 72, '← knot', { size: 11.5, cls: 'm' }),
    text(12, 156, '1  Enter deep, come out superficial (same side)', { size: 12 }),
    text(12, 174, '2  Enter superficial, come out deep (other side)', { size: 12 }),
    text(12, 196, 'Tie at the bottom so the knot stays buried.', { size: 12, cls: 'm' }),
  ]);
}
{
  const xs = [70, 110, 150, 190, 230, 270].map((x) => line(`M${x},57 L${x},93`, 'ink', 4) + line(`M${x - 4},57 L${x + 4},57 M${x - 4},93 L${x + 4},93`, 'ink', 2)).join('');
  const y0 = 186, cx = 127;
  files['closure-staples.svg'] = svg(340, 304, 'Skin staples from above and in cross-section, with the crown above the skin and the legs bent inward in the dermis', [
    text(12, 22, 'From above', { size: 12, cls: 'm', bold: true }),
    skinTop(12, 30, 316, 90, 40, 300), xs,
    text(12, 156, 'Cross-section', { size: 12, cls: 'm', bold: true }),
    xsec(12, y0, 230, { ridge: true }),
    line(`M${cx - 8},${y0 + 22} L${cx - 17},${y0 + 15} L${cx - 17},${y0 - 12} L${cx + 17},${y0 - 12} L${cx + 17},${y0 + 15} L${cx + 8},${y0 + 22}`, 'ink', 3.5),
    text(12, 290, 'Evert the edges with forceps before each staple.', { size: 12 }),
  ]);
}
{
  const strips = [36, 60, 84, 108, 132].map((x) =>
    `<rect class="strip" x="${x - 6}" y="46" width="12" height="78" rx="2" fill="${C.bg}" fill-opacity="0.92" stroke="${C.muted}" stroke-width="1.2"/>`).join('');
  files['closure-adhesive.svg'] = svg(340, 192, 'Adhesive strips placed across the wound with gaps between them, and tissue adhesive spread over the closed wound edges', [
    skinTop(12, 30, 152, 110, 26, 150), strips,
    skinTop(176, 30, 152, 110, 192, 312),
    `<rect class="glue" x="186" y="73" width="132" height="24" rx="12" fill="${C.a}" fill-opacity="0.22" stroke="${C.a}" stroke-width="1.2"/>`,
    text(88, 162, 'Adhesive strips', { size: 12.5, bold: true, anchor: 'middle' }),
    text(88, 178, 'across, with gaps', { size: 11.5, cls: 'm', anchor: 'middle' }),
    text(252, 162, 'Tissue adhesive', { size: 12.5, bold: true, anchor: 'middle' }),
    text(252, 178, 'over the closed edges', { size: 11.5, cls: 'm', anchor: 'middle' }),
  ]);
}

for (const [name, body] of Object.entries(files)) writeFileSync(join(OUT, name), body);
console.log(`wrote ${Object.keys(files).length} illustrations to content/instruments/svg/`);
