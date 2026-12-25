// Seeded RNG (mulberry32). State disimpan di save supaya hasil reproducible.
export function createRng(state) {
  const r = () => {
    let t = (state.rng = (state.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  r.sample = (arr, n) => r.shuffle(arr).slice(0, n);
  r.weighted = items => {
    const total = items.reduce((s, i) => s + i.w, 0);
    let x = r() * total;
    for (const it of items) { if ((x -= it.w) <= 0) return it.v; }
    return items[items.length - 1].v;
  };
  return r;
}
