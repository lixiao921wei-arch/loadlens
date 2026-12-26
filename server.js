// LoadLens server — zero dependencies, Node >=18.
// Env: PORT, HEVY_CLIENT_ID, HEVY_CLIENT_SECRET, APP_BASE_URL (https://yourapp.com)
// Without Hevy credentials it serves the demo (mock data, clearly labelled).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { analyze, buildRoutine } = require('./src/analysis');
const { TEMPLATES, mockWorkouts } = require('./src/mock');

const PORT = process.env.PORT || 8787;
// Trim env values: a pasted secret/id with stray whitespace/newline makes
// Hevy reject the client (invalid_client) even though it looks configured.
const CLIENT_ID = (process.env.HEVY_CLIENT_ID || '').trim();
const CLIENT_SECRET = (process.env.HEVY_CLIENT_SECRET || '').trim();
const BASE = (process.env.APP_BASE_URL || `http://localhost:${PORT}`).trim().replace(/\/$/, '');
// Stateless encrypted-cookie session: survives free-tier restarts/spin-downs.
// Key derived from client secret (server env only). Tokens never reach the browser in plaintext.
const KEY = crypto.createHash('sha256').update(CLIENT_SECRET || 'demo-only').digest();
function seal(obj) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const enc = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map(b => b.toString('base64url')).join('.');
}
function unseal(s) {
  try {
    const [iv, tag, enc] = s.split('.').map(x => Buffer.from(x, 'base64url'));
    const d = crypto.createDecipheriv('aes-256-gcm', KEY, iv); d.setAuthTag(tag);
    return JSON.parse(Buffer.concat([d.update(enc), d.final()]).toString('utf8'));
  } catch { return null; }
}
const sign = v => crypto.createHmac('sha256', KEY).update(v).digest('base64url');
function makeState() { const t = Date.now().toString(36); return `${t}.${sign(t)}`; }
function checkState(s) {
  const [t, sig] = (s || '').split('.');
  return t && sig === sign(t) && Date.now() - parseInt(t, 36) < 600_000;
}

