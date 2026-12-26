// Навигация и коллизии по сетке. Клетка 3 м; все проверки в мировых координатах.
import { CELL } from '../data/config.js?v=062';

export class Nav {
  constructor(zone) {
    this.zone = zone;
    this.w = zone.w;
    this.h = zone.h;
    this.grid = zone.grid;
    this.blocked = new Set(); // "cx,cy" активных барьеров
    this._parent = new Int32Array(this.w * this.h);
    this._seen = new Int32Array(this.w * this.h);
    this._stamp = 0;
    this._queue = new Int32Array(this.w * this.h);
  }

  setBlocked(cells) {
    this.blocked = new Set(cells);
  }

  inBounds(cx, cy) { return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h; }

  isFloorCell(cx, cy) {
    return this.inBounds(cx, cy) && this.grid[cy * this.w + cx] === 1;
  }

  isBlockedCell(cx, cy) {
    if (!this.isFloorCell(cx, cy)) return true;
    if (this.blocked.size && this.blocked.has(`${cx},${cy}`)) return true;
    return false;
  }

  cellAt(x, z) {
    return [Math.floor(x / CELL), Math.floor(z / CELL)];
  }

  // Стена/препятствие в точке с радиусом r (проверка 4 углов квадрата).
  isWallAt(x, z, r = 0.42, highOnly = false) {
    const a = this.isBlockedCell(Math.floor((x - r) / CELL), Math.floor((z - r) / CELL));
    const b = this.isBlockedCell(Math.floor((x + r) / CELL), Math.floor((z - r) / CELL));
    const c = this.isBlockedCell(Math.floor((x - r) / CELL), Math.floor((z + r) / CELL));
    const d = this.isBlockedCell(Math.floor((x + r) / CELL), Math.floor((z + r) / CELL));
    return a || b || c || d || !!this.solids?.hit(x,z,r,highOnly);
  }

