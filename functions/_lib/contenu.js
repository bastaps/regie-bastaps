// Contenu RÉEL du site pour une source (article / flash / express) : même choix, même légende que
// scripts/facebook/publier_facebook.py (dépôt bastaps/algeria-tech). Aucune génération : on lit ce que le site a déjà produit.
const SITE = 'https://algeriatechnews.com';
import { RE_MAROC } from './file.js';
const UA = { 'User-Agent': 'Mozilla/5.0' };                      // Cloudflare renvoie 403 à la signature par défaut des scripts
const FENETRE_H = 48;
const EXCLUS = /appels? d.offres|avis d.appel|arm[ée]e|\bANP\b|[ée]lections?|[ée]lectoral|pr[ée]sidentielle|l[ée]gislatives|parti politique|ministre de la d[ée]fense/i;
const HASHTAGS = { 'Algérie': '#Algérie', 'Télécoms': '#Télécoms', 'Mobile': '#Mobile', 'IA': '#IA', 'Entreprises': '#Tech', 'Innovation': '#Innovation', 'Monde': '#Tech', 'Startups': '#Startups', 'Fintech': '#Fintech' };
const EMOJI = { 'Algérie': '🇩🇿', 'Télécoms': '📡', 'Mobile': '📱', 'IA': '🤖', 'Entreprises': '🏢', 'Innovation': '💡', 'Monde': '🌍', 'Startups': '🚀', 'Fintech': '💳' };
// Contenus déjà publiés avant la Régie (l'ancien historique du dépôt du site a été effacé par un autre processus le 03/12).
// Fiches Flash Culture à ignorer (tests) : jamais proposées, jamais préparées.
export const CULTURE_IGNOREES = ['20261217-wiki-monde-1776-12-18'];
export const DEJA_PUBLIES = { article: ['1796197167057'], flash: [], express: [] };

const getJson = async (path) => { const r = await fetch(SITE + path, { headers: UA }); if (!r.ok) throw new Error(path + ' : HTTP ' + r.status); return r.json(); };
async function enLigne(u) { try { const r = await fetch(u, { method: 'HEAD', headers: UA }); return r.status === 200; } catch (_) { return false; } }
const cats = (a) => String(a.categorie || '').split(/[|,]/).map(s => s.trim()).filter(Boolean);
const quand = (a) => { const t = new Date(`${a.date}T${a.heure || '00:00'}:00+01:00`); return isNaN(t) ? null : t; };
const abs = (u) => (/^https?:/.test(u) ? u : SITE + '/' + String(u).replace(/^\/+/, ''));

