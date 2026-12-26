// Библиотека мебели и предметов обстановки 0.6.0 (инстансинг по примитивам).
// Модели описываются в локальных координатах: +Z — «лицо» предмета, Y — вверх от пола.
import * as THREE from '../../vendor/three/three.module.min.js';

// Общие единичные геометрии (не освобождаются при смене зоны).
export const PROP_GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 8),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cone: new THREE.ConeGeometry(1, 1, 6),
  ico: new THREE.IcosahedronGeometry(1, 1),
  sphere: new THREE.SphereGeometry(1, 8, 6),
};
for (const g of Object.values(PROP_GEO)) g.userData.shared = true;

const B = (mat, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => ({ g: 'box', mat, x, y, z, sx: w, sy: h, sz: d, rx, ry, rz });
const C = (mat, x, y, z, r, h, rx = 0, ry = 0, rz = 0, g = 'cyl') => ({ g, mat, x, y, z, sx: r, sy: h, sz: r, rx, ry, rz });
const I = (mat, x, y, z, rx, ry, rz, g = 'ico') => ({ g, mat, x, y, z, sx: rx, sy: ry, sz: rz });
const S = (mat, x, y, z, rx, ry, rz) => ({ g: 'sphere', mat, x, y, z, sx: rx, sy: ry, sz: rz });

const leg4 = (mat, w, d, h, t = 0.09) => [
  B(mat, -w / 2 + t / 2, h / 2, -d / 2 + t / 2, t, h, t), B(mat, w / 2 - t / 2, h / 2, -d / 2 + t / 2, t, h, t),
  B(mat, -w / 2 + t / 2, h / 2, d / 2 - t / 2, t, h, t), B(mat, w / 2 - t / 2, h / 2, d / 2 - t / 2, t, h, t),
];

function books(rng, x0, x1, yBase, z) {
  const out = [];
  const mats = ['cloth', 'clothBlue', 'clothGreen', 'clothOchre', 'clothCream', 'woodDark'];
  let x = x0;
  while (x < x1 - 0.06) {
    const w = 0.045 + rng.float() * 0.045, h = 0.24 + rng.float() * 0.12;
    if (rng.float() < 0.12) { x += 0.09; continue; }
    const lean = rng.float() < 0.15 ? (rng.float() - 0.5) * 0.35 : 0;
    out.push(B(mats[Math.floor(rng.float() * mats.length)], x + w / 2, yBase + h / 2, z, w, h, 0.24, 0, 0, lean));
    x += w + 0.008;
  }
  return out;
}

// Определения предметов: parts (массив или функция от rng), glows (локальные ореолы), r (габарит).
export const PROP_DEFS = {
  bed: {
    r: 1.1,
    parts: [
      B('woodDark', 0, 0.2, 0, 1.0, 0.2, 2.08), ...leg4('woodDark', 0.96, 2.04, 0.2, 0.1),
      B('woodDark', 0, 0.55, -1.0, 1.0, 0.72, 0.09), B('woodDark', 0, 0.35, 1.0, 1.0, 0.3, 0.08),
      B('clothCream', 0, 0.39, 0, 0.9, 0.17, 1.92), B('clothCream', 0, 0.5, -0.72, 0.62, 0.13, 0.38),
      B('cloth', 0, 0.49, 0.34, 0.92, 0.09, 1.22), B('clothCream', 0, 0.53, -0.24, 0.93, 0.06, 0.16),
    ],
  },
  bunk: {
    r: 1.15,
    parts: [
      B('woodDark', -0.5, 0.9, -1.02, 0.09, 1.8, 0.09), B('woodDark', 0.5, 0.9, -1.02, 0.09, 1.8, 0.09),
      B('woodDark', -0.5, 0.9, 1.02, 0.09, 1.8, 0.09), B('woodDark', 0.5, 0.9, 1.02, 0.09, 1.8, 0.09),
      B('woodDark', 0, 0.42, 0, 1.0, 0.12, 2.04), B('clothCream', 0, 0.52, 0, 0.9, 0.12, 1.92), B('cloth', 0, 0.56, 0.35, 0.92, 0.07, 1.15), B('clothCream', 0, 0.58, -0.72, 0.6, 0.1, 0.36),
      B('woodDark', 0, 1.32, 0, 1.0, 0.12, 2.04), B('clothCream', 0, 1.42, 0, 0.9, 0.12, 1.92), B('clothOchre', 0, 1.46, 0.35, 0.92, 0.07, 1.15), B('clothCream', 0, 1.48, -0.72, 0.6, 0.1, 0.36),
      B('woodDark', 0.5, 0.9, 1.04, 0.06, 1.2, 0.06), B('woodDark', 0.5, 0.9, 0.7, 0.06, 1.2, 0.06),
      B('woodDark', 0.5, 0.5, 0.87, 0.05, 0.05, 0.34), B('woodDark', 0.5, 0.82, 0.87, 0.05, 0.05, 0.34), B('woodDark', 0.5, 1.14, 0.87, 0.05, 0.05, 0.34),
    ],
  },
  table: {
    r: 1.0,
    parts: [
      B('wood', 0, 0.76, 0, 1.7, 0.08, 1.0), ...leg4('woodDark', 1.56, 0.88, 0.74, 0.1),
      B('woodDark', 0, 0.66, -0.42, 1.5, 0.1, 0.06), B('woodDark', 0, 0.66, 0.42, 1.5, 0.1, 0.06),
      C('clothCream', 0.42, 0.82, 0.08, 0.13, 0.03), C('woodDark', 0.58, 0.9, -0.1, 0.045, 0.2), C('wax', -0.3, 0.86, 0.12, 0.03, 0.14), I('fireHot', -0.3, 0.96, 0.12, 0.025, 0.05, 0.025),
    ],
  },
  longTable: {
    r: 1.9,
    parts: [
      B('wood', 0, 0.76, 0, 3.2, 0.09, 1.1), ...leg4('woodDark', 3.0, 0.94, 0.74, 0.12),
      B('woodDark', 0, 0.65, 0, 2.8, 0.1, 0.14), B('clothCream', 0, 0.82, 0.1, 3.1, 0.02, 0.32),
      C('clothCream', -0.9, 0.85, 0.12, 0.16, 0.035), C('clothCream', 0.1, 0.85, -0.2, 0.15, 0.035), C('clothCream', 0.95, 0.85, 0.16, 0.16, 0.035),
      C('iron', 0.5, 0.92, -0.02, 0.09, 0.2), C('iron', 0.6, 0.9, 0.05, 0.035, 0.18, 0, 0, 1.2), // кувшин
      C('wax', -0.4, 0.9, -0.2, 0.03, 0.2), I('fireHot', -0.4, 1.02, -0.2, 0.028, 0.055, 0.028),
      C('wax', 1.25, 0.88, -0.22, 0.03, 0.16), I('fireHot', 1.25, 0.98, -0.22, 0.026, 0.05, 0.026),
    ],
    glows: [{ x: -0.4, y: 1.05, z: -0.2, size: 0.55, color: 0xffb85a, opacity: 0.35 }],
  },
  bench: {
    r: 0.95,
    parts: [
      B('wood', 0, 0.45, 0, 1.75, 0.09, 0.38), ...leg4('woodDark', 1.6, 0.3, 0.42, 0.09),
      B('woodDark', 0, 0.22, 0, 1.4, 0.06, 0.08),
    ],
  },
  pew: {
    r: 1.0,
    parts: [
      B('woodDark', -0.88, 0.48, 0, 0.09, 0.96, 0.52), B('woodDark', 0.88, 0.48, 0, 0.09, 0.96, 0.52),
      B('wood', 0, 0.48, 0, 1.78, 0.09, 0.48), B('wood', 0, 0.83, 0.24, 1.78, 0.62, 0.08, 0.06),
      B('woodDark', 0, 0.16, -0.34, 1.76, 0.08, 0.18), B('cloth', 0, 0.55, -0.02, 1.5, 0.05, 0.3),
    ],
  },
  chair: {
    r: 0.35,
    parts: [
      B('wood', 0, 0.46, 0, 0.46, 0.06, 0.46), ...leg4('woodDark', 0.42, 0.42, 0.45, 0.06),
      B('wood', 0, 0.74, 0.21, 0.46, 0.55, 0.06), B('woodDark', -0.19, 0.74, 0.21, 0.05, 0.42, 0.05), B('woodDark', 0.19, 0.74, 0.21, 0.05, 0.42, 0.05),
    ],
  },
  stool: {
    r: 0.28,
    parts: [
      C('wood', 0, 0.46, 0, 0.2, 0.07), ...[[-0.13, -0.1], [0.13, -0.1], [0, 0.13]].map(([x, z]) => C('woodDark', x, 0.23, z, 0.035, 0.46, z * 0.55, 0, -x * 0.55)),
    ],
  },
  cupboard: {
    r: 0.7,
    parts: [
      B('woodDark', 0, 1.02, 0, 1.3, 1.95, 0.52), B('wood', 0, 2.04, 0.02, 1.42, 0.1, 0.6), B('woodDark', 0, 0.08, 0.02, 1.36, 0.16, 0.58),
      B('wood', -0.33, 1.12, 0.27, 0.56, 1.5, 0.05), B('wood', 0.33, 1.12, 0.27, 0.56, 1.5, 0.05),
      B('woodDark', 0, 0.38, 0.27, 1.22, 0.08, 0.05), S('gold', -0.08, 1.15, 0.31, 0.035, 0.035, 0.035), S('gold', 0.08, 1.15, 0.31, 0.035, 0.035, 0.035),
      B('woodDark', 0, 2.12, 0, 1.36, 0.08, 0.55),
    ],
  },
  shelf: {
    r: 0.75,
    parts: (rng) => {
      const p = [
        B('woodDark', -0.66, 0.95, 0, 0.08, 1.9, 0.44), B('woodDark', 0.66, 0.95, 0, 0.08, 1.9, 0.44),
        B('woodDark', 0, 0.95, -0.2, 1.4, 1.9, 0.05),
        B('wood', 0, 0.12, 0, 1.4, 0.08, 0.46), B('wood', 0, 0.75, 0, 1.36, 0.06, 0.44), B('wood', 0, 1.38, 0, 1.36, 0.06, 0.44), B('wood', 0, 1.93, 0, 1.44, 0.08, 0.48),
      ];
      for (let i = 0; i < 4; i++) {
        const x = -0.5 + i * 0.3 + (rng.float() - 0.5) * 0.08;
        const h = 0.2 + rng.float() * 0.16;
        p.push(rng.float() < 0.5 ? C(rng.float() < 0.5 ? 'glassAmber' : 'glassGreen', x, 0.18 + h / 2, 0.02, 0.075, h) : B('clothOchre', x, 0.17 + h / 2, 0.02, 0.2, h, 0.24));
      }
      for (let i = 0; i < 4; i++) {
        const x = -0.52 + i * 0.32 + (rng.float() - 0.5) * 0.06;
        const h = 0.14 + rng.float() * 0.22;
        p.push(rng.float() < 0.55 ? C('clothCream', x - 0.07, 1.52 + h / 2, 0.03, 0.06, h) : B('wood', x, 1.52 + h / 2, 0.03, 0.22, h, 0.22));
      }
      return p;
    },
  },
  bookcase: {
    r: 0.85,
    parts: (rng) => {
      const p = [
        B('woodDark', -0.74, 1.1, 0, 0.1, 2.2, 0.42), B('woodDark', 0.74, 1.1, 0, 0.1, 2.2, 0.42),
        B('woodDark', 0, 2.2, 0, 1.58, 0.12, 0.46), B('woodDark', 0, 0.08, 0, 1.58, 0.16, 0.46),
        B('woodDark', 0, 1.1, -0.19, 1.4, 2.05, 0.05),
      ];
      for (const y of [0.16, 0.66, 1.16, 1.66, 2.14]) p.push(B('wood', 0, y, 0, 1.42, 0.06, 0.4));
      for (const y of [0.22, 0.72, 1.22, 1.72]) p.push(...books(rng, -0.62, 0.62, y, 0.0));
      return p;
    },
  },
  crates: {
    r: 0.9,
    parts: (rng) => {
      const p = [];
      const sizes = [[0, 0.42, 0, 0.82, 0.84, 0.82], [0.62, 0.33, 0.2, 0.64, 0.66, 0.64], [-0.2, 0.9, -0.08, 0.56, 0.5, 0.56]];
      for (const [x, y, z, w, h, d] of sizes) {
        if (rng && rng.float() < 0.15 && y > 0.6) continue;
        const ry = (rng ? rng.float() - 0.5 : 0) * 0.5;
        p.push(B('wood', x, y, z, w, h, d, 0, ry), B('woodDark', x, y - h / 2 + 0.06, z, w + 0.05, 0.1, d + 0.05, 0, ry), B('woodDark', x, y + h / 2 - 0.06, z, w + 0.05, 0.1, d + 0.05, 0, ry), B('woodDark', x, y, z, 0.08, h + 0.04, d + 0.05, 0, ry), B('woodDark', x, y, z, w + 0.05, h + 0.04, 0.08, 0, ry));
      }
      return p;
    },
  },
  sacks: {
    r: 0.7,
    parts: (rng) => [
      I('clothOchre', -0.25, 0.33, 0, 0.36, 0.36, 0.32), I('straw', 0.28, 0.28, 0.08, 0.32, 0.3, 0.3), I('clothCream', 0.02, 0.3, 0.36, 0.3, 0.28, 0.3),
      I('clothOchre', 0.15, 0.72, 0.06, 0.27, 0.26, 0.25), B('rope', -0.25, 0.6, 0, 0.16, 0.05, 0.16),
    ],
  },
  firewood: {
    r: 0.75,
    parts: (rng) => {
      const p = [];
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
        const x = -0.45 + row * 0.15 + i * 0.3, y = 0.12 + row * 0.22;
        p.push(C('woodDark', x, y, 0, 0.105, 0.9, Math.PI / 2, 0, 0, 'cyl'), C('wood', x - 0.46, y, 0, 0.085, 0.03, 0, 0, Math.PI / 2, 'cyl'), C('wood', x + 0.46, y, 0, 0.085, 0.03, 0, 0, Math.PI / 2, 'cyl'));
      }
      return p;
    },
  },
  hearth: {
    r: 1.25,
    parts: [
      B('stone', -0.82, 0.95, 0, 0.34, 1.9, 0.72), B('stone', 0.82, 0.95, 0, 0.34, 1.9, 0.72),
      B('stoneDark', 0, 1.94, 0, 2.05, 0.28, 0.8), B('stoneDark', 0, 0.09, 0.12, 2.1, 0.18, 0.98),
      B('stoneDark', 0, 0.95, -0.3, 1.4, 1.6, 0.12), B('stone', 0, 2.7, -0.02, 1.7, 1.3, 0.72, 0.08),
      B('stoneDark', 0, 2.1, 0.12, 1.3, 0.16, 0.4),
      B('woodDark', -0.16, 0.26, 0.06, 0.62, 0.14, 0.16, 0, 0.3, 0.2), B('woodDark', 0.18, 0.26, 0.08, 0.6, 0.14, 0.16, 0, -0.3, -0.2),
      I('fire', 0.02, 0.38, 0.06, 0.24, 0.22, 0.2), I('fireHot', -0.06, 0.34, 0.12, 0.14, 0.16, 0.12),
      C('iron', 0.02, 0.62, 0.06, 0.02, 0.5), I('iron', 0.02, 0.86, 0.06, 0.26, 0.2, 0.26), // подвесной котёл
      B('stoneDark', 0, 0.9, -0.22, 1.3, 1.2, 0.1),
    ],
    glows: [{ x: 0.02, y: 0.55, z: 0.3, size: 1.9, color: 0xff8a3a, opacity: 0.5 }],
  },
  workbench: {
    r: 1.0,
    parts: [
      B('wood', 0, 0.86, 0, 1.9, 0.1, 0.72), ...leg4('woodDark', 1.76, 0.6, 0.82, 0.11),
      B('woodDark', 0, 0.3, 0, 1.7, 0.07, 0.56), B('woodDark', 0, 0.6, -0.3, 1.7, 0.1, 0.05),
      B('iron', 0.62, 0.95, 0.16, 0.2, 0.16, 0.24), B('iron', 0.62, 1.06, 0.16, 0.09, 0.14, 0.09),
      B('woodDark', -0.3, 0.94, 0.1, 0.6, 0.05, 0.09), B('iron', -0.62, 0.94, 0.16, 0.26, 0.04, 0.07),
      C('glassGreen', 0.2, 0.98, -0.1, 0.055, 0.15), B('paper', -0.3, 0.92, -0.14, 0.34, 0.01, 0.24, 0, 0.2),
    ],
  },
  interrogationTable: {
    r: 1.1,
    parts: [
      B('woodDark', 0, 0.78, 0, 1.95, 0.1, 0.82), ...leg4('woodDark', 1.8, 0.66, 0.75, 0.13),
      B('clothCream', -0.55, 0.85, 0, 0.12, 0.04, 0.74), B('clothCream', 0.15, 0.85, 0, 0.12, 0.04, 0.74), B('clothCream', -0.2, 0.85, 0.24, 0.85, 0.04, 0.11),
      B('iron', 0.66, 0.86, 0.18, 0.32, 0.05, 0.16), B('iron', 0.66, 0.9, -0.16, 0.26, 0.05, 0.07),
      C('wax', -0.82, 0.88, -0.2, 0.035, 0.16), I('fireHot', -0.82, 0.98, -0.2, 0.028, 0.055, 0.028),
    ],
    glows: [{ x: -0.82, y: 1.0, z: -0.2, size: 0.6, color: 0xffb85a, opacity: 0.32 }],
  },
  washbasin: {
    r: 0.7,
    parts: [
      B('woodDark', 0, 0.36, 0, 0.92, 0.72, 0.62), B('wood', 0, 0.75, 0, 1.02, 0.08, 0.7),
      C('iron', 0, 0.82, 0.02, 0.3, 0.16), C('water', 0, 0.9, 0.02, 0.25, 0.03),
      C('iron', 0.36, 0.92, -0.16, 0.09, 0.28), C('iron', 0.42, 1.05, -0.16, 0.04, 0.16, 0, 0, -0.8),
      B('clothCream', -0.46, 0.68, 0.34, 0.2, 0.5, 0.04, 0.12), B('woodDark', 0, 0.18, 0, 0.8, 0.08, 0.5),
    ],
  },
  waterTrough: {
    r: 0.95,
    parts: [
      B('stone', -0.82, 0.3, 0, 0.2, 0.6, 0.62), B('stone', 0.82, 0.3, 0, 0.2, 0.6, 0.62),
      B('stoneDark', 0, 0.12, 0, 1.8, 0.24, 0.66), B('stone', 0, 0.42, 0.28, 1.6, 0.38, 0.12), B('stone', 0, 0.42, -0.28, 1.6, 0.38, 0.12),
      B('water', 0, 0.45, 0, 1.5, 0.14, 0.46), C('wood', 0.74, 0.58, 0.2, 0.15, 0.26), C('iron', 0.74, 0.72, 0.2, 0.155, 0.04),
    ],
  },
  desk: {
    r: 0.95,
    parts: [
      B('wood', 0, 0.77, 0, 1.55, 0.08, 0.74), B('woodDark', -0.66, 0.36, -0.28, 0.16, 0.72, 0.16), B('woodDark', -0.66, 0.36, 0.28, 0.16, 0.72, 0.16),
      B('woodDark', 0.56, 0.36, 0.26, 0.34, 0.72, 0.18), B('woodDark', 0.56, 0.52, -0.2, 0.34, 0.16, 0.18), B('woodDark', 0.56, 0.32, -0.2, 0.34, 0.16, 0.18),
      S('gold', 0.56, 0.52, -0.1, 0.03, 0.03, 0.03), S('gold', 0.56, 0.32, -0.1, 0.03, 0.03, 0.03),
      B('paper', -0.2, 0.82, 0.04, 0.42, 0.01, 0.3, 0, 0.15), B('paper', 0.12, 0.83, -0.06, 0.3, 0.012, 0.22, 0, -0.2),
      C('iron', -0.5, 0.85, -0.18, 0.05, 0.08), C('paper', -0.5, 0.98, -0.18, 0.012, 0.22, 0.2, 0, -0.12), C('wax', -0.64, 0.87, 0.18, 0.03, 0.15), I('fireHot', -0.64, 0.97, 0.18, 0.026, 0.05, 0.026),
    ],
    glows: [{ x: -0.64, y: 0.99, z: 0.18, size: 0.6, color: 0xffb85a, opacity: 0.34 }],
  },
  mapTable: {
    r: 1.25,
    parts: [
      B('wood', 0, 0.86, 0, 2.25, 0.1, 1.1), ...leg4('woodDark', 2.1, 0.96, 0.82, 0.13),
      B('clothCream', 0, 0.92, 0, 1.85, 0.012, 0.86, 0, 0.04), B('clothOchre', -0.2, 0.928, 0.05, 0.6, 0.012, 0.5, 0, -0.12),
      C('paper', -0.86, 0.94, -0.36, 0.055, 0.52, 0, 0, Math.PI / 2), C('paper', 0.86, 0.94, 0.36, 0.055, 0.5, 0, 0, Math.PI / 2),
      S('gold', -0.5, 0.96, 0.34, 0.07, 0.05, 0.07), S('gold', 0.55, 0.96, -0.3, 0.07, 0.05, 0.07), C('iron', 0.2, 0.96, 0.34, 0.06, 0.14),
      C('wax', 0.8, 0.95, -0.2, 0.035, 0.17), I('fireHot', 0.8, 1.06, -0.2, 0.028, 0.055, 0.028), C('wax', -0.82, 0.95, 0.3, 0.035, 0.17), I('fireHot', -0.82, 1.06, 0.3, 0.028, 0.055, 0.028),
    ],
    glows: [{ x: 0.8, y: 1.08, z: -0.2, size: 0.7, color: 0xffb85a, opacity: 0.34 }, { x: -0.82, y: 1.08, z: 0.3, size: 0.7, color: 0xffb85a, opacity: 0.34 }],
  },
  alchemyBench: {
    r: 1.1,
    parts: [
      B('stoneDark', 0, 0.9, 0, 2.05, 0.12, 0.82), B('woodDark', -0.9, 0.44, 0, 0.16, 0.88, 0.7), B('woodDark', 0.9, 0.44, 0, 0.16, 0.88, 0.7),
      B('woodDark', 0, 0.3, 0, 1.8, 0.08, 0.62),
      C('glassGreen', -0.62, 1.06, 0, 0.13, 0.28), C('glassGreen', -0.62, 1.24, 0, 0.055, 0.2), S('glassBlue', -0.62, 1.34, 0, 0.09, 0.09, 0.09),
      C('glassBlue', -0.25, 1.04, 0.16, 0.09, 0.2), C('glassAmber', -0.22, 1.14, -0.18, 0.07, 0.26),
      C('glassAmber', 0.3, 1.03, 0.1, 0.1, 0.16), C('glassAmber', 0.3, 1.14, 0.1, 0.04, 0.16), C('copper', 0.3, 1.24, 0.1, 0.035, 0.1, 0, 0, 0.9),
      B('iron', 0.64, 0.99, 0, 0.24, 0.08, 0.24), I('fireHot', 0.64, 1.08, 0, 0.12, 0.12, 0.12), C('copper', 0.64, 1.24, 0, 0.035, 0.3), C('glassBlue', 0.64, 1.42, 0, 0.12, 0.12),
      B('paper', 0.0, 0.965, 0.26, 0.42, 0.01, 0.26, 0, -0.1), C('iron', -0.4, 0.98, -0.24, 0.07, 0.12), C('iron', -0.76, 0.98, -0.24, 0.05, 0.1),
    ],
    glows: [{ x: 0.64, y: 1.12, z: 0, size: 0.9, color: 0xff9a4a, opacity: 0.36 }, { x: -0.62, y: 1.28, z: 0, size: 0.8, color: 0x7fe6a0, opacity: 0.3 }],
  },
  weaponRack: {
    r: 1.0,
    parts: [
      B('woodDark', -0.86, 0.9, 0, 0.1, 1.8, 0.44), B('woodDark', 0.86, 0.9, 0, 0.1, 1.8, 0.44),
      B('woodDark', 0, 1.76, -0.06, 1.82, 0.12, 0.4), B('wood', 0, 0.14, 0, 1.82, 0.1, 0.5), B('woodDark', 0, 0.95, -0.16, 1.7, 1.5, 0.06),
      B('wood', 0, 0.82, 0.12, 1.7, 0.07, 0.08),
      C('wood', -0.55, 1.15, 0.14, 0.03, 2.0, 0, 0, 0.04), C('iron', -0.55, 2.24, 0.16, 0.055, 0.3, 0, 0, 0.04, 'cone'),
      C('wood', -0.2, 1.15, 0.14, 0.03, 1.95, 0, 0, -0.03), B('iron', -0.2, 2.28, 0.14, 0.06, 0.34, 0.03, 0, 0, -0.03), I('iron', -0.2, 2.44, 0.14, 0.07, 0.14, 0.03),
      C('wood', 0.18, 1.12, 0.16, 0.028, 1.9, 0, 0, 0.05), C('iron', 0.18, 2.24, 0.18, 0.06, 0.3, 0, 0, 0.05, 'cone'),
      B('iron', 0.55, 1.32, 0.16, 0.07, 1.05, 0.025, 0, 0, -0.06), B('gold', 0.59, 0.86, 0.17, 0.26, 0.05, 0.05, 0, 0, -0.06),
      C('woodDark', 0.72, 0.48, 0.26, 0.3, 0.07, Math.PI / 2), C('iron', 0.72, 0.48, 0.3, 0.14, 0.05, Math.PI / 2),
    ],
  },
  armorStand: {
    r: 0.55,
    parts: [
      B('woodDark', 0, 0.06, 0, 0.6, 0.12, 0.5), C('woodDark', 0, 0.55, 0, 0.06, 0.9),
      B('iron', 0, 1.25, 0, 0.48, 0.62, 0.3), B('iron', 0, 1.55, 0, 0.62, 0.16, 0.36), B('iron', -0.3, 1.38, 0, 0.14, 0.5, 0.28, 0, 0, 0.2), B('iron', 0.3, 1.38, 0, 0.14, 0.5, 0.28, 0, 0, -0.2),
      I('iron', 0, 1.82, 0, 0.17, 0.2, 0.17), B('iron', 0, 1.74, 0.1, 0.26, 0.1, 0.2), B('cloth', 0, 2.02, -0.04, 0.08, 0.22, 0.3),
      B('wood', 0.36, 0.95, 0.22, 0.08, 1.15, 0.06, 0, 0, -0.08),
    ],
  },
  anvil: {
    r: 0.55,
    parts: [
      C('woodDark', 0, 0.3, 0, 0.32, 0.6), B('iron', 0, 0.67, 0, 0.3, 0.14, 0.42), B('iron', 0, 0.78, 0, 0.56, 0.1, 0.24), C('iron', 0.34, 0.78, 0, 0.09, 0.22, 0, 0, Math.PI / 2, 'cone'),
      B('woodDark', -0.25, 0.83, 0.22, 0.36, 0.05, 0.07), B('iron', -0.45, 0.83, 0.22, 0.18, 0.1, 0.12),
    ],
  },
  pump: {
    r: 0.85,
    parts: [
      B('stoneDark', 0, 0.1, 0, 1.5, 0.2, 1.4), B('iron', 0, 0.85, -0.1, 0.42, 1.3, 0.42), B('copper', 0, 1.55, -0.1, 0.3, 0.2), C('copper', 0, 1.6, 0.2, 0.09, 0.6, Math.PI / 2), C('copper', 0, 1.2, 0.5, 0.09, 0.9),
      C('iron', -0.62, 0.95, -0.1, 0.48, 0.09, 0, 0, Math.PI / 2), C('woodDark', -0.62, 0.95, -0.1, 0.09, 0.9, 0, 0, 0, 'box'), C('woodDark', -0.62, 0.95, -0.1, 0.09, 0.9, 0, Math.PI / 2, 0, 'box'),
      B('woodDark', -0.55, 1.45, 0.02, 0.7, 0.08, 0.1, 0, 0, -0.3), B('iron', -0.24, 1.45, 0.02, 0.08, 0.5, 0.08),
      B('woodDark', -0.5, 0.9, -0.45, 0.12, 1.7, 0.12), B('woodDark', 0.5, 0.9, -0.45, 0.12, 1.7, 0.12), B('woodDark', -0.5, 0.9, 0.45, 0.12, 1.7, 0.12), B('woodDark', 0.5, 0.9, 0.45, 0.12, 1.7, 0.12),
      B('woodDark', 0, 1.72, -0.45, 1.2, 0.14, 0.16), B('woodDark', 0, 1.72, 0.45, 1.2, 0.14, 0.16),
    ],
    glows: [{ x: 0.0, y: 0.6, z: 0.55, size: 0.8, color: 0x6fc8e6, opacity: 0.22 }],
  },
  cart: {
    r: 1.05,
    parts: [
      B('woodDark', 0, 0.62, 0, 0.96, 0.6, 1.42), B('wood', 0, 0.93, 0, 0.86, 0.06, 1.3),
      B('iron', -0.5, 0.68, 0, 0.05, 0.14, 1.5), B('iron', 0.5, 0.68, 0, 0.05, 0.14, 1.5), B('iron', 0, 0.62, -0.72, 1.04, 0.1, 0.07), B('iron', 0, 0.62, 0.72, 1.04, 0.1, 0.07),
      C('iron', -0.52, 0.28, -0.44, 0.25, 0.1, 0, 0, Math.PI / 2), C('iron', 0.52, 0.28, -0.44, 0.25, 0.1, 0, 0, Math.PI / 2),
      C('iron', -0.52, 0.28, 0.44, 0.25, 0.1, 0, 0, Math.PI / 2), C('iron', 0.52, 0.28, 0.44, 0.25, 0.1, 0, 0, Math.PI / 2),
      I('stoneDark', -0.15, 1.06, 0.15, 0.26, 0.22, 0.28), I('stoneDark', 0.2, 1.04, -0.2, 0.24, 0.2, 0.25), I('iron', 0.02, 1.16, 0.02, 0.22, 0.18, 0.22), I('stoneDark', -0.12, 1.04, -0.38, 0.2, 0.17, 0.2),
      B('iron', 0, 0.42, -0.86, 0.3, 0.08, 0.24),
    ],
  },
  rails: {
    r: 1.4,
    parts: [
      B('iron', -0.3, 0.07, 0, 0.07, 0.07, 2.7), B('iron', 0.3, 0.07, 0, 0.07, 0.07, 2.7),
      ...[-1.1, -0.55, 0, 0.55, 1.1].map((z) => B('woodDark', 0, 0.035, z, 0.95, 0.07, 0.16)),
    ],
  },
  timber: {
    r: 1.6,
    parts: [
      B('woodDark', -1.36, 1.55, 0, 0.22, 3.1, 0.24), B('woodDark', 1.36, 1.55, 0, 0.22, 3.1, 0.24),
      B('woodDark', 0, 3.12, 0, 3.1, 0.24, 0.28), B('woodDark', -0.9, 2.62, 0, 1.25, 0.16, 0.2, 0, 0, 0.78), B('woodDark', 0.9, 2.62, 0, 1.25, 0.16, 0.2, 0, 0, -0.78),
      B('woodDark', 0, 2.94, 0.02, 0.5, 0.14, 0.32),
    ],
  },
  timberBroken: {
    r: 1.5,
    parts: [
      B('woodDark', -1.3, 1.3, 0, 0.22, 2.6, 0.24, 0, 0, 0.12), B('woodDark', 1.2, 0.9, 0.1, 0.22, 1.7, 0.24, 0.1, 0, -0.18),
      B('woodDark', -0.1, 1.9, 0.15, 2.4, 0.22, 0.26, 0, 0, -0.42), B('woodDark', -1.7, 0.14, 0.5, 1.5, 0.2, 0.22, 0, 0.5, 0.05),
    ],
  },
  orePile: {
    r: 0.8,
    parts: (rng) => {
      const p = [];
      for (let i = 0; i < 7; i++) {
        const x = (rng.float() - 0.5) * 1.1, z = (rng.float() - 0.5) * 0.9, s = 0.16 + rng.float() * 0.17;
        p.push(I(rng.float() < 0.22 ? 'iron' : 'stoneDark', x, 0.12 + s * 0.5 + (rng.float() < 0.3 ? 0.16 : 0), z, s * 1.2, s, s * 1.1));
      }
      return p;
    },
  },
  lanternPost: {
    r: 0.3,
    parts: [
      C('woodDark', 0, 0.95, 0, 0.08, 1.9), B('woodDark', 0, 0.08, 0, 0.36, 0.08, 0.36), B('iron', 0.14, 1.86, 0, 0.3, 0.06, 0.06),
      B('iron', 0.26, 1.68, 0, 0.22, 0.06, 0.22), B('glassAmber', 0.26, 1.58, 0, 0.15, 0.2, 0.15), B('iron', 0.26, 1.46, 0, 0.2, 0.05, 0.2),
    ],
    glows: [{ x: 0.26, y: 1.58, z: 0, size: 1.6, color: 0xffb45a, opacity: 0.44 }],
  },
  shrine: {
    r: 0.6,
    parts: [
      B('stone', 0, 0.36, 0, 0.86, 0.72, 0.62), B('stoneDark', 0, 0.76, 0, 0.96, 0.1, 0.72), B('stoneDark', 0, 0.06, 0, 1.0, 0.12, 0.76),
      B('stone', 0, 1.0, -0.24, 0.86, 0.5, 0.14), C('gold', 0, 0.9, 0.04, 0.2, 0.12, 0, 0, 0, 'cone'),
      C('wax', -0.3, 0.92, 0.16, 0.035, 0.22), I('fireHot', -0.3, 1.06, 0.16, 0.03, 0.06, 0.03),
      C('wax', 0.3, 0.9, 0.18, 0.035, 0.18), I('fireHot', 0.3, 1.02, 0.18, 0.028, 0.055, 0.028),
      S('glassAmber', 0, 1.02, -0.1, 0.12, 0.12, 0.12), B('cloth', 0, 0.45, 0.33, 0.4, 0.6, 0.03),
    ],
    glows: [{ x: 0, y: 1.05, z: 0.16, size: 1.0, color: 0xffb65a, opacity: 0.4 }],
  },
  vat: {
    r: 0.7,
    parts: [
      C('stoneDark', 0, 0.14, 0, 0.66, 0.28), C('iron', 0, 0.32, 0, 0.62, 0.1),
      C('glassGreen', 0, 1.12, 0, 0.54, 1.56), C('glassGreen', 0, 0.78, 0, 0.5, 0.72),
      C('iron', 0, 1.92, 0, 0.58, 0.14), C('iron', 0, 2.04, 0, 0.3, 0.12),
      C('copper', 0.34, 2.3, 0, 0.08, 0.6), C('copper', 0.34, 2.6, 0, 0.08, 0.34, 0, 0, Math.PI / 2),
      C('copper', -0.34, 1.3, 0, 0.06, 1.2, 0, 0, 0.12), C('copper', -0.52, 2.56, 0, 0.06, 0.9, 0, 0, Math.PI / 2),
      S('glassBlue', 0, 1.3, 0, 0.16, 0.2, 0.16), S('glassGreen', 0.14, 0.6, 0.12, 0.12, 0.14, 0.12),
    ],
    glows: [{ x: 0, y: 1.25, z: 0, size: 1.5, color: 0x6fdc9a, opacity: 0.42 }],
  },
  sarcophagus: {
    r: 1.1,
    parts: [
      B('stoneDark', 0, 0.12, 0, 1.96, 0.24, 0.84), B('stone', 0, 0.44, 0.36, 1.9, 0.52, 0.12),
      B('stone', 0, 0.44, -0.36, 1.9, 0.52, 0.12), B('stone', -0.89, 0.44, 0, 0.12, 0.52, 0.72), B('stone', 0.89, 0.44, 0, 0.12, 0.52, 0.72),
      B('stoneDark', 0, 0.72, 0, 1.86, 0.08, 0.72),
      B('stone', 0, 0.86, 0, 2.06, 0.16, 0.92), B('stoneDark', 0, 0.96, 0, 1.7, 0.06, 0.62),
      B('stone', 0, 1.0, 0, 0.32, 0.08, 0.72), B('stone', -0.3, 0.98, 0, 1.1, 0.06, 0.24),
      C('wax', -0.6, 1.08, 0.26, 0.03, 0.18), I('fireHot', -0.6, 1.19, 0.26, 0.026, 0.05, 0.026),
      C('wax', 0.6, 1.08, -0.26, 0.03, 0.16), I('fireHot', 0.6, 1.18, -0.26, 0.024, 0.048, 0.024),
    ],
    glows: [{ x: -0.6, y: 1.2, z: 0.26, size: 0.55, color: 0xffb85a, opacity: 0.3 }, { x: 0.6, y: 1.19, z: -0.26, size: 0.5, color: 0xffb85a, opacity: 0.26 }],
  },
  barrelStack: {
    r: 0.75,
    parts: (() => {
      const out = [];
      for (const [x, z, s] of [[-0.26, 0.1, 0.88], [0.27, -0.08, 0.84], [0.02, 0.26, 0.72]]) {
        out.push(C('woodDark', x, 0.4 * s, z, 0.25 * s, 0.8 * s), C('iron', x, 0.14 * s, z, 0.262 * s, 0.06 * s), C('iron', x, 0.66 * s, z, 0.262 * s, 0.06 * s), C('wood', x, 0.8 * s + 0.01, z, 0.235 * s, 0.03 * s));
      }
      return out;
    })(),
  },
  candleStand: {
    r: 0.24,
    parts: [
      C('iron', 0, 0.03, 0, 0.17, 0.06), C('iron', 0, 0.62, 0, 0.028, 1.2), C('iron', 0, 1.22, 0, 0.2, 0.05),
      C('wax', -0.13, 1.32, 0, 0.032, 0.18), I('fireHot', -0.13, 1.43, 0, 0.026, 0.05, 0.026),
      C('wax', 0.13, 1.3, 0.04, 0.032, 0.16), I('fireHot', 0.13, 1.4, 0.04, 0.025, 0.048, 0.025),
      C('wax', 0.0, 1.36, -0.1, 0.03, 0.24), I('fireHot', 0.0, 1.5, -0.1, 0.024, 0.05, 0.024),
    ],
    glows: [{ x: 0, y: 1.45, z: 0, size: 1.15, color: 0xffb85a, opacity: 0.42 }],
  },
  sideTable: {
    r: 0.4,
    parts: [
      B('wood', 0, 0.64, 0, 0.6, 0.05, 0.5), ...leg4('woodDark', 0.52, 0.42, 0.62, 0.06),
      C('iron', -0.12, 0.74, 0.05, 0.09, 0.16), C('woodDark', 0.16, 0.74, -0.06, 0.1, 0.14),
      B('paper', 0.02, 0.675, 0.08, 0.26, 0.012, 0.18, 0, 0.2),
    ],
  },
  rubble: {
    r: 0.9,
    parts: (rng) => {
      const p = [];
      for (let i = 0; i < 9; i++) {
        const x = (rng.float() - 0.5) * 1.15, z = (rng.float() - 0.5) * 0.8;
        const s = 0.16 + rng.float() * 0.24, y = 0.1 + s * 0.6 + (i > 5 ? 0.24 : 0);
        p.push(I(rng.float() < 0.3 ? 'stoneDark' : 'stone', x, y, z, s * 1.15, s * 0.85, s, (rng.float() - 0.5) * 0.7, rng.float() * 6.28, (rng.float() - 0.5) * 0.7));
      }
      p.push(B('woodDark', -0.22, 0.42, 0.12, 1.1, 0.14, 0.16, 0.2, 0.3, 0.5));
      return p;
    },
  },
  ossuaryRack: {
    r: 0.95,
    parts: (rng) => {
      const p = [
        B('woodDark', -0.76, 0.93, 0, 0.09, 1.86, 0.4), B('woodDark', 0.76, 0.93, 0, 0.09, 1.86, 0.4),
        B('woodDark', 0, 1.84, 0, 1.62, 0.1, 0.46), B('woodDark', 0, 0.08, 0, 1.62, 0.14, 0.46),
        B('woodDark', 0, 0.92, -0.18, 1.5, 1.7, 0.05),
      ];
      for (const y of [0.18, 0.62, 1.06, 1.5]) p.push(B('wood', 0, y, 0, 1.5, 0.06, 0.4));
      for (const y of [0.42, 0.86, 1.3, 1.7]) {
        for (let i = 0; i < 4; i++) {
          const x = -0.54 + i * 0.36 + (rng.float() - 0.5) * 0.08;
          if (rng.float() < 0.55) p.push(S('bone', x, y, 0.04, 0.12, 0.13, 0.12), B('bone', x, y - 0.17, 0.04, 0.26, 0.05, 0.12));
          else p.push(B('bone', x, y - 0.02, 0.04, 0.08, 0.34, 0.08, 0, 0, (rng.float() - 0.5) * 0.5));
        }
      }
      return p;
    },
  },
  iceSpire: {
    r: 0.5,
    parts: (rng) => {
      const p = [
        I('ice', 0, 0.16, 0, 0.42, 0.24, 0.4),
        C('ice', 0, 0.82, 0, 0.24, 1.5, 0, 0, 0.12, 'cone'),
        C('ice', -0.22, 0.46, 0.12, 0.15, 0.9, 0.1, 0, 0.28, 'cone'),
        C('ice', 0.22, 0.4, -0.1, 0.14, 0.8, -0.12, 0, -0.26, 'cone'),
        I('glassBlue', 0.08, 0.34, 0.2, 0.2, 0.16, 0.2),
      ];
      return p;
    },
    glows: [{ x: 0, y: 0.9, z: 0, size: 1.1, color: 0x8fd8ff, opacity: 0.22 }],
  },
};

