// Contenu réel le plus récent du site pour une source (remplit la fiche). Session obligatoire. Lecture seule.
import { json, requireSession } from '../_lib/auth.js';
import { lireFile } from '../_lib/file.js';
import { contenu } from '../_lib/contenu.js';

export async function onRequestGet({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  const u = new URL(request.url);
  const source = u.searchParams.get('source'), creneau = parseInt(u.searchParams.get('creneau') || '8', 10);
  const ignorer = u.searchParams.get('ignorer') || '';                    // id de la fiche ouverte (son propre contenu n'est pas « déjà pris »)
  if (!['article', 'flash', 'express', 'culture'].includes(source)) return json({ error: 'Source inconnue.' }, 400);
  // déjà publiés (statut « publie ») ou déjà choisis par une autre fiche de la file : on ne les repropose pas
  const file = await lireFile(env);
  const deja = file.filter(i => i.cid && i.source === source && i.id !== ignorer && ['publie', 'programme', 'brouillon', 'pret', 'fait', 'a_valider'].includes(i.statut)).map(i => i.cid);
  try {
    const c = await contenu(source, [8, 14, 18].includes(creneau) ? creneau : 8, deja);
    if (!c) return json({ error: 'Rien de récent à publier pour cette source (aucun contenu des 48 dernières heures non utilisé).' }, 404);
    return json(c);
  } catch (e) {
    return json({ error: 'Lecture du site impossible : ' + String(e.message || e).slice(0, 120) }, 502);
  }
}
