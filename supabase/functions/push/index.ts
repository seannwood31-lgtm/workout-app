// Sends one alert to the phones it is for. The database calls this from private.send_alert() (see the push migration).
// It is open to anyone on purpose: it only sends what is waiting in the queue, once, to the people it was meant for.
import * as webpush from 'npm:web-push@4.0.0';

const url = Deno.env.get('SUPABASE_URL')!;
const key: string = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const rpc = async (name: string, args: unknown) => {
  const r = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST', body: JSON.stringify(args),
    headers: { 'Content-Type': 'application/json', apikey: key, ...(key.startsWith('ey') ? { Authorization: `Bearer ${key}` } : {}) },
  });
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.status === 204 ? null : r.json();
};

type Keys = { public: string; secret: string };
type Phone = { endpoint: string; p256dh: string; auth: string };
type Alert = { title: string; body: string; page: string; to: Phone[] };
let keys: Keys | null = null;
const getKeys = async () => {
  keys ??= await rpc('push_keys', {}) as Keys | null;
  if (!keys) {
    const made = webpush.generateVAPIDKeys();
    keys = await rpc('push_keys', { new_public: made.publicKey, new_secret: made.privateKey }) as Keys;
  }
  return keys;
};

/** Apple asks for the signature to be reused rather than made again for every alert. */
const signed = new Map<string, { at: number; header: string }>();
const sign = (origin: string, k: Keys) => {
  const had = signed.get(origin);
  if (had && Date.now() - had.at < 3600_000) return had.header;
  const header = webpush.getVapidHeaders(origin, 'https://seannwood31-lgtm.github.io/workout-app/', k.public, k.secret, 'aes128gcm').Authorization;
  signed.set(origin, { at: Date.now(), header });
  return header;
};

const send = async (a: Phone, text: string, k: Keys) => {
  const { headers, body } = webpush.generateRequestDetails({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, text,
    { TTL: 86400, urgency: 'high', vapidDetails: null });
  const { origin } = new URL(a.endpoint);
  delete headers['Content-Length'];
  const r = await fetch(a.endpoint, {
    method: 'POST', body: new Uint8Array(body), redirect: 'manual', signal: AbortSignal.timeout(10_000),
    headers: { ...headers, TTL: String(headers.TTL), Authorization: sign(origin, k) },
  });
  const why = r.ok ? '' : (await r.text()).slice(0, 200);
  console.log('push', new URL(a.endpoint).host, r.status, why);
  return r.status;
};

Deno.serve(async (req: Request) => {
  try {
    const k = await getKeys();
    const { alert: id } = await req.json().catch(() => ({}));
    if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return Response.json({ ok: true });
    const alert = await rpc('take_push', { alert: id }) as Alert | null;
    if (!alert) return Response.json({ ok: true });
    const text = JSON.stringify({ id, title: alert.title, body: alert.body, page: alert.page });
    const sent = await Promise.allSettled(alert.to.map((a) => send(a, text, k)));
    sent.forEach((r) => { if (r.status === 'rejected') console.error('push failed', String(r.reason)); });
    // The phone removed the app or turned alerts off.
    const dead = alert.to.filter((_, i) => { const r = sent[i]; return r.status === 'fulfilled' && (r.value === 404 || r.value === 410); });
    if (dead.length) await rpc('drop_dead_push', { endpoints: dead.map((a) => a.endpoint) });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(String(e));
    return Response.json({ ok: false }, { status: 500 });
  }
});