// Раскладка мебели по типам комнат: список предпочтительных предметов (по кругу).
export const ROOM_PROPS = {
  cell: ['bed'], cells: ['bed', 'bed'], guard: ['table', 'bench', 'cupboard', 'firewood'], lockup: ['bed', 'sacks'],
  interrogation: ['interrogationTable', 'stool', 'shelf'], storage: ['crates', 'shelf', 'sacks', 'crates'],
  kitchen: ['hearth', 'workbench', 'cupboard', 'sacks'], vault: ['cupboard', 'crates', 'shelf'],
  mess: ['bench', 'cupboard', 'firewood', 'bench'], barracks: ['bunk', 'bunk', 'bunk', 'cupboard'], captain: ['desk', 'bed', 'chair', 'cupboard'],
  armory: ['weaponRack', 'weaponRack', 'armorStand', 'anvil', 'workbench'],
  cistern: ['washbasin', 'waterTrough'], watch: ['table', 'stool', 'weaponRack'],
  chapel: ['shrine', 'firewood'], embalm: ['workbench', 'shelf', 'shelf'], hall: [], tomb: [], niches: [], ossuary: [],
  lab: ['alchemyBench', 'alchemyBench', 'shelf'], library: ['bookcase', 'bookcase', 'bookcase'],
  coldstore: ['shelf', 'shelf', 'crates'], temple: ['shrine'],
  mine: ['lanternPost', 'orePile', 'timberBroken'], foreman: ['desk', 'bed', 'cupboard', 'chair'], pump: [],
  flooded: ['lanternPost', 'orePile', 'timberBroken'], cartshed: ['crates', 'orePile'],
  bedroom: ['bed', 'cupboard', 'firewood'], study: ['bookcase', 'bookcase', 'chair'], dining: ['bench', 'cupboard', 'firewood'],
  spirits: [], ruined: ['table', 'chair', 'crates'], ante: ['shrine', 'firewood'],
  vestibule: ['armorStand'], shrine: ['shrine'], throne: [], stairs: [], door: [],
};

