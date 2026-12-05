import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';

let server, base;
const db = openDb(':memory:');
before(() => new Promise((ok) => { server = createApp(db, { prod: false, limits: false }).listen(0, () => { base = `http://127.0.0.1:${server.address().port}/api`; ok(); }); }));
after(() => server.close());

function client() {
  let cookie = '';
  return async (method, path, body, headers = { 'x-requested-with': 'saathghar' }) => {
    const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', cookie, ...headers }, body: body && JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, body: await r.json(), set };
  };
}
async function user(name) { const c = client(); const r = await c('POST', '/signup', { name, email: `${name}@example.com`, password: 'long-password-1', adult: true }); assert.equal(r.status, 201); c.set = r.set; c.id = (await c('GET', '/me')).body.user.id; return c; }
const listing = { title: 'A bright room in Baner', description: 'A calm and friendly home with a good balcony and fast internet.', area: 'Baner', roomType: 'private', rent: 12000, deposit: 24000, moveIn: '2027-01-01', furnishing: 'furnished', household: 'anyone', flatmates: 1, habits: { smoking: 'no' } };

let host, seeker, other, listingId, threadId;
test('sessions are HttpOnly and SameSite, passwords are hashed', async () => {
  host = await user('host'); seeker = await user('seeker'); other = await user('other');
  assert.match(host.set, /HttpOnly/); assert.match(host.set, /SameSite=Strict/);
  assert.ok(!db.prepare('SELECT pass FROM users').get().pass.includes('long-password'));
});
test('writes without the CSRF header are rejected', async () => assert.equal((await host('POST', '/listings', listing, {})).status, 403));
test('underage signup, extra fields and contact details are rejected', async () => {
  assert.equal((await client()('POST', '/signup', { name: 'kid', email: 'k@example.com', password: 'long-password-1', adult: false })).status, 400);
  assert.equal((await host('POST', '/listings', { ...listing, verified: true })).status, 400);
  for (const bad of ['call me on 98765 43210 any time today', 'write to me at a.b@mail.com for the room'])
    assert.equal((await host('POST', '/listings', { ...listing, description: bad })).status, 400, bad);
});
test('dates in public text are not mistaken for phone numbers', async () => {
  const r = await host('POST', '/listings', { ...listing, description: 'Free from 2027-01-15, a calm home with good light and a balcony.' });
  assert.equal(r.status, 201); await host('DELETE', `/listings/${r.body.id}`);
});
test('public listings never leak email or hashes', async () => {
  listingId = (await host('POST', '/listings', listing)).body.id;
  const r = await client()('GET', '/listings?near=Baner&radius=2');
  assert.equal(r.body.length, 1); assert.doesNotMatch(JSON.stringify(r.body), /@example|pass/);
  assert.equal((await client()('GET', '/listings?near=Katraj&radius=2')).body.length, 0);
});
test('only the owner can edit or delete', async () => {
  assert.equal((await other('PUT', `/listings/${listingId}`, listing)).status, 404);
  assert.equal((await other('DELETE', `/listings/${listingId}`)).status, 404);
});
test('seekers are hidden until they opt in, and anonymous users cannot browse people', async () => {
  assert.equal((await client()('GET', '/people')).status, 401);
  assert.equal((await host('GET', '/people')).body.length, 0);
  assert.equal((await host('POST', '/interests', { listingId, seekerId: seeker.id, note: 'Would you like to see it?' })).status, 404);
});
test('chat opens only after the recipient accepts, and only for participants', async () => {
  assert.equal((await seeker('POST', '/interests', { listingId, note: 'I would love to visit this room.' })).status, 201);
  threadId = (await seeker('GET', '/interests')).body[0].id;
  assert.equal((await seeker('POST', `/interests/${threadId}/messages`, { body: 'hi' })).status, 403);
  assert.equal((await seeker('POST', `/interests/${threadId}/status`, { status: 'accepted' })).status, 403);
  assert.equal((await other('GET', `/interests/${threadId}`)).status, 404);
  assert.equal((await host('POST', `/interests/${threadId}/status`, { status: 'accepted' })).status, 200);
  assert.equal((await seeker('POST', `/interests/${threadId}/messages`, { body: 'Hello!' })).status, 201);
});
test('blocking cuts off the conversation and listing', async () => {
  await host('PUT', `/blocks/${seeker.id}`);
  assert.equal((await seeker('GET', `/interests/${threadId}`)).status, 404);
  assert.equal((await seeker('GET', `/listings/${listingId}`)).status, 404);
});
test('three distinct reports hide a listing; repeats do not count', async () => {
  const r = { targetType: 'listing', targetId: listingId, reason: 'scam', details: '' };
  for (let i = 0; i < 3; i++) await other('POST', '/reports', r);
  assert.equal((await client()('GET', '/listings')).body.length, 1);
  for (const n of ['r2', 'r3']) await (await user(n))('POST', '/reports', r);
  assert.equal((await client()('GET', '/listings')).body.length, 0);
});
test('logout and account deletion revoke access', async () => {
  await other('POST', '/logout'); assert.equal((await other('GET', '/mine')).status, 401);
  assert.equal((await host('DELETE', '/me', { password: 'wrong' })).status, 400);
  assert.equal((await host('DELETE', '/me', { password: 'long-password-1' })).status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM listings').get().n, 0);
});
test('login attempts are rate limited', async () => {
  const s = createApp(openDb(':memory:'), { prod: false }).listen(0);
  let last;
  for (let i = 0; i < 12; i++) last = await fetch(`http://127.0.0.1:${s.address().port}/api/login`, { method: 'POST', headers: { 'x-requested-with': 'saathghar', 'content-type': 'application/json' }, body: '{"email":"a@b.co","password":"x"}' });
  assert.equal(last.status, 429); s.close();
});
