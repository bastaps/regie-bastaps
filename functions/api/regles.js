// Réglages d'automatisation explicites : « ce créneau récurrent est publié en réel automatiquement ».
// Rien de public sans cette activation par l'utilisateur (confirmation tapée). Facebook Algeria Tech uniquement ; Bab Djdid jamais.
import { json, requireSession } from '../_lib/auth.js';
import { lireFile, ecrireFile, lireRegles, cleRegle } from '../_lib/file.js';

const CLES = /^((article|flash|express):\d{2}:\d{2}|culture:(fb|yt))$/;      // créneaux Facebook Algeria Tech, ou publication automatique des fiches culture prêtes (Algerian Mosaic)
export async function onRequestGet({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  return json({ regles: await lireRegles(env) });
}
export async function onRequestPost({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  if (!CLES.test(b.cle || '')) return json({ error: 'Créneau inconnu.' }, 400);
  const actif = !!b.actif;
  if (actif && b.confirmation !== 'PUBLIER EN REEL') return json({ error: 'Confirmation absente.' }, 400);
  const regles = await lireRegles(env);
  if (actif) regles[b.cle] = true; else delete regles[b.cle];
  await env.REGIE.put('regles', JSON.stringify(regles));
  if (b.cle.startsWith('culture:')) return json({ success: true, regles, modifies: 0 });
  // applique aux éléments déjà programmés de ce créneau (futurs, non encore publiés)
  const file = await lireFile(env); let n = 0;
  const maintenant = new Date(Date.now() + 3600e3).toISOString().slice(0, 16);      // heure d'Alger
  for (const it of file) {
    if (it.marque === 'at' && it.reseau === 'fb' && it.source !== 'manuel' && cleRegle(it) === b.cle && ['brouillon', 'programme'].includes(it.statut) && it.date >= maintenant) {
      it.mode = actif ? 'reel' : 'essai'; n++;
    }
  }
  await ecrireFile(env, file);
  return json({ success: true, regles, modifies: n });
}
