// Approximate locality centres only. The app never stores a street address.
export const LOCALITIES = [
  ['Aundh', 18.558, 73.808], ['Baner', 18.559, 73.787], ['Balewadi', 18.576, 73.779],
  ['Pashan', 18.538, 73.792], ['Bavdhan', 18.515, 73.778], ['Kothrud', 18.507, 73.807],
  ['Karve Nagar', 18.490, 73.817], ['Deccan Gymkhana', 18.517, 73.841], ['Shivajinagar', 18.531, 73.845],
  ['SPPU campus area', 18.553, 73.825], ['Wakad', 18.599, 73.763], ['Hinjawadi', 18.591, 73.739],
  ['Pimple Saudagar', 18.599, 73.800], ['Koregaon Park', 18.536, 73.894], ['Kalyani Nagar', 18.546, 73.902],
  ['Viman Nagar', 18.567, 73.914], ['Kharadi', 18.551, 73.941], ['Hadapsar', 18.508, 73.926],
  ['Camp', 18.513, 73.878], ['Katraj', 18.453, 73.857],
].map(([name, lat, lng]) => ({ name, lat, lng }));

export const NAMES = LOCALITIES.map((l) => l.name);
const byName = new Map(LOCALITIES.map((l) => [l.name, l]));
export function distanceKm(a, b) {
  const p = byName.get(a), q = byName.get(b);
  if (!p || !q) return null;
  const rad = (d) => (d * Math.PI) / 180;
  const h = Math.sin(rad(q.lat - p.lat) / 2) ** 2 +
    Math.cos(rad(p.lat)) * Math.cos(rad(q.lat)) * Math.sin(rad(q.lng - p.lng) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)) * 10) / 10;
}