  // Дробим длинное перемещение и скользим вдоль свободной оси.
  slide(body,dx,dz,r) {
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(r*.6)));
    for(let i=0;i<n;i++){
      const x=body.x+dx/n, z=body.z+dz/n;
      if(!this.isWallAt(x,body.z,r)) body.x=x;
      if(!this.isWallAt(body.x,z,r)) body.z=z;
    }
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

  // Для рендера проверяем весь силуэт. Сечение пирамиды от камеры до
  // квадрата вокруг модели должно целиком попасть в каменную стену.
  // Двери и разрушаемые барьеры сами по себе ничего не отсекают.
  occluded(ax, az, bx, bz, radius) {
    const dx = bx-ax, dz = bz-az;
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / CELL * 2);
    for (let i=1; i<steps; i++) {
      const t=i/steps, x=ax+dx*t, z=az+dz*t, r=radius*t;
      const left=Math.floor((x-r)/CELL), right=Math.floor((x+r)/CELL);
      const top=Math.floor((z-r)/CELL), bottom=Math.floor((z+r)/CELL);
      let solid=true;
      for(let y=top; y<=bottom && solid; y++) {
        for(let col=left; col<=right; col++) {
          if(this.isFloorCell(col,y)) { solid=false; break; }
        }
      }
      if(solid) return true;
    }
    return false;
  }

  // Линия видимости по прямой (шаг 0.4 м).
  lineOfSight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.4));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const cx = Math.floor((ax + dx * t) / CELL);
      const cy = Math.floor((az + dz * t) / CELL);
      if (this.isBlockedCell(cx, cy) || this.solids?.hit(ax+dx*t,az+dz*t,.04,true)) return false;
    }
    return true;
  }

  nearestFree(x, z, maxR = 24) {
    const w = this.w, h = this.h;
    let cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
    cx = Math.max(0, Math.min(w - 1, cx)); cy = Math.max(0, Math.min(h - 1, cy));
    const ok = (ax, ay) => ax >= 0 && ay >= 0 && ax < w && ay < h && this.isFloorCell(ax, ay) && !this.solids?.hit((ax+.5)*CELL,(ay+.5)*CELL,.42) && !(this.blocked && this.blocked.has(`${ax},${ay}`));
    if (Number.isFinite(cx) && Number.isFinite(cy) && ok(cx, cy)) return { cx, cy, ...this.cellCenter(cx, cy) };
    let best = null, bd = Infinity;
    for (let r = 1; r <= maxR && !best; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) + Math.abs(dy) !== r) continue;
          const nx = cx + dx, ny = cy + dy;
          if (!ok(nx, ny)) continue;
          const c = this.cellCenter(nx, ny);
          const d = Math.hypot(c.x - x, c.z - z);
          if (d < bd) { bd = d; best = { cx: nx, cy: ny, ...c }; }
        }
      }
    }
    return best;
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
    const start = sy * w + sx, goal = gy * w + gx;
    if (start === goal) return [];
    const avoided = (cx, cy) => {
      if(!avoid && !this.solids) return false;
      const key = cx + ',' + cy;
      return avoid?.has(key) || this.solids?.routes.has(key);
    };
    if (this.isBlockedCell(gx, gy) || avoided(gx, gy)) return [];
    const stamp = ++this._stamp;
    const seen = this._seen, parent = this._parent, queue = this._queue;
    let head = 0, tail = 0;
    queue[tail++] = start; seen[start] = stamp; parent[start] = -1;
    let found = false;
    while (head < tail) {
      const cur = queue[head++];
      if (cur === goal) { found = true; break; }
      const cx = cur % w, cy = (cur / w) | 0;
      // 4 соседа
      if (cx + 1 < w) { const n = cur + 1; if (seen[n] !== stamp && !this.isBlockedCell(cx + 1, cy) && !avoided(cx + 1, cy)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
      if (cx - 1 >= 0) { const n = cur - 1; if (seen[n] !== stamp && !this.isBlockedCell(cx - 1, cy) && !avoided(cx - 1, cy)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
      if (cy + 1 < h) { const n = cur + w; if (seen[n] !== stamp && !this.isBlockedCell(cx, cy + 1) && !avoided(cx, cy + 1)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
      if (cy - 1 >= 0) { const n = cur - w; if (seen[n] !== stamp && !this.isBlockedCell(cx, cy - 1) && !avoided(cx, cy - 1)) { seen[n] = stamp; parent[n] = cur; queue[tail++] = n; } }
    }
    if (!found) return [];
    const path = [];
    let node = goal;
    while (node !== start && node !== -1) {
      const cx = node % w, cy = (node / w) | 0;
      path.push(this.cellCenter(cx, cy));
      node = parent[node];
    }
    path.reverse();
    return path;
  }

  // Маска клеток пола, достижимых от точки (с учётом активных барьеров). Нужна для спавна/поиска ИИ.
  reachableMask(ax, az) {
    const w = this.w, h = this.h, mask = new Uint8Array(w * h);
    let [sx, sy] = this.cellAt(ax, az);
    if (this.isBlockedCell(sx, sy)) {
      // ближайшая свободная клетка пола в небольшом радиусе
      let found = null;
      for (let r = 1; r <= 8 && !found; r++) {
        for (let dy = -r; dy <= r && !found; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.abs(dx) + Math.abs(dy) !== r) continue;
            const nx = sx + dx, ny = sy + dy;
            if (!this.isBlockedCell(nx, ny)) { found = [nx, ny]; break; }
          }
        }
      }
      if (!found) return mask;
      [sx, sy] = found;
    }
    const start = sy * w + sx;
    mask[start] = 1;
    const stack = [start];
    while (stack.length) {
      const cur = stack.pop();
      const cx = cur % w, cy = (cur / w) | 0;
      if (cx + 1 < w) { const n = cur + 1; if (!mask[n] && !this.isBlockedCell(cx + 1, cy)) { mask[n] = 1; stack.push(n); } }
      if (cx - 1 >= 0) { const n = cur - 1; if (!mask[n] && !this.isBlockedCell(cx - 1, cy)) { mask[n] = 1; stack.push(n); } }
      if (cy + 1 < h) { const n = cur + w; if (!mask[n] && !this.isBlockedCell(cx, cy + 1)) { mask[n] = 1; stack.push(n); } }
      if (cy - 1 >= 0) { const n = cur - w; if (!mask[n] && !this.isBlockedCell(cx, cy - 1)) { mask[n] = 1; stack.push(n); } }
    }
    return mask;
  }

  // Достижимость всех целевых мировых точек из стартовой (для тестов).
  reachableFrom(ax, az, targets) {
    const w = this.w, h = this.h;
    let [sx, sy] = this.cellAt(ax, az);
    if (!this.isFloorCell(sx, sy)) { const n = this.nearestFloorCell(sx, sy); if (!n) return false; [sx, sy] = n; }
    const start = sy * w + sx;
    const seen = new Uint8Array(w * h);
    const stack = [start]; seen[start] = 1;
    while (stack.length) {
      const cur = stack.pop();
      const cx = cur % w, cy = (cur / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (seen[n] || this.isBlockedCell(nx, ny)) continue;
        seen[n] = 1; stack.push(n);
      }
    }
    return targets.every((t) => seen[Math.floor(t.z / CELL) * w + Math.floor(t.x / CELL)] === 1);
  }
}
