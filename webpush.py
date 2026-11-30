"""
Web Push minimo (RFC 8291 aes128gcm + VAPID RFC 8292), solo con `cryptography`.
"""
import base64
import json
import os
import struct
import time
import urllib.error
import urllib.parse
import urllib.request

from cryptography.hazmat.primitives import hashes, hmac, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def unb64u(s):
    s = s.strip()
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _hmac(key, data):
    h = hmac.HMAC(key, hashes.SHA256())
    h.update(data)
    return h.finalize()


def _pub_bytes(pub):
    return pub.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)


def generar_vapid():
    """Devuelve (privada_b64u, publica_b64u)."""
    k = ec.generate_private_key(ec.SECP256R1())
    d = k.private_numbers().private_value.to_bytes(32, "big")
    return b64u(d), b64u(_pub_bytes(k.public_key()))


def cargar_vapid(priv_b64u):
    d = int.from_bytes(unb64u(priv_b64u), "big")
    return ec.derive_private_key(d, ec.SECP256R1())


def cifrar(payload: bytes, p256dh_b64u: str, auth_b64u: str, salt=None, as_key=None):
    ua_pub = unb64u(p256dh_b64u)
    auth = unb64u(auth_b64u)
    as_key = as_key or ec.generate_private_key(ec.SECP256R1())
    as_pub = _pub_bytes(as_key.public_key())
    ua_key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), ua_pub)
    secreto = as_key.exchange(ec.ECDH(), ua_key)
    prk_key = _hmac(auth, secreto)
    ikm = _hmac(prk_key, b"WebPush: info\x00" + ua_pub + as_pub + b"\x01")
    salt = salt or os.urandom(16)
    prk = _hmac(salt, ikm)
    cek = _hmac(prk, b"Content-Encoding: aes128gcm\x00\x01")[:16]
    nonce = _hmac(prk, b"Content-Encoding: nonce\x00\x01")[:12]
    ct = AESGCM(cek).encrypt(nonce, payload + b"\x02", None)
    return salt + struct.pack("!IB", 4096, len(as_pub)) + as_pub + ct


def jwt_vapid(vapid_key, endpoint, sub, ttl=12 * 3600):
    u = urllib.parse.urlparse(endpoint)
    head = b64u(json.dumps({"typ": "JWT", "alg": "ES256"}, separators=(",", ":")).encode())
    body = b64u(json.dumps({"aud": f"{u.scheme}://{u.netloc}", "exp": int(time.time()) + ttl,
                            "sub": sub}, separators=(",", ":")).encode())
    firmado = f"{head}.{body}".encode()
    r, s = decode_dss_signature(vapid_key.sign(firmado, ec.ECDSA(hashes.SHA256())))
    return f"{head}.{body}.{b64u(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))}"


def enviar(sub: dict, datos: dict, vapid_priv_b64u: str, contacto: str, ttl=86400):
    """Envia una notificacion. Devuelve el status HTTP (201 ok; 404/410 = suscripcion vencida)."""
    key = cargar_vapid(vapid_priv_b64u)
    cuerpo = cifrar(json.dumps(datos, ensure_ascii=False).encode(), sub["keys"]["p256dh"], sub["keys"]["auth"])
    pub = b64u(_pub_bytes(key.public_key()))
    req = urllib.request.Request(sub["endpoint"], data=cuerpo, method="POST", headers={
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        "TTL": str(ttl),
        "Urgency": "high",
        "Authorization": f"vapid t={jwt_vapid(key, sub['endpoint'], contacto)}, k={pub}",
    })
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code


# --- Almacenamiento cifrado de suscripciones (el repo es publico) ---

def _clave_store(vapid_priv_b64u):
    return _hmac(b"alertas-apd-subs", unb64u(vapid_priv_b64u))


def guardar_cifrado(obj, vapid_priv_b64u):
    nonce = os.urandom(12)
    ct = AESGCM(_clave_store(vapid_priv_b64u)).encrypt(nonce, json.dumps(obj).encode(), None)
    return b64u(nonce + ct)


def leer_cifrado(texto, vapid_priv_b64u):
    raw = unb64u(texto)
    return json.loads(AESGCM(_clave_store(vapid_priv_b64u)).decrypt(raw[:12], raw[12:], None))
