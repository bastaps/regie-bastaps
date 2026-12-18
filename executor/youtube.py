"""Envoi YouTube de la chaîne « Algeria Tech by Basta » (jamais Algerian Mosaic) — stdlib uniquement.

Secrets GitHub (dépôt moteur) : YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN, et YT_CHANNEL_ID (garde-fou :
l'envoi est refusé si le jeton ne correspond pas à cette chaîne). Aucun jeton n'est jamais affiché.
Visibilité : « essai » = PRIVÉE (visible du seul propriétaire) ; « reel » = PUBLIQUE (décision de l'utilisateur dans la Régie).
"""
import json, os, re, tempfile, urllib.error, urllib.parse, urllib.request

UA = {"User-Agent": "Mozilla/5.0"}
API = "https://www.googleapis.com/youtube/v3/"


class YtErreur(Exception):
    pass


def configure(suffixe=""):
    """suffixe : "" = Algeria Tech by Basta ; "_MOSAIC" = Algerian Mosaic (le client OAuth YT_CLIENT_ID / YT_CLIENT_SECRET est partagé)."""
    return all(os.environ.get(k) for k in ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN" + suffixe, "YT_CHANNEL_ID" + suffixe))


def _json(req, timeout=60):
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read().decode("utf-8", "replace")).get("error", "")
            msg = msg.get("message", msg) if isinstance(msg, dict) else msg
        except Exception:
            msg = ""
        raise YtErreur(f"HTTP {e.code} {str(msg)[:160]}")


def access_token(suffixe=""):
    data = urllib.parse.urlencode({"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
                                   "refresh_token": os.environ["YT_REFRESH_TOKEN" + suffixe], "grant_type": "refresh_token"}).encode()
    return _json(urllib.request.Request("https://oauth2.googleapis.com/token", data=data))["access_token"]


def verifier_chaine(tok, suffixe=""):
    """Refuse l'envoi si le jeton n'appartient pas à la chaîne attendue (jamais Algerian Mosaic ni Bab Djdid)."""
    r = _json(urllib.request.Request(API + "channels?part=id,snippet&mine=true", headers={"Authorization": "Bearer " + tok}))
    ids = [(i["id"], i["snippet"]["title"]) for i in r.get("items", [])]
    if os.environ["YT_CHANNEL_ID" + suffixe] not in [i[0] for i in ids]:
        raise YtErreur("Le jeton YouTube ne correspond pas à la chaîne attendue : envoi refusé.")
    return ids[0][1]


def telecharger(url):
    fd, chemin = tempfile.mkstemp(suffix=".mp4")
    with os.fdopen(fd, "wb") as f, urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        while True:
            bloc = r.read(1 << 20)
            if not bloc:
                break
            f.write(bloc)
    return chemin


MINIATURE = {"etat": ""}      # résultat de la dernière tentative de miniature (information, jamais bloquant)


def miniature(tok, video_id, url):
    """Miniature personnalisée (nécessite une chaîne vérifiée par YouTube) : essai simple, jamais bloquant."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            img = r.read()
        req = urllib.request.Request(f"https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={video_id}&uploadType=media", data=img, method="POST",
                                     headers={"Authorization": "Bearer " + tok, "Content-Type": "image/jpeg", "Content-Length": str(len(img))})
        with urllib.request.urlopen(req, timeout=60) as r:
            return "appliquée" if r.status == 200 else f"HTTP {r.status}"
    except Exception as e:
        return "non appliquée (" + str(e)[:60] + ")"


def envoyer(media_url, titre, description, tags, public, suffixe="", categorie="28", poster=""):
    """Retourne l'identifiant de la vidéo YouTube."""
    tok = access_token(suffixe)
    verifier_chaine(tok, suffixe)
    chemin = telecharger(media_url)
    try:
        taille = os.path.getsize(chemin)
        meta = {"snippet": {"title": titre[:100], "description": description[:5000], "tags": (tags or [])[:25], "categoryId": categorie, "defaultLanguage": "fr"},
                "status": {"privacyStatus": "public" if public else "private", "selfDeclaredMadeForKids": False, "embeddable": True,
                           "containsSyntheticMedia": True}}
        req = urllib.request.Request(
            "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", method="POST",
            data=json.dumps(meta).encode(), headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json; charset=UTF-8",
                                                      "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(taille)})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                lieu = r.headers["Location"]
        except urllib.error.HTTPError as e:
            raise YtErreur(f"Ouverture de l'envoi refusée : HTTP {e.code}")
        with open(chemin, "rb") as f:
            put = urllib.request.Request(lieu, data=f.read(), method="PUT", headers={"Content-Type": "video/mp4", "Content-Length": str(taille)})
        rep = _json(put, timeout=900)
        if not rep.get("id"):
            raise YtErreur("YouTube n'a pas renvoyé d'identifiant de vidéo.")
        MINIATURE["etat"] = miniature(tok, rep["id"], poster) if poster else ""
        return rep["id"]
    finally:
        try:
            os.remove(chemin)
        except OSError:
            pass


def verifier_video(video_id, suffixe=""):
    """Lecture seule : chaîne propriétaire, visibilité et déclarations d'une vidéo (aucun jeton affiché)."""
    tok = access_token(suffixe)
    r = _json(urllib.request.Request(API + "videos?part=snippet,status&id=" + urllib.parse.quote(video_id), headers={"Authorization": "Bearer " + tok}))
    items = r.get("items") or []
    if not items:
        raise YtErreur("Vidéo introuvable (ou non visible avec ce jeton).")
    v = items[0]
    return {"chaine": v["snippet"]["channelId"], "titre_chaine": v["snippet"].get("channelTitle"), "titre": v["snippet"]["title"][:100],
            "visibilite": v["status"]["privacyStatus"], "pour_enfants": v["status"].get("selfDeclaredMadeForKids"),
            "contenu_synthetique": v["status"].get("containsSyntheticMedia"), "chaine_attendue": v["snippet"]["channelId"] == os.environ.get("YT_CHANNEL_ID" + suffixe)}


if __name__ == "__main__":
    import sys
    if sys.argv[1] == "chaine":          # python youtube.py chaine _MOSAIC : titre de la chaîne du jeton + conformité à l'identifiant attendu
        suf = sys.argv[2] if len(sys.argv) > 2 else ""
        tok = access_token(suf)
        r = _json(urllib.request.Request(API + "channels?part=id,snippet&mine=true", headers={"Authorization": "Bearer " + tok}))
        print(json.dumps({"chaines": [i["snippet"]["title"] for i in r.get("items", [])], "chaine_attendue": os.environ["YT_CHANNEL_ID" + suf] in [i["id"] for i in r.get("items", [])]}, ensure_ascii=False))
    else:
        print(json.dumps(verifier_video(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ""), ensure_ascii=False))
