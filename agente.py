#!/usr/bin/env python3
"""
Agente de alertas de Actos Publicos Digitales (ABC - Prov. de Buenos Aires).

Consulta las ofertas publicadas, filtra por distrito / nivel / incumbencias
y envia un email con las ofertas NUEVAS (las ya avisadas se guardan en vistos.json).

Uso:
  python agente.py            # corre normalmente (envia email si hay novedades)
  python agente.py --prueba   # no envia email ni guarda; imprime lo que encontraria
  python agente.py --debug    # imprime un registro crudo de la API para ver sus campos
  python agente.py --aviso-prueba   # ademas manda una notificacion de prueba al celular

Aviso principal: notificacion push al celular con la app ntfy (canal = "ntfy_topic"
en config.json). Email opcional, con variables de entorno
(en GitHub: Settings > Secrets > Actions):
  SMTP_USER   tu cuenta de Gmail (ej: tunombre@gmail.com)
  SMTP_PASS   "contrasena de aplicacion" de Google (16 letras)
  MAIL_TO     destinatario (opcional; por defecto = SMTP_USER)
"""
import hashlib
import html
import json
import os
import re
import smtplib
import ssl
import subprocess
import sys
import urllib.error
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timezone, timedelta
from email.mime.text import MIMEText
from pathlib import Path

BASE = Path(__file__).resolve().parent
CONFIG = BASE / "config.json"
VISTOS = BASE / "vistos.json"

API = "https://servicios3.abc.gob.ar/valoracion.docente/api/apd.oferta.encabezado/select"
LINK_APD = "https://misservicios.abc.gob.ar/actos.publicos.digitales/"
ART = timezone(timedelta(hours=-3))

# Campos donde suele venir el cargo / area de la oferta (se usan los que existan)
CAMPOS_AREA = ["cargo", "areaincumbencia", "descripcionarea", "descarea", "area",
               "codarea", "materia", "asignatura", "espaciocurricular"]


def norm(s):
    """Mayusculas, sin acentos, espacios simples."""
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s).strip().upper()


def g(doc, *keys, default=""):
    for k in keys:
        v = doc.get(k)
        if v not in (None, "", []):
            return v[0] if isinstance(v, list) and len(v) == 1 else v
    return default


def _ctx_abc(nivel):
    """Contextos TLS cada vez mas permisivos: el servidor de ABC usa una config TLS vieja
    que OpenSSL 3 rechaza por defecto (SSLV3_ALERT_HANDSHAKE_FAILURE)."""
    ctx = ssl.create_default_context()
    ctx.options |= getattr(ssl, "OP_LEGACY_SERVER_CONNECT", 0x4)
    if nivel >= 1:
        ctx.set_ciphers("DEFAULT:@SECLEVEL=1")
    if nivel >= 2:
        ctx.set_ciphers("ALL:@SECLEVEL=0")
        ctx.minimum_version = ssl.TLSVersion.TLSv1
    return ctx


def _parse(raw):
    """ABC a veces responde en Latin-1 en vez de UTF-8."""
    try:
        txt = raw.decode("utf-8")
    except UnicodeDecodeError:
        txt = raw.decode("latin-1")
    return json.loads(txt)


def _get_json(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (alertas-apd)",
        "Accept": "application/json",
    })
    ultimo = None
    for nivel in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60, context=_ctx_abc(nivel)) as r:
                return _parse(r.read())
        except (ssl.SSLError, urllib.error.URLError) as ex:
            if isinstance(ex, urllib.error.HTTPError):
                raise
            ultimo = ex
    # Ultimo recurso: curl con cifrados legacy
    try:
        out = subprocess.run(
            ["curl", "-sS", "--fail", "-m", "60", "--ciphers", "DEFAULT@SECLEVEL=0",
             "-H", "Accept: application/json", url],
            capture_output=True, check=True)
        return _parse(out.stdout)
    except Exception as ex2:
        raise RuntimeError(f"{ultimo} / curl: {ex2}")