function deuxLignes(extrait, limite = 230) {
  extrait = String(extrait || '').replace(/\s+/g, ' ').trim().replace(/^[0-9A-ZÉÈÀ' ,-]{3,40}\s*[,—–-]\s*/, '');
  if (extrait.length <= limite) return extrait;
  const coupe = extrait.slice(0, limite);
  const fin = Math.max(coupe.lastIndexOf('. '), coupe.lastIndexOf('! '), coupe.lastIndexOf('? '));
  return fin > 80 ? coupe.slice(0, fin + 1) : coupe.slice(0, coupe.lastIndexOf(' ')) + '…';
}
const utm = (contenu) => new URLSearchParams({ utm_source: 'facebook', utm_medium: 'social', utm_campaign: 'page_algeria_tech', utm_content: contenu }).toString();

function note(a, creneau, maintenant) {
  const c = cats(a), t = quand(a);
  if (!t || maintenant - t > FENETRE_H * 3600e3 || t > maintenant + 3600e3) return null;
  if (EXCLUS.test((a.titre || '') + ' ' + (a.tags || []).join(' ')) || !a.extrait || !(a.video || a.image)) return null;
  let s = -((maintenant - t) / 3600e3) / 12;
  s += 2 * !!a.video;
  s += a.position === '1' ? 10 : a.position === '2' ? 9 : 0;                 // « En Une » du site (position 1 ou 2, valable 48 h) : prioritaire
  if (creneau <= 10) s += 4 * c.includes('Algérie') + 2 * c.includes('Télécoms') + 2 * c.includes('Mobile');
  else {
    s += 3 * c.includes('IA') + 2 * c.includes('Entreprises') + 2 * c.includes('Innovation') + 2 * c.includes('Monde');
    s += 1 * (c.includes('Startups') || c.includes('Fintech')) + 2 * c.includes('Algérie');
  }
  return s;
}
async function media(a) {                                           // vidéo en priorité, sinon image ; jamais de logo
  const v = String(a.video || '').trim();
  if (v) { const u = abs(v); if (await enLigne(u)) return ['video', u]; }
  const i = String(a.image || '').trim();
  if (i) { const u = abs(i); if (await enLigne(u)) return ['photo', u]; }
  return null;
}

// source : article | flash | express ; creneau : 8 | 14 | 18 ; deja : identifiants à ne pas reproposer
export async function contenu(source, creneau, deja, ident) {   // ident : contenu précis demandé (flash / express) au lieu du plus récent
  const exclus = new Set([...(deja || []), ...(DEJA_PUBLIES[source] || [])].map(String));
  const maintenant = Date.now();
  if (source === 'article') {
    const arts = await getJson('/articles-list.json');
    const notes = arts.filter(a => !exclus.has(String(a.id))).map(a => [note(a, creneau, maintenant), a]).filter(x => x[0] !== null).sort((x, y) => y[0] - x[0]);
    for (const [, a] of notes.slice(0, 8)) {
      const m = await media(a);
      if (!m) continue;
      const c = cats(a), emoji = c.length ? (EMOJI[c[0]] || '📰') : '📰';
      const tags = [...new Set(['#AlgeriaTech', ...c.filter(x => HASHTAGS[x]).map(x => HASHTAGS[x]).slice(0, 2)])].join(' ');
      const lien = `${SITE}/article/${a.id}/?${utm(String(creneau).padStart(2, '0') + 'h')}`;
      return { cid: String(a.id), type: 'article', genre: m[0], media: m[1], cat: c[0] || '', titre: String(a.titre).trim(),
               texte: `${emoji} ${String(a.titre).trim()}\n\n${deuxLignes(a.extrait)}\n\n👉 Lire la suite : ${lien}\n\n${tags}`, lien };
    }
    return null;
  }
  if (source === 'culture') {
    const lc = (await getJson('/data/culture-latest.json')).slice().sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
    const ok = (x) => x.mp4Url && !CULTURE_IGNOREES.includes(String(x.id)) && !RE_MAROC.test((x.titre || '') + ' ' + (x.texte || ''));      // jamais de vidéo qui évoque le Maroc
    const c = ident ? lc.find(x => String(x.id) === String(ident) && ok(x)) : lc.find(x => !exclus.has(String(x.id)) && ok(x) && !x.reserve);     // la réserve ne sort jamais toute seule
    if (!c || (!ident && !((maintenant - new Date(c.publishedAt).getTime()) <= FENETRE_H * 3600e3)) || !(await enLigne(c.mp4Url))) return null;
    const ia = "🤖 Contenu généré avec l'aide de l'IA";
    return { cid: String(c.id), type: 'culture', genre: 'video', media: c.mp4Url, cat: '', titre: String(c.titre || '').trim(),
             texte: /\bIA\b/.test(c.texte || '') ? String(c.texte) : String(c.texte || c.titre || '') + '\n\n' + ia, lien: c.url || '',
             rubrique: c.rubrique || '', sensible: !!c.sensible, src: c.source || '', srcUrl: c.url || '', poster: c.poster || '', langue: c.langue || '', voix: c.voix || '', reserve: !!c.reserve };
  }
  const liste = (await getJson(source === 'flash' ? '/data/flash-latest.json' : '/data/express-latest.json')).slice().sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
  const sansMaroc = (x) => !RE_MAROC.test((x.titre || '') + ' ' + (x.texte || ''));        // règle de l'utilisateur : aucune vidéo ne mentionne le Maroc
  const e = ident ? liste.find(x => String(x.id) === String(ident) && x.mp4Url && !exclus.has(String(x.id)) && sansMaroc(x)) : liste.find(x => !exclus.has(String(x.id)) && x.mp4Url && sansMaroc(x));
  if (!e) return null;
  const age = maintenant - new Date(e.publishedAt).getTime();
  if (!(age <= FENETRE_H * 3600e3)) return null;                      // plus de 48 h : plus « récent »
  if (!(await enLigne(e.mp4Url))) return null;
  const nom = source === 'flash' ? 'Flash Info' : "L'info en 30 s";
  const src = e.source ? ` (source : ${e.source})` : '';
  const court = String(e.titre).trim().replace(/^Flash Info\s*[·—-]\s*/, '');
  const lien = `${SITE}/?${utm(source)}`;
  return { cid: String(e.id), type: source, genre: 'video', media: e.mp4Url, cat: '', titre: court,
           texte: `🎬 ${nom} — ${court}${src}\n\n👉 Toute l'actualité tech sur ${lien}\n\n#AlgeriaTech #FlashInfo #Tech`, lien };
}

// Liste complète des fiches Flash Culture (onglet « Culture ») : du jour et réserve, sans les fiches ignorées.
export async function listeCulture() {
  const l = await getJson('/data/culture-latest.json');
  return l.filter(x => x.mp4Url && !CULTURE_IGNOREES.includes(String(x.id)) && !RE_MAROC.test((x.titre || '') + ' ' + (x.texte || '')))
    .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')))
    .slice(0, 60).map(x => ({ id: String(x.id), titre: String(x.titre || ''), texte: String(x.texte || ''), mp4Url: x.mp4Url, poster: x.poster || '', publishedAt: x.publishedAt || '', duree: x.duree || '',
      source: x.source || '', url: x.url || '', rubrique: x.rubrique || '', langue: x.langue || '', voix: x.voix || '', reserve: !!x.reserve, sensible: !!x.sensible,
      creneau: x.creneau || '', cible: x.cible || '', statutFiche: x.statut || '', approuver: !!x.sensible || x.statut !== 'pret' }));
}
