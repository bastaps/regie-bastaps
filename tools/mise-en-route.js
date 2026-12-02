#!/usr/bin/env node
// Mise en route des secrets de la Régie — rien n'est jamais affiché ni écrit dans un fichier suivi par Git.
//   node tools/mise-en-route.js          : demande l'identifiant et le mot de passe (masqué), puis pose les 4 secrets
//                                          dans Cloudflare Pages (projet regie-bastaps) et REGIE_EXEC_KEY dans GitHub (dépôt moteur).
//   node tools/mise-en-route.js --local  : écrit .dev.vars (ignoré par Git) pour tester en local avec « wrangler pages dev ».
// Prérequis (mode en ligne) : « npx wrangler login » fait, projet Pages « regie-bastaps » créé, « gh » connecté.
const crypto = require('crypto');
const readline = require('readline');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const PROJET = 'regie-bastaps', MOTEUR = 'bastaps/algeria-tech-moteur';
const local = process.argv.includes('--local');

function askHidden(q) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(q)) process.stdout.write(s); };
    rl.question(q, (a) => { rl.close(); process.stdout.write('\n'); resolve(a); });
  });
}
function ask(q) { return new Promise((r) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); r(a.trim()); }); }); }
function pose(cmd, args, valeur) {
  const r = spawnSync(cmd, args, { input: valeur, encoding: 'utf8', shell: process.platform === 'win32' });
  if (r.status !== 0) { console.error('  ✗ échec :', args.slice(0, 4).join(' ')); console.error((r.stderr || '').split('\n').slice(0, 3).join('\n')); process.exit(1); }
}

(async () => {
  const user = await ask('Identifiant de la Régie : ');
  const p1 = await askHidden('Mot de passe (12 caractères minimum) : ');
  if (p1.length < 12) { console.error('Trop court : 12 caractères minimum.'); process.exit(1); }
  const p2 = await askHidden('Confirmez le mot de passe : ');
  if (p1 !== p2) { console.error('Les deux saisies diffèrent.'); process.exit(1); }
  const salt = crypto.randomBytes(16), iter = 100000;
  const hash = 'pbkdf2$' + iter + '$' + salt.toString('base64') + '$' + crypto.pbkdf2Sync(p1, salt, iter, 32, 'sha256').toString('base64');
  const secrets = { ADMIN_USER: user, ADMIN_PASSWORD_HASH: hash, SESSION_SECRET: crypto.randomBytes(48).toString('base64url'), EXEC_KEY: crypto.randomBytes(32).toString('base64url') };

  if (local) {
    fs.writeFileSync(path.join(__dirname, '..', '.dev.vars'), Object.entries(secrets).map(([k, v]) => k + '="' + v + '"').join('\n') + '\n');
    console.log('.dev.vars écrit (ignoré par Git).'); return;
  }
  for (const [k, v] of Object.entries(secrets)) {
    pose('npx', ['wrangler', 'pages', 'secret', 'put', k, '--project-name', PROJET], v);
    console.log('  ✓ Cloudflare :', k);
  }
  pose('gh', ['secret', 'set', 'REGIE_EXEC_KEY', '--repo', MOTEUR], secrets.EXEC_KEY);
  console.log('  ✓ GitHub (moteur) : REGIE_EXEC_KEY');
  console.log('\nTerminé. Aucun secret affiché.');
})();
