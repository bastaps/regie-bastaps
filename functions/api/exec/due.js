// Point d'accès de l'exécuteur GitHub : ce qui est à faire maintenant (clé X-Exec-Key obligatoire).
import { json, requireExec } from '../../_lib/auth.js';
import { lireFile, lireRegles, AUTO, bloque } from '../../_lib/file.js';
import { DEJA_PUBLIES } from '../../_lib/contenu.js';
export async function onRequestGet({ request, env }) {
  const g = await requireExec(request, env); if (g.error) return g.error;
  const maintenant = new Date().toISOString().slice(0, 16);              // UTC
  const file = await lireFile(env);
  const regles = await lireRegles(env);                                                   // « culture:fb » / « culture:yt » = publication automatique des fiches prêtes (activée par l'utilisateur)
  const jourAlger = (iso) => new Date(new Date(iso).getTime() + 3600e3).toISOString().slice(0, 10);
  const echu = (it) => new Date(it.date + ':00+01:00').toISOString().slice(0, 16) <= maintenant;   // date saisie = heure d'Alger
  const due = file.filter(it => {
    if (bloque(it) && ['programme', 'pret'].includes(it.statut)) return false;           // règle « pas de Maroc » / retenue : jamais envoyé
    if (it.source === 'culture' && it.marque === 'at') return false;                       // jamais de culture sur Algeria Tech
    if (it.marque === 'bd' && it.source !== 'culture') return false;                     // Bab Djdid : jamais d'envoi (seulement la préparation d'une fiche culture à approuver)
    if (it.source === 'culture') {
      if (it.rappel && !it.rappel_fait && ['pret', 'a_valider'].includes(it.statut) && it.resultat && it.resultat.paquet && it.reseau === 'tt' && echu(it)) return true;   // rappel ntfy « à publier maintenant » (TikTok)
      if (it.statut === 'a_valider' && !(it.resultat && it.resultat.paquet) && echu(it)) return true;   // préparation du paquet (et, si « prête » et règle active, publication Algerian Mosaic)
      // fiche déjà prête ou approuvée par l'utilisateur : publication automatique SEULEMENT sur Algerian Mosaic (Facebook, YouTube) et si la règle est active
      const paq = !!(it.resultat && it.resultat.paquet);
      if (it.statut === 'pret' && it.maintenant && paq && (it.marque === 'am' ? ['fb', 'yt'].includes(it.reseau) : it.marque === 'bd' && it.reseau === 'yt')) return true;   // « Publier maintenant » : clic de l'utilisateur dans la Régie
      return it.statut === 'pret' && it.marque === 'am' && ['fb', 'yt'].includes(it.reseau) && !!regles['culture:' + it.reseau] && paq && echu(it);
    }
    if (!AUTO.has(it.marque + ':' + it.reseau)) {                                        // réseau manuel : le robot PRÉPARE seulement le paquet
      return it.marque === 'at' && it.source !== 'manuel' && it.statut === 'manuel' && !(it.resultat && it.resultat.paquet) && echu(it);
    }
    if (it.statut === 'retrait') return true;
    return it.statut === 'programme' && echu(it);
  }).slice(0, 10).map(it => {
    if (it.source === 'culture') return { ...it, action: it.rappel && !it.rappel_fait && it.reseau === 'tt' && it.resultat && it.resultat.paquet ? 'rappeler' : it.statut === 'pret' ? 'publier' : 'preparer', culture_auto: it.marque === 'am' && !!regles['culture:' + it.reseau],
      yt_aujourdhui: file.filter(x => x.source === 'culture' && x.marque === 'am' && x.reseau === 'yt' && x.statut === 'publie' && x.resultat && x.resultat.ts && jourAlger(x.resultat.ts) === jourAlger(new Date().toISOString())).length, deja: file.filter(x => x.source === 'culture' && x.cid && x.reseau === it.reseau && x.marque === it.marque && x.id !== it.id).map(x => x.cid) };   // par compte
    if (AUTO.has(it.marque + ':' + it.reseau)) {
      // contenus déjà publiés (Régie + avant la Régie) : le robot ne les republie jamais
      const deja = [...(DEJA_PUBLIES[it.source] || []), ...file.filter(x => x.cid && x.source === it.source && x.reseau === it.reseau && ['publie', 'fait'].includes(x.statut) && x.id !== it.id).map(x => x.cid)];   // par réseau
      return { ...it, deja };
    }
    // identifiants déjà préparés pour ce réseau (évite de proposer deux fois le même contenu)
    const deja = file.filter(x => x.reseau === it.reseau && x.source === it.source && x.resultat && x.resultat.paquet).map(x => x.resultat.paquet.id);
    return { ...it, action: 'preparer', deja };
  });
  return json({ items: due });
}
