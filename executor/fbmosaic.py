"""Page Facebook « Algerian Mosaic » (id 1557074457479264) — stdlib uniquement.

Secrets GitHub (dépôt moteur) : FB_PAGE_TOKEN_MOSAIC, FB_PAGE_ID_MOSAIC. Aucun jeton n'est jamais affiché.
« essai » = publication NON publique (published=false) ; « reel » = publique (confirmation de l'utilisateur dans la Régie).
CLI : python fbmosaic.py verifier <id> | supprimer <id>
"""
import json, os, re, sys, urllib.error, urllib.parse, urllib.request

G = "https://graph.facebook.com/v21.0"
UA = {"User-Agent": "Mozilla/5.0"}


class FbErreur(Exception):
    pass


def configure():
    return bool(os.environ.get("FB_PAGE_TOKEN_MOSAIC") and os.environ.get("FB_PAGE_ID_MOSAIC"))


def graph(methode, chemin, **p):
    p["access_token"] = os.environ["FB_PAGE_TOKEN_MOSAIC"]
    url, data = f"{G}/{chemin}", None
    if methode == "GET":
        url += "?" + urllib.parse.urlencode(p)
    else:
        data = urllib.parse.urlencode(p).encode()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, method=methode, headers=UA), timeout=120) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            err = json.loads(e.read().decode("utf-8", "replace")).get("error", {})
            raise FbErreur(f"Graph {e.code} ({err.get('code')}) : {str(err.get('message', ''))[:200]}")
        except ValueError:
            raise FbErreur(f"HTTP {e.code}")


def en_ligne(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD", headers=UA), timeout=25) as r:
            return r.status == 200
    except Exception:
        return False


def publier(texte, media, reel):
    """Retourne l'identifiant renvoyé par l'API."""
    page, extra = os.environ["FB_PAGE_ID_MOSAIC"], ({} if reel else {"published": "false"})
    if media and not en_ligne(media):
        raise FbErreur("Média introuvable en ligne (le lien doit être public).")
    if media and re.search(r"\.(mp4|mov|webm)(\?|$)", media, re.I):
        r = graph("POST", f"{page}/videos", file_url=media, description=texte, **extra)
    elif media:
        r = graph("POST", f"{page}/photos", url=media, caption=texte, **extra)
    elif reel:
        r = graph("POST", f"{page}/feed", message=texte)
    else:
        raise FbErreur("Texte seul : pas d'essai non public possible ; ajoutez un média ou passez en réel.")
    return r.get("post_id") or r.get("id")


def supprimer(ident):
    return graph("DELETE", ident)


def verifier(ident):
    for champs in ("published,status,created_time,description,permalink_url", "is_published,created_time,message,permalink_url", "id,created_time,name,link"):
        try:
            r = graph("GET", ident, fields=champs)
            r["description"] = (r.get("description") or r.get("message") or r.get("name") or "")[:120]
            if "published" not in r and "is_published" not in r:        # photo : preuve par absence des photos publiées de la Page
                fil = graph("GET", f"{os.environ['FB_PAGE_ID_MOSAIC']}/photos", type="uploaded", fields="id", limit=100)
                r["dans_les_photos_publiees_de_la_page"] = any(x.get("id") == ident for x in fil.get("data", []))
            return r
        except FbErreur:
            continue
    raise FbErreur("Publication introuvable (supprimée ou identifiant incorrect).")


if __name__ == "__main__":
    if not configure():
        print("Secrets Algerian Mosaic absents.")
        sys.exit(1)
    cmd, ident = sys.argv[1], sys.argv[2]
    print(json.dumps(verifier(ident) if cmd == "verifier" else supprimer(ident), ensure_ascii=False))
