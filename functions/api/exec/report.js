// Compte rendu de l'exécuteur : statut + identifiant renvoyé par l'API (jamais de jeton).
import { json, requireExec } from '../../_lib/auth.js';
import { lireFile, ecrireFile } from '../../_lib/file.js';
export async function onRequestPost({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  const file = await lireFile(env);
  const it = file.find(x => x.id === b.id);
  if (!it) return json({ error: 'Introuvable.' }, 404);
  if (!['publie', 'essai_ok', 'echec', 'saute', 'retire'].includes(b.statut)) return json({ error: 'Statut invalide.' }, 400);
  it.statut = b.statut;
  it.resultat = { ...(it.resultat || {}), msg: String(b.msg || '').slice(0, 400), ts: new Date().toISOString(),
    ...(b.post ? { post: String(b.post).slice(0, 80) } : {}) };
  await ecrireFile(env, file);
  return json({ success: true });
}
