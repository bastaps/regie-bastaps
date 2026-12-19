// Vérification TikTok : le fichier « tiktok<code>.txt » est fabriqué à la volée avec le bon contenu, quel que soit le code demandé.
export async function onRequest({ params }) {
  const m = /^tiktok([A-Za-z0-9]{8,64})\.txt$/.exec(String(params.fichier || ''));
  if (!m) return new Response('Not found', { status: 404 });
  return new Response('tiktok-developers-site-verification=' + m[1], { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}
