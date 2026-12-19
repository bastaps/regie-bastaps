// « Publier maintenant » : l'utilisateur clique lui-même dans la Régie (cela vaut approbation de SA part).
// Le serveur vérifie les règles, marque l'élément « à publier tout de suite » puis lance le robot sans attendre les 15 minutes
// (si le secret GH_DISPATCH_TOKEN existe : jeton GitHub limité à « Actions : écriture » sur le dépôt moteur ; sinon : au prochain passage).
import { json, requireSession } from '../_lib/auth.js';
import { lireFile, ecrireFile, AUTO, bloque } from '../_lib/file.js';

const MOTEUR = 'bastaps/algeria-tech-moteur', WORKFLOW = 'regie-executer.yml';
const CIBLES = { 'at:fb': 'la Page Facebook Algeria Tech', 'at:yt': 'la chaîne YouTube Algeria Tech by Basta', 'am:fb': 'la Page Facebook Algerian Mosaic', 'am:yt': 'la chaîne YouTube @algerianmosaic', 'bd:yt': 'la chaîne YouTube @BabDjdid' };

export async function onRequestPost({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  if (b.confirmation !== 'PUBLIER MAINTENANT') return json({ error: 'Confirmation absente.' }, 400);
  const file = await lireFile(env);
  const it = file.find(x => x.id === b.id);
  if (!it) return json({ error: 'Introuvable.' }, 404);
  const cle = it.marque + ':' + it.reseau;
  if (!CIBLES[cle] || !(AUTO.has(cle) || cle === 'bd:yt')) return json({ error: 'Ce réseau ne se publie pas automatiquement (TikTok, Instagram : paquet à publier à la main).' }, 400);
  if (it.source === 'culture' && it.marque === 'at') return json({ error: 'Aucune vidéo culture sur les comptes Algeria Tech.' }, 400);
  if (it.statut === 'publie') return json({ error: 'Déjà publié.' }, 400);
  if (bloque(it)) return json({ error: 'Retenu : ' + bloque(it) }, 400);
  if (it.marque === 'bd' && b.verifie !== true) return json({ error: 'Bab Djdid : la case « J\'ai vérifié » est obligatoire.' }, 400);
  if (it.source === 'culture' && it.sensible && b.verifie !== true) return json({ error: 'Sujet sensible : la case « J\'ai vérifié la source » est obligatoire.' }, 400);
  const paquet = it.resultat && it.resultat.paquet;
  if (it.source === 'culture' && !paquet) return json({ error: 'La vidéo n\'est pas encore préparée par le robot : « Lancer maintenant » dans l\'onglet Culture, puis réessayez.' }, 400);
  if (cle === 'bd:yt' && it.source !== 'culture') return json({ error: 'Bab Djdid : seules les fiches Culture (histoire 1830-1962) se publient depuis la Régie.' }, 400);
  if (it.source !== 'culture') {                                                      // contenu figé : exactement ce qui est affiché
    const ok = cle.endsWith(':yt') ? !!(String(it.titre || '').trim() && String(it.texte || '').trim() && String(it.media || '').trim()) : !!(String(it.texte || '').trim() || String(it.titre || '').trim() || String(it.media || '').trim());
    if (!ok) return json({ error: 'Contenu incomplet : titre, légende et média sont obligatoires (YouTube) / légende ou média (Facebook).' }, 400);
    if (it.source !== 'manuel' && !(String(it.texte || '').trim() && String(it.media || '').trim() && it.cid)) return json({ error: 'Attendez le remplissage du contenu (ou saisissez légende et média).' }, 400);
  }

  const alger = (d) => new Date(d.getTime() + 3600e3).toISOString().slice(0, 16);
  it.date = alger(new Date(Date.now() - 60e3));                    // échu tout de suite
  it.mode = it.source === 'culture' ? 'essai' : 'reel';           // culture : le champ « mode » reste « essai » (jamais de règle automatique) ; la publication passe par « pret » + « maintenant »
  it.statut = it.source === 'culture' ? 'pret' : 'programme';
  it.maintenant = true;                                           // contourne la règle automatique et la limite « 1 YouTube par jour »
  if (it.source === 'culture') it.approuver = true;
  await ecrireFile(env, file);

  let immediat = false, info = 'Le robot publiera au prochain passage (≤ 15 minutes).';
  if (env.GH_DISPATCH_TOKEN) {
    try {
      const r = await fetch(`https://api.github.com/repos/${MOTEUR}/actions/workflows/${WORKFLOW}/dispatches`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + env.GH_DISPATCH_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'regie-bastaps', 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) });
      if (r.status === 204) { immediat = true; info = 'Robot lancé : publication dans environ une minute.'; } else info = 'Robot non lancé (GitHub a répondu ' + r.status + ') : publication au prochain passage (≤ 15 minutes).';
    } catch (e) { info = 'Robot non lancé (réseau) : publication au prochain passage (≤ 15 minutes).'; }
  }
  return json({ success: true, immediat, cible: CIBLES[cle], info });
}
