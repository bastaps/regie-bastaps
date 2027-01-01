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


def rapport(it, statut, msg, post=None, paquet=None, cid=None, meta=None, rappel_fait=False):
    corps = {"id": it["id"], "statut": statut, "msg": msg[:380]}
    if rappel_fait:
        corps["rappel_fait"] = True
    if meta:
        corps["meta"] = meta
    if cid:
        corps["cid"] = cid
    if post:
        corps["post"] = post
    if paquet:
        corps["paquet"] = paquet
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


RESEAU_NOM = {"yt": "YouTube", "tt": "TikTok", "ig": "Instagram", "fb": "Facebook"}
UTM_SRC = {"yt": "youtube", "tt": "tiktok", "ig": "instagram"}
NL2 = chr(10) * 2


class Saute(Exception):
    pass


# RÈGLE DE L'UTILISATEUR (19/12/2026) : aucune vidéo ne mentionne le Maroc (patrimoine, histoire, culture, flash, 30 s, tout).
RE_MAROC = re.compile(r"maroc|moroc|المغرب|مغربي", re.I)


def mentionne_maroc(*textes):
    return bool(RE_MAROC.search(" ".join(str(t or "") for t in textes)))


CULTURE_IGNOREES = {"20261217-wiki-monde-1776-12-18"}      # fiche de test : jamais préparée


def paquet_culture(it):
    """Flash Culture (data/culture-latest.json) : légende complète fournie par la fiche + mention IA obligatoire. Rien n'est publié."""
    liste = sorted(json.load(open("data/culture-latest.json", encoding="utf-8")), key=lambda e: e.get("publishedAt", ""), reverse=True)
    deja = set(it.get("deja") or []) | CULTURE_IGNOREES
    liste = [x for x in liste if x.get("id") not in CULTURE_IGNOREES and not mentionne_maroc(x.get("titre"), x.get("texte"))]      # jamais de fiche qui évoque le Maroc
    def recent(x):
        try:
            return (datetime.now(timezone.utc) - datetime.fromisoformat(x["publishedAt"].replace("Z", "+00:00"))).total_seconds() <= 48 * 3600
        except Exception:
            return False
    h = int(it["date"][11:13]) + int(it["date"][14:16]) / 60
    creneau_it = "matin" if h < 12 else "apres-midi" if h < 17 else "soir"          # 3 publications par jour : matin / après-midi / soir
    if it.get("cid"):
        e = next((x for x in liste if x["id"] == it["cid"] and x.get("mp4Url")), None)
    else:
        e = next((x for x in liste if x["id"] not in deja and x.get("mp4Url") and recent(x) and not x.get("reserve") and x.get("creneau") == creneau_it), None) \
            or next((x for x in liste if x["id"] not in deja and x.get("mp4Url") and recent(x) and not x.get("reserve") and not x.get("creneau")), None)     # la réserve ne sort jamais seule
    if not e:
        raise Saute("Aucun Flash Culture récent disponible.")
    texte = (e.get("texte") or e.get("titre") or "").strip()
    if not re.search(r"\bIA\b", texte):
        texte += NL2 + "🤖 Contenu généré avec l'aide de l'IA"
    return {"id": e["id"], "titre": (e.get("titre") or "").strip()[:150], "texte": texte[:2200], "media": e["mp4Url"], "lien": e.get("url") or "", "tags": "", "mots": [],
            "meta": {"rubrique": e.get("rubrique") or "", "sensible": bool(e.get("sensible")), "src": e.get("source") or "", "srcUrl": e.get("url") or "", "poster": e.get("poster") or "",
                     "langue": e.get("langue") or "", "voix": e.get("voix") or "", "reserve": bool(e.get("reserve")),
                     # DÉCISION DE L'UTILISATEUR (18/12/2026) : il veut voir CHAQUE vidéo culture avant toute publication -> approbation
                     # OBLIGATOIRE pour toutes les fiches (« pret » du moteur n'y change rien) tant qu'il n'a pas dit le contraire.
                     "approuver": True}}


