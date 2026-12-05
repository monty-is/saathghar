import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation, useParams, Navigate } from 'react-router-dom';
import { api, useApp, useLoad, day, rupees } from '../lib.jsx';
import { Form, Field, AreaSelect, HabitFields, Status, Empty, Habits, Report } from '../ui.jsx';

export function Auth({ mode }) {
  const { user, refresh } = useApp(); const nav = useNavigate(); const from = useLocation().state?.from;
  const signup = mode === 'signup';
  if (user) return <Navigate to={from || (signup ? '/me' : '/rooms')} replace />;
  return (<div className="narrow"><h1>{signup ? 'Create your account' : 'Log in'}</h1>
    <Form key={mode} submit={signup ? 'Create account' : 'Log in'} onSubmit={async (f) => {
      const body = { email: f.email.value, password: f.password.value };
      if (signup) Object.assign(body, { name: f.firstname.value, adult: f.adult.checked });
      await api(`/${mode}`, 'POST', body); await refresh();
    }}>{(e) => <>
      {signup && <Field label="First name or nickname" error={e.name} hint="This is what others see."><input name="firstname" required maxLength="40" autoComplete="given-name" /></Field>}
      <Field label="Email" error={e.email} hint={signup ? 'Used to log in. Never shown to others.' : undefined}><input name="email" type="email" required autoComplete="email" /></Field>
      <Field label="Password" error={e.password} hint={signup ? 'At least 10 characters. A short phrase works well.' : undefined}><input name="password" type="password" required minLength={signup ? 10 : 1} maxLength="128" autoComplete={signup ? 'new-password' : 'current-password'} /></Field>
      {signup && <label className="check"><input type="checkbox" name="adult" required />I am 18 or older</label>}</>}</Form>
    <p>{signup ? <>Already registered? <Link to="/login" state={{ from }}>Log in</Link></> : <>New here? <Link to="/signup" state={{ from }}>Create an account</Link></>}</p></div>);
}

export function Profile() {
  const { user } = useApp(); if (!user) return <Navigate to="/login" state={{ from: '/me' }} replace />;
  return <ProfileInner />;
}
function ProfileInner() {
  const { user, refresh } = useApp(); const [v, setV] = useState(user); const blocks = useLoad('/blocks');
  const b = (k) => ({ value: v[k] || '', onChange: (e) => setV({ ...v, [k]: e.target.value }) });
  return (<div className="narrow"><h1>Your profile</h1><p className="muted">{user.email} is private. Your identity has not been checked, and no profile here is marked verified.</p>
    <Form submit="Save profile" onSubmit={async () => {
      const { id, email, ...p } = v; await api('/me', 'PUT', { ...p, budget: Number(p.budget) || 0 }); await refresh(); return 'Profile saved.';
    }}>{(e) => <>
      <fieldset><legend>About you</legend>
        <Field label="Display name" error={e.name}><input {...b('name')} required maxLength="40" /></Field>
        <Field label="What you do (optional)" error={e.occupation}><input {...b('occupation')} maxLength="60" /></Field>
        <Field label="Gender (optional)" hint="Shown on your search profile only if you choose one."><select {...b('gender')}><option value="">Prefer not to say</option><option value="woman">Woman</option><option value="man">Man</option><option value="nonbinary">Non-binary</option></select></Field>
        <Field label="A short introduction" error={e.bio} hint="No phone numbers, emails or addresses."><textarea {...b('bio')} maxLength="500" rows="4" /></Field></fieldset>
      <fieldset><legend>What you’re looking for</legend><div className="grid2">
        <Field label="Preferred locality" error={e.area}><AreaSelect {...b('area')} /></Field>
        <Field label="Monthly budget (₹)" error={e.budget}><input type="number" min="1000" max="200000" {...b('budget')} /></Field>
        <Field label="Move-in date" error={e.moveIn}><input type="date" {...b('moveIn')} /></Field></div></fieldset>
      <fieldset><legend>How you live</legend><HabitFields value={v.habits} onChange={(habits) => setV({ ...v, habits })} /></fieldset>
      <label className="check"><input type="checkbox" checked={v.discoverable} onChange={(x) => setV({ ...v, discoverable: x.target.checked })} />Show me to signed-in people looking for a flatmate</label>
      {e.discoverable && <p className="note bad">{e.discoverable}</p>}</>}</Form>

    <h2>Change password</h2><Form submit="Change password" onSubmit={async (f) => { await api('/me/password', 'PUT', { current: f.current.value, next: f.next.value }); f.reset(); return 'Password changed. Other devices were logged out.'; }}>
      {(e) => <><Field label="Current password" error={e.current}><input type="password" name="current" required autoComplete="current-password" /></Field><Field label="New password" error={e.next}><input type="password" name="next" required minLength="10" autoComplete="new-password" /></Field></>}</Form>
    <h2>Blocked people</h2>{blocks.data?.length ? <ul className="plain">{blocks.data.map((x) => <li key={x.id}>{x.name} <button className="link" onClick={() => api(`/blocks/${x.id}`, 'DELETE').then(blocks.reload)}>Unblock</button></li>)}</ul> : <p className="muted">You haven’t blocked anyone.</p>}
    <h2>Your data</h2><p><a href="/api/me/export" download>Download a copy of your data</a></p>
    <details><summary>Delete my account</summary><p>This permanently removes your profile, listings and messages.</p>
      <Form submit="Delete account permanently" onSubmit={async (f) => { await api('/me', 'DELETE', { password: f.password.value }); location.assign('/'); }}>{() => <Field label="Confirm your password"><input type="password" name="password" required /></Field>}</Form></details>
    <p><button className="btn ghost" onClick={async () => { await api('/logout', 'POST'); await refresh(); }}>Log out</button></p></div>);
}

