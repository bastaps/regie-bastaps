(function () {
'use strict';
var MARQUES = { at: 'Algeria Tech', am: 'Algerian Mosaic', bd: 'Bab Djdid' };
var RESEAUX = { fb: 'Facebook', yt: 'YouTube', tt: 'TikTok', ig: 'Instagram' };
var STATUTS = { brouillon: 'Brouillon', programme: 'Programmé', publie: 'Publié', essai_ok: 'Essai réussi (non public)', echec: 'Échec', saute: 'Rien de neuf', a_valider: 'À approuver', manuel: 'Paquet à préparer', pret: 'Paquet rempli (à publier à la main)', fait: 'Fait à la main', retrait: 'Retrait demandé', retire: 'Retiré' };
var SOURCES = { culture: 'Flash Culture (toujours à valider)', manuel: 'Texte et média saisis ici', article: 'Meilleur article récent du site', flash: 'Dernier Flash Info', express: "Dernière « L'info en 30 s »" };
var AUTO = { 'at:fb': true, 'at:yt': true, 'am:fb': true, 'am:yt': true };
var ETATS = { a_creer: 'À créer', cree: 'Créé', configure: 'Configuré', actif: 'Actif' };
var STUDIO = { yt: 'https://studio.youtube.com', tt: 'https://www.tiktok.com/tiktokstudio/upload', ig: 'https://business.facebook.com/latest/home', fb: 'https://business.facebook.com/latest/home' };
var LIENS_DEFAUT = {
  at: { fb: { url: 'https://www.facebook.com/algeriatechbasta', etat: 'actif' }, yt: { url: 'https://www.youtube.com/@algeriatechbasta', etat: 'cree' }, tt: { url: '', etat: 'cree' }, ig: { url: '', etat: 'a_creer' } },
  am: { fb: { url: 'https://www.facebook.com/algerianmosaic', etat: 'cree' }, yt: { url: 'https://www.youtube.com/@algerianmosaic', etat: 'actif' }, tt: { url: 'https://www.tiktok.com/@bastaps', etat: 'cree' }, ig: { url: '', etat: 'a_creer' } },
  bd: { fb: { url: '', etat: 'a_creer' }, yt: { url: 'https://www.youtube.com/@BabDjdid', etat: 'actif' }, tt: { url: '', etat: 'a_creer' }, ig: { url: '', etat: 'a_creer' } }
};
var OUTILS = [
  ['Site algeriatechnews.com', 'https://algeriatechnews.com'],
  ['GitHub — site', 'https://github.com/bastaps/algeria-tech'],
  ['GitHub — moteur', 'https://github.com/bastaps/algeria-tech-moteur'],
  ['Actions du moteur', 'https://github.com/bastaps/algeria-tech-moteur/actions'],
  ['GitHub — Régie', 'https://github.com/bastaps/regie-bastaps'],
  ['Cloudflare', 'https://dash.cloudflare.com'],
  ['Meta Business Suite', 'https://business.facebook.com/latest/home'],
  ['YouTube Studio', 'https://studio.youtube.com'],
  ['TikTok Studio', 'https://www.tiktok.com/tiktokstudio'],
  ['Search Console', 'https://search.google.com/search-console']
];
var S = { items: [], liens: null, regles: {}, mois: new Date(), tab: 'today', fM: '', fR: '', fS: '' };
var $ = function (id) { return document.getElementById(id); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var pad = function (n) { return (n < 10 ? '0' : '') + n; };
var iso = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
function alger() { return new Date(Date.now() + 3600e3); }            // « maintenant » à l'heure d'Alger (UTC+1), lu en UTC
function aujISO() { return alger().toISOString().slice(0, 10); }

function msg(t, cls) { var m = $('msg'); m.textContent = t; m.className = 'msg ' + (cls || ''); m.hidden = !t; if (t) clearTimeout(msg.t), msg.t = setTimeout(function () { m.hidden = true; }, 6000); }
function api(m, url, body) {
  return fetch(url, { method: m, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { if (r.status === 401) { location.href = '/login'; throw new Error('401'); } return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || r.status); return d; }); });
}
function charger() {
  return Promise.all([api('GET', '/api/file'), api('GET', '/api/liens'), api('GET', '/api/regles')]).then(function (r) {
    S.items = r[0].items; S.liens = r[1].liens || JSON.parse(JSON.stringify(LIENS_DEFAUT)); S.regles = r[2].regles || {}; rendu();
  }).catch(function (e) { if (e.message !== '401') msg('Chargement impossible : ' + e.message, 'bad'); });
}
function sauver(its) { return api('POST', '/api/file', { items: its }).then(function () { return charger(); }); }

function opts(sel, obj, vide) { sel.innerHTML = (vide ? '<option value="">' + vide + '</option>' : '') + Object.keys(obj).map(function (k) { return '<option value="' + k + '">' + esc(obj[k]) + '</option>'; }).join(''); }
function filtrer() { return S.items.filter(function (i) { return (!S.fM || i.marque === S.fM) && (!S.fR || i.reseau === S.fR) && (!S.fS || i.statut === S.fS); }); }
function nomIt(i) { return i.titre || (i.source !== 'manuel' ? SOURCES[i.source] : '(sans titre)'); }
function heure(i) { return i.date.slice(11, 16); }
var pm = function (i) { return '<span class="pm ' + i.marque + '">' + MARQUES[i.marque].split(' ')[0] + '</span> · ' + RESEAUX[i.reseau]; };

// ---------- Liens directs vers la publication (Facebook, YouTube, TikTok)
function lienFb(id) {
  id = String(id || ''); if (!/^\d+(_\d+)?$/.test(id)) return '';
  var p = id.split('_'); return p.length === 2 ? 'https://www.facebook.com/' + p[0] + '/posts/' + p[1] : 'https://www.facebook.com/' + id;
}
function lienPubUrl(i) {
  var r = i.resultat || {}, m = String(r.msg || '').match(/https?:\/\/(?:youtu\.be|www\.youtube\.com)\/[^\s)]+/);
  if (['publie', 'fait'].indexOf(i.statut) < 0 && !(i.reseau === 'yt' && m)) return '';
  if (i.reseau === 'fb') return lienFb(r.post);
  if (i.reseau === 'yt') return m ? m[0] : (r.post && /^[\w-]{11}$/.test(r.post) ? 'https://youtu.be/' + r.post : '');
  if (i.reseau === 'tt') return i.statut === 'fait' ? ((S.liens && S.liens[i.marque] && S.liens[i.marque].tt && S.liens[i.marque].tt.url) || 'https://www.tiktok.com/@bastaps') : '';
  return '';
}
function lienPub(i) {
  var u = lienPubUrl(i); if (!u) return '';
  var nom = { fb: 'Facebook', yt: 'YouTube', tt: 'TikTok' }[i.reseau] || 'la publication';
  return ' <a class="lienpub" href="' + esc(u) + '" target="_blank" rel="noopener">▶ Voir sur ' + nom + (i.reseau === 'tt' ? ' (profil)' : '') + '</a>';
}
var pret = function (i) { return i.source !== 'manuel' && i.texte && i.media && i.cid && ['brouillon', 'programme'].indexOf(i.statut) >= 0; };
var st = function (i) { return '<span class="st ' + i.statut + '">' + STATUTS[i.statut] + (i.mode === 'reel' && i.statut === 'programme' ? ' · RÉEL' : '') + (pret(i) ? ' · prêt' : '') + '</span>'; };

