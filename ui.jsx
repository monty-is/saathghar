import { useState, useId, cloneElement } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, useApp, rupees, day, ROOM, HABITS, FURNISH, HOUSEHOLD } from './lib.jsx';

export function Field({ label, hint, error, children }) {
  const id = useId();
  return (<div className="field"><label htmlFor={id}>{label}</label>
    {cloneElement(children, { id, 'aria-invalid': !!error, 'aria-describedby': hint || error ? `${id}-h` : undefined })}
    {(error || hint) && <small id={`${id}-h`} className={error ? 'bad' : ''}>{error || hint}</small>}</div>);
}
export const Options = ({ map }) => Object.entries(map).map(([v, l]) => <option key={v} value={v}>{l}</option>);
export function AreaSelect({ any = 'Choose a locality', ...props }) {
  const { areas } = useApp();
  return <select {...props}><option value="">{any}</option>{areas.map((a) => <option key={a.name}>{a.name}</option>)}</select>;
}
export function HabitFields({ value, onChange }) {
  return <div className="grid2">{Object.entries(HABITS).map(([k, [label, opts]]) => (
    <Field key={k} label={label}><select value={value[k] || ''} onChange={(e) => { const n = { ...value, [k]: e.target.value }; if (!e.target.value) delete n[k]; onChange(n); }}>
      <option value="">No answer</option><Options map={opts} /></select></Field>))}</div>;
}
export function Form({ onSubmit, submit, children, className = '' }) {
  const [state, set] = useState({});
  return (<form className={className} onSubmit={async (e) => {
    e.preventDefault(); const form = e.currentTarget; set({ busy: true });
    try { const done = await onSubmit(form); set({ done }); } catch (error) { set({ error }); }
  }}>
    {children(state.error?.fields || {})}
    {state.error && <p role="alert" className="note bad">{state.error.message}</p>}
    {typeof state.done === 'string' && <p role="status" className="note good">{state.done}</p>}
    <button className="btn" disabled={state.busy}>{state.busy ? 'Working…' : submit}</button>
  </form>);
}
export function Status({ loading, error }) {
  if (loading) return <p role="status" className="empty">Loading…</p>;
  return <div className="empty" role="alert"><p>{error.message}</p><Link to="/rooms">Browse rooms</Link></div>;
}
export const Empty = ({ title, children }) => <div className="empty"><h3>{title}</h3><p>{children}</p></div>;
export function Habits({ habits }) {
  const list = Object.entries(habits);
  return list.length ? <ul className="chips">{list.map(([k, v]) => <li key={k}>{HABITS[k][1][v]}</li>)}</ul> : <p className="muted">No habits shared yet.</p>;
}
export function Fit({ fit, detail }) {
  if (!fit) return null;
  const total = fit.same.length + fit.differ.length;
  const names = (a) => a.map((k) => HABITS[k][0].toLowerCase()).join(', ');
  return (<div className="fit"><span className="dots" aria-hidden="true">{[...Array(total)].map((_, i) => <i key={i} className={i < fit.same.length ? 'on' : ''} />)}</span>
    <span>{fit.same.length} of {total} habits line up</span>
    {detail && <p className="muted">{fit.same.length > 0 && `Matching: ${names(fit.same)}. `}{fit.differ.length > 0 && `Worth discussing: ${names(fit.differ)}.`}</p>}</div>);
}
export function SaveButton({ listing }) {
  const { user } = useApp(); const nav = useNavigate();
  const [saved, set] = useState(listing.saved);
  if (listing.mine) return null;
  return <button type="button" className="link" aria-pressed={saved} onClick={async () => {
    if (!user) return nav('/login');
    try { await api(`/saved/${listing.id}`, saved ? 'DELETE' : 'PUT'); set(!saved); } catch (e) { alert(e.message); }
  }}>{saved ? '♥ Saved' : '♡ Save'}</button>;
}
export function ListingCard({ l }) {
  return (<article className="listing">
    <div className={`plate ${l.roomType}`}><strong>{l.area}</strong><span>{l.km == null ? ROOM[l.roomType] : l.km === 0 ? 'In this area' : `About ${l.km} km away`}</span></div>
    <div className="body">
      <h3><Link to={`/rooms/${l.id}`}>{l.title}</Link></h3>
      <p className="price"><b>{rupees(l.rent)}</b> a month, {rupees(l.deposit)} deposit</p>
      <ul className="chips"><li>{ROOM[l.roomType]}</li><li>{FURNISH[l.furnishing]}</li><li>{HOUSEHOLD[l.household]}</li><li>From {day(l.moveIn)}</li>{l.sample && <li className="sample">Sample listing</li>}</ul>
      <div className="row between"><div>{l.fit ? <Fit fit={l.fit} /> : <span className="muted">Posted by {l.host.name}</span>}</div><SaveButton listing={l} /></div>
    </div></article>);
}
// A schematic of locality centres: shows what is nearby without revealing any address.
export function AreaMap({ value, radius = 5, onPick }) {
  const { areas } = useApp();
  if (!areas.length) return null;
  const X = (lng) => 55 + ((lng - 73.73) / 0.22) * 495, Y = (lat) => 20 + ((18.61 - lat) / 0.17) * 440;
  const sel = areas.find((a) => a.name === value);
  return (<figure className="map">
    <svg viewBox="0 0 600 480" role="group" aria-label="Pune localities. Pick one to search around it.">
      <path className="river" d="M0 150 C90 120 150 215 245 235 S390 190 450 215 S545 255 600 235" />
      {sel && <circle className="ring" cx={X(sel.lng)} cy={Y(sel.lat)} r={(radius / (0.22 * 105.5)) * 495} />}
      {areas.map((a) => (<g key={a.name} role="button" tabIndex="0" aria-label={a.name} aria-pressed={a.name === value} className={a.name === value ? 'pin on' : 'pin'}
        onClick={() => onPick(a.name)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(a.name); } }}>
        <circle className="hit" cx={X(a.lng)} cy={Y(a.lat)} r="18" /><circle className="dot" cx={X(a.lng)} cy={Y(a.lat)} r="6" /><title>{a.name}</title>
        {(a.name === value || ['Baner', 'Kothrud', 'Hinjawadi', 'Viman Nagar', 'Katraj', 'Hadapsar'].includes(a.name)) && <text x={X(a.lng)} y={Y(a.lat) - 13} textAnchor="middle">{a.name}</text>}
      </g>))}
    </svg>
    <figcaption>Approximate locality centres, not a street map. Distances are straight-line.</figcaption>
  </figure>);
}
export function Report({ type, id }) {
  const { user } = useApp(); const [open, set] = useState(false);
  if (!user) return null;
  if (!open) return <button className="link" onClick={() => set(true)}>Report this {type === 'user' ? 'person' : 'listing'}</button>;
  return (<Form className="panel" submit="Send report" onSubmit={async (f) => {
    await api('/reports', 'POST', { targetType: type, targetId: id, reason: f.reason.value, details: f.details.value }); return 'Report sent. We keep your name private from the person reported.';
  }}>{() => <><Field label="Reason"><select name="reason"><option value="scam">Asks for money early or looks like a scam</option><option value="fake">Fake or misleading</option><option value="harassment">Harassment</option><option value="discrimination">Discrimination</option><option value="other">Something else</option></select></Field>
    <Field label="What happened (optional)"><textarea name="details" maxLength="500" /></Field></>}</Form>);
}
