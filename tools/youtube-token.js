#!/usr/bin/env node
// Autorisation UNIQUE de la chaîne YouTube « Algeria Tech by Basta » pour le robot GitHub (rien n'est jamais affiché).
//   node tools/youtube-token.js [chemin de client_secret.json]   (défaut : E:\algeria-tech\client_secret.json)
// Déroulement :
//  1. lit le client OAuth « application de bureau » de client_secret.json du site (sans l'afficher) ;
//  2. ouvre Google : l'utilisateur choisit le compte PROPRIÉTAIRE de la chaîne Algeria Tech et autorise ;
//  3. vérifie que le jeton appartient bien à la chaîne attendue (UCyIYnT60oAg8iVZKoz8seAA) — sinon RIEN n'est enregistré ;
//  4. pose les secrets dans le dépôt moteur GitHub : YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN, YT_CHANNEL_ID.
// Le .env du site (utilisé par le Hub) n'est JAMAIS modifié : la chaîne du Hub reste inchangée.
const http = require('http'), https = require('https'), fs = require('fs'), { spawnSync, exec } = require('child_process');
// Une autorisation par chaîne : « algeriatech » (défaut), « mosaic » (@algerianmosaic) ou « babdjdid » (@BabDjdid). Chaque jeton n'est enregistré
// QUE si la chaîne autorisée est la bonne (garde-fou sur l'identifiant). Les secrets mosaic / babdjdid : YT_REFRESH_TOKEN_<NOM> et YT_CHANNEL_ID_<NOM>
// (le client OAuth YT_CLIENT_ID / YT_CLIENT_SECRET est partagé, déjà posé).
const CHAINES = {
  algeriatech: { id: 'UCyIYnT60oAg8iVZKoz8seAA', nom: 'Algeria Tech by Basta', refresh: 'YT_REFRESH_TOKEN', canal: 'YT_CHANNEL_ID', client: true },
  mosaic: { id: 'UCNvfYThtgH1JLuzAuRUY4yw', nom: 'Algerian Mosaic', refresh: 'YT_REFRESH_TOKEN_MOSAIC', canal: 'YT_CHANNEL_ID_MOSAIC', client: false },
  babdjdid: { id: 'UCkrVhKMYC96Al2dP9KyePVQ', nom: 'Bab Djdid', refresh: 'YT_REFRESH_TOKEN_BABDJDID', canal: 'YT_CHANNEL_ID_BABDJDID', client: false },
};
const quelle = CHAINES[(process.argv[2] || 'algeriatech').toLowerCase()];
if (!quelle) { console.error('Chaîne inconnue. Utilisez : algeriatech, mosaic ou babdjdid.'); process.exit(1); }
const CHAINE = quelle.id, MOTEUR = 'bastaps/algeria-tech-moteur', PORT = 8765;
// Client OAuth « application de bureau » (type installed) : il accepte la redirection locale http://localhost sur n'importe quel port.
// Le client du .env du Hub est d'un autre type (redirect_uri_mismatch) : il n'est ni utilisé ni modifié.
const csPath = process.argv[3] || 'E:\\algeria-tech\\client_secret.json';
let cs = null; try { const j = JSON.parse(fs.readFileSync(csPath, 'utf8')); cs = j.installed || j.web; } catch (e) { /* message ci-dessous */ }
if (!cs || !cs.client_id || !cs.client_secret) { console.error('Client OAuth introuvable dans ' + csPath); process.exit(1); }
const env = { YOUTUBE_CLIENT_ID: cs.client_id, YOUTUBE_CLIENT_SECRET: cs.client_secret };      // jamais affichés
const REDIRECT = 'http://localhost:' + PORT;
const SCOPES = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly'];   // envoi + lecture seule (vérifier la chaîne)

