import { useState } from 'react';
import { useSearchParams, Link, Navigate } from 'react-router-dom';
import { useLoad, useApp, ROOM, FURNISH, rupees, day, api } from '../lib.jsx';
import { AreaMap, AreaSelect, ListingCard, Field, Options, Status, Empty, Habits, Fit, Form, Report } from '../ui.jsx';

function useFilters() {
  const [params, setParams] = useSearchParams();
  const set = (k, v) => setParams((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n; }, { replace: true });
  return [params, set, () => setParams({})];
}
export function Rooms() {
  const [p, set, clear] = useFilters(); const [show, setShow] = useState(false);
  const { data, loading, error } = useLoad(`/listings?${p}`);
  const v = (k) => p.get(k) || ''; const bind = (k) => ({ value: v(k), onChange: (e) => set(k, e.target.value) });
  const check = (k, label) => <label className="check"><input type="checkbox" checked={!!v(k)} onChange={(e) => set(k, e.target.checked ? '1' : '')} />{label}</label>;
  return (<><h1>Rooms and flats</h1><div className="split">
    <aside><button className="btn ghost toggle" aria-expanded={show} onClick={() => setShow(!show)}>{show ? 'Hide filters' : 'Show filters'}</button>
      <div className={`filters ${show ? 'open' : ''}`}>
        <Field label="Near"><AreaSelect any="Anywhere" {...bind('near')} /></Field>
        <Field label="Within"><select value={v('radius') || '5'} disabled={!v('near')} onChange={(e) => set('radius', e.target.value)}>{[2, 5, 8, 12, 20].map((n) => <option key={n} value={n}>{n} km</option>)}</select></Field>
        <Field label="Highest monthly rent (₹)"><input type="number" min="0" step="500" inputMode="numeric" {...bind('max')} /></Field>
        <Field label="Room type"><select {...bind('type')}><option value="">Any</option><Options map={ROOM} /></select></Field>
        <Field label="Available by"><input type="date" {...bind('by')} /></Field>
        <Field label="Furnishing"><select {...bind('furnishing')}><option value="">Any</option><Options map={FURNISH} /></select></Field>
        <Field label="Household"><select {...bind('household')}><option value="">Show all</option><option value="women">Open to women</option><option value="men">Open to men</option></select></Field>
        {check('nosmoke', 'No-smoking homes')}{check('pets', 'Fine with pets')}{check('veg', 'Vegetarian kitchen')}
        <button className="link" onClick={clear}>Clear filters</button>
      </div></aside>
    <div>
      <AreaMap value={v('near')} radius={Number(v('radius') || 5)} onPick={(a) => set('near', a)} />
      <div className="row between"><p role="status">{data ? `${data.length} ${data.length === 1 ? 'place' : 'places'}` : ''}</p>
        <label className="row sort">Sort <select {...bind('sort')}><option value="">Newest</option><option value="rent">Lowest rent</option><option value="near" disabled={!v('near')}>Nearest</option><option value="fit">Best habit fit</option></select></label></div>
      {loading || error ? <Status loading={loading} error={error} /> : data.length ? <div className="list">{data.map((l) => <ListingCard key={l.id} l={l} />)}</div>
        : <Empty title="No places match these filters">Try a wider distance or a higher rent limit, or <Link to="/me">add yourself to flatmate search</Link> so hosts can invite you.</Empty>}
    </div></div></>);
}

function Invite({ person }) {
  const { data } = useLoad('/mine'); const [open, set] = useState(false);
  const live = data?.filter((l) => l.status === 'live' && !l.hidden) || [];
  if (data && !live.length) return <Link to="/post">Post a room to invite {person.name}</Link>;
  if (!open) return <button className="btn ghost" onClick={() => set(true)}>Invite to see my room</button>;
  return (<Form submit="Send invitation" onSubmit={async (f) => { await api('/interests', 'POST', { listingId: Number(f.listing.value), seekerId: person.id, note: f.note.value }); return 'Invitation sent. You can chat if they accept.'; }}>
    {(err) => <><Field label="Which listing"><select name="listing">{live.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></Field>
      <Field label="Your note" error={err.note}><textarea name="note" required minLength="10" maxLength="400" /></Field></>}</Form>);
}
export function People() {
  const { user } = useApp(); const [p, set] = useFilters();
  const { data, loading, error } = useLoad(`/people?${p}`);
  if (!user) return <Navigate to="/login" state={{ from: '/people' }} replace />;
  return (<><h1>People looking for a place</h1><p className="lead">Only people who chose to appear are listed here.</p>
    <div className="inline"><Field label="Looking near"><AreaSelect any="Anywhere" value={p.get('near') || ''} onChange={(e) => set('near', e.target.value)} /></Field>
      <Field label="Budget at least (₹)"><input type="number" step="500" min="0" value={p.get('max') || ''} onChange={(e) => set('max', e.target.value)} /></Field></div>
    {loading || error ? <Status loading={loading} error={error} /> : !data.length ? <Empty title="Nobody matches yet">Try another locality or a lower budget.</Empty> :
      <div className="people">{data.map((x) => (<article key={x.id}>
        <div className="row"><span className="avatar" aria-hidden="true">{x.name[0]}</span><div><h3>{x.name}</h3><p className="muted">{x.occupation || 'Occupation not shared'}{x.sample ? ' (sample profile)' : ''}</p></div></div>
        <p>{x.bio}</p><p>Wants <b>{x.area}</b>, up to <b>{rupees(x.budget)}</b> a month, from {day(x.moveIn)}.</p>
        <Habits habits={x.habits} /><Fit fit={x.fit} detail /><Invite person={x} /><Report type="user" id={x.id} /></article>))}</div>}</>);
}
