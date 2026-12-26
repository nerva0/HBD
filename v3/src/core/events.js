// Простая шина событий для UI/звука/аналитики.
export class EventBus {
  constructor() { this.handlers = new Map(); }
  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) {
    const s = this.handlers.get(type);
    if (s) s.delete(fn);
  }
  emit(type, payload) {
    const s = this.handlers.get(type);
    if (!s) return;
    for (const fn of Array.from(s)) {
      try { fn(payload); } catch (e) { console.error('[events]', type, e); }
    }
  }
}
