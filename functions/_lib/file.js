// File de publication stockée dans le KV (clé « file ») + règles de sécurité imposées par le serveur.
// Marque : at = Algeria Tech, am = Algerian Mosaic, bd = Bab Djdid.  Réseau : fb, yt, tt, ig.
export const MARQUES = ['at', 'am', 'bd'];
export const RESEAUX = ['fb', 'yt', 'tt', 'ig'];
export const STATUTS = ['brouillon', 'programme', 'publie', 'essai_ok', 'echec', 'saute', 'a_valider', 'manuel', 'pret', 'fait', 'retrait', 'retire'];
// Seule combinaison exécutée par le robot dans cette version : Facebook d'Algeria Tech.
// (am/fb s'ajoutera quand le jeton de la Page Algerian Mosaic existera ; bd n'est JAMAIS automatique.)
export const AUTO = new Set(['at:fb', 'at:yt', 'am:fb', 'am:yt']);   // am:fb : Page Facebook Algerian Mosaic (essai non public d'abord) ;   // at:yt : envoi PRIVÉ en essai, PUBLIC seulement après « réel » (chaîne Algeria Tech by Basta)
export const SOURCES = ['article', 'flash', 'express', 'culture', 'manuel'];   // culture : Flash Culture (toujours « à valider » : jamais publié sans l'utilisateur)

// RÈGLE DE L'UTILISATEUR (19/12/2026) : plus aucune mention du Maroc dans les VIDÉOS (patrimoine, histoire, culture, flash, 30 s, tout). Un élément vidéo dont le titre,
// la légende ou le paquet mentionne le Maroc / « marocain » est RETENU : jamais approuvé, jamais publié (ni automatiquement, ni par « Publier maintenant »).
// `retenue` = blocage posé à la main (ex. la voix de la vidéo dit une erreur que le texte ne montre pas) : levé seulement en le retirant de la file.
export const RE_MAROC = /maroc|moroc|المغرب|مغربي/i;
export function estVideo(it) {
  const pq = it.resultat && it.resultat.paquet;
  return it.source === 'culture' || it.genre === 'video' || /\.(mp4|mov|webm)(\?|$)/i.test(String(it.media || '') + ' ' + String(pq && pq.media || ''));
}
export function bloque(it) {
  if (it.retenue) return String(it.retenue);
  if (!estVideo(it)) return '';
  const pq = it.resultat && it.resultat.paquet;
  return RE_MAROC.test([it.titre, it.texte, pq && pq.titre, pq && pq.texte].join(' ')) ? "Le texte mentionne le Maroc : règle de l'utilisateur, aucune vidéo ne l'évoque. Corrigez la légende ou retirez la fiche." : '';
}