async function hevyFetch(token, pathname) {
  const r = await fetch(`https://api.hevyapp.com${pathname}`,
    { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`Hevy API ${r.status} on ${pathname}`);
  return r.json();
}
async function fetchAllWorkouts(token, maxPages = 30) {
  const all = [];
  for (let page = 1; page <= maxPages; page++) {
    const d = await hevyFetch(token, `/v1/workouts?page=${page}&pageSize=10`);
    all.push(...(d.workouts || []));
    if (page >= (d.page_count || 1)) break;
  }
  return all;
}
async function fetchTemplates(token) {
  const map = {};
  for (let page = 1; page <= 100; page++) {
    const d = await hevyFetch(token, `/v1/exercise_templates?page=${page}&pageSize=10`);
    for (const t of d.exercise_templates || [])
      map[t.id] = { title: t.title, primary_muscle_group: t.primary_muscle_group };
    if (page >= (d.page_count || 1)) break;
  }
  return map;
}
async function tokenRequest(params) {
  const r = await fetch('https://hevy.com/api/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: CLIENT_ID, client_secret: CLIENT_SECRET }) });
  if (!r.ok) {
    // Surface Hevy's error code (invalid_client / invalid_grant / ...) so a
    // failure is diagnosable instead of a bare status. Never log secrets/code.
    let detail = '';
    try { const e = await r.json(); detail = [e.error, e.error_description].filter(Boolean).join(': '); } catch {}
    console.error(`token exchange failed ${r.status} ${detail}`);
    throw new Error(`Token endpoint ${r.status}${detail ? ' ' + detail : ''}`);
  }
  return r.json();
}
async function freshToken(s) {
  if (Date.now() < s.expiresAt - 60_000) return s.access;
  const d = await tokenRequest({ grant_type: 'refresh_token', refresh_token: s.refresh });
  s.access = d.access_token; s.refresh = d.refresh_token; // refresh tokens are single-use
  s.expiresAt = Date.now() + d.expires_in * 1000;
  return s.access;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, BASE);
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
  try {
    if (url.pathname === '/healthz') return json(200, { ok: true, oauth: !!CLIENT_ID,
      idLen: CLIENT_ID.length, secretLen: CLIENT_SECRET.length, base: BASE });
    if (url.pathname === '/privacy') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(__dirname, 'public/privacy.html')));
    }
    if (url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(__dirname, 'public/index.html')));
    }
    if (url.pathname === '/api/demo') {
      return json(200, { demo: true, username: 'demo_lifter', ...analyze(mockWorkouts(), TEMPLATES) });
    }
    if (url.pathname === '/auth/login') {
      if (!CLIENT_ID) return json(503, { error: 'Hevy OAuth not configured yet — try the demo.' });
      const q = new URLSearchParams({ client_id: CLIENT_ID,
        redirect_uri: `${BASE}/auth/callback`, state: makeState() });
      res.writeHead(302, { Location: `https://hevy.com/oauth/authorize?${q}` });
      return res.end();
    }
    if (url.pathname === '/auth/callback') {
      const { code, state, error } = Object.fromEntries(url.searchParams);
      if (error) return json(400, { error: `Hevy authorization declined (${error}).` });
      if (!checkState(state)) return json(400, { error: 'State mismatch or expired.' });
      // Official Hevy token exchange sends grant_type/code/client_id/
      // client_secret only — no redirect_uri (developers.hevy.com/authentication).
      const d = await tokenRequest({ grant_type: 'authorization_code', code });
      const sealed = seal({ access: d.access_token, refresh: d.refresh_token,
        userId: d.user_id, username: d.username,
        expiresAt: Date.now() + d.expires_in * 1000 });
      res.writeHead(302, { Location: '/', 'Set-Cookie':
        `ll_session=${sealed}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000` });
      return res.end();
    }
    const raw = (req.headers.cookie || '').match(/ll_session=([^;]+)/)?.[1];
    const session = raw && unseal(decodeURIComponent(raw));
    const persist = () => res.setHeader('Set-Cookie',
      `ll_session=${seal(session)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`);
    if (url.pathname === '/api/insights') {
      if (!session) return json(401, { error: 'Not connected.' });
      const token = await freshToken(session); persist();
      const [workouts, templates] = await Promise.all([fetchAllWorkouts(token), fetchTemplates(token)]);
      return json(200, { demo: false, username: session.username, ...analyze(workouts, templates) });
    }
    if (url.pathname === '/api/approve-routine' && req.method === 'POST') {
      // Write-back ONLY happens here, after explicit user approval in the UI.
      if (!session) return json(401, { error: 'Not connected.' });
      let body = ''; for await (const c of req) body += c;
      const parsed = JSON.parse(body || '{}');
      const routine = parsed.prescription ? buildRoutine(parsed.prescription, parsed.title)
        : { title: parsed.title, exercises: parsed.exercises };
      const { title, exercises } = routine;
      if (!title || !Array.isArray(exercises) || !exercises.length)
        return json(400, { error: 'No prescription item could be matched to a Hevy exercise.' });
      const token = await freshToken(session); persist();
      const r = await fetch('https://api.hevyapp.com/v1/routines', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ routine }) });
      if (!r.ok) return json(502, { error: `Hevy routine create failed (${r.status}).` });
      return json(201, { ok: true, routine: await r.json() });
    }
    if (url.pathname === '/webhook/hevy' && req.method === 'POST') {
      const chunks = []; for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks);
      const expected = 'sha256=' + crypto.createHmac('sha256', CLIENT_SECRET).update(raw).digest('hex');
      const got = req.headers['hevy-signature'] || '';
      const valid = got.length === expected.length &&
        crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
      if (!valid) return json(401, { error: 'Bad signature.' });
      // TODO: mark that user's cached insights stale; respond fast (<5s per docs).
      return json(200, { ok: true });
    }
    json(404, { error: 'Not found.' });
  } catch (e) { json(500, { error: String(e.message || e) }); }
});
server.listen(PORT, () => console.log(`LoadLens on ${BASE} (OAuth ${CLIENT_ID ? 'configured' : 'demo-only'})`));
