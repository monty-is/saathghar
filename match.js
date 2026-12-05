// Transparent habit comparison: no hidden score, no protected traits.
const near = { sleep: 'flexible', kitchen: 'either' };
export function compare(mine = {}, theirs = {}) {
  const same = [], differ = [];
  for (const key of Object.keys(mine)) {
    if (!theirs[key]) continue;
    const ok = mine[key] === theirs[key] || (near[key] && [mine[key], theirs[key]].includes(near[key]));
    (ok ? same : differ).push(key);
  }
  return same.length + differ.length ? { same, differ } : null;
}
