import { useParams, Link, useNavigate, Navigate } from 'react-router-dom';
import { useState } from 'react';
import { api, useLoad, useApp, rupees, day, ROOM, FURNISH, HOUSEHOLD } from '../lib.jsx';
import { Status, Habits, Fit, Form, Field, Report, SaveButton, Options, AreaSelect, HabitFields, ListingCard, Empty } from '../ui.jsx';

export function Detail() {
  const { id } = useParams(); const { user } = useApp(); const nav = useNavigate();
  const { data: l, loading, error, reload } = useLoad(`/listings/${id}`);
  if (!l) return <Status loading={loading} error={error} />;
  return (<div className="detail"><div>
    <div className={`plate wide ${l.roomType}`}><strong>{l.area}</strong><span>Exact address is shared by the host, only if they choose to</span></div>
    <h1>{l.title}</h1><p>{l.description}</p>
    <dl><div><dt>Room</dt><dd>{ROOM[l.roomType]}</dd></div><div><dt>Furnishing</dt><dd>{FURNISH[l.furnishing]}</dd></div><div><dt>Household</dt><dd>{HOUSEHOLD[l.household]}</dd></div><div><dt>Current flatmates</dt><dd>{l.flatmates}</dd></div><div><dt>Move in from</dt><dd>{day(l.moveIn)}</dd></div></dl>
    <h2>How this home lives</h2><Habits habits={l.habits} /><Fit fit={l.fit} detail />
    {user && !l.mine && !l.fit && <p><Link to="/me">Add your habits</Link> to see how you compare.</p>}
    <h2>Check before you pay</h2><ul className="plain"><li>Visit in person, or on a live video call, with someone knowing where you are.</li><li>Confirm the person is allowed to rent or sublet the place.</li><li>Get rent, deposit, notice period and refund terms in writing.</li><li>Do not send a token amount to “hold” a room you have not seen.</li></ul>
  </div>
  <aside className="panel sticky">
    <p className="price big"><b>{rupees(l.rent)}</b> a month</p>
    <p>{rupees(l.deposit)} deposit. About <b>{rupees(l.rent + l.deposit)}</b> to move in, before bills.</p>
    <p>Posted by <b>{l.host.name}</b>{l.host.occupation && `, ${l.host.occupation}`}</p><p className="muted">Identity not checked{l.sample && '. This is a sample listing'}.</p>
    {l.mine ? <Link className="btn" to={`/edit/${l.id}`}>Edit listing</Link>
      : !user ? <Link className="btn" to="/login" state={{ from: `/rooms/${l.id}` }}>Log in to express interest</Link>
      : l.request ? <p className="note good">Request {l.request.status}. <Link to={`/inbox/${l.request.id}`}>Open it</Link></p>
      : <Form submit="Express interest" onSubmit={async (f) => { await api('/interests', 'POST', { listingId: l.id, note: f.note.value }); await reload(); }}>
          {(err) => <Field label="Introduce yourself" error={err.note} hint="The host will see your profile and habits. Leave out phone numbers and emails."><textarea name="note" required minLength="10" maxLength="400" rows="4" /></Field>}</Form>}
    <SaveButton listing={l} />
    {!l.mine && <><Report type="listing" id={l.id} />{user && <button className="link" onClick={async () => { if (!confirm(`Block ${l.host.name}? You will no longer see each other.`)) return; try { await api(`/blocks/${l.host.id}`, 'PUT'); nav('/rooms'); } catch (e) { alert(e.message); } }}>Block {l.host.name}</button>}</>}
  </aside></div>);
}