// ---------- Aujourd'hui
function rTodayHtml() {
  var j = aujISO(), l = S.items.filter(function (i) { return i.date.slice(0, 10) === j; });
  var h = '<div class="card"><h2>Aujourd\'hui — ' + new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '</h2>';
  if (!l.length) h += '<p class="aide">Rien de prévu aujourd\'hui. Ouvrez le calendrier pour programmer.</p>';
  else h += '<table><tr><th>Heure</th><th>Compte</th><th>Contenu</th><th>État</th><th></th></tr>' + l.map(function (i) {
    var man = !AUTO[i.marque + ':' + i.reseau];
    return '<tr><td>' + heure(i) + '</td><td>' + pm(i) + '</td><td>' + esc(nomIt(i)) + (i.resultat && i.resultat.msg ? '<br><span class="aide">' + esc(i.resultat.msg) + '</span>' : '') + '</td><td>' + st(i) + lienPub(i) + (i.tiktok_brouillon ? '<br><span class="aide">Brouillon déjà dans l\'appli TikTok (Messages › Notifications système).</span>' : '') + '</td><td>' +
      (man && !(i.source === 'culture' && i.statut === 'a_valider') ? '<button class="ghost" data-copy="' + i.id + '">Copier la légende</button> ' + (i.resultat && i.resultat.paquet ? '<button class="ghost" data-copyt="' + i.id + '">Copier le titre</button> <a href="' + esc(i.resultat.paquet.media) + '" target="_blank" rel="noopener">Média</a> ' : '') + (i.reseau === 'tt' ? '<button data-tikup="' + i.id + '">Téléverser sur TikTok</button> ' : '<a href="' + STUDIO[i.reseau] + '" target="_blank" rel="noopener">Ouvrir ' + RESEAUX[i.reseau] + '</a> ') + (['manuel', 'pret'].indexOf(i.statut) >= 0 || (i.statut === 'a_valider' && i.source !== 'culture') ? '<button data-fait="' + i.id + '">Fait</button>' : '') : '') +
      ' <button class="ghost" data-ed="' + i.id + '">Voir</button></td></tr>';
  }).join('') + '</table>';
  return h + '</div>';
}
function rendu() {
  if (S.tab === 'today') { $('p-today').innerHTML = rTodayHtml() + rAlertes(); }
  if (S.tab === 'cal') rCal();
  if (S.tab === 'file') rFile();
  if (S.tab === 'liens') rLiens();
  if (S.tab === 'culture') rCulture();
  if (S.tab === 'rapport') rRapport();
}
function rAlertes() {
  var e = S.items.filter(function (i) { return i.statut === 'echec'; }).length, v = S.items.filter(function (i) { return i.statut === 'a_valider'; }).length;
  var rt = S.items.filter(function (i) { return i.statut === 'programme' && i.mode === 'reel'; }).length;
  return '<div class="kpi"><div><b>' + S.items.filter(function (i) { return i.statut === 'programme'; }).length + '</b>programmées</div><div><b style="color:' + (e ? 'var(--bad)' : 'inherit') + '">' + e + '</b>en échec</div><div><b>' + v + '</b>à valider (Bab Djdid…)</div><div><b>' + rt + '</b>en mode RÉEL</div></div>' +
    '<p class="aide">Tout élément programmé est en <b>essai non public</b> tant que vous n\'avez pas autorisé la publication réelle (bouton dans la fiche de l\'élément). Le robot GitHub vérifie la file toutes les ~15 minutes (GitHub peut retarder de quelques minutes).</p>';
}

// ---------- Calendrier
function rCal() {
  var d = S.mois, an = d.getFullYear(), mo = d.getMonth();
  $('mois').textContent = new Date(an, mo, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  var prem = new Date(an, mo, 1), dec = (prem.getDay() + 6) % 7, nb = new Date(an, mo + 1, 0).getDate(), tot = Math.ceil((dec + nb) / 7) * 7;
  var l = filtrer(), parJour = {}; l.forEach(function (i) { (parJour[i.date.slice(0, 10)] = parJour[i.date.slice(0, 10)] || []).push(i); });
  var h = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (x) { return '<div class="jh">' + x + '</div>'; }).join('');
  for (var k = 0; k < tot; k++) {
    var dd = new Date(an, mo, 1 - dec + k), key = iso(dd), hors = dd.getMonth() !== mo;
    h += '<div class="jour' + (hors ? ' hors' : '') + (key === aujISO() ? ' auj' : '') + '" data-d="' + key + '"><div class="n"><span>' + dd.getDate() + '</span><b data-add="' + key + '" title="Ajouter">+</b></div>' +
      (parJour[key] || []).sort(function (a, b) { return a.date.localeCompare(b.date); }).map(function (i) {
        var fixe = ['publie', 'essai_ok', 'retire', 'fait'].indexOf(i.statut) >= 0;
        return '<button class="chip ' + i.marque + '" ' + (fixe ? '' : 'draggable="true" ') + 'data-ed="' + i.id + '" title="' + esc(MARQUES[i.marque] + ' · ' + RESEAUX[i.reseau] + ' · ' + STATUTS[i.statut] + ' — ' + nomIt(i)) + '">' + heure(i) + ' ' + RESEAUX[i.reseau].slice(0, 2).toUpperCase() + ' ' + esc(nomIt(i)) + '</button>';
      }).join('') + '</div>';
  }
  $('grille').innerHTML = h; rRegles();
}

// ---------- File
function rFile() {
  var l = filtrer().slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
  $('liste').innerHTML = l.length ? '<table><tr><th>Date</th><th>Compte</th><th>Contenu</th><th>État</th></tr>' + l.map(function (i) {
    return '<tr class="cl" data-ed="' + i.id + '"><td>' + i.date.replace('T', ' ') + '</td><td>' + pm(i) + '</td><td>' + esc(nomIt(i)) + (i.resultat && i.resultat.msg ? '<br><span class="aide">' + esc(i.resultat.msg) + '</span>' : '') + '</td><td>' + st(i) + lienPub(i) + '</td></tr>';
  }).join('') + '</table>' : '<p class="aide">File vide.</p>';
}

