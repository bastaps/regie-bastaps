// Déclencheur fiable : un Worker Cloudflare (cron toutes les 10 minutes) appelle ce point d'accès pour lancer le robot de la Régie
// sans attendre les retards de GitHub (3 à 6 h). Il ne fait que lancer le workflow ; le robot ne publie que ce que la Régie a approuvé.
import { json } from '../_lib/auth.js';

const MOTEUR = 'bastaps/algeria-tech-moteur', WORKFLOWS = ['regie-executer.yml', 'tiktok-jour.yml'];

export async function onRequestPost({ request, env }) {
  if (!env.DECLENCHE_KEY || request.headers.get('X-Declenche-Key') !== env.DECLENCHE_KEY) return json({ error: 'Non autorisé.' }, 401);
  if (!env.GH_DISPATCH_TOKEN) return json({ error: 'GH_DISPATCH_TOKEN absent.' }, 503);
  let b = {}; try { b = await request.json(); } catch (_) {}
  const WORKFLOW = WORKFLOWS.includes(b.workflow) ? b.workflow : WORKFLOWS[0];
  const r = await fetch(`https://api.github.com/repos/${MOTEUR}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'regie-declencheur', 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify({ ref: 'main' }),
  });
  return json({ ok: r.status === 204, github: r.status }, r.status === 204 ? 200 : 502);
}
