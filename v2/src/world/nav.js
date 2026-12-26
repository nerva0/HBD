// Навигация и коллизии по сетке + твёрдые тела мебели/архитектуры. Клетка 3 м; проверки в мировых координатах.
import { CELL } from '../data/config.js?v=045';
import { circleHitsSolid, segmentHitsSolid, computeSolidCellSet } from './layout.js?v=045';

export class Nav {
  constructor(zone) {
    this.zone = zone;
    this.w = zone.w;
    this.h = zone.h;
    this.grid = zone.grid;
    this.blocked = new Set(); // индексы cy*w+cx активных барьеров
    this.solids = zone.solids || [];
    this.solidCells = zone.solidCells || computeSolidCellSet(zone);
    // Быстрые списки с габаритным радиусом для отсева.
    const prep = (s) => ({ s, reach: s.shape === 'circle' ? s.r : Math.hypot(s.hx || 0, s.hz || 0) });
    this._moveSolids = this.solids.filter((s) => s.blocksMove).map(prep);
    this._sightSolids = this.solids.filter((s) => s.blocksSight).map(prep);
    this._projSolids = this.solids.filter((s) => s.blocksProjectile).map(prep);
    this._parent = new Int32Array(this.w * this.h);
    this._seen = new Int32Array(this.w * this.h);
    this._stamp = 0;
    this._queue = new Int32Array(this.w * this.h);
    // Битовая карта клеток, занятых центрами твёрдых объектов (для быстрых BFS/LOS).
    this._solidBuf = new Uint8Array(this.w * this.h);
    for (const key of this.solidCells) {
      const [x, y] = String(key).split(',').map(Number);
      if (x >= 0 && y >= 0 && x < this.w && y < this.h) this._solidBuf[y * this.w + x] = 1;
    }
    // Рёбра BFS между центрами соседних клеток: ребро закрыто, если отрезок задевает твёрдое тело
    // (колонны у стен, мебель на границе клеток). Иначе клеточный путь вёл бы сквозь препятствие.
    this._edgeBuf = new Uint8Array(this.w * this.h * 4);
    const EDGE_R = 0.46;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const e of this._moveSolids) {
      const s = e.s;
      const R = e.reach + EDGE_R + CELL * 0.5;
      const cx0 = Math.max(0, Math.floor((s.x - R) / CELL)), cx1 = Math.min(this.w - 1, Math.floor((s.x + R) / CELL));
      const cy0 = Math.max(0, Math.floor((s.z - R) / CELL)), cy1 = Math.min(this.h - 1, Math.floor((s.z + R) / CELL));
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        if (this.grid[cy * this.w + cx] !== 1) continue;
        const ax = cx * CELL + CELL * 0.5, az = cy * CELL + CELL * 0.5;
        for (let d = 0; d < 4; d++) {
          const nx = cx + dirs[d][0], ny = cy + dirs[d][1];
          if (nx < 0 || ny < 0 || nx >= this.w || ny >= this.h || this.grid[ny * this.w + nx] !== 1) continue;
          const i1 = (cy * this.w + cx) * 4 + d;
          if (this._edgeBuf[i1]) continue;
          const bx = nx * CELL + CELL * 0.5, bz = ny * CELL + CELL * 0.5;
          if (segmentHitsSolid(s, ax, az, bx, bz, EDGE_R)) {
            this._edgeBuf[i1] = 1;
            const i2 = (ny * this.w + nx) * 4 + (d ^ 1);
            this._edgeBuf[i2] = 1;
          }
        }
      }
    }
  }

  // Ребро между клеткой cur и соседом в направлении d (0:+x, 1:-x, 2:+y, 3:-y) закрыто твёрдым телом.
  edgeBlocked(cur, d) { return this._edgeBuf[cur * 4 + d] === 1; }

  setBlocked(cells) {
    const s = new Set();
    for (const c of cells || []) {
      if (typeof c === 'number') { s.add(c); continue; }
      const [x, y] = String(c).split(',').map(Number);
      if (Number.isFinite(x) && Number.isFinite(y)) s.add(y * this.w + x);
    }
    this.blocked = s;
  }

  inBounds(cx, cy) { return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h; }

  isFloorCell(cx, cy) {
    return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h && this.grid[cy * this.w + cx] === 1;
  }

  // Стена, пропасть или активный барьер (без учёта мебели).
  isWallCell(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return true;
    const i = cy * this.w + cx;
    if (this.grid[i] !== 1) return true;
    if (this.blocked.size && this.blocked.has(i)) return true;
    return false;
  }

  // Клетка недоступна для BFS/спавна: стена/барьер или занята центром твёрдого объекта.
  isBlockedCell(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return true;
    const i = cy * this.w + cx;
    if (this.grid[i] !== 1) return true;
    if (this.blocked.size && this.blocked.has(i)) return true;
    return this._solidBuf[i] === 1;
  }

  cellAt(x, z) {
    return [Math.floor(x / CELL), Math.floor(z / CELL)];
  }

  // Если точка в заблокированной клетке (например, рядом с сундуком/мебелью), выбрать ближайшую
  // незаблокированную соседнюю клетку для старта BFS. Возвращает {cx, cy, altered}.
  _startCell(ax, az) {
    const x0 = Math.max(0, Math.min(this.w - 1, Math.floor(ax / CELL)));
    const y0 = Math.max(0, Math.min(this.h - 1, Math.floor(az / CELL)));
    const c0 = this.cellCenter(x0, y0);
    if (!this.isBlockedCell(x0, y0)) return { cx: x0, cy: y0, altered: false, d: Math.hypot(c0.x - ax, c0.z - az) };
    let best = null;
    for (let r = 1; r <= 3 && !best; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const cx = x0 + dx, cy = y0 + dy;
        if (this.isBlockedCell(cx, cy)) continue;
        const c = this.cellCenter(cx, cy);
        const d = Math.hypot(c.x - ax, c.z - az);
        if (!best || d < best.d) best = { cx, cy, altered: true, d };
      }
    }
    return best || { cx: x0, cy: y0, altered: false, d: 0 };
  }

  // Стена/барьер или твёрдый объект в точке с радиусом r (проверка 4 углов квадрата + точные colliders).
  isWallAt(x, z, r = 0.42) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return true;
    const a = this.isWallCell(Math.floor((x - r) / CELL), Math.floor((z - r) / CELL));
    if (a) return true;
    const b = this.isWallCell(Math.floor((x + r) / CELL), Math.floor((z - r) / CELL));
    if (b) return true;
    const c = this.isWallCell(Math.floor((x - r) / CELL), Math.floor((z + r) / CELL));
    if (c) return true;
    const d = this.isWallCell(Math.floor((x + r) / CELL), Math.floor((z + r) / CELL));
    if (d) return true;
    for (const e of this._moveSolids) {
      const s = e.s;
      if (x < s.x - e.reach - r || x > s.x + e.reach + r || z < s.z - e.reach - r || z > s.z + e.reach + r) continue;
      if (circleHitsSolid(s, x, z, r)) return true;
    }
    return false;
  }

  // Проверка снаряда/луча на высоте y (мировые координаты): стены/барьеры + объекты, пересекающие высоту.
  hitsAtHeight(x, z, r, y) {
    if (this.isWallCell(Math.floor((x - r) / CELL), Math.floor((z - r) / CELL))) return true;
    if (this.isWallCell(Math.floor((x + r) / CELL), Math.floor((z - r) / CELL))) return true;
    if (this.isWallCell(Math.floor((x - r) / CELL), Math.floor((z + r) / CELL))) return true;
    if (this.isWallCell(Math.floor((x + r) / CELL), Math.floor((z + r) / CELL))) return true;
    for (const e of this._projSolids) {
      const s = e.s;
      if (y != null) {
        const base = s.baseY || 0;
        if (y < base - 0.05 || y > (s.top != null ? s.top : base + 3)) continue;
      }
      if (x < s.x - e.reach - r || x > s.x + e.reach + r || z < s.z - e.reach - r || z > s.z + e.reach + r) continue;
      if (circleHitsSolid(s, x, z, r)) return true;
    }
    return false;
  }

  cellCenter(cx, cy) {
    return { x: cx * CELL + CELL * 0.5, z: cy * CELL + CELL * 0.5 };
  }

  // Высота пола в мире: комнаты плоские, коридоры-рампы линейно интерполируются по градиенту клетки.
  heightAt(x, z) {
    const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
    if (!this.inBounds(cx, cy)) return 0;
    const i = cy * this.w + cx;
    const z0 = this.zone;
    if (!z0 || !z0.floorY) return 0;
    let y = z0.floorY[i] || 0;
    if (this.grid[i] !== 1) return y;
    const gx = z0.gradX ? z0.gradX[i] : 0;
    const gz = z0.gradZ ? z0.gradZ[i] : 0;
    if (gx || gz) {
      const fx = x - (cx * CELL + CELL * 0.5), fz = z - (cy * CELL + CELL * 0.5);
      y += gx * fx + gz * fz;
    }
    return y;
  }

  // Линия видимости по прямой (шаг 0.4 м): стены/барьеры + высокие твёрдые объекты (колонны, шкафы, очаги).
  lineOfSight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-6) return true;
    // Клеточный DDA по линии: стены и активные барьеры.
    let cx = Math.floor(ax / CELL), cy = Math.floor(az / CELL);
    const ex = Math.floor(bx / CELL), ey = Math.floor(bz / CELL);
    if (this.isWallCell(cx, cy) || this.isWallCell(ex, ey)) return false;
    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0, stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;
    const adx = Math.abs(dx), adz = Math.abs(dz);
    const tDeltaX = stepX ? CELL / adx : Infinity;
    const tDeltaZ = stepZ ? CELL / adz : Infinity;
    let tMaxX = stepX ? ((stepX > 0 ? (cx + 1) * CELL - ax : ax - cx * CELL) / adx) : Infinity;
    let tMaxZ = stepZ ? ((stepZ > 0 ? (cy + 1) * CELL - az : az - cy * CELL) / adz) : Infinity;
    let guard = 0;
    while ((cx !== ex || cy !== ey) && guard++ < 512) {
      if (tMaxX < tMaxZ) { tMaxX += tDeltaX; cx += stepX; } else { tMaxZ += tDeltaZ; cy += stepZ; }
      if (this.isWallCell(cx, cy)) return false;
    }
    const minX = Math.min(ax, bx), maxX = Math.max(ax, bx), minZ = Math.min(az, bz), maxZ = Math.max(az, bz);
    for (const e of this._sightSolids) {
      const s = e.s;
      if (maxX < s.x - e.reach || minX > s.x + e.reach || maxZ < s.z - e.reach || minZ > s.z + e.reach) continue;
      if (segmentHitsSolid(s, ax, az, bx, bz)) return false;
    }
    return true;
  }

  // Ближайшая свободная точка (не в стене/барьере/твёрдом объекте). Возвращает {cx, cy, x, z} или null.
  nearestFree(x, z, maxR = 24, radius = 0.42) {
    const w = this.w, h = this.h;
    const fx = Number.isFinite(x) ? x : 0, fz = Number.isFinite(z) ? z : 0;
    let cx = Math.max(0, Math.min(w - 1, Math.floor(fx / CELL)));
    let cy = Math.max(0, Math.min(h - 1, Math.floor(fz / CELL)));
    const freeAt = (px, pz) => this.isFloorCell(Math.floor(px / CELL), Math.floor(pz / CELL)) && !this.isWallAt(px, pz, radius);
    if (freeAt(fx, fz)) return { cx, cy, x: fx, z: fz };
    const cands = [];
    for (let dy = -maxR; dy <= maxR; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= h) continue;
      for (let dx = -maxR; dx <= maxR; dx++) {
        const nx = cx + dx;
        if (nx < 0 || nx >= w) continue;
        if (this.isWallCell(nx, ny)) continue;
        const c = this.cellCenter(nx, ny);
        cands.push({ nx, ny, d: (c.x - fx) * (c.x - fx) + (c.z - fz) * (c.z - fz) });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    const pad = Math.min(CELL * 0.5, radius + 0.06);
    for (const q of cands) {
      const x0 = q.nx * CELL, z0 = q.ny * CELL;
      // ближайшая к запрошенной точка клетки с отступом от стен
      const px = Math.max(x0 + pad, Math.min(x0 + CELL - pad, fx));
      const pz = Math.max(z0 + pad, Math.min(z0 + CELL - pad, fz));
      if (freeAt(px, pz)) return { cx: q.nx, cy: q.ny, x: px, z: pz };
      const c = this.cellCenter(q.nx, q.ny);
      if (freeAt(c.x, c.z)) return { cx: q.nx, cy: q.ny, x: c.x, z: c.z };
    }
    return null;
  }

  nearestFloorCell(cx, cy, maxR = 8) {
    cx = Math.max(0, Math.min(this.w - 1, cx));
    cy = Math.max(0, Math.min(this.h - 1, cy));
    if (this.isFloorCell(cx, cy)) return [cx, cy];
    for (let r = 1; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) + Math.abs(dy) !== r) continue;
          const nx = cx + dx, ny = cy + dy;
          if (this.isFloorCell(nx, ny)) return [nx, ny];
        }
      }
    }
    return null;
  }

  // BFS-путь по клеткам. Возвращает массив мировых точек (центры клеток) от старта (не включён) до цели.
  // Если цель недостижима — пустой массив. avoid — необязательный Set клеток "cx,cy", которые обходятся (зоны алтарей).
  findPath(ax, az, bx, bz, avoid = null) {
    const w = this.w, h = this.h;
    let [sx, sy] = this.cellAt(ax, az);
    let [gx, gy] = this.cellAt(bx, bz);
    if (!this.isFloorCell(sx, sy)) { const n = this.nearestFloorCell(sx, sy); if (!n) return []; [sx, sy] = n; }
    if (!this.isFloorCell(gx, gy)) { const n = this.nearestFloorCell(gx, gy); if (!n) return []; [gx, gy] = n; }
    const sc = this._startCell(ax, az);
    const altered = sc.altered;
    sx = sc.cx; sy = sc.cy;
    const start = sy * w + sx, goal = gy * w + gx;
    if (start === goal) return altered ? [this.cellCenter(sx, sy)] : [];
    // Если цель стоит на твёрдом объекте (сундук/мебель), ищем ближайшую свободную клетку рядом с ней.
    const goalIdx = gy * w + gx;
    const avoided = (cx, cy) => !!(avoid && avoid.has(`${cx},${cy}`));
    if (this.isBlockedCell(gx, gy) || avoided(gx, gy)) return [];
    const stamp = ++this._stamp;
    const seen = this._seen, parent = this._parent, queue = this._queue;
    let head = 0, tail = 0;
    queue[tail++] = start; seen[start] = stamp; parent[start] = -1;
    let found = false;
    while (head < tail) {
      const cur = queue[head++];
      if (cur === goalIdx) { found = true; break; }
      const cx = cur % w, cy = (cur / w) | 0;
      // 4 соседа
      if (cx + 1 < w && !this._edgeBuf[cur * 4]) { const n = cur + 1; if (seen[n] !== stamp && !this.isBlockedCell(cx + 1, cy) && !avoided(cx + 1, cy)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
      if (cx - 1 >= 0 && !this._edgeBuf[cur * 4 + 1]) { const n = cur - 1; if (seen[n] !== stamp && !this.isBlockedCell(cx - 1, cy) && !avoided(cx - 1, cy)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
      if (cy + 1 < h && !this._edgeBuf[cur * 4 + 2]) { const n = cur + w; if (seen[n] !== stamp && !this.isBlockedCell(cx, cy + 1) && !avoided(cx, cy + 1)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
      if (cy - 1 >= 0 && !this._edgeBuf[cur * 4 + 3]) { const n = cur - w; if (seen[n] !== stamp && !this.isBlockedCell(cx, cy - 1) && !avoided(cx, cy - 1)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
    }
    if (!found) return [];
    const path = [];
    let node = goalIdx;
    while (node !== start && node !== -1) {
      const cx = node % w, cy = (node / w) | 0;
      path.push(this.cellCenter(cx, cy));
      node = parent[node];
    }
    path.reverse();
    if (altered) path.unshift(this.cellCenter(start % w, (start / w) | 0));
    return path;
  }

  // Маска клеток пола, достижимых от точки (с учётом активных барьеров и твёрдых объектов). Нужна для спавна/поиска ИИ.
  reachableMask(ax, az) {
    const w = this.w, h = this.h, mask = new Uint8Array(w * h);
    let [sx, sy] = this.cellAt(ax, az);
    if (this.isBlockedCell(sx, sy)) {
      const sc = this._startCell(ax, az);
      if (this.isBlockedCell(sc.cx, sc.cy)) return mask;
      sx = sc.cx; sy = sc.cy;
    }
    const start = sy * w + sx;
    mask[start] = 1;
    const stack = [start];
    while (stack.length) {
      const cur = stack.pop();
      const cx = cur % w, cy = (cur / w) | 0;
      if (cx + 1 < w && !this._edgeBuf[cur * 4]) { const n = cur + 1; if (!mask[n] && !this.isBlockedCell(cx + 1, cy)) { mask[n] = 1; stack.push(n); } }
      if (cx - 1 >= 0 && !this._edgeBuf[cur * 4 + 1]) { const n = cur - 1; if (!mask[n] && !this.isBlockedCell(cx - 1, cy)) { mask[n] = 1; stack.push(n); } }
      if (cy + 1 < h && !this._edgeBuf[cur * 4 + 2]) { const n = cur + w; if (!mask[n] && !this.isBlockedCell(cx, cy + 1)) { mask[n] = 1; stack.push(n); } }
      if (cy - 1 >= 0 && !this._edgeBuf[cur * 4 + 3]) { const n = cur - w; if (!mask[n] && !this.isBlockedCell(cx, cy - 1)) { mask[n] = 1; stack.push(n); } }
    }
    return mask;
  }

  // Достижимость всех целевых мировых точек из стартовой (для тестов).
  // Цель на твёрдом объекте (сундук/лор/алтарь) считается достижимой, если достижима любая соседняя клетка пола.
  reachableFrom(ax, az, targets) {
    const w = this.w, h = this.h;
    let [sx, sy] = this.cellAt(ax, az);
    if (!this.isFloorCell(sx, sy)) { const n = this.nearestFloorCell(sx, sy); if (!n) return false; [sx, sy] = n; }
    if (this.isBlockedCell(sx, sy)) { const sc = this._startCell(ax, az); sx = sc.cx; sy = sc.cy; }
    const start = sy * w + sx;
    const seen = new Uint8Array(w * h);
    const stack = [start]; seen[start] = 1;
    while (stack.length) {
      const cur = stack.pop();
      const cx = cur % w, cy = (cur / w) | 0;
      for (const [dx, dy, d] of [[1, 0, 0], [-1, 0, 1], [0, 1, 2], [0, -1, 3]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (this._edgeBuf[cur * 4 + d]) continue;
        const n = ny * w + nx;
        if (seen[n] || this.isBlockedCell(nx, ny)) continue;
        seen[n] = 1; stack.push(n);
      }
    }
    return targets.every((t) => {
      const tx = Math.max(0, Math.min(w - 1, Math.floor(t.x / CELL)));
      const ty = Math.max(0, Math.min(h - 1, Math.floor(t.z / CELL)));
      if (seen[ty * w + tx]) return true;
      if (!this.isFloorCell(tx, ty)) return false;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = tx + dx, ny = ty + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && seen[ny * w + nx]) { near = true; break; }
      }
      return near;
    });
  }
}