def construire_paquet(it):
    """Titre, légende, hashtags, lien et média d'un contenu du site pour un réseau d'Algeria Tech (YouTube, TikTok, Instagram)."""
    if it["source"] == "culture":
        return paquet_culture(it)
    sys.path.insert(0, os.path.dirname(SCRIPT))
    import publier_facebook as fb
    net, src = it["reseau"], it["source"]
    deja, maintenant = set(it.get("deja") or []), datetime.now(ALGER)
    if src == "article":
        a, m = fb.choisir_article(json.load(open("articles-list.json", encoding="utf-8")), deja, None, creneau(it), maintenant)
        if not a:
            raise Saute("Aucun article récent avec vidéo ou image pour ce créneau.")
        c = fb.cats(a)
        ident, titre, media = a["id"], a["titre"].strip(), m[1]
        extrait = fb.deux_lignes(a["extrait"], 260)
        lien = f"{fb.SITE}/article/{ident}/"
        emoji = fb.EMOJI.get(c[0], "📰") if c else "📰"
        tags = list(dict.fromkeys(["#AlgeriaTech"] + [fb.HASHTAGS[x] for x in c if x in fb.HASHTAGS][:2]))
    else:
        fichier = "data/flash-latest.json" if src == "flash" else "data/express-latest.json"
        liste = sorted(json.load(open(fichier, encoding="utf-8")), key=lambda e: e.get("publishedAt", ""), reverse=True)
        def recent(x):             # contenu quotidien : jamais une vidéo de plus de 24 h (pas de « vieux » flash republié par défaut)
            try:
                return (datetime.now(timezone.utc) - datetime.fromisoformat(x["publishedAt"].replace("Z", "+00:00"))).total_seconds() <= 24 * 3600
            except Exception:
                return False
        if it.get("cid"):          # contenu précis demandé dans la Régie (ex. lancement officiel)
            e = next((x for x in liste if x["id"] == it["cid"] and x.get("mp4Url")), None)
        else:
            e = next((x for x in liste if x["id"] not in deja and x.get("mp4Url") and recent(x) and not mentionne_maroc(x.get("titre"), x.get("texte"))), None)
        if not e:
            raise Saute("Aucune vidéo récente disponible.")
        if mentionne_maroc(e.get("titre"), e.get("texte")):
            raise Saute("Vidéo écartée : le texte mentionne le Maroc (règle de l'utilisateur).")
        nom = "Flash Info" if src == "flash" else "L'info en 30 s"
        court = re.sub(r"^Flash Info\s*[·—-]\s*", "", e["titre"].strip())
        ident, titre, media = e["id"], f"{nom} — {court}", e["mp4Url"]
        extrait, lien, emoji = "Toute l'actualité tech d'Algérie et du monde.", fb.SITE + "/", "🎬"
        tags = ["#AlgeriaTech", "#FlashInfo" if src == "flash" else "#Info30s", "#Tech"]
    url = lien + "?" + urllib.parse.urlencode({"utm_source": UTM_SRC[net], "utm_medium": "social", "utm_campaign": "algeria_tech", "utm_content": src})
    t = " ".join(tags)
    if net == "yt":
        invite = "Lire l'article" if src == "article" else "Toute l'actualité"
        texte = NL2.join([extrait, f"👉 {invite} : {url}", t,
                          "Contenu produit avec l'aide de l'intelligence artificielle, d'après des sources vérifiées."])
        titre_net = titre[:95]
    else:
        texte = NL2.join([f"{emoji} {titre}", extrait, "🔗 Lien dans la bio", "🤖 Contenu généré avec l'aide de l'IA", t])
        titre_net = titre
    return {"id": ident, "titre": titre_net, "texte": texte[:2200], "media": media, "lien": url, "tags": t, "mots": [x.lstrip("#") for x in tags]}


