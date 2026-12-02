// Point d'accès de l'exécuteur GitHub : ce qui est à faire maintenant (clé X-Exec-Key obligatoire).
import { json, requireExec } from '../../_lib/auth.js';
import { lireFile, AUTO } from '../../_lib/file.js';
export async function onRequestGet({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  const maintenant = new Date().toISOString().slice(0, 16);              // UTC
  const file = await lireFile(env);
  const due = file.filter(it => {
    if (it.marque === 'bd' || !AUTO.has(it.marque + ':' + it.reseau)) return false;     // Bab Djdid : jamais ; seuls les réseaux automatiques
    if (it.statut === 'retrait') return true;
    if (it.statut !== 'programme') return false;
    const utc = new Date(it.date + ':00+01:00').toISOString().slice(0, 16);              // date saisie = heure d'Alger
    return utc <= maintenant;
  }).slice(0, 10);
  return json({ items: due });
}
