#!/usr/bin/env node
// Autorisation UNIQUE de la chaîne YouTube « Algeria Tech by Basta » pour le robot GitHub (rien n'est jamais affiché).
//   node tools/youtube-token.js [chemin du .env du site]       (défaut : E:\algeria-tech\.env)
// Déroulement :
//  1. lit YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET dans le .env du site (sans les afficher) ;
//  2. ouvre Google : l'utilisateur choisit le compte PROPRIÉTAIRE de la chaîne Algeria Tech et autorise ;
//  3. vérifie que le jeton appartient bien à la chaîne attendue (UClxyZdj4n6tbTh9EPmr-z1Q) — sinon RIEN n'est enregistré ;
//  4. pose les secrets dans le dépôt moteur GitHub : YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN, YT_CHANNEL_ID.
// Le .env du site (utilisé par le Hub) n'est JAMAIS modifié : la chaîne du Hub reste inchangée.
const http = require('http'), https = require('https'), fs = require('fs'), { spawnSync, exec } = require('child_process');
const CHAINE = 'UClxyZdj4n6tbTh9EPmr-z1Q', MOTEUR = 'bastaps/algeria-tech-moteur', PORT = 8765;
const envPath = process.argv[2] || 'E:\\algeria-tech\\.env';
const env = {};
for (const l of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) { const m = l.match(/^(YOUTUBE_[A-Z_]+)=(.*)$/); if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, ''); }
if (!env.YOUTUBE_CLIENT_ID || !env.YOUTUBE_CLIENT_SECRET) { console.error('YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET introuvables dans ' + envPath); process.exit(1); }
const REDIRECT = 'http://localhost:' + PORT;
const SCOPES = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly'];   // envoi + lecture seule (vérifier la chaîne)

const post = (url, form) => new Promise((res, rej) => {
  const u = new URL(url), d = new URLSearchParams(form).toString();
  const r = https.request({ hostname: u.hostname, path: u.pathname, method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Content-Length': Buffer.byteLength(d) } }, (x) => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); });
  r.on('error', rej); r.end(d);
});
const get = (url, tok) => new Promise((res, rej) => {
  https.get(url, { headers: { Authorization: 'Bearer ' + tok } }, (x) => { let b = ''; x.on('data', c => b += c); x.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(e); } }); }).on('error', rej);
});
function secret(nom, valeur) {
  const r = spawnSync('gh', ['secret', 'set', nom, '--repo', MOTEUR], { input: valeur, encoding: 'utf8', shell: process.platform === 'win32' });
  if (r.status !== 0) { console.error('  ✗ échec GitHub :', nom, (r.stderr || '').split('\n')[0]); process.exit(1); }
  console.log('  ✓ GitHub (moteur) :', nom);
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
    if (!chaines.some(x => x[0] === CHAINE)) { console.error('\n✗ Ce n\'est PAS la chaîne Algeria Tech by Basta : RIEN n\'a été enregistré. Relancez et choisissez le bon compte / la bonne chaîne.'); process.exit(1); }
    secret('YT_CLIENT_ID', env.YOUTUBE_CLIENT_ID); secret('YT_CLIENT_SECRET', env.YOUTUBE_CLIENT_SECRET); secret('YT_REFRESH_TOKEN', t.refresh_token); secret('YT_CHANNEL_ID', CHAINE);
    console.log('\nTerminé. Aucun jeton affiché.');
    process.exit(0);
  } catch (e) { console.error('Erreur :', e.message); process.exit(1); }
});
serveur.listen(PORT, () => {
  console.log('Autorisation YouTube — Algeria Tech by Basta\nUne fenêtre Google va s\'ouvrir. Si ce n\'est pas le cas, ouvrez ce lien :\n\n' + url + '\n');
  exec('start "" "' + url + '"');
});