const BLANK = { title: '', description: '', area: '', roomType: 'private', rent: '', deposit: 0, moveIn: '', furnishing: 'semi', household: 'anyone', flatmates: 1, habits: {} };
function Editor({ start, id }) {
  const nav = useNavigate(); const [v, setV] = useState(start);
  const b = (k) => ({ name: k, value: v[k], required: true, onChange: (e) => setV({ ...v, [k]: e.target.value }) });
  return (<Form className="narrow" submit={id ? 'Save changes' : 'Publish listing'} onSubmit={async () => {
    const body = Object.fromEntries(Object.keys(BLANK).map((k) => [k, v[k]]));
    for (const k of ['rent', 'deposit', 'flatmates']) body[k] = Number(body[k]);
    const r = await api(id ? `/listings/${id}` : '/listings', id ? 'PUT' : 'POST', body); nav(`/rooms/${r.id}`);
  }}>{(e) => <>
    <fieldset><legend>The place</legend>
      <Field label="Title" error={e.title}><input {...b('title')} minLength="8" maxLength="80" /></Field>
      <Field label="Description" error={e.description} hint="Describe the home and who would fit. Leave out the flat number, building name and phone number."><textarea {...b('description')} minLength="30" maxLength="1200" rows="5" /></Field>
      <div className="grid2"><Field label="Locality" error={e.area}><AreaSelect {...b('area')} /></Field>
        <Field label="Room type"><select {...b('roomType')}><Options map={ROOM} /></select></Field>
        <Field label="Monthly rent (₹)" error={e.rent}><input type="number" min="1000" max="200000" {...b('rent')} /></Field>
        <Field label="Deposit (₹)" error={e.deposit}><input type="number" min="0" max="1000000" {...b('deposit')} /></Field>
        <Field label="Available from" error={e.moveIn}><input type="date" {...b('moveIn')} /></Field>
        <Field label="Furnishing"><select {...b('furnishing')}><Options map={FURNISH} /></select></Field></div></fieldset>
    <fieldset><legend>The household</legend><div className="grid2">
      <Field label="Who can apply" hint="Check the rules that apply to your building."><select {...b('household')}><Options map={HOUSEHOLD} /></select></Field>
      <Field label="Flatmates living there now" error={e.flatmates}><input type="number" min="0" max="10" {...b('flatmates')} /></Field></div>
      <HabitFields value={v.habits} onChange={(habits) => setV({ ...v, habits })} /></fieldset></>}</Form>);
}
export function Post() {
  const { user } = useApp(); const { id } = useParams();
  const { data, loading, error } = useLoad(id ? `/listings/${id}` : '/localities');
  if (!user) return <Navigate to="/signup" state={{ from: id ? `/edit/${id}` : '/post' }} replace />;
  if (!data) return <Status loading={loading} error={error} />;
  if (id && !data.mine) return <Navigate to={`/rooms/${id}`} replace />;
  return <><h1>{id ? 'Edit your listing' : 'Post a room or flat'}</h1><Editor key={id || 'new'} id={id} start={id ? data : { ...BLANK, habits: user.habits }} /></>;
}
export function Mine() {
  const { user } = useApp(); if (!user) return <Navigate to="/login" state={{ from: '/mine' }} replace />;
  return <MineInner />;
}
function MineInner() {
  const mine = useLoad('/mine'), saved = useLoad('/saved');
  const act = (p) => p.then(mine.reload, (e) => alert(e.message));
  return (<><div className="row between"><h1>Your listings</h1><Link className="btn" to="/post">Post a room</Link></div>
    {mine.data?.length === 0 && <Empty title="No listings yet">Post a room to start receiving requests.</Empty>}
    <div className="list">{mine.data?.map((l) => (<div key={l.id}><ListingCard l={l} /><div className="row actions">
      <span>{l.hidden ? 'Hidden after reports, awaiting review' : l.status === 'live' ? 'Visible in search' : 'Marked as filled'}</span>
      <Link to={`/edit/${l.id}`}>Edit</Link>
      <button className="link" onClick={() => act(api(`/listings/${l.id}/status`, 'POST', { status: l.status === 'live' ? 'filled' : 'live' }))}>{l.status === 'live' ? 'Mark as filled' : 'Make visible'}</button>
      <button className="link danger" onClick={() => confirm('Delete this listing and its conversations?') && act(api(`/listings/${l.id}`, 'DELETE'))}>Delete</button></div></div>))}</div>
    <h2>Saved places</h2>{saved.data?.length === 0 && <p className="muted">Tap “Save” on a listing to keep it here.</p>}
    <div className="list">{saved.data?.map((l) => <ListingCard key={l.id} l={l} />)}</div></>);
}
