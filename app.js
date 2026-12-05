import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as S from './schema.js';
import { hashPassword, checkPassword, createSession, sha, SESSION_MS } from './auth.js';
import { distanceKm, LOCALITIES } from './localities.js';
import { compare } from './match.js';

const REPORT_HIDE_AT = 3;
const fail = (status, message, fields) => Object.assign(new Error(message), { status, fields });
const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  const fields = {};
  for (const i of r.error.issues) fields[i.path[0] ?? 'form'] ??= i.message;
  throw fail(400, Object.values(fields)[0], fields);
};
const idOf = (v) => { const n = Number(v); if (!Number.isSafeInteger(n) || n < 1) throw fail(404, 'Not found'); return n; };

export function createApp(db, { prod = process.env.NODE_ENV === 'production', origin = process.env.APP_ORIGIN, limits = true } = {}) {
  if (prod && !origin) throw new Error('APP_ORIGIN must be set in production');
  const app = express();
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", 'data:'], objectSrc: ["'none'"], frameAncestors: ["'none'"], upgradeInsecureRequests: prod ? [] : null } },
    strictTransportSecurity: prod,
  }));
  app.use(express.json({ limit: '16kb' }));

  const limit = (max, minutes) => limits
    ? rateLimit({ windowMs: minutes * 60000, limit: max, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Too many attempts. Wait a few minutes and try again.' } })
    : (q, r, next) => next();
  const authLimit = limit(10, 15), writeLimit = limit(60, 10);

  const api = express.Router();
  app.use('/api', limit(600, 10), api);

  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method)) {
      // CSRF defence: a custom header cannot be sent cross-site without CORS, which we never grant.
      if (req.get('x-requested-with') !== 'saathghar') return next(fail(403, 'Request blocked'));
      if (prod && req.get('origin') !== origin) return next(fail(403, 'Request blocked'));
    }
    const token = /(?:^|;\s*)sid=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
    req.tokenHash = token ? sha(token) : null;
    req.user = token ? db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?').get(req.tokenHash, Date.now()) : undefined;
    next();
  });

  const need = (req, res, next) => next(req.user ? undefined : fail(401, 'Log in to continue'));
  const cookie = { httpOnly: true, sameSite: 'strict', secure: prod, path: '/' };
  const startSession = (res, userId) => res.cookie('sid', createSession(db, userId), { ...cookie, maxAge: SESSION_MS });

  const me = (u) => ({ id: u.id, email: u.email, name: u.name, bio: u.bio, occupation: u.occupation, gender: u.gender, area: u.area, budget: u.budget, moveIn: u.move_in, habits: JSON.parse(u.habits), discoverable: !!u.discoverable });
  // Public view: never includes email, password hash or anything not listed here.
  const person = (u) => ({ id: u.id, name: u.name, bio: u.bio, occupation: u.occupation, gender: u.gender, area: u.area, budget: u.budget, moveIn: u.move_in, habits: JSON.parse(u.habits), sample: !!u.sample });
  const blocked = (a, b) => !!db.prepare('SELECT 1 FROM blocks WHERE (blocker_id=? AND blocked_id=?) OR (blocker_id=? AND blocked_id=?)').get(a, b, b, a);

  const LISTING = 'SELECT l.*, u.name owner_name, u.occupation owner_occupation, u.sample sample FROM listings l JOIN users u ON u.id=l.owner_id';
  const card = (l, user, from) => ({
    id: l.id, title: l.title, description: l.description, area: l.area, roomType: l.room_type, rent: l.rent, deposit: l.deposit,
    moveIn: l.move_in, furnishing: l.furnishing, household: l.household, flatmates: l.flatmates, habits: JSON.parse(l.habits),
    status: l.status, hidden: !!l.hidden, created: l.created, sample: !!l.sample,
    host: { id: l.owner_id, name: l.owner_name, occupation: l.owner_occupation },
    mine: user?.id === l.owner_id,
    saved: !!(user && db.prepare('SELECT 1 FROM saved WHERE user_id=? AND listing_id=?').get(user.id, l.id)),
    km: from ? distanceKm(from, l.area) : null,
    fit: user && user.id !== l.owner_id ? compare(JSON.parse(user.habits), JSON.parse(l.habits)) : null,
  });
  const getListing = (id, user) => {
    const l = db.prepare(`${LISTING} WHERE l.id=?`).get(idOf(id));
    const own = l && user?.id === l.owner_id;
    if (!l || (!own && (l.hidden || l.status !== 'live' || (user && blocked(user.id, l.owner_id))))) throw fail(404, 'This listing is no longer available');
    return l;
  };

  api.get('/localities', (req, res) => res.json(LOCALITIES));
  api.get('/me', (req, res) => res.json({ user: req.user ? me(req.user) : null }));

  api.post('/signup', authLimit, async (req, res) => {
    const d = parse(S.signup, req.body);
    const pass = await hashPassword(d.password);
    let r;
    try { r = db.prepare('INSERT INTO users(email,pass,name) VALUES (?,?,?)').run(d.email, pass, d.name); }
    catch (e) { if (/UNIQUE/.test(e.message)) throw fail(409, 'Could not create the account. If you already have one, log in.'); throw e; }
    startSession(res, Number(r.lastInsertRowid));
    res.status(201).json({ ok: true });
  });
  const dummy = hashPassword('timing-equaliser-value');
  api.post('/login', authLimit, async (req, res) => {
    const d = parse(S.login, req.body);
    const u = db.prepare('SELECT * FROM users WHERE email=?').get(d.email);
    const ok = await checkPassword(d.password, u ? u.pass : await dummy);
    if (!u || !ok) throw fail(401, 'Email or password is incorrect');
    startSession(res, u.id);
    res.json({ ok: true });
  });
  api.post('/logout', (req, res) => {
    if (req.tokenHash) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(req.tokenHash);
    res.clearCookie('sid', cookie).json({ ok: true });
  });

  api.put('/me', need, writeLimit, (req, res) => {
    const p = parse(S.profile, req.body);
    db.prepare('UPDATE users SET name=?,bio=?,occupation=?,gender=?,area=?,budget=?,move_in=?,habits=?,discoverable=? WHERE id=?')
      .run(p.name, p.bio, p.occupation, p.gender, p.area, p.budget, p.moveIn, JSON.stringify(p.habits), Number(p.discoverable), req.user.id);
    res.json({ ok: true });
  });
  api.put('/me/password', need, authLimit, async (req, res) => {
    const d = parse(S.passwordChange, req.body);
    if (!(await checkPassword(d.current, req.user.pass))) throw fail(400, 'Current password is incorrect', { current: 'Current password is incorrect' });
    db.prepare('UPDATE users SET pass=? WHERE id=?').run(await hashPassword(d.next), req.user.id);
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.user.id);
    startSession(res, req.user.id);
    res.json({ ok: true });
  });
  api.get('/me/export', need, (req, res) => {
    const q = (sql) => db.prepare(sql).all(req.user.id);
    res.attachment('my-saathghar-data.json').json({
      profile: me(req.user), listings: q('SELECT * FROM listings WHERE owner_id=?'),
      requestsSent: q('SELECT * FROM interests WHERE sender_id=?'), messagesSent: q('SELECT * FROM messages WHERE sender_id=?'),
      saved: q('SELECT listing_id FROM saved WHERE user_id=?'), blocked: q('SELECT blocked_id FROM blocks WHERE blocker_id=?'),
      reportsFiled: q('SELECT * FROM reports WHERE reporter_id=?'),
    });
  });
  api.delete('/me', need, authLimit, async (req, res) => {
    const d = parse(S.confirmPassword, req.body);
    if (!(await checkPassword(d.password, req.user.pass))) throw fail(400, 'Password is incorrect');
    db.prepare('DELETE FROM users WHERE id=?').run(req.user.id);
    res.clearCookie('sid', cookie).json({ ok: true });
  });

  api.get('/listings', (req, res) => {
    const q = Object.fromEntries(Object.entries(req.query).filter(([, v]) => typeof v === 'string'));
    const from = LOCALITIES.some((l) => l.name === q.near) ? q.near : null;
    let rows = db.prepare(`${LISTING} WHERE l.status='live' AND l.hidden=0 ORDER BY l.created DESC, l.id DESC`).all()
      .filter((l) => !req.user || !blocked(req.user.id, l.owner_id))
      .map((l) => card(l, req.user, from));
    const radius = Number(q.radius) || 5, max = Number(q.max) || 0;
    rows = rows.filter((l) => (!from || l.km <= radius) && (!max || l.rent <= max) &&
      (!q.type || l.roomType === q.type) && (!q.by || l.moveIn <= q.by) && (!q.furnishing || l.furnishing === q.furnishing) &&
      (!q.household || l.household === q.household || l.household === 'anyone') &&
      (!q.nosmoke || l.habits.smoking === 'no') && (!q.pets || l.habits.pets === 'fine') && (!q.veg || l.habits.kitchen === 'vegetarian'));
    const sorts = { rent: (a, b) => a.rent - b.rent, near: (a, b) => (a.km ?? 0) - (b.km ?? 0), fit: (a, b) => (b.fit?.same.length ?? -1) - (a.fit?.same.length ?? -1) };
    if (sorts[q.sort]) rows.sort(sorts[q.sort]);
    res.json(rows);
  });
  api.get('/listings/:id', (req, res) => {
    const l = getListing(req.params.id, req.user);
    const request = req.user && db.prepare('SELECT id,status FROM interests WHERE listing_id=? AND seeker_id=?').get(l.id, req.user.id);
    res.json({ ...card(l, req.user), request: request || null });
  });
  const columns = (d) => [d.title, d.description, d.area, d.roomType, d.rent, d.deposit, d.moveIn, d.furnishing, d.household, d.flatmates, JSON.stringify(d.habits)];
  api.post('/listings', need, writeLimit, (req, res) => {
    const d = parse(S.listing, req.body);
    if (db.prepare('SELECT COUNT(*) n FROM listings WHERE owner_id=?').get(req.user.id).n >= 5) throw fail(409, 'You can keep up to 5 listings. Delete one to add another.');
    const r = db.prepare('INSERT INTO listings(title,description,area,room_type,rent,deposit,move_in,furnishing,household,flatmates,habits,owner_id,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...columns(d), req.user.id, Date.now());
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  });
  const owned = (req) => {
    const l = db.prepare('SELECT * FROM listings WHERE id=? AND owner_id=?').get(idOf(req.params.id), req.user.id);
    if (!l) throw fail(404, 'Listing not found');
    return l;
  };
  api.put('/listings/:id', need, writeLimit, (req, res) => {
    const l = owned(req), d = parse(S.listing, req.body);
    db.prepare('UPDATE listings SET title=?,description=?,area=?,room_type=?,rent=?,deposit=?,move_in=?,furnishing=?,household=?,flatmates=?,habits=? WHERE id=?').run(...columns(d), l.id);
    res.json({ id: l.id });
  });
  api.post('/listings/:id/status', need, writeLimit, (req, res) => {
    const l = owned(req), status = req.body?.status;
    if (!['live', 'filled'].includes(status)) throw fail(400, 'Unknown status');
    db.prepare('UPDATE listings SET status=? WHERE id=?').run(status, l.id);
    res.json({ ok: true });
  });
  api.delete('/listings/:id', need, writeLimit, (req, res) => { db.prepare('DELETE FROM listings WHERE id=?').run(owned(req).id); res.json({ ok: true }); });
  api.get('/mine', need, (req, res) => res.json(db.prepare(`${LISTING} WHERE l.owner_id=? ORDER BY l.created DESC`).all(req.user.id).map((l) => card(l, req.user))));

  api.get('/saved', need, (req, res) => res.json(db.prepare(`${LISTING} JOIN saved s ON s.listing_id=l.id WHERE s.user_id=? AND l.status='live' AND l.hidden=0`).all(req.user.id).filter((l) => !blocked(req.user.id, l.owner_id)).map((l) => card(l, req.user))));
  api.put('/saved/:id', need, writeLimit, (req, res) => { const l = getListing(req.params.id, req.user); db.prepare('INSERT OR IGNORE INTO saved VALUES (?,?)').run(req.user.id, l.id); res.json({ ok: true }); });
  api.delete('/saved/:id', need, writeLimit, (req, res) => { db.prepare('DELETE FROM saved WHERE user_id=? AND listing_id=?').run(req.user.id, idOf(req.params.id)); res.json({ ok: true }); });

  // People looking for a place: signed-in users only, and only those who opted in.
  api.get('/people', need, (req, res) => {
    const { near, max, radius } = req.query;
    const from = LOCALITIES.some((l) => l.name === near) ? near : null;
    const rows = db.prepare('SELECT * FROM users WHERE discoverable=1 AND id<>?').all(req.user.id)
      .filter((u) => !blocked(req.user.id, u.id))
      .map((u) => ({ ...person(u), km: from ? distanceKm(from, u.area) : null, fit: compare(JSON.parse(req.user.habits), JSON.parse(u.habits)) }))
      .filter((p) => (!from || p.km <= (Number(radius) || 5)) && (!Number(max) || p.budget >= Number(max)));
    res.json(rows);
  });

  api.post('/interests', need, limit(20, 60), (req, res) => {
    const d = parse(S.interest, req.body);
    const l = getListing(d.listingId, req.user);
    if (l.status !== 'live' || l.hidden) throw fail(409, 'This listing is not accepting requests');
    const hosting = l.owner_id === req.user.id;
    const seekerId = hosting ? d.seekerId : req.user.id;
    if (hosting) {
      const s = seekerId && db.prepare('SELECT * FROM users WHERE id=? AND discoverable=1').get(seekerId);
      if (!s || s.id === req.user.id || blocked(req.user.id, s.id)) throw fail(404, 'This person is not available');
    }
    try { db.prepare('INSERT INTO interests(listing_id,seeker_id,sender_id,note,created) VALUES (?,?,?,?,?)').run(l.id, seekerId, req.user.id, d.note, Date.now()); }
    catch (e) { if (/UNIQUE/.test(e.message)) throw fail(409, 'A request already exists for this listing. Check your inbox.'); throw e; }
    res.status(201).json({ ok: true });
  });
  const THREADS = `SELECT i.*, l.title, l.area, l.owner_id, o.name owner_name, s.name seeker_name FROM interests i
    JOIN listings l ON l.id=i.listing_id JOIN users o ON o.id=l.owner_id JOIN users s ON s.id=i.seeker_id`;
  const thread = (i, uid) => {
    const hosting = i.owner_id === uid, otherId = hosting ? i.seeker_id : i.owner_id;
    return { id: i.id, listingId: i.listing_id, title: i.title, area: i.area, note: i.note, status: i.status, sentByMe: i.sender_id === uid, hosting,
      other: { id: otherId, name: hosting ? i.seeker_name : i.owner_name } };
  };
  const myThread = (req) => {
    const i = db.prepare(`${THREADS} WHERE i.id=?`).get(idOf(req.params.id));
    if (!i || ![i.owner_id, i.seeker_id].includes(req.user.id) || blocked(i.owner_id, i.seeker_id)) throw fail(404, 'Conversation not found');
    return i;
  };
  api.get('/interests', need, (req, res) => {
    res.json(db.prepare(`${THREADS} WHERE l.owner_id=? OR i.seeker_id=? ORDER BY i.created DESC`).all(req.user.id, req.user.id)
      .filter((i) => !blocked(i.owner_id, i.seeker_id)).map((i) => thread(i, req.user.id)));
  });
  api.get('/interests/:id', need, (req, res) => {
    const i = myThread(req);
    const seeker = db.prepare('SELECT * FROM users WHERE id=?').get(i.seeker_id);
    const messages = db.prepare('SELECT id,sender_id,body,created FROM messages WHERE interest_id=? ORDER BY id').all(i.id)
      .map((m) => ({ id: m.id, mine: m.sender_id === req.user.id, body: m.body, created: m.created }));
    res.json({ ...thread(i, req.user.id), seeker: i.owner_id === req.user.id ? person(seeker) : null, messages });
  });
  api.post('/interests/:id/status', need, writeLimit, (req, res) => {
    const i = myThread(req), { status } = parse(S.decision, req.body);
    const sender = i.sender_id === req.user.id;
    if (i.status !== 'pending' || (status === 'withdrawn') !== sender) throw fail(403, 'You cannot make that change');
    db.prepare('UPDATE interests SET status=? WHERE id=?').run(status, i.id);
    res.json({ ok: true });
  });
  api.post('/interests/:id/messages', need, writeLimit, (req, res) => {
    const i = myThread(req);
    if (i.status !== 'accepted') throw fail(403, 'Chat opens after the request is accepted');
    const { body } = parse(S.message, req.body);
    db.prepare('INSERT INTO messages(interest_id,sender_id,body,created) VALUES (?,?,?,?)').run(i.id, req.user.id, body, Date.now());
    res.status(201).json({ ok: true });
  });

  api.get('/blocks', need, (req, res) => res.json(db.prepare('SELECT u.id,u.name FROM blocks b JOIN users u ON u.id=b.blocked_id WHERE b.blocker_id=?').all(req.user.id)));
  api.put('/blocks/:id', need, writeLimit, (req, res) => {
    const id = idOf(req.params.id);
    if (id === req.user.id || !db.prepare('SELECT 1 FROM users WHERE id=?').get(id)) throw fail(404, 'Person not found');
    db.prepare('INSERT OR IGNORE INTO blocks VALUES (?,?)').run(req.user.id, id);
    res.json({ ok: true });
  });
  api.delete('/blocks/:id', need, writeLimit, (req, res) => { db.prepare('DELETE FROM blocks WHERE blocker_id=? AND blocked_id=?').run(req.user.id, idOf(req.params.id)); res.json({ ok: true }); });
  api.post('/reports', need, limit(10, 60), (req, res) => {
    const d = parse(S.report, req.body);
    const table = d.targetType === 'listing' ? 'listings' : 'users';
    if (!db.prepare(`SELECT 1 FROM ${table} WHERE id=?`).get(d.targetId)) throw fail(404, 'Not found');
    db.prepare('INSERT OR IGNORE INTO reports(reporter_id,target_type,target_id,reason,details,created) VALUES (?,?,?,?,?,?)').run(req.user.id, d.targetType, d.targetId, d.reason, d.details, Date.now());
    if (d.targetType === 'listing' && db.prepare("SELECT COUNT(*) n FROM reports WHERE target_type='listing' AND target_id=?").get(d.targetId).n >= REPORT_HIDE_AT)
      db.prepare('UPDATE listings SET hidden=1 WHERE id=?').run(d.targetId);
    res.status(201).json({ ok: true });
  });

  api.use((req, res, next) => next(fail(404, 'Not found')));

  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile('index.html', { root: dist }) : next()));
  }
  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Something went wrong on our side. Try again.' : err.type ? 'The request could not be read' : err.message, fields: err.fields });
  });
  return app;
}
