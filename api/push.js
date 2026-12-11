/* Norie Web Push sender (no npm packages: VAPID + aes128gcm done with Node's crypto).
   Vercel environment variables (Project → Settings → Environment Variables):
     VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY   – the key pair (the public one is also in push.js)
     SUPABASE_SERVICE_KEY                  – Supabase → Project Settings → API keys → secret / service_role key
     PUSH_SECRET                           – any long random text (signs the Done / +1h / +1 day buttons)
     CRON_SECRET                           – any long random text (same value as in supabase/push.sql)
   Routes:
     POST /api/push?op=cron   – called every minute by Supabase pg_cron: sends every reminder that is due
     POST /api/push?op=kick   – the app asks for an immediate run (used by "Send test")
     POST /api/push?op=act    – a notification button was tapped: {id,u,t,s,k,a}  */
const crypto = require('crypto');

const SB = 'https://medaaoiunclooqmmjrzq.supabase.co';
const env = k => (process.env[k] || '').trim();
const b64u = b => Buffer.from(b).toString('base64url');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();

/* ---------- Supabase (service role) ---------- */
async function rpc(name, args) {
  const key = env('SUPABASE_SERVICE_KEY');
  const h = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) h.Authorization = 'Bearer ' + key;      // legacy JWT service_role key
  const r = await fetch(SB + '/rest/v1/rpc/' + name, { method: 'POST', headers: h, body: JSON.stringify(args || {}) });
  const t = await r.text();
  if (!r.ok) throw new Error(name + ' ' + r.status + ' ' + t.slice(0, 200));
  try { return t ? JSON.parse(t) : null; } catch (_) { return t; }
}

/* ---------- Web Push ---------- */
const jwtCache = new Map();
function vapidAuth(endpoint) {
  const aud = new URL(endpoint).origin, now = Math.floor(Date.now() / 1000);
  const c = jwtCache.get(aud);
  if (c && c.exp - now > 3600) return c.v;
  const pub = Buffer.from(env('VAPID_PUBLIC_KEY'), 'base64url');
  const key = crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)), d: env('VAPID_PRIVATE_KEY') } });
  const exp = now + 12 * 3600;
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64u(JSON.stringify({ aud, exp, sub: 'https://norie-bliq.vercel.app' }));
  const sig = crypto.sign('sha256', Buffer.from(head), { key, dsaEncoding: 'ieee-p1363' });
  const v = 'vapid t=' + head + '.' + b64u(sig) + ', k=' + env('VAPID_PUBLIC_KEY');
  jwtCache.set(aud, { v, exp });
  return v;
}
function encrypt(p256dh, authSecret, text) {                         // RFC 8291, aes128gcm
  const ua = Buffer.from(p256dh, 'base64url'), auth = Buffer.from(authSecret, 'base64url');
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const as = ecdh.getPublicKey(), shared = ecdh.computeSecret(ua), salt = crypto.randomBytes(16);
  const ikm = hmac(hmac(auth, shared), Buffer.concat([Buffer.from('WebPush: info\0'), ua, as, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head[20] = 65;
  return Buffer.concat([head, as, body]);
}
async function sendPush(sub, payload) {
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { Authorization: vapidAuth(sub.endpoint), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' },
    body: encrypt(sub.p256dh, sub.auth, JSON.stringify(payload))
  });
  return r.status;
}
const sign = (u, t, s) => b64u(hmac(env('PUSH_SECRET'), u + '|' + t + '|' + s)).slice(0, 32);

let lastRun = 0;
async function runDue() {
  lastRun = Date.now();
  const rows = (await rpc('push_due', { p_limit: 200 })) || [];
  let sent = 0, gone = 0;
  await Promise.all(rows.map(async j => {
    const payload = { t: j.title, b: j.body, id: j.task_id, s: String(j.stamp), u: j.user_id, k: sign(j.user_id, j.task_id, j.stamp), n: j.sends };
    for (const sub of j.subs || []) {
      try {
        const st = await sendPush(sub, payload);
        if (st === 404 || st === 410) { gone++; await rpc('push_gone', { p_endpoint: sub.endpoint }).catch(() => {}); }
        else if (st < 300) sent++;
      } catch (_) {}
    }
  }));
  return { due: rows.length, sent, gone };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const op = (req.query && req.query.op) || '';
  if (!env('VAPID_PRIVATE_KEY') || !env('SUPABASE_SERVICE_KEY') || !env('PUSH_SECRET'))
    return res.status(500).json({ error: 'server not set up: add VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, SUPABASE_SERVICE_KEY, PUSH_SECRET, CRON_SECRET in Vercel' });
  try {
    if (op === 'key') return res.status(200).json({ key: env('VAPID_PUBLIC_KEY') });
    if (op === 'cron') {
      if (env('CRON_SECRET') && req.headers['x-cron-secret'] !== env('CRON_SECRET') && req.headers.authorization !== 'Bearer ' + env('CRON_SECRET'))
        return res.status(401).json({ error: 'bad secret' });
      return res.status(200).json(await runDue());
    }
    if (op === 'kick') {
      if (Date.now() - lastRun < 3000) return res.status(200).json({ skipped: true });
      return res.status(200).json(await runDue());
    }
    if (op === 'act') {
      if (req.method !== 'POST') return res.status(405).end();
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const { id, u, t, s, k, a } = b;
      if (!id || !u || !t || !k || !/^(done|h1|d1)$/.test(a || '')) return res.status(400).json({ error: 'bad request' });
      const want = sign(u, t, s);
      if (k.length !== want.length || !crypto.timingSafeEqual(Buffer.from(k), Buffer.from(want))) return res.status(403).json({ error: 'bad token' });
      const r = await rpc('push_act', { p_id: String(id).slice(0, 64), p_user: u, p_task: t, p_stamp: +s || 0, p_act: a === 'done' ? 'done' : 'snooze', p_mins: a === 'h1' ? 60 : a === 'd1' ? 1440 : 0 });
      return res.status(200).json({ ok: true, r });
    }
    return res.status(200).send('Norie push is running');
  } catch (e) {
    return res.status(500).json({ error: String(e && e.message || e) });
  }
};
module.exports._test = { encrypt, vapidAuth, sign };
