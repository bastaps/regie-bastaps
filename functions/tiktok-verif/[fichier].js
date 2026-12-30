// Vérification TikTok : le fichier « tiktok<code>.txt » est fabriqué à la volée avec le bon contenu, quel que soit le code demandé.
export async function onRequest({ params, request, env, next }) {
  const m = /^tiktok([A-Za-z0-9]{8,64})\.txt$/.exec(String(params.fichier || ''));
  if (!m) return env.ASSETS ? env.ASSETS.fetch(request) : next();      // les autres pages (privacy, terms, callback) restent des fichiers statiques
  return new Response('tiktok-developers-site-verification=' + m[1], { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}
