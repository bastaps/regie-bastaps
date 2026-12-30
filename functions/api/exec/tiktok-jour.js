// TikTok, brouillon du jour : liste les vidéos Algerian Mosaic APPROUVÉES (statut « prêt ») dont la date est aujourd'hui (heure d'Alger) et pas encore envoyées en brouillon.
// L'exécuteur GitHub les envoie dans la boîte TikTok de l'utilisateur ; la publication reste un acte manuel de l'utilisateur dans l'application TikTok.
import { json, requireExec } from '../../_lib/auth.js';
import { lireFile, ecrireFile, bloque } from '../../_lib/file.js';

export async function onRequestGet({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  const file = await lireFile(env);
  const jour = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);          // jour d'Alger (UTC+1)
  const items = file.filter(it => it.marque === 'am' && it.reseau === 'tt' && it.source === 'culture' && ['pret', 'a_valider'].includes(it.statut) && String(it.date).slice(0, 10) === jour
    && it.approuver === true && !it.tiktok_brouillon && !bloque(it) && it.media).map(it => ({ id: it.id, titre: it.titre, media: it.media }));
  return json({ jour, items });
}

export async function onRequestPost({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  const file = await lireFile(env);
  const it = file.find(x => x.id === b.id);
  if (!it) return json({ error: 'Introuvable.' }, 404);
  it.tiktok_brouillon = new Date().toISOString();
  it.resultat = { ...(it.resultat || {}), msg: String(b.msg || 'Brouillon envoyé dans TikTok.').slice(0, 300) };
  await ecrireFile(env, file);
  return json({ success: true });
}
