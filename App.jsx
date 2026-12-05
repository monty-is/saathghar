import { useEffect, useState, useCallback } from 'react';
import { Routes, Route, NavLink, Link, useLocation } from 'react-router-dom';
import { App as Ctx, api } from './lib.jsx';
import Home from './pages/Home.jsx';
import { Rooms, People } from './pages/Browse.jsx';
import { Detail, Post, Mine } from './pages/Listing.jsx';
import { Auth, Profile, Inbox, Thread, Safety } from './pages/Account.jsx';

export default function App() {
  const [state, set] = useState(null); const [failed, setFailed] = useState(false); const { pathname } = useLocation();
  const refresh = useCallback(async () => { const [m, areas] = await Promise.all([api('/me'), api('/localities')]); set({ user: m.user, areas }); }, []);
  useEffect(() => { refresh().catch(() => setFailed(true)); }, [refresh]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (!state) return <p className="empty" role="status">{failed ? 'Could not reach the server. Check that it is running, then reload.' : 'Loading…'}</p>;
  const { user } = state;
  return (<Ctx.Provider value={{ ...state, refresh }}>
    <a className="skip" href="#main">Skip to content</a>
    <header><Link to="/" className="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 30V13a12 12 0 0 1 24 0v17z" /><circle cx="21" cy="19" r="2.5" /></svg>SaathGhar</Link>
      <nav aria-label="Main"><NavLink to="/rooms">Find a place</NavLink><NavLink to="/people">Find a flatmate</NavLink><NavLink to="/mine">My listings</NavLink><NavLink to="/inbox">Inbox</NavLink><NavLink to={user ? '/me' : '/login'}>{user ? 'Profile' : 'Log in'}</NavLink></nav></header>
    <main id="main" key={user?.id || 'guest'}><Routes>
      <Route path="/" element={<Home />} /><Route path="/rooms" element={<Rooms />} /><Route path="/rooms/:id" element={<Detail />} />
      <Route path="/people" element={<People />} /><Route path="/post" element={<Post />} /><Route path="/edit/:id" element={<Post />} /><Route path="/mine" element={<Mine />} />
      <Route path="/inbox" element={<Inbox />} /><Route path="/inbox/:id" element={<Thread />} /><Route path="/me" element={<Profile />} />
      <Route path="/login" element={<Auth mode="login" />} /><Route path="/signup" element={<Auth mode="signup" />} /><Route path="/safety" element={<Safety />} />
      <Route path="*" element={<div className="empty"><h1>Page not found</h1><Link to="/">Go home</Link></div>} />
    </Routes></main>
    <footer><span>SaathGhar prototype</span><Link to="/safety">Safety and privacy</Link></footer>
  </Ctx.Provider>);
}
