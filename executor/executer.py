"""Exécuteur de la Régie (lancé par GitHub Actions, dépôt moteur).

Interroge la Régie en ligne (clé X-Exec-Key), exécute ce qui est échu et rend compte.
Version actuelle : Facebook d'Algeria Tech uniquement. Aucune publication publique sans que l'élément soit en mode « reel »
(posé par l'utilisateur dans la Régie) ; sinon la publication est NON publique (published=false).

Variables d'environnement : REGIE_URL, REGIE_EXEC_KEY, FB_PAGE_TOKEN, FB_PAGE_ID (jamais affichées).
Le dépôt du site (bastaps/algeria-tech) doit être extrait dans le dossier courant (scripts/facebook/publier_facebook.py).
"""
import json, os, re, subprocess, sys, urllib.error, urllib.request
from datetime import datetime, timedelta, timezone

ALGER = timezone(timedelta(hours=1))
URL = os.environ.get("REGIE_URL", "https://regie-bastaps.pages.dev").rstrip("/")
CLE = os.environ.get("REGIE_EXEC_KEY", "")
SCRIPT = "scripts/facebook/publier_facebook.py"


def regie(methode, chemin, corps=None):
    data = json.dumps(corps).encode() if corps is not None else None
    req = urllib.request.Request(URL + chemin, data=data, method=methode,
                                 headers={"X-Exec-Key": CLE, "User-Agent": "Mozilla/5.0", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def rapport(it, statut, msg, post=None):
    corps = {"id": it["id"], "statut": statut, "msg": msg[:380]}
    if post:
        corps["post"] = post
    try:
        regie("POST", "/api/exec/report", corps)
    except Exception as e:
        print("Rapport impossible :", getattr(e, "code", e))


def creneau(it):
    """8, 14 ou 18 selon l'heure d'Alger prévue (même règle que le workflow facebook-articles)."""
    h = int(it["date"][11:13])
    return 8 if h <= 10 else 14 if h <= 15 else 18


def lancer(args):
    p = subprocess.run([sys.executable, SCRIPT] + args, capture_output=True, text=True, timeout=600)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def traiter(it):
    reel = it.get("mode") == "reel"
    if it["statut"] == "retrait":
        post = (it.get("resultat") or {}).get("post")
        if not post:
            return rapport(it, "retire", "Aucune publication à retirer.")
        code, sortie = lancer(["--supprimer", post])
        return rapport(it, "retire" if code == 0 else "echec", "Retirée de la Page." if code == 0 else "Retrait impossible : " + sortie[-200:])
    if it["source"] in ("article", "flash", "express"):
        args = ["--type", it["source"], "--creneau", str(creneau(it))] + ([] if reel else ["--brouillon"])
        code, sortie = lancer(args)
        if code == 2:
            return rapport(it, "saute", "Rien de neuf à publier pour ce créneau.")
        m = re.search(r"Publication : (\S+)", sortie)
        if code != 0 or not m:
            return rapport(it, "echec", "Échec : " + re.sub(r"\s+", " ", sortie)[-250:])
        return rapport(it, "publie" if reel else "essai_ok", "Publié sur la Page." if reel else "Essai non public créé.", m.group(1))
    # Publication manuelle : texte + média (URL) saisis dans la Régie
    sys.path.insert(0, os.path.dirname(SCRIPT))
    import publier_facebook as fb
    jeton, page = os.environ["FB_PAGE_TOKEN"], os.environ["FB_PAGE_ID"]
    extra = {} if reel else {"published": "false"}
    texte = ((it.get("titre") or "") + ("\n\n" if it.get("titre") and it.get("texte") else "") + (it.get("texte") or "")).strip()
    media = (it.get("media") or "").strip()
    if media and not fb.en_ligne(media):
        return rapport(it, "echec", "Média introuvable en ligne (le lien doit être public).")
    if media and re.search(r"\.(mp4|mov|webm)(\?|$)", media, re.I):
        r = fb.graph("POST", f"{page}/videos", file_url=media, description=texte, access_token=jeton, **extra)
    elif media:
        r = fb.graph("POST", f"{page}/photos", url=media, caption=texte, access_token=jeton, **extra)
    elif reel:
        r = fb.graph("POST", f"{page}/feed", message=texte, access_token=jeton)
    else:
        return rapport(it, "echec", "Publication texte seule : pas d'essai non public possible ; ajoutez un média ou passez en réel.")
    pid = r.get("post_id") or r.get("id")
    rapport(it, "publie" if reel else "essai_ok", "Publié sur la Page." if reel else "Essai non public créé.", pid)


def main():
    if not CLE:
        print("REGIE_EXEC_KEY manquante.")
        sys.exit(1)
    try:
        due = regie("GET", "/api/exec/due").get("items", [])
    except urllib.error.HTTPError as e:
        print("Régie injoignable ou refusée :", e.code)
        sys.exit(1)
    print(f"{datetime.now(ALGER):%d/%m %H:%M} (Alger) — {len(due)} élément(s) à traiter.")
    for it in due:
        print(f"- {it['id']} {it['marque']}/{it['reseau']} {it['date']} {it['source']} mode={it.get('mode')} statut={it['statut']}")
        try:
            traiter(it)
        except SystemExit:
            rapport(it, "echec", "Échec côté Facebook (voir l'exécution GitHub).")
        except Exception as e:
            rapport(it, "echec", "Erreur : " + str(e)[:200])


if __name__ == "__main__":
    main()
