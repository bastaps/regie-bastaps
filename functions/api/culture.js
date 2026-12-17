// Flash Culture : liste des fiches (du jour + réserve) pour l'onglet « Culture ». Session obligatoire. Lecture seule.
import { json, requireSession } from '../_lib/auth.js';
import { lireFile } from '../_lib/file.js';
import { listeCulture } from '../_lib/contenu.js';

export async function onRequestGet({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  try {
    const fiches = await listeCulture();
    const file = await lireFile(env);
    const prises = new Map();                                            // cid -> état de la fiche Régie correspondante (déjà lancée ?)
    for (const i of file) if (i.source === 'culture' && i.cid) prises.set(i.cid, { id: i.id, statut: i.statut, date: i.date });
    return json({ fiches: fiches.map(f => ({ ...f, lancee: prises.get(f.id) || null })) });
  } catch (e) {
    return json({ fiches: [], erreur: 'Lecture de culture-latest.json impossible : ' + String(e.message || e).slice(0, 100) });
  }
}