export async function lireFile(env) {
  try { const v = JSON.parse(await env.REGIE.get('file') || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; }
}
export const ecrireFile = (env, f) => env.REGIE.put('file', JSON.stringify(f));

const txt = (v, n) => String(v == null ? '' : v).slice(0, n);

// Normalise un élément reçu de la page. Le statut et le mode sont recadrés ici : le navigateur ne décide de rien.
export const cleRegle = (it) => it.source + ':' + String(it.date).slice(11, 16);   // ex. « flash:08:30 »
export async function lireRegles(env) { try { return JSON.parse(await env.REGIE.get('regles') || '{}') || {}; } catch (_) { return {}; } }

export function nettoyer(d, ancien, regles) {
  const marque = MARQUES.includes(d.marque) ? d.marque : 'at';
  const reseau = RESEAUX.includes(d.reseau) ? d.reseau : 'fb';
  const auto = AUTO.has(marque + ':' + reseau);
  const it = {
    id: ancien ? ancien.id : crypto.randomUUID().slice(0, 8),
    marque, reseau,
    // date saisie = heure d'Alger (UTC+1)
    date: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.date || '') ? d.date : new Date(Date.now() + 3600e3).toISOString().slice(0, 16),
    titre: txt(d.titre, 200), texte: txt(d.texte, 5000), media: txt(d.media, 500),
    cid: txt(d.cid, 40), cat: txt(d.cat, 40), genre: d.genre === 'video' || d.genre === 'photo' ? d.genre : '',   // identité du contenu réel affiché (anti-doublon)
    source: SOURCES.includes(d.source) ? d.source : 'manuel',
    // Essai non public par défaut. « reel » ne s'obtient QUE par la confirmation explicite (api/file.js).
    mode: ancien && ancien.mode === 'reel' ? 'reel' : 'essai',    // « reel » : confirmation explicite, ou règle automatique activée par l'utilisateur (voir ci-dessous)
    statut: STATUTS.includes(d.statut) ? d.statut : 'brouillon',
    resultat: ancien ? ancien.resultat || null : null,
    retenue: ancien && ancien.retenue ? String(ancien.retenue).slice(0, 300) : '',      // posée par le robot / la session, jamais par le navigateur
    cree: ancien ? ancien.cree : new Date().toISOString(),
  };
  // Sources automatiques (article, flash, express) : Algeria Tech uniquement, tous réseaux (le contenu est préparé par le robot).
  // Culture / patrimoine / histoire / musique : Algerian Mosaic (TikTok @bastaps, Facebook, YouTube) et Bab Djdid UNIQUEMENT. Jamais Algeria Tech (Facebook/YouTube = flash, « 30 s », articles).
  if (it.source === 'culture' && !['am', 'bd'].includes(marque) || (it.source !== 'manuel' && it.source !== 'culture' && marque !== 'at')) it.source = 'manuel';
  if (marque === 'bd') { if (['programme', 'publie', 'essai_ok'].includes(it.statut)) it.statut = 'a_valider'; it.mode = 'essai'; }
  else if (!auto && it.statut === 'programme') it.statut = 'manuel';          // paquet prêt : le robot n'y touche pas
  // Les statuts d'exécution ne se posent pas à la main
  if (['publie', 'essai_ok', 'echec', 'saute', 'retire', 'pret'].includes(it.statut) && !(ancien && ancien.statut === it.statut)) it.statut = auto ? 'programme' : 'manuel';
  // Un élément déjà publié ou en essai réussi reste tel quel (le robot ne le rejoue pas) ; pour rejouer : repasser en « programmé ».
  if (ancien && ancien.statut !== it.statut && it.statut === 'programme') it.resultat = null;
  // ---- Flash Culture : TOUJOURS « à valider ». Jamais publié automatiquement, jamais en mode réel ; les métadonnées (rubrique, sensible,
  // source) ne viennent que du robot (api/exec/report.js), pas du navigateur. La validation est un acte de l'utilisateur (case « source vérifiée »
  // obligatoire si le contenu est sensible).
  if (it.source === 'culture') {
    const a = ancien || {}, demande = STATUTS.includes(d.statut) ? d.statut : 'a_valider';
    it.mode = 'essai';
    it.resultat = a.resultat || null;           // le paquet préparé ne se perd jamais (réseau automatique : la règle ci-dessus remet « programmé » et effaçait le résultat)
    it.rubrique = a.rubrique || ''; it.sensible = !!a.sensible; it.src = a.src || ''; it.srcUrl = a.srcUrl || ''; it.poster = a.poster || ''; it.langue = a.langue || ''; it.voix = a.voix || ''; it.reserve = !!a.reserve; it.approuver = !!a.approuver || marque === 'bd'; it.rappel = !!a.rappel; it.rappel_fait = !!a.rappel_fait;
    if (a.statut === 'publie') { it.statut = 'publie'; return it; }                 // déjà publié par le robot : reste tel quel
    const valide = d.valide === true && (!it.sensible || d.verifie === true) && !!(a.resultat && a.resultat.paquet);
    it.statut = 'a_valider';
    if (demande === 'pret' && (a.statut === 'pret' || a.statut === 'fait' || valide)) it.statut = 'pret';
    if (demande === 'fait' && (a.statut === 'pret' || a.statut === 'fait')) it.statut = 'fait';
    if (demande === 'brouillon' || demande === 'a_valider') it.statut = (a.statut === 'pret' || a.statut === 'fait') && demande !== 'a_valider' ? a.statut : 'a_valider';
    if (it.statut === 'pret' && bloque(it)) it.statut = 'a_valider';          // jamais approuvée tant que la règle « pas de Maroc » ou une retenue la bloque
    return it;
  }
  // Règle automatique activée par l'utilisateur pour ce créneau récurrent (Facebook Algeria Tech uniquement, jamais Bab Djdid)
  if (!ancien && regles && marque === 'at' && reseau === 'fb' && it.source !== 'manuel' && regles[cleRegle(it)]) it.mode = 'reel';
  return it;
}