def consultar(distrito, niveles=(), filas=500, max_paginas=20):
    """Trae TODAS las ofertas del distrito con cierre futuro (paginando)."""
    fqs = ["finoferta:[NOW TO *]"]
    if niveles:
        fqs.append("descnivelmodalidad:(" + " OR ".join(f'"{n}"' for n in niveles) + ")")
    docs, start = [], 0
    for _ in range(max_paginas):
        params = [("q", f'descdistrito:"{distrito}"')] + [("fq", f) for f in fqs] + [
            ("rows", str(filas)), ("start", str(start)), ("wt", "json"),
            ("sort", "finoferta asc, iddetalle asc"),
        ]
        resp = _get_json(API + "?" + urllib.parse.urlencode(params)).get("response", {})
        lote = resp.get("docs", [])
        docs += lote
        start += len(lote)
        if not lote or start >= resp.get("numFound", 0):
            break
    return docs


def id_oferta(doc):
    v = g(doc, "iddetalle", "idoferta", "id")
    if v:
        return str(v)
    return hashlib.sha1(json.dumps(doc, sort_keys=True).encode()).hexdigest()[:16]


def esta_vigente(doc):
    estado = norm(g(doc, "estado"))
    if estado and not any(x in estado for x in ("PUBLICADA", "ABIERTA", "VIGENTE")):
        return False
    fin = g(doc, "finoferta")
    if fin:
        try:
            dt = datetime.fromisoformat(str(fin).replace("Z", "+00:00"))
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=ART)
            return dt > datetime.now(timezone.utc)
        except ValueError:
            pass
    return True


def coincide_incumbencia(doc, incumbencias):
    """Devuelve el codigo de area que coincide, o None."""
    campos = [k for k in CAMPOS_AREA if doc.get(k)]
    if campos:
        texto = " | ".join(norm(g(doc, k)) for k in campos)
    else:  # campos desconocidos: usar todos los textos, pero solo matcheo seguro
        texto = " | ".join(norm(v) for v in doc.values() if isinstance(v, str))
    for cod, nombre in incumbencias.items():
        c = re.escape(norm(cod))
        # "(AEA)" en cualquier lado, o el codigo como valor exacto de un campo de area
        if re.search(r"\(\s*" + c + r"\s*\)", texto):
            return cod
        if campos and any(norm(g(doc, k)) == norm(cod) for k in campos):
            return cod
        if campos and re.search(r"^" + c + r"[\s\-:]", texto):
            return cod
        n = norm(nombre)
        if len(n) >= 8 and n in texto:
            return cod
    return None


def filtrar(docs, cfg):
    niveles = [norm(n) for n in cfg.get("niveles", [])]
    turnos = [norm(t) for t in cfg.get("turnos", [])]
    out = []
    for d in docs:
        nivel = norm(g(d, "descnivelmodalidad", "nivelmodalidad", "nivel"))
        if niveles and nivel and not any(n in nivel for n in niveles):
            continue
        if turnos:
            t = norm(g(d, "turno"))
            if t and not any(x in t for x in turnos):
                continue
        if not esta_vigente(d):
            continue
        cod = coincide_incumbencia(d, cfg["incumbencias"])
        if cod:
            out.append((cod, d))
    return out


def fila_html(cod, d):
    def e(*k):
        return html.escape(str(g(d, *k)))
    return (
        "<tr>"
        f"<td>{e('descdistrito')}</td>"
        f"<td>{e('escuela', 'nombreescuela', 'descescuela')}<br><small>{e('domiciliodesempeno', 'domicilio')}</small></td>"
        f"<td><b>{e('cargo')}</b> ({html.escape(cod)})<br><small>{e('areaincumbencia')}</small></td>"
        f"<td>{e('cursodivision')}</td>"
        f"<td>{e('turno')}</td>"
        f"<td>{e('hsmodulos', 'horas')}</td>"
        f"<td>{e('supl_revista', 'revista', 'situacionrevista')}</td>"
        f"<td>{e('supl_desde', 'desde')} → {e('supl_hasta', 'hasta')}</td>"
        f"<td><b>{e('finoferta')}</b></td>"
        "</tr>"
    )


DIAS = [("lunes", "Lun"), ("martes", "Mar"), ("miercoles", "Mié"),
        ("jueves", "Jue"), ("viernes", "Vie"), ("sabado", "Sáb")]
TURNOS = {"M": "Mañana", "T": "Tarde", "V": "Vespertino", "N": "Noche", "TT": "Turno completo"}
REVISTA = {"S": "Suplente", "P": "Provisional", "PR": "Provisional", "SU": "Suplente"}