// Réseau instable (DNS) : chaque appel est retenté 5 fois avant d'abandonner.
const retente = async (fn) => { let derniere; for (let i = 0; i < 5; i++) { try { return await fn(); } catch (e) { derniere = e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); } } throw derniere; };
const post0 = (url, form) => new Promise((res, rej) => {
  const u = new URL(url), d = new URLSearchParams(form).toString();
  const r = https.request({ hostname: u.hostname, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(d) } }, (x) => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); });
  r.on('error', rej); r.end(d);
});
const get0 = (url, tok) => new Promise((res, rej) => {
  https.get(url, { headers: { Authorization: 'Bearer ' + tok } }, (x) => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej);
});
const post = (url, form) => retente(() => post0(url, form));
const get = (url, tok) => retente(() => get0(url, tok));
function secret(nom, valeur) {
  // Réseau instable : jusqu'à 8 tentatives espacées avant d'abandonner (le jeton n'est jamais écrit sur le disque).
  let r;
  for (let i = 0; i < 8; i++) {
    r = spawnSync('gh', ['secret', 'set', nom, '--repo', MOTEUR], { input: valeur, encoding: 'utf8', shell: process.platform === 'win32' });
    if (r.status === 0) { console.log('  ✓ GitHub (moteur) :', nom); return; }
    spawnSync(process.platform === 'win32' ? 'ping' : 'sleep', process.platform === 'win32' ? ['-n', '4', '127.0.0.1'] : ['3'], { stdio: 'ignore' });
  }
  console.error('  ✗ échec GitHub :', nom, String(r.stderr || '').split(String.fromCharCode(10))[0]); process.exit(1);
}

const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: env.YOUTUBE_CLIENT_ID, redirect_uri: REDIRECT, response_type: 'code', scope: SCOPES.join(' '), access_type: 'offline', prompt: 'consent select_account' });
const serveur = http.createServer(async (req, rep) => {
  const q = new URL(req.url, REDIRECT).searchParams, code = q.get('code'), err = q.get('error');
  if (!code && !err) { rep.writeHead(404); return rep.end(); }
  rep.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  if (err) { rep.end('<h2>Autorisation refusée : ' + err + '</h2>'); console.error('Autorisation refusée :', err); serveur.close(); process.exit(1); }
  rep.end('<h2>Autorisation reçue.</h2><p>Retournez dans la fenêtre de terminal.</p>');
  try {
    const t = await post('https://oauth2.googleapis.com/token', { code, client_id: env.YOUTUBE_CLIENT_ID, client_secret: env.YOUTUBE_CLIENT_SECRET, redirect_uri: REDIRECT, grant_type: 'authorization_code' });
    if (!t.refresh_token) { console.error('Google n\'a pas renvoyé de jeton durable : recommencez.', t.error || ''); process.exit(1); }
    const c = await get('https://www.googleapis.com/youtube/v3/channels?part=id,snippet&mine=true', t.access_token);
    const chaines = (c.items || []).map(i => [i.id, i.snippet.title]);
    console.log('\nChaîne(s) autorisée(s) :', chaines.map(x => x[1] + ' (' + x[0] + ')').join(', ') || 'aucune');
    if (!chaines.some(x => x[0] === CHAINE)) { console.error('\n✗ Ce n\'est PAS la chaîne « ' + quelle.nom + ' » : RIEN n\'a été enregistré. Relancez et choisissez le bon compte / la bonne chaîne.'); process.exit(1); }
    if (quelle.client) { secret('YT_CLIENT_ID', env.YOUTUBE_CLIENT_ID); secret('YT_CLIENT_SECRET', env.YOUTUBE_CLIENT_SECRET); }
    secret(quelle.refresh, t.refresh_token); secret(quelle.canal, CHAINE);
    console.log('\nTerminé. Aucun jeton affiché.');
    process.exit(0);
  } catch (e) { console.error('Erreur :', e.message); process.exit(1); }
});
serveur.listen(PORT, () => {
  console.log('Autorisation YouTube — Algeria Tech by Basta\nUne fenêtre Google va s\'ouvrir. Si ce n\'est pas le cas, ouvrez ce lien :\n\n' + url + '\n');
  const nav = process.env.YT_BROWSER;          // ex. chemin de firefox.exe : ouvre Google dans le navigateur où le bon compte est connecté
  exec(nav ? 'start "" "' + nav + '" "' + url + '"' : 'start "" "' + url + '"');
});
