import { createContext, useContext, useEffect, useState, useCallback } from 'react';

export async function api(path, method = 'GET', body) {
  const r = await fetch(`/api${path}`, { method, headers: { 'content-type': 'application/json', 'x-requested-with': 'saathghar' }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'The server did not respond. Try again.'), { status: r.status, fields: data.fields });
  return data;
}
export const App = createContext(null);
export const useApp = () => useContext(App);

export function useLoad(path) {
  const [state, set] = useState({ loading: true });
  const reload = useCallback(() => api(path).then((data) => set({ data, path }), (error) => set({ error, path })), [path]);
  useEffect(() => { reload(); }, [reload]);
  return state.path === path ? { ...state, reload } : { loading: true, reload };
}

export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const day = (s) => (s ? new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set');
export const ROOM = { private: 'Private room', shared: 'Shared room', flat: 'Whole flat' };
export const FURNISH = { furnished: 'Furnished', semi: 'Semi-furnished', unfurnished: 'Unfurnished' };
export const HOUSEHOLD = { anyone: 'Open to anyone', women: 'Women only', men: 'Men only' };
export const HABITS = {
  sleep: ['Daily rhythm', { early: 'Early riser', late: 'Night owl', flexible: 'Flexible hours' }],
  cleanliness: ['Tidiness', { relaxed: 'Relaxed about mess', tidy: 'Keeps things tidy', spotless: 'Likes it spotless' }],
  guests: ['Guests', { rarely: 'Rarely has guests', sometimes: 'Guests sometimes', often: 'Guests often' }],
  smoking: ['Smoking', { no: 'No smoking', outside: 'Smoking outside only', yes: 'Smoking is okay' }],
  pets: ['Pets', { fine: 'Fine with pets', none: 'No pets, please' }],
  kitchen: ['Kitchen', { vegetarian: 'Vegetarian kitchen', mixed: 'Mixed kitchen', either: 'Any kitchen works' }],
};
