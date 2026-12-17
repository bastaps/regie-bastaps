// File de publication : lecture, ajout/modification, suppression, bascule « réel » confirmée.
import { json, requireSession } from '../_lib/auth.js';
import { lireFile, ecrireFile, nettoyer, lireRegles, AUTO } from '../_lib/file.js';

export async function onRequestGet({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  return json({ items: await lireFile(env), maintenant: new Date().toISOString() });
}

// POST { items:[…] } : ajoute ou met à jour (par id).
// POST { reel:{ids:[…], confirmation:"PUBLIER EN REEL"} } : lève le mode essai (action volontaire de l'utilisateur).
export async function onRequestPost({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  const file = await lireFile(env);
  if (b.reel) {
    if (b.reel.confirmation !== 'PUBLIER EN REEL') return json({ error: 'Confirmation absente.' }, 400);
    let n = 0;
    for (const it of file) {
      if ((b.reel.ids || []).includes(it.id) && AUTO.has(it.marque + ':' + it.reseau) && it.marque !== 'bd' && it.source !== 'culture' && it.statut !== 'publie') { it.mode = 'reel'; if (it.statut === 'brouillon') it.statut = 'programme'; n++; }   // « un clic pour publier » : devient programmé
    }
    await ecrireFile(env, file);
    return json({ success: true, modifies: n });
  }
  const regles = await lireRegles(env);
  const liste = Array.isArray(b.items) ? b.items.slice(0, 400) : [];
  if (liste.some(d => d && d.source === 'culture' && d.marque === 'at')) return json({ error: 'Aucune vidéo culture sur les comptes Algeria Tech : la culture va sur Algerian Mosaic (TikTok @bastaps, Facebook, YouTube) ou Bab Djdid.' }, 400);
  const sorties = [];
  for (const d of liste) {
    const i = d.id ? file.findIndex(x => x.id === d.id) : -1;
    const it = nettoyer(d, i >= 0 ? file[i] : null, regles);
    if (i >= 0) file[i] = it; else file.push(it);
    sorties.push(it);
  }
  file.sort((a, c) => a.date.localeCompare(c.date));
  await ecrireFile(env, file.slice(-1500));
  return json({ success: true, items: sorties });
}

export async function onRequestDelete({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  const id = new URL(request.url).searchParams.get('id');
  const file = await lireFile(env);
  const it = file.find(x => x.id === id);
  if (!it) return json({ error: 'Introuvable.' }, 404);
  // Déjà envoyé à Facebook : l'élément passe en « retrait » (le robot supprime la publication sur la Page) au lieu d'être effacé.
  if (it.resultat && it.resultat.post && ['publie', 'essai_ok'].includes(it.statut)) {
    it.statut = 'retrait'; await ecrireFile(env, file); return json({ success: true, retrait: true });
  }
  await ecrireFile(env, file.filter(x => x.id !== id));
  return json({ success: true });
}
