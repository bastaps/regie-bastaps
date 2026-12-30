// Jeton TikTok (bac à sable) : conservé dans le KV, lu et mis à jour uniquement par l'exécuteur GitHub (clé X-Exec-Key). Jamais renvoyé au navigateur.
import { json, requireExec } from '../../_lib/auth.js';
export async function onRequestGet({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  const t = await env.REGIE.get('tiktok', 'json');
  return json({ jeton: t || null });
}
export async function onRequestPost({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  if (!b.refresh_token || String(b.refresh_token).length < 20) return json({ error: 'Jeton absent.' }, 400);
  await env.REGIE.put('tiktok', JSON.stringify({ refresh_token: String(b.refresh_token), open_id: String(b.open_id || ''), maj: new Date().toISOString() }));
  return json({ success: true });
}
