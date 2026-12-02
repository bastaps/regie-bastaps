import { json, makeSessionCookie, verifyPassword, timingSafeText, failures, addFailure, clearFailures } from '../_lib/auth.js';
export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_USER || !env.ADMIN_PASSWORD_HASH || !env.SESSION_SECRET) return json({ error: 'Connexion non configurée.' }, 503);
  const o = request.headers.get('Origin');
  if (!o || o !== new URL(request.url).origin) return json({ error: 'Origine refusée.' }, 403);
  const ip = request.headers.get('CF-Connecting-IP') || 'inconnu';
  if ((await failures(env, ip)) >= 5) return json({ error: 'Trop de tentatives. Réessayez dans 15 minutes.' }, 429);
  let b = {}; try { b = await request.json(); } catch (_) {}
  const okU = await timingSafeText(String(b.user || '').slice(0, 100), env.ADMIN_USER);
  const okP = await verifyPassword(String(b.password || '').slice(0, 200), env.ADMIN_PASSWORD_HASH);
  if (!(okU && okP)) { await addFailure(env, ip); await new Promise(r => setTimeout(r, 700)); return json({ error: 'Identifiant ou mot de passe incorrect.' }, 401); }
  await clearFailures(env, ip);
  const res = json({ success: true });
  res.headers.append('Set-Cookie', await makeSessionCookie(env, env.ADMIN_USER, !!b.remember));
  return res;
}