// ---------- Culture : fiches du jour et réserve (lecteur vidéo, légende, lancer ou programmer). Toujours « à valider ».
// RÈGLE : aucune vidéo ne mentionne le Maroc (même test que le serveur : functions/_lib/file.js)
var RE_MAROC = /maroc|moroc|المغرب|مغربي/i;
function bloqueTxt(it) {
  if (!it) return '';
  if (it.retenue) return String(it.retenue);
  var pq = it.resultat && it.resultat.paquet;
  var video = it.source === 'culture' || it.genre === 'video' || /\.(mp4|mov|webm)(\?|$)/i.test(String(it.media || '') + ' ' + String(pq && pq.media || ''));
  return video && RE_MAROC.test([it.titre, it.texte, pq && pq.titre, pq && pq.texte].join(' ')) ? "Le texte mentionne le Maroc (règle : aucune vidéo ne l'évoque)." : '';
}
var CUL = { fiches: null };
function rCulture() {
  var box = $('p-culture');
  if (!CUL.fiches) box.innerHTML = '<div class="card"><h2>Flash Culture</h2><p class="aide">Chargement des fiches…</p></div>';
  api('GET', '/api/culture').then(function (r) { CUL.fiches = r.fiches || []; CUL.err = r.erreur || ''; drawCulture(); }).catch(function (e) { if (e.message !== '401') box.innerHTML = '<div class="card"><p class="aide">Lecture impossible : ' + esc(e.message) + '</p></div>'; });
}
function carteCulture(c) {
  var lancee = c.lancee ? '<p class="aide">Déjà lancée : <b>' + esc(STATUTS[c.lancee.statut] || c.lancee.statut) + '</b> (prévue ' + esc(c.lancee.date.replace('T', ' ')) + ') — <a href="#" data-ed="' + esc(c.lancee.id) + '">ouvrir la fiche</a>' + (function () { var it = trouver(c.lancee.id); return it ? lienPub(it) : ''; })() + '</p>'
    : '<div class="acts"><button data-clnow="' + esc(c.id) + '">Lancer maintenant (préparer + rappel)</button><button class="ghost" data-clprog="' + esc(c.id) + '">Programmer…</button></div>';
  return '<div class="card cult"><div><video controls preload="none"' + (c.poster ? ' poster="' + esc(c.poster) + '"' : '') + ' src="' + esc(c.mp4Url) + '"></video></div><div><b>' + esc(c.titre) + '</b>' +
    '<div class="badges">' + (c.rubrique ? '<span class="badge">' + esc(c.rubrique) + '</span>' : '') + (c.langue ? '<span class="badge">langue : ' + esc(c.langue) + '</span>' : '') + (c.voix ? '<span class="badge">voix : ' + esc(c.voix) + '</span>' : '') +
    (c.duree ? '<span class="badge">' + esc(c.duree) + '</span>' : '') + (c.sensible ? '<span class="badge lock">SENSIBLE : validation + source obligatoires</span>' : '') + (c.reserve ? '<span class="badge auto">RÉSERVE</span>' : '') + '<span class="badge">cible : ' + (cibleBD(c) ? 'Bab Djdid (YouTube, approbation manuelle)' : 'Algerian Mosaic (TikTok @bastaps, Facebook, YouTube)') + '</span>' + (c.creneau ? '<span class="badge">créneau : ' + esc(c.creneau) + '</span>' : '') + (c.approuver ? '<span class="badge lock">À APPROUVER (obligatoire)</span>' : '<span class="badge auto">PRÊT : sans approbation</span>') + '<span class="badge">contenu généré par IA</span></div>' +
    '<div class="aide">Source : ' + (c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">' + esc(c.source || c.url) + '</a>' : esc(c.source || 'non indiquée')) + (c.publishedAt ? ' · produite le ' + esc(c.publishedAt.slice(0, 16).replace('T', ' ')) + ' UTC' : '') + '</div>' +
    '<label>Légende complète (hashtags et crédits photos compris)</label><textarea readonly rows="6">' + esc(c.texte) + '</textarea>' + lancee + '</div></div>';
}
function reglesCulture() {
  return '<div class="card regles"><h2>Publication automatique (Algerian Mosaic)</h2><p class="aide">Fiches <b>prêtes</b> (non sensibles, sans approbation requise) et fiches <b>approuvées</b> : publiées par le robot. Les fiches à approuver attendent votre bouton « Approuver ». TikTok @bastaps : toujours en paquet prêt (publication à la main). Bab Djdid : jamais automatique.</p>' +
    ['fb', 'yt'].map(function (r) { var k = 'culture:' + r; return '<label><input type="checkbox" data-regle="' + k + '"' + (S.regles[k] ? ' checked' : '') + '> ' + (r === 'fb' ? 'Facebook Algerian Mosaic (3 par jour)' : 'YouTube @algerianmosaic (1 par jour, le soir)') + (S.regles[k] ? ' <b style="color:var(--bad)">(ACTIF)</b>' : '') + '</label>'; }).join('') + '</div>';
}
function drawCulture() {
  var f = CUL.fiches || [], jour = f.filter(function (x) { return !x.reserve; }), res = f.filter(function (x) { return x.reserve; });
  var h = '<div class="card"><h2>Flash Culture</h2><p class="aide">Fiches <b>prêtes</b> : paquet TikTok sans approbation ; fiches <b>à approuver</b> (promotion, sujet sensible) : bouton « Approuver » obligatoire. TikTok @bastaps : paquet prêt + rappel ntfy (déclaration IA toujours cochée), publication à la main. 3 préparations par jour (≈ 10 h, 15 h, 19 h 30, heure d\'Alger) ; « Lancer maintenant » prépare la fiche au prochain passage du robot (≤ 15 min).</p>' + (CUL.err ? '<p class="aide" style="color:var(--bad)">' + esc(CUL.err) + '</p>' : '') + '</div>';
  h += '<h2 style="margin:14px 0 8px">Du jour (' + jour.length + ')</h2>' + (jour.map(carteCulture).join('') || '<p class="aide">Aucune fiche du jour pour l\'instant.</p>');
  h += '<h2 style="margin:18px 0 8px">Réserve (' + res.length + ') — vidéos permanentes, lançables à tout moment</h2>' + (res.map(carteCulture).join('') || '<p class="aide">Aucune fiche en réserve pour l\'instant.</p>');
  $('p-culture').innerHTML = reglesCulture() + apprCard() + h;
}
// Fiches culture importées avec leur paquet et leur date : approbation en un clic (chacune sera publiée à SA date par le robot)
function aApprouver() {
  var maint = alger().toISOString().slice(0, 16);
  return S.items.filter(function (i) { return i.source === 'culture' && i.marque === 'am' && i.statut === 'a_valider' && i.resultat && i.resultat.paquet && !i.sensible && !bloqueTxt(i) && i.date > maint; });
}
function apprCard() {
  var l = aApprouver(); if (!l.length) return '';
  var par = { fb: 0, yt: 0, tt: 0 }; l.forEach(function (i) { par[i.reseau]++; });
  return '<div class="card regles"><h2>Fiches importées à approuver (' + l.length + ')</h2><p class="aide">Chaque fiche a sa date et son heure (onglet File). Un clic ici = vous les approuvez toutes : le robot publie chacune <b>à sa date</b> (Facebook : ' + par.fb + ', YouTube : ' + par.yt + ' — 1 par jour à 19 h 30) ; TikTok : paquet + rappel sur le téléphone à l\'heure (' + par.tt + ').</p><div class="acts"><button id="apprTout" class="danger">Approuver les ' + l.length + ' fiches (publication à leur date)</button></div></div>';
}
// Routage : culture / patrimoine / histoire / musique -> Algerian Mosaic (TikTok @bastaps, Facebook, YouTube) ; « Histoire 1830-1962 » -> Bab Djdid (toujours approuvé à la main). JAMAIS Algeria Tech.
function cibleBD(c) { return /babdjdid|bab djdid/i.test(c.cible || '') || /1830/.test(c.rubrique || ''); }
function lancerCulture(id, date) {
  var c = (CUL.fiches || []).filter(function (x) { return x.id === id; })[0]; if (!c) return;
  var base = { date: date, source: 'culture', cid: c.id, titre: '', texte: '', media: '', statut: 'a_valider' };
  var its = cibleBD(c) ? [Object.assign({ marque: 'bd', reseau: 'yt' }, base)] : [Object.assign({ marque: 'am', reseau: 'tt' }, base), Object.assign({ marque: 'am', reseau: 'fb' }, base), Object.assign({ marque: 'am', reseau: 'yt' }, base)];
  sauver(its).then(function () {
    msg('Fiche « ' + c.titre.slice(0, 40) + ' » créée (à valider). Le robot la prépare ' + (date <= alger().toISOString().slice(0, 16) ? 'au prochain passage (≤ 15 min)' : 'à ' + date.replace('T', ' ')) + ' et vous prévient.', 'ok'); rCulture();
  }).catch(function (e) { msg(e.message, 'bad'); });
}

// ---------- Comptes & liens
function rLiens() {
  var h = '<div class="card"><h2>Outils et dépôts</h2><div class="links">' + OUTILS.map(function (o) { return '<a href="' + o[1] + '" target="_blank" rel="noopener">' + esc(o[0]) + '</a>'; }).join('') +
    '</div><p class="aide">MusicGen (Algerian Mosaic) est une application locale sur le PC : E:\\dani-musicgen. Les chansons s\'y préparent, la Régie les planifie.</p></div>';
  h += '<div class="card"><h2>Les 12 comptes</h2><table class="mx"><tr><th>Marque</th><th>Réseau</th><th>Adresse</th><th>État</th><th>Publication</th></tr>';
  Object.keys(MARQUES).forEach(function (m) {
    Object.keys(RESEAUX).forEach(function (r) {
      var c = S.liens[m][r], a = AUTO[m + ':' + r];
      h += '<tr><td class="pm ' + m + '">' + MARQUES[m] + '</td><td>' + RESEAUX[r] + '</td><td><input data-u="' + m + ':' + r + '" value="' + esc(c.url) + '" placeholder="https://…">' + (c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">ouvrir</a>' : '') + '</td><td><select data-e="' + m + ':' + r + '">' +
        Object.keys(ETATS).map(function (k) { return '<option value="' + k + '"' + (c.etat === k ? ' selected' : '') + '>' + ETATS[k] + '</option>'; }).join('') + '</select></td><td>' +
        (m === 'bd' ? '<span class="badge lock">verrouillé : validation à la main</span>' : a ? '<span class="badge auto">automatique</span>' : '<span class="badge">paquet prêt (à la main)</span>') + '</td></tr>';
    });
  });
  $('p-liens').innerHTML = h + '</table><div class="acts"><button id="svLiens">Enregistrer les adresses</button></div></div>';
}

// ---------- Rapport
function rRapport() {
  var cnt = {}, h = '<div class="card"><h2>Bilan</h2><table><tr><th>Marque / réseau</th>' + Object.keys(STATUTS).map(function (s) { return '<th>' + STATUTS[s].split(' ')[0] + '</th>'; }).join('') + '</tr>';
  S.items.forEach(function (i) { var k = i.marque + ':' + i.reseau; (cnt[k] = cnt[k] || {})[i.statut] = (cnt[k][i.statut] || 0) + 1; });
  Object.keys(cnt).sort().forEach(function (k) { var p = k.split(':'); h += '<tr><td><span class="pm ' + p[0] + '">' + MARQUES[p[0]] + '</span> · ' + RESEAUX[p[1]] + '</td>' + Object.keys(STATUTS).map(function (s) { return '<td>' + (cnt[k][s] || '') + '</td>'; }).join('') + '</tr>'; });
  h += '</table></div><div class="card"><h2>Derniers comptes rendus du robot</h2>';
  var rec = S.items.filter(function (i) { return i.resultat && i.resultat.ts; }).sort(function (a, b) { return b.resultat.ts.localeCompare(a.resultat.ts); }).slice(0, 15);
  h += rec.length ? '<table><tr><th>Quand (UTC)</th><th>Compte</th><th>Résultat</th><th>Publication</th></tr>' + rec.map(function (i) { return '<tr><td>' + i.resultat.ts.slice(0, 16).replace('T', ' ') + '</td><td>' + pm(i) + '</td><td>' + st(i) + ' ' + esc(i.resultat.msg || '') + '</td><td>' + (lienPub(i) || esc(i.resultat.post || '')) + '</td></tr>'; }).join('') + '</table>' : '<p class="aide">Aucune exécution pour l\'instant.</p>';
  $('p-rapport').innerHTML = h + '</div><div class="card"><h2>Liens suivis</h2><p class="aide">Les publications Facebook d\'Algeria Tech portent déjà des paramètres utm (utm_source=facebook, utm_campaign=page_algeria_tech, utm_content=créneau). Le détail des visites se lit dans les statistiques du site.</p></div>';
}

// ---------- Fiche (dialogue)
var cur = null;
function ouvrir(it) {
  cur = it; var neuf = !it.id;
  $('dTitre').textContent = neuf ? 'Nouvelle publication' : 'Publication ' + it.id;
  $('dMarque').value = it.marque; $('dReseau').value = it.reseau; $('dDate').value = it.date; $('dSource').value = it.source;
  var pq = it.resultat && it.resultat.paquet;
  $('dTitreIt').value = (pq ? pq.titre : it.titre) || ''; $('dTexte').value = (pq ? pq.texte : it.texte) || ''; $('dMedia').value = (pq ? pq.media : it.media) || '';
  $('dStatut').value = it.statut; $('dMode').value = it.mode === 'reel' ? 'RÉEL (public)' : 'Essai non public';
  fill = { cid: it.cid || '', cat: it.cat || '', genre: it.genre || '' };
  majFiche(); $('dlg').showModal();
  if (it.source !== 'manuel' && it.source !== 'culture' && !it.texte && !it.media && !pq) remplirContenu(); else majPret();
}

/* ---------- remplissage automatique : contenu RÉEL le plus récent du site pour la source choisie ---------- */
var fill = { cid: '', cat: '', genre: '' }, fillSeq = 0;
function creneauDe() { var h = parseInt(($('dDate').value || '08:00').slice(11, 13), 10); return h <= 10 ? 8 : h <= 15 ? 14 : 18; }
function apercu() {
  var u = $('dMedia').value.trim(), box = $('dPrev'); box.innerHTML = '';
  if (!/^https?:\/\//.test(u)) return;
  var video = fill.genre === 'video' || /\.(mp4|mov|webm)(\?|$)/i.test(u);
  var el = document.createElement(video ? 'video' : 'img'); el.src = u; if (video) { el.controls = true; el.muted = true; el.preload = 'metadata'; el.playsInline = true; } else el.alt = 'aperçu';
  el.onerror = function () { box.innerHTML = '<span class="aide">Aperçu indisponible (le lien reste valable pour la publication).</span>'; };
  box.appendChild(el);
}
function majPret() {
  var p = $('dPret'), src = $('dSource').value, ok = src !== 'manuel' && $('dTexte').value.trim() && $('dMedia').value.trim() && fill.cid;
  apercu();
  if (!ok) { p.hidden = true; return; }
  p.hidden = false; p.className = 'pret';
  p.textContent = cur && cur.mode === 'reel' ? '✅ Prêt — publication RÉELLE prévue à l\'heure indiquée : exactement ce contenu sera publié.' : '✅ Prêt — un clic pour publier : « Autoriser la publication réelle… » (mode actuel : essai non public).';
}
function remplirContenu() {
  var src = $('dSource').value; if (src === 'manuel') { majPret(); return; }
  var seq = ++fillSeq, p = $('dPret'); p.hidden = false; p.className = 'pret att'; p.textContent = '⏳ Lecture du contenu le plus récent du site…';
  api('GET', '/api/contenu?source=' + src + '&creneau=' + creneauDe() + (cur && cur.id ? '&ignorer=' + cur.id : '')).then(function (c) {
    if (seq !== fillSeq) return;
    $('dTitreIt').value = c.titre; $('dTexte').value = c.texte; $('dMedia').value = c.media; fill = { cid: c.cid, cat: c.cat || '', genre: c.genre };
    majFiche(); majPret();
  }).catch(function (e) {
    if (seq !== fillSeq || e.message === '401') return;
    p.hidden = false; p.className = 'pret bad'; p.textContent = '✗ ' + e.message + ' Vous pouvez saisir titre, légende et média à la main.';
  });
}
function majCulture() {
  var c = $('dSource').value === 'culture', box = $('dCult'); box.hidden = !c; if (!c) return;
  var it = cur || {}, pq = it.resultat && it.resultat.paquet, sens = !!it.sensible;
  var src = it.srcUrl ? '<a href="' + esc(it.srcUrl) + '" target="_blank" rel="noopener">' + esc(it.src || it.srcUrl) + '</a>' : esc(it.src || 'non indiquée');
  var h = '<b>Flash Culture</b> — rubrique : ' + esc(it.rubrique || '—') + ' · source : ' + src + ' · <b>contenu généré par IA</b> (déclaration toujours cochée)' +
    (sens ? '<br><b style="color:var(--bad)">SUJET SENSIBLE : validation obligatoire, après vérification de la source.</b>' : '') +
    '<br>' + (it.approuver || it.sensible ? '<b>À APPROUVER</b> avant toute publication.' : 'Prêt : aucune approbation requise.') + ' TikTok : paquet à publier à la main.';
  var attente = it.statut === 'a_valider' && !!pq;
  if (it.statut === 'pret') h += '<br>✅ Paquet prêt (copiez la légende, publiez dans TikTok Studio, puis « Fait »).';
  if (it.statut === 'a_valider' && !pq) h += '<br>⏳ La vidéo du jour n\'est pas encore préparée (le robot la prépare vers l\'heure indiquée).';
  $('dCultInfo').innerHTML = h;
  $('dVerifBox').hidden = !(attente && sens); $('dValider').hidden = !attente || !!bloqueTxt(it);
}
function majFiche() {
  majCulture();
  var m = $('dMarque').value, r = $('dReseau').value, a = AUTO[m + ':' + r];
  var src = $('dSource'); if (src.value === 'culture') src.disabled = true;                    // fiche culture : la source ne change jamais (sinon elle deviendrait « manuelle »)
  else if (m !== 'at') { src.value = 'manuel'; src.disabled = true; } else src.disabled = false;
  var man = src.value === 'manuel';
  $('dTexte').disabled = false; $('dMedia').disabled = false; $('dTitreIt').disabled = false;           // toujours modifiables : le contenu affiché est celui qui sera publié
  $('dReel').hidden = !(cur && a && m !== 'bd' && $('dSource').value !== 'culture' && cur.statut !== 'publie' && cur.mode !== 'reel');   // jamais pour un Flash Culture
  majMaintenant();
  var i = [];
  if (m === 'bd') i.push('Bab Djdid : jamais d\'envoi automatique. L\'élément reste « à valider » ; vous publiez vous-même depuis YouTube Studio.');
  else if (!a) i.push('Ce réseau n\'est pas encore automatique : la Régie prépare le paquet (légende à copier, studio à ouvrir) et vous publiez à la main puis cliquez « Fait ».');
  else i.push('Facebook Algeria Tech : exécuté par le robot GitHub à l\'heure prévue, en essai non public sauf autorisation réelle.');
  if (cur && bloqueTxt(cur)) i.unshift('⛔ RETENUE, jamais publiée : ' + bloqueTxt(cur));
  if (cur && cur.resultat) i.push('Dernier résultat : ' + (cur.resultat.msg || '') + (cur.resultat.post ? ' (id ' + cur.resultat.post + ')' : ''));
  $('dInfo').textContent = i.join(' ');
  $('dLienPub').innerHTML = cur ? lienPub(cur) : '';
}
// ---------- « Publier maintenant » (Facebook / YouTube) et « Envoyer vers TikTok »
var NOW_CIBLES = { 'at:fb': 'la Page Facebook Algeria Tech', 'at:yt': 'la chaîne YouTube Algeria Tech by Basta', 'am:fb': 'la Page Facebook Algerian Mosaic', 'am:yt': 'la chaîne YouTube @algerianmosaic', 'bd:yt': 'la chaîne YouTube @BabDjdid' };
function maintenantPossible() {
  if (!cur) return false;
  var m = $('dMarque').value, r = $('dReseau').value, src = $('dSource').value, cle = m + ':' + r, pq = cur.resultat && cur.resultat.paquet;
  if (!NOW_CIBLES[cle] || cur.statut === 'publie') return false;
  if (src === 'culture') return m !== 'at' && !!pq && ['a_valider', 'pret'].indexOf(cur.statut) >= 0;
  return m !== 'bd';
}
function majMaintenant() {
  var ok = maintenantPossible() && !bloqueTxt(cur), m = $('dMarque').value, sens = $('dSource').value === 'culture' && cur && cur.sensible;
  $('dNow').hidden = !ok;
  $('dNowVerifBox').hidden = !(ok && (m === 'bd' || sens));
  $('dNowVerifTxt').textContent = m === 'bd' ? "J'ai vérifié (obligatoire pour Bab Djdid : la vidéo est publiée en public sur la chaîne)." : "J'ai vérifié la source (sujet sensible : obligatoire).";
  $('dTik').hidden = !(cur && $('dReseau').value === 'tt' && ($('dTexte').value.trim() || (cur.resultat && cur.resultat.paquet)));
}
function grisProg(on) { ['dDate', 'dStatut', 'dMode'].forEach(function (id) { $(id).disabled = on; }); }
$('dNow').onclick = function () {
  var m = $('dMarque').value, r = $('dReseau').value, cle = m + ':' + r, cult = $('dSource').value === 'culture', it = lire();
  var verif = !!$('dNowVerif').checked;
  if (!NOW_CIBLES[cle] || !cur) return;
  if (!cult && !(it.titre.trim() || it.texte.trim() || it.media.trim())) return msg("Rien à publier : remplissez d'abord le contenu.", 'bad');
  if (!cult && it.source !== 'manuel' && !(it.texte.trim() && it.media.trim() && it.cid)) return msg('Attendez le remplissage du contenu (ou saisissez légende et média) avant de publier.', 'bad');
  if ((m === 'bd' || (cult && cur.sensible)) && !verif) return msg("Cochez d'abord « J'ai vérifié » (obligatoire).", 'bad');
  var pq = cur.resultat && cur.resultat.paquet, apercu = ((pq && pq.titre) || it.titre || it.texte || '').slice(0, 140);
  if (!confirm('Publier maintenant sur ' + NOW_CIBLES[cle] + ' ?\n\n« ' + apercu + ' »\n\nCe sera PUBLIC tout de suite (le robot est lancé immédiatement ; sinon au passage suivant, ≤ 15 min). Cela vaut votre approbation.')) return;
  grisProg(true); $('dNow').disabled = true;
  var avant = cult ? Promise.resolve({ id: cur.id }) : (function () { it.statut = 'programme'; return api('POST', '/api/file', { items: [it] }).then(function (x) { return { id: x.items[0].id }; }); })();
  avant.then(function (x) { return api('POST', '/api/publier-maintenant', { id: x.id, confirmation: 'PUBLIER MAINTENANT', verifie: verif }); })
    .then(function (x) { $('dlg').close(); msg('Publication demandée sur ' + x.cible + '. ' + x.info, 'ok'); return charger(); })
    .catch(function (e) { msg(e.message, 'bad'); })
    .then(function () { grisProg(false); $('dNow').disabled = false; });
};
function envoyerTikTok(texte, media) {
  var w = window.open('https://www.tiktok.com/tiktokstudio/upload', '_blank', 'noopener');          // ouvert tout de suite (clic de l'utilisateur)
  var nom = (media.split('/').pop().split('?')[0] || 'video.mp4');
  var suite = ' Dans TikTok Studio : « Sélectionner une vidéo », choisissez ' + nom + ' (dossier Téléchargements, tout en haut de la liste), collez la légende, publiez, puis cliquez « Fait ».';
  var fin = function (txt) { msg(txt + (w ? '' : ' (Fenêtre TikTok bloquée : ouvrez tiktok.com/tiktokstudio/upload.)'), 'ok'); };
  (navigator.clipboard ? navigator.clipboard.writeText(texte) : Promise.reject()).catch(function () { return null; }).then(function () {
    if (!/^https?:\/\//.test(media)) return fin('Légende copiée · TikTok Studio ouvert.' + suite);
    return fetch(media).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; document.body.appendChild(a); a.click(); a.remove();
      fin('Légende copiée · vidéo téléchargée (' + nom + ') · TikTok Studio ouvert.' + suite);
    }).catch(function () { window.open(media, '_blank', 'noopener'); fin('Légende copiée · TikTok Studio ouvert · vidéo ouverte dans un onglet (clic droit › Enregistrer la vidéo sous, nom ' + nom + ').' + suite); });
  });
}
$('dTik').onclick = function () {
  var pq = cur && cur.resultat && cur.resultat.paquet, texte = pq ? pq.texte : (($('dTitreIt').value + '\n\n' + $('dTexte').value).trim()), media = (pq ? pq.media : $('dMedia').value) || '';
  envoyerTikTok(texte, media);
};


function lire() {
  return { id: cur && cur.id || undefined, marque: $('dMarque').value, reseau: $('dReseau').value, date: $('dDate').value, source: $('dSource').value, titre: $('dTitreIt').value, texte: $('dTexte').value, media: $('dMedia').value, statut: $('dStatut').value, cid: fill.cid, cat: fill.cat, genre: fill.genre, valide: false, verifie: !!($('dVerif') && $('dVerif').checked) };
}
function trouver(id) { return S.items.filter(function (i) { return i.id === id; })[0]; }
function neufA(j, h) { return { marque: S.fM || 'at', reseau: S.fR || 'fb', date: j + 'T' + (h || '08:00'), source: 'manuel', titre: '', texte: '', media: '', statut: 'brouillon', mode: 'essai' }; }

// ---------- Pré-remplissage du mois (Algeria Tech · Facebook)
var CRENEAUX = [['08:00', 'article'], ['14:00', 'article'], ['18:00', 'article'], ['08:30', 'flash'], ['13:30', 'express']];
function remplir() {
  var an = S.mois.getFullYear(), mo = S.mois.getMonth(), nb = new Date(an, mo + 1, 0).getDate(), auj = aujISO(), neufs = [];
  for (var j = 1; j <= nb; j++) {
    var k = an + '-' + pad(mo + 1) + '-' + pad(j); if (k < auj) continue;
    CRENEAUX.forEach(function (c) {
      var d = k + 'T' + c[0];
      if (d < alger().toISOString().slice(0, 16)) return;                                  // jamais de créneau déjà passé
      if (!S.items.some(function (i) { return i.marque === 'at' && i.reseau === 'fb' && i.date === d && i.source === c[1]; })) neufs.push({ marque: 'at', reseau: 'fb', date: d, source: c[1], titre: '', texte: '', media: '', statut: 'brouillon' });
    });
  }
  if (!neufs.length) return msg('Le mois est déjà rempli.', 'ok');
  if (!confirm(neufs.length + ' publications seront ajoutées en BROUILLON (articles 8 h / 14 h / 18 h, flash 8 h 30, « L\'info en 30 s » 13 h 30). Rien n\'est envoyé tant que vous ne les programmez pas. Continuer ?')) return;
  sauver(neufs).then(function () { msg(neufs.length + ' brouillons ajoutés. Programmez-les depuis l\'onglet File.', 'ok'); });
}

function remplirCulture() {
  var auj = aujISO(), neufs = [], now = alger().toISOString().slice(0, 16);
  for (var k = 0; k < 30; k++) {
    ['10:00', '15:00', '19:30'].forEach(function (hh) {
      var d = new Date(Date.now() + 3600e3 + k * 86400e3).toISOString().slice(0, 10) + 'T' + hh;
      if (d < now) return;
      ['tt', 'fb'].concat(hh === '19:30' ? ['yt'] : []).forEach(function (rs) {           // YouTube @algerianmosaic : 1 vidéo/jour max (soir)
        if (!S.items.some(function (i) { return i.source === 'culture' && i.marque === 'am' && i.reseau === rs && i.date === d; })) neufs.push({ marque: 'am', reseau: rs, date: d, source: 'culture', titre: '', texte: '', media: '', statut: 'a_valider' });
      });
    });
  }
  if (!neufs.length) return msg('Les 30 prochains jours sont déjà prévus.', 'ok');
  if (!confirm(neufs.length + ' fiches « Flash Culture » (Algerian Mosaic : TikTok @bastaps et Facebook 3 par jour à 10 h, 15 h, 19 h 30 ; YouTube 1 par jour à 19 h 30) seront ajoutées. Le robot ne fait que PRÉPARER les paquets : vous publiez à la main ; les fiches à approuver exigent votre approbation. Continuer ?')) return;
  sauver(neufs).then(function () { msg(neufs.length + ' fiches Flash Culture ajoutées (à valider).', 'ok'); });
}
function remplirAutres() {
  var an = S.mois.getFullYear(), mo = S.mois.getMonth(), nb = new Date(an, mo + 1, 0).getDate(), auj = aujISO(), neufs = [];
  var C = [['yt', '09:30', 'flash'], ['tt', '14:00', 'express']];
  for (var j = 1; j <= nb; j++) {
    var k = an + '-' + pad(mo + 1) + '-' + pad(j); if (k < auj) continue;
    C.forEach(function (c) {
      var d = k + 'T' + c[1];
      if (d < alger().toISOString().slice(0, 16)) return;                                  // jamais de créneau déjà passé
      if (!S.items.some(function (i) { return i.marque === 'at' && i.reseau === c[0] && i.date === d && i.source === c[2]; })) neufs.push({ marque: 'at', reseau: c[0], date: d, source: c[2], titre: '', texte: '', media: '', statut: 'brouillon' });
    });
  }
  if (!neufs.length) return msg('Le mois est déjà rempli.', 'ok');
  if (!confirm(neufs.length + ' paquets seront ajoutés en BROUILLON : YouTube (flash 9 h 30) et TikTok (info en 30 s 14 h). Le robot remplira titre, légende et hashtags ; vous publierez à la main. Continuer ?')) return;
  sauver(neufs).then(function () { msg(neufs.length + ' brouillons ajoutés. Programmez-les depuis l\'onglet File.', 'ok'); });
}
function reelMois() {
  var an = S.mois.getFullYear(), mo = S.mois.getMonth(), pre = an + '-' + pad(mo + 1);
  var l = S.items.filter(function (i) { return i.marque === 'at' && i.reseau === 'fb' && i.statut === 'programme' && i.mode !== 'reel' && i.date.slice(0, 7) === pre; });
  if (!l.length) return msg('Aucune publication Facebook Algeria Tech « programmée » ce mois-ci.', 'bad');
  var t = prompt('ATTENTION : ' + l.length + ' publications seront publiées EN PUBLIC sur la Page Facebook Algeria Tech, aux heures prévues.\nPour confirmer, tapez exactement : PUBLIER EN REEL');
  if (t !== 'PUBLIER EN REEL') return msg('Annulé : tout reste en essai non public.', 'bad');
  api('POST', '/api/file', { reel: { ids: l.map(function (i) { return i.id; }), confirmation: 'PUBLIER EN REEL' } }).then(function (r) { msg(r.modifies + ' publications autorisées en réel.', 'ok'); return charger(); });
}


// ---------- Réglages d'automatisation : créneaux récurrents publiés en réel SANS clic (activés par l'utilisateur) ----------
var CRENEAUX_AUTO = [['article:08:00', 'Article 8 h'], ['article:14:00', 'Article 14 h'], ['article:18:00', 'Article 18 h'], ['flash:08:30', 'Flash Info 8 h 30'], ['express:13:30', 'L\'info en 30 s 13 h 30']];
function rRegles() {
  var h = '<h2>Publication automatique (Facebook Algeria Tech)</h2><p class="aide">Par défaut, <b>rien n\'est public</b>. Cochez un créneau récurrent pour que le robot publie <b>en réel, sans clic</b>, le meilleur contenu du site à chaque heure dite (un seul réglage, vous gardez la main : décochez pour revenir à l\'essai). Bab Djdid reste toujours manuel.</p><div class="regles">';
  CRENEAUX_AUTO.forEach(function (c) { h += '<label><input type="checkbox" data-regle="' + c[0] + '"' + (S.regles[c[0]] ? ' checked' : '') + '> ' + c[1] + ' — publier en réel automatiquement' + (S.regles[c[0]] ? ' <b style="color:var(--bad)">(ACTIF)</b>' : '') + '</label>'; });
  $('regles').innerHTML = h + '</div>';
}
document.addEventListener('change', function (e) {
  var c = e.target.closest && e.target.closest('[data-regle]'); if (!c) return;
  var cle = c.dataset.regle, actif = c.checked, conf = '';
  if (actif) {
    if (cle.indexOf('culture:') === 0) conf = prompt('ATTENTION : à partir de maintenant, les fiches Flash Culture PRÊTES ou APPROUVÉES seront publiées EN PUBLIC sur ' + (cle === 'culture:fb' ? 'la Page Facebook Algerian Mosaic' : 'la chaîne YouTube @algerianmosaic (1 par jour)') + ', automatiquement. Les fiches à approuver attendent votre approbation.' + String.fromCharCode(10) + 'Pour confirmer, tapez exactement : PUBLIER EN REEL');
    else conf = prompt('ATTENTION : à partir de maintenant, ' + cle.replace(':', ' à ').replace(/^(article|flash|express)/, function (m) { return { article: 'les articles', flash: 'le Flash Info', express: 'L\'info en 30 s' }[m]; }) + ' seront publiés EN PUBLIC sur la Page Facebook Algeria Tech, automatiquement et sans clic.\nPour confirmer, tapez exactement : PUBLIER EN REEL');
    if (conf !== 'PUBLIER EN REEL') { c.checked = false; return msg('Annulé : ce créneau reste en essai non public.', 'bad'); }
  }
  api('POST', '/api/regles', { cle: cle, actif: actif, confirmation: conf }).then(function (r) { S.regles = r.regles; msg(actif ? 'Créneau activé : publication réelle automatique (' + r.modifies + ' élément(s) déjà programmé(s) passés en réel).' : 'Créneau désactivé : retour à l\'essai non public.', 'ok'); return charger(); })
    .catch(function (x) { c.checked = !actif; msg(x.message, 'bad'); });
});

// ---------- Événements
function init() {
  opts($('dMarque'), MARQUES); opts($('dReseau'), RESEAUX); opts($('dSource'), SOURCES); opts($('dStatut'), { brouillon: STATUTS.brouillon, programme: STATUTS.programme, a_valider: STATUTS.a_valider, manuel: STATUTS.manuel, pret: STATUTS.pret, fait: STATUTS.fait, publie: STATUTS.publie, essai_ok: STATUTS.essai_ok, echec: STATUTS.echec, saute: STATUTS.saute, retrait: STATUTS.retrait, retire: STATUTS.retire });
  opts($('fMarque'), MARQUES, 'Toutes les marques'); opts($('fReseau'), RESEAUX, 'Tous les réseaux'); opts($('fStatut'), STATUTS, 'Tous les états');
  $('tabs').onclick = function (e) { var t = e.target.dataset.tab; if (!t) return; S.tab = t; [].forEach.call($('tabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === t); }); ['today', 'cal', 'file', 'culture', 'liens', 'rapport'].forEach(function (x) { $('p-' + x).hidden = x !== t; }); rendu(); };
  $('logout').onclick = function () { api('POST', '/api/logout').then(function () { location.href = '/login'; }); };
  $('prev').onclick = function () { S.mois = new Date(S.mois.getFullYear(), S.mois.getMonth() - 1, 1); rCal(); };
  $('next').onclick = function () { S.mois = new Date(S.mois.getFullYear(), S.mois.getMonth() + 1, 1); rCal(); };
  $('auj').onclick = function () { S.mois = new Date(); rCal(); };
  $('fMarque').onchange = function () { S.fM = this.value; rendu(); }; $('fReseau').onchange = function () { S.fR = this.value; rendu(); }; $('fStatut').onchange = function () { S.fS = this.value; rendu(); };
  $('remplir').onclick = remplir; $('remplir2').onclick = remplirAutres; $('remplir3').onclick = remplirCulture;
  $('dValider').onclick = function () {
    var it = lire(); it.statut = 'pret'; it.valide = true;
    if (cur && cur.sensible && !it.verifie) return msg('Sujet sensible : cochez d\'abord « J\'ai vérifié la source ».', 'bad');
    if (!confirm('Valider ce Flash Culture ? Il deviendra un paquet prêt : vous le publierez vous-même sur TikTok.')) return;
    api('POST', '/api/file', { items: [it] }).then(function () { $('dlg').close(); msg('Validé : paquet prêt à publier à la main.', 'ok'); return charger(); }).catch(function (x) { msg(x.message, 'bad'); });
  }; $('reelMois').onclick = reelMois;
  $('nouveau').onclick = function () { ouvrir(neufA(aujISO())); };
  $('progAll').onclick = function () {
    var l = filtrer().filter(function (i) { return i.statut === 'brouillon' && i.marque !== 'bd'; });
    if (!l.length) return msg('Aucun brouillon à programmer dans le filtre.', 'bad');
    if (confirm(l.length + ' brouillons seront programmés. Facebook d\'Algeria Tech : EN ESSAI NON PUBLIC (brouillons invisibles sur la Page). Autres réseaux : le robot prépare le paquet (titre, légende, hashtags) sans rien publier. Continuer ?')) sauver(l.map(function (i) { i.statut = 'programme'; return i; })).then(function () { msg(l.length + ' programmés en essai.', 'ok'); });
  };
  ['dMarque', 'dReseau', 'dSource'].forEach(function (id) { $(id).onchange = majFiche; });
  $('dAnnuler').onclick = function () { $('dlg').close(); };
  $('fm').onsubmit = function (e) { e.preventDefault(); sauver([lire()]).then(function () { $('dlg').close(); msg('Enregistré.', 'ok'); }).catch(function (x) { msg(x.message, 'bad'); }); };
  $('dCopier').onclick = function () { navigator.clipboard.writeText(($('dTitreIt').value + '\n\n' + $('dTexte').value).trim()).then(function () { msg('Légende copiée.', 'ok'); }); };
  $('dSupp').onclick = function () {
    if (!cur || !cur.id) return $('dlg').close();
    if (!confirm('Supprimer cet élément ? S\'il a déjà été envoyé à Facebook, le robot retirera aussi la publication de la Page.')) return;
    api('DELETE', '/api/file?id=' + cur.id).then(function (r) { $('dlg').close(); msg(r.retrait ? 'Retrait demandé : le robot supprimera la publication au prochain passage.' : 'Supprimé.', 'ok'); return charger(); });
  };
  $('dReel').onclick = function () {
    var it = lire();
    if (it.source !== 'manuel' && !(it.texte.trim() && it.media.trim())) return msg('Attendez le remplissage du contenu (ou saisissez légende et média) avant de publier.', 'bad');
    var t = prompt('ATTENTION : EXACTEMENT ce contenu sera publié EN PUBLIC sur la Page Facebook Algeria Tech à l\'heure indiquée (' + it.date.replace('T', ' ') + ', heure d\'Alger ; si elle est passée : au prochain passage du robot, sous ~15 minutes).\n\n' + (it.titre || it.texte).slice(0, 140) + '\n\nPour confirmer, tapez exactement : PUBLIER EN REEL');
    if (t !== 'PUBLIER EN REEL') return msg('Annulé : l\'élément reste en essai non public.', 'bad');
    it.statut = 'programme';
    api('POST', '/api/file', { items: [it] }).then(function (r) { return api('POST', '/api/file', { reel: { ids: [r.items[0].id], confirmation: 'PUBLIER EN REEL' } }); })
      .then(function () { $('dlg').close(); msg('Mode réel autorisé : ce contenu sera publié à l\'heure indiquée (robot toutes les ~15 minutes).', 'ok'); return charger(); })
      .catch(function (x) { msg(x.message, 'bad'); });
  };
  $('dSource').addEventListener('change', function () { fill = { cid: '', cat: '', genre: '' }; $('dTitreIt').value = ''; $('dTexte').value = ''; $('dMedia').value = ''; remplirContenu(); });
  $('dMedia').addEventListener('input', function () { fill.genre = ''; apercu(); });
  $('dDate').addEventListener('change', function () { if ($('dSource').value === 'article' && !cur.id) remplirContenu(); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-ed],[data-add],[data-copy],[data-copyt],[data-fait],[data-clnow],[data-clprog],#svLiens,#apprTout'); if (!t) return;
    if (t.tagName === 'A') e.preventDefault();
    if (t.id === 'apprTout') {
      var L = aApprouver(); if (!L.length) return;
      if (!confirm('Approuver ' + L.length + ' fiches culture ? Elles seront publiées automatiquement chacune à sa date (Facebook / YouTube Algerian Mosaic) ; TikTok : rappel à l\'heure prévue.')) return;
      return sauver(L.map(function (i) { i.statut = 'pret'; i.valide = true; return i; })).then(function () { msg(L.length + ' fiches approuvées : publication à leur date.', 'ok'); rCulture(); }).catch(function (x) { msg(x.message, 'bad'); });
    }
    if (t.dataset.clnow) return lancerCulture(t.dataset.clnow, new Date(Date.now() + 3600e3 - 60e3).toISOString().slice(0, 16));
    if (t.dataset.clprog) { var dem = new Date(Date.now() + 3600e3 + 86400e3).toISOString().slice(0, 10) + ' 19:00'; var r = prompt('Programmer la préparation (heure d\'Alger), au format AAAA-MM-JJ HH:MM :', dem); if (!r) return; var m = r.trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})$/); if (!m) return msg('Format invalide (exemple : 2026-12-20 19:00).', 'bad'); return lancerCulture(t.dataset.clprog, m[1] + 'T' + m[2]); }
    if (t.dataset.tikup) { var ti = trouver(t.dataset.tikup), tq = ti && ti.resultat && ti.resultat.paquet; if (tq) envoyerTikTok(tq.texte || ti.texte || '', tq.media || ti.media || ''); else msg('Paquet TikTok pas encore prêt pour cet élément.', 'bad'); return; }
    if (t.dataset.ed) { var it = trouver(t.dataset.ed); if (it) ouvrir(it); }
    else if (t.dataset.add) ouvrir(neufA(t.dataset.add));
    else if (t.dataset.copy) { var c = trouver(t.dataset.copy), q = c.resultat && c.resultat.paquet; navigator.clipboard.writeText(q ? q.texte : ((c.titre || '') + '\n\n' + (c.texte || '')).trim()).then(function () { msg('Légende copiée. Ouvrez le studio, collez, publiez, puis cliquez « Fait ».', 'ok'); }); }
    else if (t.dataset.copyt) { var c2 = trouver(t.dataset.copyt), q2 = c2.resultat && c2.resultat.paquet; navigator.clipboard.writeText(q2 ? q2.titre : (c2.titre || '')).then(function () { msg('Titre copié.', 'ok'); }); }
    else if (t.dataset.fait) { var f = trouver(t.dataset.fait); f.statut = 'fait'; sauver([f]); }
    else if (t.id === 'svLiens') {
      var L = JSON.parse(JSON.stringify(S.liens)); [].forEach.call(document.querySelectorAll('[data-u]'), function (x) { var p = x.dataset.u.split(':'); L[p[0]][p[1]].url = x.value.trim(); });
      [].forEach.call(document.querySelectorAll('[data-e]'), function (x) { var p = x.dataset.e.split(':'); L[p[0]][p[1]].etat = x.value; });
      api('POST', '/api/liens', { liens: L }).then(function () { S.liens = L; msg('Adresses enregistrées.', 'ok'); });
    }
  });
  // Glisser-déposer des pastilles
  var drag = null;
  document.addEventListener('dragstart', function (e) { var c = e.target.closest && e.target.closest('.chip'); if (c) { drag = c.dataset.ed; e.dataTransfer.effectAllowed = 'move'; } });
  document.addEventListener('dragover', function (e) { var j = e.target.closest && e.target.closest('.jour'); if (j && drag) { e.preventDefault(); j.classList.add('sur'); } });
  document.addEventListener('dragleave', function (e) { var j = e.target.closest && e.target.closest('.jour'); if (j) j.classList.remove('sur'); });
  document.addEventListener('drop', function (e) {
    var j = e.target.closest && e.target.closest('.jour'); if (!j || !drag) return; e.preventDefault(); j.classList.remove('sur');
    var it = trouver(drag); drag = null; if (!it) return; var nj = j.dataset.d; if (it.date.slice(0, 10) === nj) return;
    it.date = nj + it.date.slice(10); sauver([it]).then(function () { msg('Déplacé au ' + nj.split('-').reverse().join('/') + '.', 'ok'); });
  });
  charger(); setInterval(function () { if (!$('dlg').open) charger(); }, 120000);
}
init();
})();