// Инстансный сборщик мебели: копит детали по (геометрия, материал) и строит InstancedMesh.
export class PropBatcher {
  constructor(materials, root, heightAt, glows) {
    this.materials = materials;
    this.root = root;
    this.heightAt = heightAt || (() => 0);
    this.glows = glows || [];
    this.buckets = new Map();
    this.dummy = new THREE.Object3D();
  }
  add(kind, x, z, ry = 0, rng = null) {
    const def = PROP_DEFS[kind];
    if (!def) return false;
    const parts = typeof def.parts === 'function' ? def.parts(rng || { float: () => 0.5 }) : def.parts;
    const gy = this.heightAt(x, z);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    for (const p of parts) {
      const mat = this.materials[p.mat];
      if (!mat) continue;
      const wx = x + p.x * cs + p.z * sn;
      const wz = z - p.x * sn + p.z * cs;
      const key = `${p.g}|${p.mat}`;
      let arr = this.buckets.get(key);
      if (!arr) { arr = []; this.buckets.set(key, arr); }
      arr.push({ x: wx, y: gy + p.y, z: wz, rx: p.rx || 0, ry: ry + (p.ry || 0), rz: p.rz || 0, sx: p.sx, sy: p.sy, sz: p.sz });
    }
    const gl = typeof def.glows === 'function' ? def.glows(rng || { float: () => 0.5 }) : def.glows;
    if (gl) for (const g of gl) {
      this.glows.push({ x: x + g.x * cs + g.z * sn, y: gy + g.y, z: z - g.x * sn + g.z * cs, size: g.size || 1, color: g.color || 0xffb85a, opacity: g.opacity || 0.4, phase: (x + z) % 6.28, speed: 4.2 });
    }
    return true;
  }
  finish() {
    let count = 0;
    for (const [key, arr] of this.buckets) {
      const [g, matName] = key.split('|');
      const mat = this.materials[matName];
      const geo = PROP_GEO[g];
      if (!mat || !geo || !arr.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, arr.length);
      for (let i = 0; i < arr.length; i++) {
        const t = arr[i];
        this.dummy.position.set(t.x, t.y, t.z);
        this.dummy.rotation.set(t.rx, t.ry, t.rz);
        this.dummy.scale.set(t.sx, t.sy, t.sz);
        this.dummy.updateMatrix();
        im.setMatrixAt(i, this.dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = true;
      this.root.add(im);
      count++;
    }
    this.buckets.clear();
    return count;
  }
}
