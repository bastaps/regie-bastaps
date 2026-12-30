// Dépôt d'une fiche Flash Culture (Algerian Mosaic) par l'exécuteur : 3 lignes (Facebook, YouTube, TikTok) « à approuver » à la date voulue.
// Jamais publié sans l'approbation de l'utilisateur (statut a_valider). Clé X-Exec-Key obligatoire.
import { json, requireExec } from '../../_lib/auth.js';
import { lireFile, ecrireFile } from '../../_lib/file.js';

const RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export async function onRequestPost({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  const p = b.paquet || {};
  if (!RE.test(String(b.date || '')) || !p.id || !p.titre || !p.media) return json({ error: 'date, paquet.id, paquet.titre et paquet.media obligatoires.' }, 400);
  const file = await lireFile(env);
  if (file.some(x => x.cid === p.id && x.date === b.date && x.marque === 'am')) return json({ success: true, deja: true });
  const paquet = { id: String(p.id).slice(0, 60), titre: String(p.titre).slice(0, 200), texte: String(p.texte || '').slice(0, 5000), media: String(p.media).slice(0, 500), lien: String(p.lien || '').slice(0, 300), tags: String(p.tags || '').slice(0, 500) };
  const meta = b.meta || {};
  const maintenant = new Date().toISOString();
  const lignes = ['fb', 'yt', 'tt'].map(reseau => ({
    id: 'F' + paquet.id.replace(/[^A-Za-z0-9]/g, '').slice(0, 14) + b.date.replace(/\D/g, '').slice(2, 10) + reseau, marque: 'am', reseau, date: b.date, titre: paquet.titre, texte: paquet.texte, media: paquet.media,
    cid: paquet.id, cat: '', genre: 'video', source: 'culture', mode: 'essai', statut: 'a_valider',
    resultat: { msg: 'Fiche déposée : à APPROUVER dans la Régie.', ts: maintenant, paquet }, cree: maintenant,
    rubrique: String(meta.rubrique || '').slice(0, 80), sensible: !!meta.sensible, src: String(meta.src || '').slice(0, 160), srcUrl: String(meta.srcUrl || '').slice(0, 300),
    poster: String(meta.poster || '').slice(0, 300), langue: String(meta.langue || 'fr').slice(0, 5), voix: String(meta.voix || '').slice(0, 60), reserve: false,
    approuver: true, rappel: reseau === 'tt', rappel_fait: false,
  }));
  file.push(...lignes);
  await ecrireFile(env, file);
  return json({ success: true, lignes: lignes.length });
}
