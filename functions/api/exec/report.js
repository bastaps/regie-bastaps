// Compte rendu de l'exécuteur : statut + identifiant renvoyé par l'API (jamais de jeton).
import { json, requireExec } from '../../_lib/auth.js';
import { lireFile, ecrireFile } from '../../_lib/file.js';
export async function onRequestPost({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  const file = await lireFile(env);
  const it = file.find(x => x.id === b.id);
  if (!it) return json({ error: 'Introuvable.' }, 404);
  if (!['publie', 'essai_ok', 'echec', 'saute', 'retire', 'pret', 'a_valider'].includes(b.statut)) return json({ error: 'Statut invalide.' }, 400);
  it.statut = b.statut;
  delete it.maintenant;                                              // ordre « Publier maintenant » consommé
  if (b.cid) it.cid = String(b.cid).slice(0, 40);
  if (b.rappel_fait) it.rappel_fait = true;
  if (b.meta && it.source === 'culture') { const m = b.meta; it.rubrique = String(m.rubrique || '').slice(0, 80); it.sensible = !!m.sensible; it.src = String(m.src || '').slice(0, 160); it.srcUrl = /^https?:\/\//.test(m.srcUrl || '') ? String(m.srcUrl).slice(0, 300) : ''; it.poster = /^https?:\/\//.test(m.poster || '') ? String(m.poster).slice(0, 300) : ''; it.langue = String(m.langue || '').slice(0, 10); it.voix = String(m.voix || '').slice(0, 60); it.reserve = !!m.reserve; it.approuver = !!m.approuver; }
  it.resultat = { ...(it.resultat || {}), msg: String(b.msg || '').slice(0, 400), ts: new Date().toISOString(),
    ...(b.post ? { post: String(b.post).slice(0, 80) } : {}),
    ...(b.paquet ? { paquet: { id: String(b.paquet.id || '').slice(0, 40), titre: String(b.paquet.titre || '').slice(0, 200), texte: String(b.paquet.texte || '').slice(0, 5000),
        media: String(b.paquet.media || '').slice(0, 500), lien: String(b.paquet.lien || '').slice(0, 300), tags: String(b.paquet.tags || '').slice(0, 500) } } : {}) };
  await ecrireFile(env, file);
  return json({ success: true });
}
