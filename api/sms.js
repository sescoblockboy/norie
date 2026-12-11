/* Norie SMS inbox for the iPhone automation — no key.txt, no "Make Queue" needed.
   Your personal link (Norie → Settings → Finance) carries your key:  https://norie-bliq.vercel.app/api/sms?k=YOUR_KEY
   POST the whole norie.txt file (or one message). Messages are separated by #####.
   Answers 200 only when every message reached your account, so the shortcut clears the file only then. */
const SB = 'https://medaaoiunclooqmmjrzq.supabase.co';
const KEY = 'sb_publishable_Agv4PmjAqyrFtwYyCJTFbA_iY4ElXwv';

async function ingest(secret, q) {
  const r = await fetch(SB + '/rest/v1/rpc/sms_ingest', {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(q == null ? { p_secret: secret } : { p_secret: secret, p_q: q })
  });
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch (_) {}
  return { ok: r.ok && (!j || typeof j !== 'object' || !j.status || j.status === 'ok'), status: r.status, j, t };
}

function readBody(req) {
  if (typeof req.body === 'string') return Promise.resolve(req.body);
  if (Buffer.isBuffer(req.body)) return Promise.resolve(req.body.toString('utf8'));
  if (req.body && typeof req.body === 'object') {
    const b = req.body;
    return Promise.resolve(String(b.text || b.t || b.message || b.q || b.file || Object.values(b).join('\n') || ''));
  }
  return new Promise(res => { let d = ''; req.on('data', c => d += c); req.on('end', () => res(d)); req.on('error', () => res(d)); });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const k = String((req.query && (req.query.k || req.query.key)) || '').trim();
  if (!k) return res.status(400).send('Missing your key: copy your personal link again from Norie → Settings → Finance');
  try {
    let text = req.method === 'POST' ? await readBody(req) : String((req.query && req.query.t) || '');
    text = String(text || '').replace(/\r/g, '');
    const msgs = text.split(/#{5,}/).map(x => x.trim()).filter(x => x.length > 3);
    if (!msgs.length) {                                   // just checking the link
      const r = await ingest(k, null);
      return r.ok ? res.status(200).send('Norie: your link works ✓') : res.status(403).send('Norie: this key is not accepted — copy your link again');
    }
    let sent = 0;
    for (const m of msgs.slice(0, 300)) {
      const r = await ingest(k, 'Norie\n' + m + '\n#####\n');
      if (!r.ok) return res.status(r.status === 401 || r.status === 403 || (r.j && r.j.status) ? 403 : 502).send('Norie: not saved (' + ((r.j && r.j.message) || r.status) + ')');
      sent++;
    }
    return res.status(200).send('Norie: ' + sent + ' message' + (sent === 1 ? '' : 's') + ' saved ✓');
  } catch (e) {
    return res.status(502).send('Norie: try again (' + String(e && e.message || e).slice(0, 80) + ')');
  }
};