def publier_culture(it, paquet, meta=None):
    """Fiche culture PRÊTE (sans approbation requise) ou APPROUVÉE par l'utilisateur, sur Algerian Mosaic uniquement, et seulement si la règle
    automatique est activée dans la Régie (« culture:fb » / « culture:yt »). Bab Djdid : jamais (préparation seulement)."""
    net, titre, texte, media = it["reseau"], paquet["titre"], paquet["texte"], paquet["media"]
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    try:
        if net == "fb":
            import fbmosaic as fm
            if not fm.configure():
                return rapport(it, "echec", "Page Algerian Mosaic non configurée.", paquet=paquet, meta=meta)
            pid = fm.publier(texte, media, True)
            msg = "Publié sur la Page Facebook Algerian Mosaic."
        else:
            import youtube as yt
            suf = "_BABDJDID" if it.get("marque") == "bd" else "_MOSAIC"
            if suf == "_MOSAIC" and it.get("yt_aujourdhui", 0) >= 1 and not it.get("maintenant"):
                return rapport(it, "saute", "YouTube @algerianmosaic : 1 vidéo par jour maximum (déjà publiée aujourd'hui).", paquet=paquet, meta=meta)
            if not yt.configure(suf):
                return rapport(it, "echec", "YouTube " + ("Bab Djdid" if suf == "_BABDJDID" else "Algerian Mosaic") + " non configuré (autorisation à refaire).", paquet=paquet, meta=meta)
            musique = "histoire" in (it.get("rubrique") or "").lower() or "musique" in (it.get("rubrique") or "").lower() or "style" in (it.get("rubrique") or "").lower()
            tags = ["bab djdid", "histoire de l'Algérie", "1830-1962"] if suf == "_BABDJDID" else ["algerian mosaic", "culture algérienne", "patrimoine", "musique algérienne"]
            pid = yt.envoyer(media, titre, texte, tags, True, suf, categorie="10" if musique and suf == "_MOSAIC" else "27", poster=it.get("poster") or "")
            msg = f"Envoyé sur YouTube {'Bab Djdid' if suf == '_BABDJDID' else 'Algerian Mosaic'} (PUBLIC) : https://youtu.be/{pid}" + (f" · miniature {yt.MINIATURE['etat']}" if yt.MINIATURE.get("etat") else "")
    except Exception as e:
        return rapport(it, "echec", ("Algerian Mosaic : " + str(e))[:230], paquet=paquet, meta=meta)
    rapport(it, "publie", msg, post=pid, cid=paquet["id"], paquet=paquet, meta=meta)


def preparer(it):
    """Réseau non automatique (TikTok, Instagram d'Algeria Tech) : remplit le paquet. Rien n'est publié : l'utilisateur copie le paquet
    depuis la Régie (rappel ntfy envoyé par le workflow)."""
    net = it["reseau"]
    culture = it["source"] == "culture"
    try:
        paquet = construire_paquet(it)
    except Saute as e:
        if culture:       # la vidéo du jour peut ne pas être encore prête : on réessaie au prochain passage pendant 4 h
            try:
                prevu = datetime.strptime(it["date"], "%Y-%m-%dT%H:%M").replace(tzinfo=ALGER)
                if datetime.now(ALGER) - prevu < timedelta(hours=4):
                    return
            except Exception:
                pass
        return rapport(it, "saute", str(e))
    paquet.pop("mots", None)
    meta = paquet.pop("meta", None)
    if culture:       # Flash Culture : le robot PRÉPARE seulement (aucune publication) ; approbation obligatoire si « a_approuver » ou sensible
        if meta.get("approuver"):
            rapport(it, "a_valider", "Flash Culture prêt : à APPROUVER dans la Régie" + (" (sujet SENSIBLE : source à vérifier)" if meta.get("sensible") else "") + ".", paquet=paquet, meta=meta)
            mention = " — SENSIBLE" if meta.get("sensible") else ""
            ligne = f"Flash Culture à APPROUVER{mention} : {paquet['titre'][:80]}"
        elif it.get("marque") == "am" and net in ("fb", "yt") and it.get("culture_auto"):
            return publier_culture(it, paquet, meta)       # fiche PRÊTE + règle automatique active : publication sur Algerian Mosaic
        else:
            rapport(it, "pret", "Flash Culture prêt (sans approbation requise) : paquet à publier à la main sur TikTok.", paquet=paquet, meta=meta)
            ligne = f"Flash Culture PRÊT ({RESEAU_NOM[net]}) : {paquet['titre'][:80]}"
        with open("rappel.txt", "a", encoding="utf-8") as f:
            f.write(ligne + chr(10))
        return
    rapport(it, "pret", f"Paquet {RESEAU_NOM[net]} prêt.", paquet=paquet)
    with open("rappel.txt", "a", encoding="utf-8") as f:
        f.write(f"{RESEAU_NOM[net]} — {it['date'][11:16]} : {paquet['titre'][:80]}" + chr(10))


