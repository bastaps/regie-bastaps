// Liens et état des comptes (3 marques × 4 réseaux), éditables depuis la page. Aucun mot de passe n'y est stocké.
import { json, requireSession } from '../_lib/auth.js';
export async function onRequestGet({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  let v = null; try { v = JSON.parse(await env.REGIE.get('liens') || 'null'); } catch (_) {}
  return json({ liens: v });
}
export async function onRequestPost({ request, env }) {
  const g = await requireSession(request, env); if (g.error) return g.error;
  let b = {}; try { b = await request.json(); } catch (_) { return json({ error: 'Corps invalide.' }, 400); }
  const propre = {};
  for (const m of ['at', 'am', 'bd']) {
    propre[m] = {};
    for (const r of ['fb', 'yt', 'tt', 'ig']) {
      const c = (b.liens && b.liens[m] && b.liens[m][r]) || {};
      const url = String(c.url || '').trim().slice(0, 300);
      propre[m][r] = { url: /^https?:\/\//i.test(url) ? url : '', etat: ['a_creer', 'cree', 'configure', 'actif'].includes(c.etat) ? c.etat : 'a_creer' };
    }
  }
  await env.REGIE.put('liens', JSON.stringify(propre));
  return json({ success: true });
}