export function Inbox() {
  const { user } = useApp(); if (!user) return <Navigate to="/login" state={{ from: '/inbox' }} replace />;
  return <InboxInner />;
}
function InboxInner() {
  const { data, loading, error } = useLoad('/interests');
  return (<div className="narrow"><h1>Inbox</h1>{!data ? <Status loading={loading} error={error} /> : !data.length ? <Empty title="No requests yet">Express interest in a room, or invite someone to yours.</Empty> :
    <ul className="threads">{data.map((t) => <li key={t.id}><Link to={`/inbox/${t.id}`}><b>{t.other.name}</b><span>{t.title}</span><em className={t.status}>{t.status === 'pending' ? (t.sentByMe ? 'Waiting for reply' : 'Needs your reply') : t.status}</em></Link></li>)}</ul>}</div>);
}
export function Thread() {
  const { user } = useApp(); if (!user) return <Navigate to="/login" replace />;
  return <ThreadInner />;
}
function ThreadInner() {
  const { id } = useParams(); const { data: t, loading, error, reload } = useLoad(`/interests/${id}`);
  const nav = useNavigate();
  useEffect(() => { const timer = setInterval(reload, 8000); return () => clearInterval(timer); }, [reload]);
  if (!t) return <Status loading={loading} error={error} />;
  const decide = (status) => api(`/interests/${id}/status`, 'POST', { status }).then(reload, (e) => alert(e.message));
  return (<div className="narrow"><Link to="/inbox">Back to inbox</Link><h1>{t.other.name}</h1><p><Link to={`/rooms/${t.listingId}`}>{t.title}</Link>, {t.area}</p>
    {t.seeker && <div className="panel"><p>{t.seeker.bio}</p>{t.seeker.budget > 0 && <p>Budget {rupees(t.seeker.budget)}, moving {day(t.seeker.moveIn)}</p>}<Habits habits={t.seeker.habits} /></div>}
    <blockquote><small>{t.sentByMe ? 'You wrote' : `${t.other.name} wrote`}</small>{t.note}</blockquote>
    {t.status === 'pending' && (t.sentByMe ? <p>Waiting for a reply. <button className="link" onClick={() => decide('withdrawn')}>Withdraw request</button></p> : <div className="row"><button className="btn" onClick={() => decide('accepted')}>Accept and chat</button><button className="btn ghost" onClick={() => decide('declined')}>Decline</button></div>)}
    {['declined', 'withdrawn'].includes(t.status) && <p>This request was {t.status}.</p>}
    {t.status === 'accepted' && <><p className="note">Never share OTPs, bank PINs or ID copies. Don’t pay before you have seen the place.</p>
      <ol className="chat" aria-live="polite">{t.messages.map((m) => <li key={m.id} className={m.mine ? 'mine' : ''}><span className="sr">{m.mine ? 'You: ' : `${t.other.name}: `}</span>{m.body}</li>)}</ol>
      <Form submit="Send message" onSubmit={async (f) => { await api(`/interests/${id}/messages`, 'POST', { body: f.body.value }); f.reset(); await reload(); }}>{() => <Field label="Message"><textarea name="body" required maxLength="1000" /></Field>}</Form></>}
    <hr /><Report type="user" id={t.other.id} /> <button className="link danger" onClick={async () => { if (confirm(`Block ${t.other.name}?`)) { await api(`/blocks/${t.other.id}`, 'PUT'); nav('/inbox'); } }}>Block {t.other.name}</button></div>);
}
export const Safety = () => (<div className="narrow"><h1>Stay safe while you search</h1>
  <h2>Before meeting</h2><p>Keep chat in the app until you’re comfortable. Meet in daytime and tell a friend where you’ll be.</p>
  <h2>Before paying</h2><p>See the room, confirm who owns or leases it, and sign written terms. Urgency and “pay to hold it” requests are warning signs. If money has been lost to online fraud in India, call 1930 or file at cybercrime.gov.in. In an emergency, call 112.</p>
  <h2>What we check</h2><p>Nothing about identity. We block contact details in public text, let you report and block people, and hide a listing after reports from three different accounts until it is reviewed.</p>
  <h2>What others see</h2><p>Your display name, and whatever you add to your profile or listing. Your email stays private. No exact address or government ID is requested.</p></div>);