def traiter_youtube(it):
    """YouTube d'Algeria Tech : « essai » = envoi PRIVÉ, « reel » = PUBLIC (décision de l'utilisateur dans la Régie)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import youtube as yt
    if not yt.configure():
        return rapport(it, "echec", "YouTube non configuré : l'autorisation unique de la chaîne Algeria Tech n'est pas encore faite.")
    if it["statut"] == "retrait":
        return rapport(it, "echec", "Retrait YouTube : à faire à la main dans YouTube Studio (le robot ne supprime pas de vidéo).")
    reel = it.get("mode") == "reel"
    if (it.get("texte") or "").strip() and (it.get("media") or "").strip() and it.get("cid"):      # contenu figé : publié tel quel
        titre, texte, media, cid, mots = (it.get("titre") or it["texte"].splitlines()[0]), it["texte"], it["media"], it["cid"], ["algeria tech", "actualité tech", "algérie"]
    else:
        try:
            p = construire_paquet(it)
        except Saute as e:
            return rapport(it, "saute", str(e))
        titre, texte, media, cid, mots = p["titre"], p["texte"], p["media"], p["id"], [m.lower() for m in p["mots"]]
    try:
        vid = yt.envoyer(media, titre, texte, mots, reel)
    except Exception as e:
        return rapport(it, "echec", "YouTube : " + str(e)[:200])
    rapport(it, "publie" if reel else "essai_ok", f"Envoyé sur YouTube ({'PUBLIC' if reel else 'privé'}) : https://youtu.be/{vid}", post=vid, cid=cid)


def traiter_mosaic(it):
    """Page Facebook Algerian Mosaic : essai = publication NON publique ; réel = publique (décision de l'utilisateur dans la Régie)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import fbmosaic as fm
    if not fm.configure():
        return rapport(it, "echec", "Page Algerian Mosaic non configurée (secrets FB_PAGE_TOKEN_MOSAIC / FB_PAGE_ID_MOSAIC).")
    try:
        if it["statut"] == "retrait":
            post = (it.get("resultat") or {}).get("post")
            if not post:
                return rapport(it, "retire", "Aucune publication à retirer.")
            fm.supprimer(post)
            return rapport(it, "retire", "Retirée de la Page Algerian Mosaic.")
        reel = it.get("mode") == "reel"
        texte = ((it.get("titre") or "") + (NL2 if it.get("titre") and it.get("texte") else "") + (it.get("texte") or "")).strip()
        pid = fm.publier(texte, (it.get("media") or "").strip(), reel)
    except fm.FbErreur as e:
        return rapport(it, "echec", "Algerian Mosaic : " + str(e)[:220])
    rapport(it, "publie" if reel else "essai_ok", "Publié sur la Page Algerian Mosaic." if reel else "Essai non public créé sur la Page Algerian Mosaic.", pid)


def rappeler(it):
    """Rappel ntfy « à publier maintenant » (TikTok @bastaps) à l'heure prévue : le paquet est déjà prêt dans la Régie."""
    p = (it.get("resultat") or {}).get("paquet") or {}
    with open("rappel.txt", "a", encoding="utf-8") as f:
        f.write(f"TikTok @bastaps — À PUBLIER MAINTENANT : {(p.get('titre') or '')[:80]} (brouillon déjà dans l'appli TikTok : Messages › Notifications système ; sur PC : Régie › Aujourd'hui › Téléverser sur TikTok)" + chr(10))
    rapport(it, it["statut"], "Rappel envoyé.", rappel_fait=True)


def traiter_youtube_mosaic(it):
    """YouTube @algerianmosaic, fiche saisie/figée dans la Régie : « essai » = PRIVÉ, « reel » = PUBLIC (confirmation tapée par l'utilisateur)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import youtube as yt
    if not yt.configure("_MOSAIC"):
        return rapport(it, "echec", "YouTube Algerian Mosaic non configuré (autorisation à refaire).")
    if it["statut"] == "retrait":
        return rapport(it, "echec", "Retrait YouTube : à faire à la main dans YouTube Studio.")
    reel = it.get("mode") == "reel"
    titre, texte, media = (it.get("titre") or "").strip(), (it.get("texte") or "").strip(), (it.get("media") or "").strip()
    if not (titre and texte and media):
        return rapport(it, "echec", "Fiche incomplète : titre, légende et vidéo sont obligatoires pour YouTube.")
    if reel and it.get("yt_aujourdhui", 0) >= 1 and not it.get("maintenant"):
        return rapport(it, "saute", "YouTube @algerianmosaic : 1 vidéo par jour maximum.")
    try:
        vid = yt.envoyer(media, titre, texte, ["algerian mosaic", "culture algérienne", "patrimoine", "musique algérienne"], reel, "_MOSAIC", categorie="27", poster=it.get("poster") or "")
    except Exception as e:
        return rapport(it, "echec", ("YouTube Algerian Mosaic : " + str(e))[:230])
    rapport(it, "publie" if reel else "essai_ok", f"Envoyé sur YouTube Algerian Mosaic ({'PUBLIC' if reel else 'privé'}) : https://youtu.be/{vid}" + (f" · miniature {yt.MINIATURE['etat']}" if yt.MINIATURE.get("etat") else ""), vid)


def traiter(it):
    pq = (it.get("resultat") or {}).get("paquet") or {}
    if it.get("retenue"):
        return rapport(it, "saute", ("Retenue : " + str(it["retenue"]))[:300])
    video = it.get("source") == "culture" or it.get("genre") == "video" or re.search(r"\.(mp4|mov|webm)(\?|$)", (it.get("media") or "") + " " + (pq.get("media") or ""), re.I)
    if video and mentionne_maroc(it.get("titre"), it.get("texte"), pq.get("titre"), pq.get("texte")):
        return rapport(it, "saute", "Retenue : le texte mentionne le Maroc (règle de l'utilisateur : aucune vidéo ne l'évoque).")
    if it.get("marque") == "am" and it.get("reseau") == "yt" and it.get("source") != "culture" and it.get("action") != "preparer":
        return traiter_youtube_mosaic(it)
    if it.get("action") == "rappeler":
        return rappeler(it)
    if it.get("action") == "publier" and it.get("source") == "culture" and it.get("marque") in ("am", "bd"):       # fiche approuvée : publication Algerian Mosaic
        pq = (it.get("resultat") or {}).get("paquet")
        return publier_culture(it, pq) if pq else rapport(it, "echec", "Paquet manquant.")
    if it.get("marque") == "am" and it.get("reseau") == "fb" and it.get("source") != "culture" and it.get("action") != "preparer":
        return traiter_mosaic(it)
    if it.get("action") == "preparer" or it.get("source") == "culture":
        return preparer(it)           # Flash Culture : préparation uniquement, jamais de publication
    if it["marque"] == "at" and it["reseau"] == "yt":
        return traiter_youtube(it)
    reel = it.get("mode") == "reel"
    if it["statut"] == "retrait":
        post = (it.get("resultat") or {}).get("post")
        if not post:
            return rapport(it, "retire", "Aucune publication à retirer.")
        code, sortie = lancer(["--supprimer", post])
        return rapport(it, "retire" if code == 0 else "echec", "Retirée de la Page." if code == 0 else "Retrait impossible : " + sortie[-200:])
    if it["source"] in ("article", "flash", "express"):
        fige = bool((it.get("texte") or "").strip() and (it.get("media") or "").strip() and it.get("cid"))
        if fige:
            # Contenu affiché dans la fiche : publié TEL QUEL (texte, média, identité), jamais re-choisi à l'exécution.
            with open("regie_texte.txt", "w", encoding="utf-8") as f:
                f.write(it["texte"])
            args = ["--type", it["source"], "--fixe", "--ident", it["cid"], "--media-url", it["media"],
                    "--genre", it.get("genre") or ("video" if re.search(r"\.(mp4|mov|webm)(\?|$)", it["media"], re.I) else "photo"),
                    "--texte-fichier", "regie_texte.txt", "--categorie", it.get("cat") or ""] + ([] if reel else ["--brouillon"])
        else:
            # Créneau récurrent sans contenu figé : le robot prend le meilleur contenu du site à l'heure dite.
            args = ["--type", it["source"], "--creneau", str(creneau(it))] + ([] if reel else ["--brouillon"])
            if it.get("deja"):
                args += ["--deja", ",".join(str(x) for x in it["deja"])]
        if fige and it.get("deja"):
            args += ["--deja", ",".join(str(x) for x in it["deja"])]
        code, sortie = lancer(args)
        if code == 2:
            return rapport(it, "saute", "Contenu déjà publié : rien republié." if fige else "Rien de neuf à publier pour ce créneau.")
        m = re.search(r"Publication : (\S+)", sortie)
        if code != 0 or not m:
            return rapport(it, "echec", "Échec : " + re.sub(r"\s+", " ", sortie)[-250:])
        ident = re.search(r"Type : \w+ \| (\S+) \|", sortie)
        return rapport(it, "publie" if reel else "essai_ok", "Publié sur la Page." if reel else "Essai non public créé.", m.group(1), cid=ident.group(1) if ident else None)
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
            rapport(it, "echec", "Échec côté réseau (voir l'exécution GitHub).")
        except Exception as e:
            rapport(it, "echec", "Erreur : " + str(e)[:200])


if __name__ == "__main__":
    main()
