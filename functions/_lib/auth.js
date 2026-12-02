// Régie — sécurité côté serveur (Cloudflare Pages Functions). Aucun secret dans le dépôt.
// Secrets Cloudflare : ADMIN_USER, ADMIN_PASSWORD_HASH (pbkdf2$…), SESSION_SECRET (≥ 32 car.), EXEC_KEY (clé de l'exécuteur GitHub).
// Liaison KV : REGIE.
const enc = new TextEncoder();
export const COOKIE = 'regie_session';
const TTL = 8 * 3600, TTL_LONG = 30 * 24 * 3600;

export const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const fromB64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hmacKey = (secret, usage) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, usage);

export async function makeSessionCookie(env, user, remember) {
  const ttl = remember ? TTL_LONG : TTL;
  const payload = b64u(enc.encode(JSON.stringify({ u: user, exp: Math.floor(Date.now() / 1000) + ttl })));
  const sig = b64u(await crypto.subtle.sign('HMAC', await hmacKey(env.SESSION_SECRET, ['sign']), enc.encode(payload)));
  return `${COOKIE}=${payload}.${sig}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${ttl}`;
}
export const clearCookie = () => `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;

export async function readSession(request, env) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) return null;
  const m = (request.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]+)'));
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await hmacKey(env.SESSION_SECRET, ['verify']), fromB64u(sig), enc.encode(payload)))) return null;
    const d = JSON.parse(new TextDecoder().decode(fromB64u(payload)));
    return d.exp && d.exp > Date.now() / 1000 ? d : null;
  } catch (_) { return null; }
}

// Session valide ; pour toute écriture, requête de même origine (anti-CSRF).
export async function requireSession(request, env) {
  const s = await readSession(request, env);
  if (!s) return { error: json({ error: 'Non autorisé.' }, 401) };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const o = request.headers.get('Origin');
    if (!o || o !== new URL(request.url).origin) return { error: json({ error: 'Origine refusée.' }, 403) };
  }
  if (!env.REGIE) return { error: json({ error: 'KV REGIE non relié.' }, 500) };
  return { session: s };
}

function safeEqual(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
export async function verifyPassword(password, stored) {
  const [alg, iter, salt, hash] = (stored || '').split('$');
  if (alg !== 'pbkdf2' || !iter || !salt || !hash) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(salt), iterations: parseInt(iter, 10) }, key, 256);
  return safeEqual(new Uint8Array(bits), fromB64(hash));
}
export async function timingSafeText(a, b) {
  const ha = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(a)));
  const hb = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(b)));
  return safeEqual(ha, hb);
}

// Anti force brute : 5 échecs / 15 min / IP (KV).
export async function failures(env, ip) { return env.REGIE ? parseInt(await env.REGIE.get('rl:' + ip) || '0', 10) : 0; }
export async function addFailure(env, ip) { if (env.REGIE) await env.REGIE.put('rl:' + ip, String((await failures(env, ip)) + 1), { expirationTtl: 900 }); }
export async function clearFailures(env, ip) { if (env.REGIE) await env.REGIE.delete('rl:' + ip); }

// Authentification de l'exécuteur GitHub Actions (clé secrète partagée, jamais affichée).
export async function requireExec(request, env) {
  const k = request.headers.get('X-Exec-Key') || '';
  if (!env.EXEC_KEY || env.EXEC_KEY.length < 24 || !(await timingSafeText(k, env.EXEC_KEY))) return { error: json({ error: 'Non autorisé.' }, 401) };
  if (!env.REGIE) return { error: json({ error: 'KV REGIE non relié.' }, 500) };
  return {};
}
