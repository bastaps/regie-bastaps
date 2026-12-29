// Passerelle : tout le site est réservé à la session de connexion, sauf la page de connexion,
// l'API de connexion et les points d'accès de l'exécuteur GitHub (qui exigent leur propre clé).
import { readSession } from './_lib/auth.js';
const LIBRE = /^\/(login(\.html)?\/?$|api\/login|api\/exec\/|robots\.txt|favicon|tiktok-verif\/|api\/declencher)/;
export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  if (LIBRE.test(url.pathname)) return next();
  if (!(await readSession(request, env))) {
    if (url.pathname.startsWith('/api/')) return new Response(JSON.stringify({ error: 'Non autorisé.' }), { status: 401, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
    return Response.redirect(url.origin + '/login', 302);
  }
  return next();
}