def fecha(v, con_hora=False):
    """'2026-12-01T10:30:00Z' -> '01/12 07:30' (hora Argentina)."""
    if not v or str(v).startswith("9999"):  # ABC usa 9999-12-30 como "sin fecha"
        return ""
    try:
        dt = datetime.fromisoformat(str(v).replace("Z", "+00:00"))
        if con_hora and dt.tzinfo is not None:
            dt = dt.astimezone(ART)
        return dt.strftime("%d/%m %H:%M" if con_hora else "%d/%m/%Y")
    except ValueError:
        return str(v)


def texto_oferta(cod, d):
    L = [f"🔧 **{g(d, 'descripcionarea', 'cargo')}**"]
    cab = " · ".join(str(x) for x in (
        g(d, "descdistrito"), g(d, "escuela"),
        g(d, "cursodivision") and f"Curso {g(d, 'cursodivision')}",
        g(d, "turno") and f"Turno {TURNOS.get(str(g(d, 'turno')).upper(), g(d, 'turno'))}",
    ) if x)
    L.append(cab)
    if g(d, "domiciliodesempeno"):
        L.append(f"📍 {g(d, 'domiciliodesempeno')}")
    dias = [f"{abr} {g(d, k)}" for k, abr in DIAS if str(g(d, k)).strip()]
    hs = g(d, "hsmodulos")
    if dias or hs:
        L.append("🕐 " + " · ".join(([f"{hs} hs/mód"] if hs else []) + dias))
    rev = g(d, "supl_revista")
    rev = REVISTA.get(str(rev).upper(), rev)
    per = ""
    if g(d, "supl_desde") or g(d, "supl_hasta"):
        desde, hasta = fecha(g(d, "supl_desde")), fecha(g(d, "supl_hasta"))
        per = f"{desde} al {hasta}" if desde and hasta else (f"desde {desde}" if desde else f"hasta {hasta}")
    if rev or per:
        L.append("📄 " + " · ".join(x for x in (str(rev), per) if x))
    if g(d, "reemp_motivo"):
        L.append(f"↔️ Reemplazo: {g(d, 'reemp_motivo')}")
    if g(d, "observaciones"):
        L.append(f"📝 {str(g(d, 'observaciones'))[:200]}")
    L.append(f"⏰ **Cierra: {fecha(g(d, 'finoferta'), True)}**")
    return "\n".join(L)


def enviar_ntfy(topic, nuevas):
    """Notificacion push al celular via ntfy.sh (agrupa en mensajes de ~3500 bytes)."""
    bloques, actual = [], ""
    for c, d in nuevas:
        t = texto_oferta(c, d)
        if actual and len((actual + "\n\n" + t).encode()) > 3500:
            bloques.append(actual)
            actual = t
        else:
            actual = (actual + "\n\n" + t) if actual else t
    if actual:
        bloques.append(actual)
    total = len(bloques)
    for i, cuerpo in enumerate(bloques, 1):
        titulo = f"{len(nuevas)} oferta(s) nueva(s) en APD"
        if total > 1:
            titulo += f" ({i}/{total})"
        payload = {
            "topic": topic,
            "title": titulo,
            "message": cuerpo,
            "markdown": True,
            "tags": ["school"],
            "priority": 4,
            "click": LINK_APD,
            "actions": [{"action": "view", "label": "Abrir APD", "url": LINK_APD}],
        }
        req = urllib.request.Request(
            "https://ntfy.sh/", data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=30) as r:
            r.read()


def enviar_email(nuevas):
    user = os.environ["SMTP_USER"]
    pwd = os.environ["SMTP_PASS"]
    to = os.environ.get("MAIL_TO") or user
    filas = "\n".join(fila_html(c, d) for c, d in nuevas)
    cuerpo = f"""<html><body style="font-family:Arial,sans-serif">
<p>Se publicaron <b>{len(nuevas)}</b> oferta(s) nuevas en Actos Públicos Digitales que coinciden con tus incumbencias:</p>
<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:13px">
<tr style="background:#eee"><th>Distrito</th><th>Escuela</th><th>Cargo / Área</th><th>Curso</th><th>Turno</th>
<th>Hs/Mód</th><th>Revista</th><th>Período</th><th>Cierre</th></tr>
{filas}
</table>
<p><a href="{LINK_APD}">Ir a Actos Públicos Digitales</a> para postularte.</p>
<p style="color:#888;font-size:11px">Recordá: tu título requiere conjunción con título o capacitación docente.</p>
</body></html>"""
    msg = MIMEText(cuerpo, "html", "utf-8")
    msg["Subject"] = f"[APD] {len(nuevas)} oferta(s) nueva(s) para vos"
    msg["From"] = user
    msg["To"] = to
    host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
    with smtplib.SMTP_SSL(host, 465, timeout=60) as s:
        s.login(user, pwd)
        s.sendmail(user, [x.strip() for x in to.split(",")], msg.as_string())


def main():
    prueba = "--prueba" in sys.argv
    debug = "--debug" in sys.argv
    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    if "--aviso-prueba" in sys.argv:
        enviar_ntfy(os.environ.get("NTFY_TOPIC") or cfg["ntfy_topic"], [("TEST", {
            "cargo": "Aviso de prueba: si ves esto, las alertas funcionan",
            "descdistrito": "MORON", "escuela": "Escuela de ejemplo"})])
        print("Aviso de prueba enviado.")
    vistos = set(json.loads(VISTOS.read_text())) if VISTOS.exists() else set()

    docs, errores = [], []
    for dist in cfg["distritos"]:
        try:
            r = consultar(dist, cfg.get("niveles", []))
            print(f"{dist}: {len(r)} ofertas recibidas")
            docs += r
        except Exception as ex:
            errores.append(f"{dist}: {ex}")
            print(f"ERROR consultando {dist}: {ex}", file=sys.stderr)

    if docs:
        print("Campos de la API:", ", ".join(sorted(docs[0].keys())))
        print("Ejemplo:", json.dumps({k: docs[0].get(k) for k in CAMPOS_AREA + ["descnivelmodalidad", "estado", "finoferta"] if k in docs[0]}, ensure_ascii=False))
    from collections import Counter
    print("Estados:", dict(Counter(str(g(d, "estado")) for d in docs)))
    if debug:
        print(json.dumps(docs[:2], indent=2, ensure_ascii=False))
        return
    if errores and not docs:
        sys.exit("No se pudo consultar ningun distrito: " + "; ".join(errores))

    candidatas = filtrar(docs, cfg)
    nuevas = [(c, d) for c, d in candidatas if id_oferta(d) not in vistos]
    print(f"Coinciden: {len(candidatas)} | Nuevas: {len(nuevas)}")
    for c, d in candidatas:
        marca = "NUEVA" if id_oferta(d) not in vistos else "ya avisada"
        dias = ",".join(f"{k[:3]}={g(d, k)}" for k, _ in DIAS if str(g(d, k)).strip())
        print(f"  - [{marca}] [{c}] {g(d, 'descdistrito')} | {g(d, 'escuela')} | idoferta={g(d, 'idoferta')} "
              f"iddetalle={g(d, 'iddetalle')} cupof={g(d, 'cupof')} curso={g(d, 'cursodivision')} "
              f"turno={g(d, 'turno')} hs={g(d, 'hsmodulos')} {dias} revista={g(d, 'supl_revista')} "
              f"desde={g(d, 'supl_desde')} hasta={g(d, 'supl_hasta')} cierre={g(d, 'finoferta')}")

    if prueba or not nuevas:
        return

    topic = os.environ.get("NTFY_TOPIC") or cfg.get("ntfy_topic")
    avisado = False
    if topic:
        enviar_ntfy(topic, nuevas)
        print("Notificacion enviada al celular (ntfy).")
        avisado = True
    if os.environ.get("SMTP_USER") and os.environ.get("SMTP_PASS"):
        enviar_email(nuevas)
        print("Email enviado.")
        avisado = True
    if not avisado:
        sys.exit("No hay canal de aviso configurado (ntfy_topic en config.json o SMTP_USER/SMTP_PASS).")

    vistos |= {id_oferta(d) for _, d in nuevas}
    VISTOS.write_text(json.dumps(sorted(vistos), indent=0))


if __name__ == "__main__":
    main()
