#!/usr/bin/env python3
"""
Candy Blush & Roma's Beauty — Backend Local con SQLite3 (Flujos Separados A y B)
Servidor HTTP multihilo en el puerto 8080 con persistencia real en SQLite (`candyblush.db`),
catálogo Medicube + Kits para Alumnas + Candy Blush Academy, subida de comprobantes ("captures")
y Panel Administrativo (/admin) en 3 estados.
"""

import base64
import email.parser
import email.policy
import hashlib
import hmac
import http.cookies
import http.server
import json
import mimetypes
import os
import re
import secrets
import shutil
import sqlite3
import tempfile
import threading
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone

# ==========================================================================
# CONFIGURACIÓN EDITABLE DEL SERVIDOR Y CREDENCIALES DE ADMINISTRADOR
# ==========================================================================
HOST = "127.0.0.1"
PORT = int(os.environ.get("PORT", "8080"))

ADMIN_USER = os.environ.get("ADMIN_USER", "aran.silva03@gmail.com")
ADMIN_PASS = os.environ.get("ADMIN_PASS", "candy.snow")
SESSION_SECRET = os.environ.get(
    "ADMIN_SESSION_SECRET",
    f"candyblush-romas-session-v3::{ADMIN_USER}::{ADMIN_PASS}",
).encode("utf-8")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SOURCE_DB_PATH = os.path.join(BASE_DIR, "candyblush.db")
SOURCE_UPLOADS_DIR = os.path.join(BASE_DIR, "uploads", "receipts")


def _dir_is_writable(path):
    try:
        probe = os.path.join(path, f".cb_write_probe_{os.getpid()}_{secrets.token_hex(3)}")
        with open(probe, "wb") as fh:
            fh.write(b"1")
        os.remove(probe)
        return True
    except OSError:
        return False


IS_VERCEL = bool(
    os.environ.get("VERCEL")
    or os.environ.get("VERCEL_ENV")
    or os.environ.get("AWS_LAMBDA_FUNCTION_NAME")
    or not _dir_is_writable(BASE_DIR)
)

if IS_VERCEL:
    RUNTIME_DIR = os.path.join(tempfile.gettempdir(), "candyblush_runtime")
    DB_PATH = os.path.join(RUNTIME_DIR, "candyblush.db")
    UPLOADS_DIR = os.path.join(RUNTIME_DIR, "uploads", "receipts")
else:
    RUNTIME_DIR = BASE_DIR
    DB_PATH = SOURCE_DB_PATH
    UPLOADS_DIR = SOURCE_UPLOADS_DIR

_RUNTIME_LOCK = threading.Lock()
_RUNTIME_READY = False

SESSION_COOKIE_NAME = "cb_admin_session"
SESSION_TTL_SECONDS = 86400
ALLOWED_STATUSES = ("Pago por verificar", "Pago confirmado", "Entregado / Completado")
ALLOWED_IMAGE_EXTS = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_RECEIPT_BYTES = 8 * 1024 * 1024  # 8 MB

FREE_SHIPPING_THRESHOLD = 75.0
VIP_COUPON_CODE = "GLOW15"
VIP_COUPON_RATE = 0.15
BCV_RATE = 930.0
BCV_RATE_API_URL = os.environ.get("BCV_RATE_API_URL", "https://ve.dolarapi.com/v1/dolares/oficial")
BCV_CACHE_TTL_SECONDS = 1800  # 30 minutos
_BCV_LOCK = threading.Lock()
_BCV_CACHE = {
    "rate": BCV_RATE,
    "source": "fallback",
    "updated_at": None,
    "fetched_at": 0.0,
}


def get_live_bcv_rate(force=False):
    """Consulta la tasa oficial BCV desde ve.dolarapi.com con caché y respaldo automático en 930 Bs."""
    now = time.time()
    with _BCV_LOCK:
        if not force and _BCV_CACHE["fetched_at"] > 0 and (now - _BCV_CACHE["fetched_at"]) < BCV_CACHE_TTL_SECONDS:
            return dict(_BCV_CACHE)

    try:
        req = urllib.request.Request(
            BCV_RATE_API_URL,
            headers={"Accept": "application/json", "User-Agent": "CandyBlushRomasBeauty/3.0"},
        )
        with urllib.request.urlopen(req, timeout=4.5) as resp:
            if resp.status == 200:
                payload = json.loads(resp.read().decode("utf-8"))
                raw_rate = payload.get("promedio") or payload.get("venta") or payload.get("compra")
                rate_val = float(raw_rate)
                if 10.0 < rate_val < 1_000_000.0:
                    updated_at = payload.get("fechaActualizacion")
                    with _BCV_LOCK:
                        _BCV_CACHE.update(
                            {
                                "rate": round(rate_val, 4),
                                "source": "api",
                                "updated_at": updated_at,
                                "fetched_at": time.time(),
                            }
                        )
                        return dict(_BCV_CACHE)
    except Exception as exc:
        print(f"[WARN] Consulta BCV externa falló, usando respaldo ({_BCV_CACHE['rate']}): {exc}", flush=True)

    with _BCV_LOCK:
        fallback_source = "cache" if _BCV_CACHE["source"] == "api" else "fallback"
        return {
            "rate": _BCV_CACHE["rate"],
            "source": fallback_source,
            "updated_at": _BCV_CACHE["updated_at"],
            "fetched_at": _BCV_CACHE["fetched_at"],
        }

# Tarifas de envío Venezuela — Sede principal en Lechería, Estado Anzoátegui
SHIPPING_CITIES = {
    "Lechería / Puerto La Cruz": 2.0,
    "Barcelona": 3.0,
    "Caracas": 5.0,
    "Valencia": 5.0,
    "Maracay": 5.0,
    "Barquisimeto": 5.0,
    "Maracaibo": 6.5,
    "San Cristóbal": 6.5,
    "Mérida": 6.5,
    "Puerto Ordaz": 6.5,
    "Otras ciudades": 6.5,
}

# Catálogo Oficial Medicube (desde SKINCARE COREANO MARCA MEDICUBE.docx) + Kits para Alumnas
CATALOG_PRODUCTS = {
    "med-1": {"title": "PDRN Pink Peptide Serum 30ml", "brand": "Medicube", "price": 35.0},
    "med-2": {"title": "PDRN Pink Collagen Gel Mask", "brand": "Medicube", "price": 7.0},
    "med-3": {"title": "PDRN Pink Collagen Volume Multi Balm 10g", "brand": "Medicube", "price": 36.0},
    "med-4": {"title": "PDRN Pink Collagen Capsule Cream 55g", "brand": "Medicube", "price": 36.0},
    "med-5": {"title": "PDRN Pink Peptide Eye Cream 30ml", "brand": "Medicube", "price": 27.0},
    "med-6": {"title": "PDRN Pink Collagen Glow Jelly Mist Serum", "brand": "Medicube", "price": 20.0},
    "med-7": {"title": "Medicube PDRN Pink Cica Soothing Toner 250ml", "brand": "Medicube", "price": 19.0},
    "med-8": {"title": "Medicube AGE-R Booster Pro Pink Edition", "brand": "Medicube", "price": 150.0},
    "med-9": {"title": "Medicube PDRN Hydrating Gel Cleanser", "brand": "Medicube", "price": 50.0},
    "med-10": {"title": "PDRN Pink Glutathione Capsule Cleansing Foam", "brand": "Medicube", "price": 11.0},
    "med-11": {"title": "Medicube Kojic Acid Turmeric Brightening Gel Mask 28g", "brand": "Medicube", "price": 7.0},
    "med-12": {"title": "Medicube PDRN Pink Vita Coating Mask", "brand": "Medicube", "price": 3.0},
    "med-13": {"title": "Medicube Kojic Acid Turmeric Vita Capsule Cream", "brand": "Medicube", "price": 35.0},
    "med-14": {"title": "Medicube Kojic Acid Turmeric Niacinamide Serum 30ml", "brand": "Medicube", "price": 35.0},
    "med-15": {"title": "Kojic Acid Turmeric Resurfacing Toner", "brand": "Medicube", "price": 14.0},
    "med-16": {"title": "Kojic Acid Turmeric White Eye Gel Serum 30ml", "brand": "Medicube", "price": 16.0},
    "med-17": {"title": "Medicube Kojic Acid Turmeric Pad 70pcs", "brand": "Medicube", "price": 30.0},
    "med-18": {"title": "Medicube Kojic Acid Turmeric Vita Jelly Mist Serum 100ml", "brand": "Medicube", "price": 25.0},
    "med-19": {"title": "Medicube Kit de Viaje Listo para el Verano", "brand": "Medicube", "price": 20.0},
    "med-20": {"title": "Medicube PDRN Pink Collagen Jelly Eye Mask", "brand": "Medicube", "price": 2.0},
    "med-21": {"title": "Medicube PDRN Pink Collagen Toning Gel Toner Pad", "brand": "Medicube", "price": 30.0},
    "med-22": {"title": "Medicube Collagen Jelly Cream", "brand": "Medicube", "price": 18.0},
    "med-23": {"title": "Medicube Collagen Night Wrapping Mask", "brand": "Medicube", "price": 12.0},
    "med-24": {"title": "Medicube Hyaluronic Ceramide Jelly Cream", "brand": "Medicube", "price": 20.0},
    # Anua (2)
    "anua-1": {"title": "Anua Azelaic 10 Hyaluron Redness Soothing Serum 30ml", "brand": "Anua", "price": 35.0},
    "anua-2": {"title": "Anua Azelaic Acid 3+ Cica Skin Soothing Moisturizer", "brand": "Anua", "price": 34.0},
    # Purito Seoul (2)
    "purito-1": {"title": "Purito Seoul Mighty Bamboo Panthenol Cream", "brand": "Purito Seoul", "price": 30.0},
    "purito-2": {"title": "Purito Seoul Oat-In Calming Gel Cream", "brand": "Purito Seoul", "price": 28.0},
    # Arencia (4)
    "arencia-1": {"title": "Arencia Fresh Green Rice Mochi Cleanser", "brand": "Arencia", "price": 32.0},
    "arencia-2": {"title": "Arencia Pore Melt Mochi Cleansing Oil", "brand": "Arencia", "price": 30.0},
    "arencia-3": {"title": "Arencia Eraser Soothing Cream", "brand": "Arencia", "price": 28.0},
    "arencia-4": {"title": "Arencia Booster Shots (Amarillo Iluminador / Verde Poros / Ácido Glicólico)", "brand": "Arencia", "price": 28.0},
    # Dr. Melaxin & Dr. Althea (3)
    "melaxin-1": {"title": "Dr. Melaxin Retinal Shot Tightening Booster", "brand": "Dr. Melaxin", "price": 28.0},
    "althea-1": {"title": "Dr. Althea 345 Relief Cream", "brand": "Dr. Althea", "price": 42.0},
    "melaxin-2": {"title": "Dr. Melaxin Peel Shot Exfoliating Kojic Acid Turmeric Spray", "brand": "Dr. Melaxin", "price": 48.0},
    # Mixsoon (6)
    "mixsoon-1": {"title": "Mixsoon Bean Essence 50ml", "brand": "Mixsoon", "price": 34.0},
    "mixsoon-2": {"title": "Mixsoon Bean Cream 50ml", "brand": "Mixsoon", "price": 43.0},
    "mixsoon-3": {"title": "Mixsoon Bean Collagen Hydrogel Mask", "brand": "Mixsoon", "price": 24.0},
    "mixsoon-4": {"title": "Mixsoon Centella Sun Cream SPF50+", "brand": "Mixsoon", "price": 26.0},
    "mixsoon-5": {"title": "Mixsoon Bean Sunscreen SPF50", "brand": "Mixsoon", "price": 26.0},
    "mixsoon-6": {"title": "Mixsoon Bean Cleansing Oil", "brand": "Mixsoon", "price": 30.0},
    # SKIN1004 (6)
    "skin1004-1": {"title": "SKIN1004 Madagascar Centella Cleansing Duo (Foam + Oil)", "brand": "SKIN1004", "price": 46.0},
    "skin1004-2": {"title": "SKIN1004 Madagascar Centella Poremizing Fresh Ampoule 100ml", "brand": "SKIN1004", "price": 30.0},
    "skin1004-3": {"title": "SKIN1004 Madagascar Centella Poremizing Light Gel Cream 75ml", "brand": "SKIN1004", "price": 29.0},
    "skin1004-4": {"title": "SKIN1004 Hyalu-Cica Water-Fit Sun Serum SPF50+", "brand": "SKIN1004", "price": 24.0},
    "skin1004-5": {"title": "SKIN1004 Tea-Trica Soothing Sun Milk SPF50+", "brand": "SKIN1004", "price": 24.0},
    "skin1004-6": {"title": "SKIN1004 Madagascar Centella Azelaic Acid 10 / Tea-Trica Ampoule", "brand": "SKIN1004", "price": 27.0},
    # Living Dermocosmética / Dermacells (12)
    "living-1": {"title": "Living Aloe Vera Revitalis Gel", "brand": "Living / Dermacells", "price": 10.0},
    "living-2": {"title": "Living Bloqueador Solar FPS 50+ Pieles Pigmentadas", "brand": "Living / Dermacells", "price": 12.0},
    "living-3": {"title": "Living Bloqueador Solar UVA/UVB FPS 50+ (Pieles Secas)", "brand": "Living / Dermacells", "price": 12.0},
    "living-4": {"title": "Living Crema Hidratante Despigmentante", "brand": "Living / Dermacells", "price": 12.0},
    "living-5": {"title": "Living Crema Limpiadora Desmaquillante", "brand": "Living / Dermacells", "price": 10.0},
    "living-6": {"title": "Living Leche Limpiadora Ácido Láctico", "brand": "Living / Dermacells", "price": 10.0},
    "living-7": {"title": "Living Crema Hidro-Nutritiva", "brand": "Living / Dermacells", "price": 12.0},
    "living-8": {"title": "Living Tónico Bio Nutriente", "brand": "Living / Dermacells", "price": 12.0},
    "living-9": {"title": "Dermacells Jabón en Barra Ácido Láctico pH 5.5", "brand": "Living / Dermacells", "price": 12.0},
    "living-10": {"title": "Living Gel Limpiador de Poros", "brand": "Living / Dermacells", "price": 12.0},
    "living-11": {"title": "Living Desmaquillante Bi-Fácil", "brand": "Living / Dermacells", "price": 12.0},
    "living-12": {"title": "Living Vitamina C, Colágeno y Elastina Spray", "brand": "Living / Dermacells", "price": 13.0},
    # Kits para Alumnas (Flujo A — Productos físicos)
    "kit-1": {"title": "Kit Básico Preparación de Piel PDRN (Alumnas)", "brand": "Kit Candy Blush", "price": 52.0},
    "kit-2": {"title": "Kit Glow Antiedad & Glass Skin Medicube", "brand": "Kit Candy Blush", "price": 78.0},
    "kit-3": {"title": "Kit Iluminador Ácido Kójico & Cúrcuma (Control Manchas)", "brand": "Kit Candy Blush", "price": 74.0},
    "kit-4": {"title": "Kit Profesional Pro-Artist + AGE-R Booster Pro", "brand": "Kit Candy Blush", "price": 195.0},
}

# Cargar automáticamente productos adicionales con foto del .docx (ZOAH, Barunu, Maquillaje, Capilar/Corporal y Perfumería)
_EXTRA_CATALOG_PATH = os.path.join(BASE_DIR, "catalog-extra.json")
if os.path.isfile(_EXTRA_CATALOG_PATH):
    try:
        with open(_EXTRA_CATALOG_PATH, "r", encoding="utf-8") as _efh:
            _extra_data = json.load(_efh)
        for _group_key in ("skincareMakeup", "perfumeria"):
            for _item in _extra_data.get(_group_key, []):
                CATALOG_PRODUCTS[_item["id"]] = {
                    "title": _item["name"],
                    "brand": _item["brand"],
                    "price": float(_item["price"]),
                }
    except Exception as _exc:
        print(f"[WARN] No se pudo cargar catalog-extra.json: {_exc}", flush=True)

# Cursos Candy Blush Academy (Flujo B — Exclusivo de Cursos)
CATALOG_COURSES = {
    "course-1": {
        "title": "Curso Intensivo de Automaquillaje Perfecto",
        "modality": "Online en Vivo + Acceso Grabado",
        "price": 45.0,
        "total_seats": 6,
    },
    "course-2": {
        "title": "Masterclass Skincare Coreano y Química Cosmética Básica",
        "modality": "Online en Vivo",
        "price": 35.0,
        "total_seats": 8,
    },
    "course-3": {
        "title": "Certificación Inicial en Maquillaje Social y Piel Luminosa",
        "modality": "Presencial (Lechería)",
        "price": 120.0,
        "total_seats": 5,
    },
    "course-4": {
        "title": "Taller Piel Blindada y Glass Skin para Clima Tropical",
        "modality": "Presencial (Lechería)",
        "price": 55.0,
        "total_seats": 6,
    },
}

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".woff2": "font/woff2",
}


# ==========================================================================
# INICIALIZACIÓN SEGURA DE SQLITE (LOCAL Y VERCEL READ-ONLY FILESYSTEM)
# ==========================================================================
def ensure_runtime_ready():
    """Prepara almacenamiento escribible en /tmp cuando se ejecuta en Vercel (solo lectura)."""
    global _RUNTIME_READY
    if _RUNTIME_READY:
        return
    with _RUNTIME_LOCK:
        if _RUNTIME_READY:
            return
        os.makedirs(UPLOADS_DIR, exist_ok=True)
        if IS_VERCEL and not os.path.isfile(DB_PATH) and os.path.isfile(SOURCE_DB_PATH):
            os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
            shutil.copy2(SOURCE_DB_PATH, DB_PATH)
        init_db()
        _RUNTIME_READY = True


def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def create_signed_session_token(email_addr):
    payload_obj = {
        "email": email_addr,
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
        "nonce": secrets.token_hex(8),
    }
    payload_b64 = base64.urlsafe_b64encode(
        json.dumps(payload_obj, separators=(",", ":")).encode("utf-8")
    ).decode("ascii").rstrip("=")
    sig = hmac.new(SESSION_SECRET, payload_b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{payload_b64}.{sig}"


def verify_signed_session_token(token):
    if not token or "." not in token:
        return None
    payload_b64, sig = token.rsplit(".", 1)
    expected = hmac.new(SESSION_SECRET, payload_b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        padded = payload_b64 + "=" * (-len(payload_b64) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        email_addr = str(data.get("email", "")).strip()
        if not email_addr:
            return None
        return {"token": token, "email": email_addr}
    except Exception:
        return None


def init_db():
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_number TEXT UNIQUE NOT NULL,
                order_kind TEXT NOT NULL DEFAULT 'product',
                created_at TEXT NOT NULL,
                customer_name TEXT NOT NULL,
                customer_id_doc TEXT NOT NULL DEFAULT '',
                customer_email TEXT NOT NULL,
                customer_phone TEXT NOT NULL,
                delivery_mode TEXT NOT NULL,
                delivery_city TEXT NOT NULL,
                delivery_address TEXT NOT NULL,
                payment_method TEXT NOT NULL,
                payment_reference TEXT NOT NULL,
                receipt_filename TEXT NOT NULL,
                receipt_path TEXT NOT NULL,
                coupon_code TEXT,
                subtotal_usd REAL NOT NULL,
                discount_usd REAL NOT NULL,
                shipping_usd REAL NOT NULL,
                total_usd REAL NOT NULL,
                total_bs REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'Pago por verificar'
                    CHECK (status IN ('Pago por verificar', 'Pago confirmado', 'Entregado / Completado')),
                items_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS order_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
                item_type TEXT NOT NULL,
                item_id TEXT NOT NULL,
                title TEXT NOT NULL,
                unit_price_usd REAL NOT NULL,
                quantity INTEGER NOT NULL,
                line_total_usd REAL NOT NULL,
                meta_json TEXT
            );

            CREATE TABLE IF NOT EXISTS admin_sessions (
                token TEXT PRIMARY KEY,
                email TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS products (
                id TEXT PRIMARY KEY,
                brand TEXT NOT NULL,
                title TEXT NOT NULL,
                price_usd REAL NOT NULL
            );
            """
        )

        # Sincronizar catálogo oficial de productos y kits en la tabla SQLite `products`
        for pid, pinfo in CATALOG_PRODUCTS.items():
            conn.execute(
                """
                INSERT INTO products (id, brand, title, price_usd)
                VALUES (?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    brand = excluded.brand,
                    title = excluded.title,
                    price_usd = excluded.price_usd
                """,
                (pid, pinfo["brand"], pinfo["title"], float(pinfo["price"])),
            )

        # Añadir columnas nuevas si la DB fue creada en una versión previa
        cols = {row["name"] for row in conn.execute("PRAGMA table_info(orders)").fetchall()}
        if "order_kind" not in cols:
            conn.execute("ALTER TABLE orders ADD COLUMN order_kind TEXT NOT NULL DEFAULT 'product'")
        if "customer_id_doc" not in cols:
            conn.execute("ALTER TABLE orders ADD COLUMN customer_id_doc TEXT NOT NULL DEFAULT ''")


def generate_order_number(conn, prefix="RB"):
    row = conn.execute("SELECT COUNT(*) AS cnt FROM orders").fetchone()
    seq = (row["cnt"] if row else 0) + 1
    year = datetime.now().year
    candidate = f"{prefix}-{year}-{seq:04d}"
    while conn.execute("SELECT 1 FROM orders WHERE order_number = ?", (candidate,)).fetchone():
        seq += 1
        candidate = f"{prefix}-{year}-{seq:04d}"
    return candidate


def get_course_seats_map(conn):
    rows = conn.execute(
        """
        SELECT item_id, COALESCE(SUM(quantity), 0) AS booked
        FROM order_items
        WHERE item_type = 'course'
        GROUP BY item_id
        """
    ).fetchall()
    booked_map = {r["item_id"]: int(r["booked"]) for r in rows}
    result = {}
    for cid, cinfo in CATALOG_COURSES.items():
        booked = booked_map.get(cid, 0)
        result[cid] = {
            "total": cinfo["total_seats"],
            "booked": booked,
            "remaining": max(0, cinfo["total_seats"] - booked),
        }
    return result


def get_featured_medicube_product(conn):
    """Determina dinámicamente el producto Medicube Estrella con mayor demanda en SQLite."""
    rows = conn.execute(
        """
        SELECT item_id, COALESCE(SUM(quantity), 0) AS total_units, COUNT(DISTINCT order_id) AS orders_count
        FROM order_items
        WHERE item_type = 'product'
        GROUP BY item_id
        ORDER BY total_units DESC, orders_count DESC, MIN(id) ASC
        """
    ).fetchall()

    for r in rows:
        pid = r["item_id"]
        if pid in CATALOG_PRODUCTS and CATALOG_PRODUCTS[pid].get("brand") == "Medicube":
            return {
                "product_id": pid,
                "title": CATALOG_PRODUCTS[pid]["title"],
                "units_ordered": int(r["total_units"]),
                "orders_count": int(r["orders_count"]),
                "is_default": False,
            }

    # Valor por defecto cuando aún no hay pedidos de Medicube en SQLite
    default_id = "med-1"
    return {
        "product_id": default_id,
        "title": CATALOG_PRODUCTS[default_id]["title"],
        "units_ordered": 0,
        "orders_count": 0,
        "is_default": True,
    }


def serialize_order(row):
    try:
        items = json.loads(row["items_json"])
    except Exception:
        items = []
    keys = row.keys()
    order_kind = row["order_kind"] if "order_kind" in keys else "product"
    if order_kind == "product" and items and all(i.get("type") == "course" for i in items):
        order_kind = "course"
    return {
        "id": row["id"],
        "order_number": row["order_number"],
        "order_kind": order_kind,
        "created_at": row["created_at"],
        "customer_name": row["customer_name"],
        "customer_id_doc": row["customer_id_doc"] if "customer_id_doc" in keys else "",
        "customer_email": row["customer_email"],
        "customer_phone": row["customer_phone"],
        "delivery_mode": row["delivery_mode"],
        "delivery_city": row["delivery_city"],
        "delivery_address": row["delivery_address"],
        "payment_method": row["payment_method"],
        "payment_reference": row["payment_reference"],
        "receipt_filename": row["receipt_filename"],
        "receipt_path": row["receipt_path"],
        "coupon_code": row["coupon_code"],
        "subtotal_usd": round(float(row["subtotal_usd"]), 2),
        "discount_usd": round(float(row["discount_usd"]), 2),
        "shipping_usd": round(float(row["shipping_usd"]), 2),
        "total_usd": round(float(row["total_usd"]), 2),
        "total_bs": round(float(row["total_bs"]), 2),
        "status": row["status"],
        "items": items,
    }


def save_receipt_safely(order_number, ext, raw_bytes):
    """Guarda el comprobante en disco local o /tmp en Vercel, con respaldo data URI en serverless."""
    stored_filename = f"{order_number}_{secrets.token_hex(4)}{ext}"
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    target_path = os.path.join(UPLOADS_DIR, stored_filename)
    try:
        with open(target_path, "wb") as fh:
            fh.write(raw_bytes)
    except OSError as exc:
        print(f"[WARN] No se pudo escribir comprobante en disco ({target_path}): {exc}", flush=True)

    if IS_VERCEL and len(raw_bytes) <= 2 * 1024 * 1024:
        mime_map = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
        mime = mime_map.get(ext.lower(), "image/png")
        b64 = base64.b64encode(raw_bytes).decode("ascii")
        return stored_filename, f"data:{mime};base64,{b64}"

    return stored_filename, f"/uploads/receipts/{stored_filename}"


def detect_image_extension(content_type, filename, raw_bytes):
    if raw_bytes.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if len(raw_bytes) >= 12 and raw_bytes[0:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return ".webp"

    ct = (content_type or "").split(";")[0].strip().lower()
    if ct in ALLOWED_IMAGE_EXTS:
        return ALLOWED_IMAGE_EXTS[ct]

    ext = os.path.splitext(filename or "")[1].lower()
    if ext in (".jpg", ".jpeg"):
        return ".jpg"
    if ext in (".png", ".webp"):
        return ext
    return None


def parse_multipart_form(content_type, body_bytes):
    header = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8")
    msg = email.parser.BytesParser(policy=email.policy.default).parsebytes(header + body_bytes)
    fields = {}
    files = {}
    if msg.is_multipart():
        for part in msg.iter_parts():
            if part.get_content_disposition() != "form-data":
                continue
            name = part.get_param("name", header="content-disposition")
            if not name:
                continue
            filename = part.get_filename()
            payload = part.get_payload(decode=True) or b""
            if filename:
                files[name] = {
                    "filename": filename,
                    "content_type": part.get_content_type(),
                    "data": payload,
                }
            else:
                charset = part.get_content_charset() or "utf-8"
                fields[name] = payload.decode(charset, errors="replace")
    return fields, files


# ==========================================================================
# HANDLER HTTP
# ==========================================================================
class CandyBlushHandler(http.server.BaseHTTPRequestHandler):
    server_version = "CandyBlushSQLite/3.0"

    def log_message(self, format, *args):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {self.address_string()} - {format % args}", flush=True)

    def send_json(self, status_code, payload, extra_headers=None):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, full_path):
        if not os.path.isfile(full_path):
            self.send_error(404, "Archivo no encontrado")
            return
        ext = os.path.splitext(full_path)[1].lower()
        content_type = MIME_TYPES.get(ext) or mimetypes.guess_type(full_path)[0] or "application/octet-stream"
        with open(full_path, "rb") as fh:
            data = fh.read()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def read_body(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0:
            return b""
        if length > MAX_RECEIPT_BYTES + 2 * 1024 * 1024:
            raise ValueError("El archivo o solicitud excede el tamaño máximo permitido (8 MB).")
        return self.rfile.read(length)

    def get_admin_session(self):
        cookie_header = self.headers.get("Cookie", "")
        if not cookie_header:
            return None
        jar = http.cookies.SimpleCookie()
        try:
            jar.load(cookie_header)
        except Exception:
            return None
        morsel = jar.get(SESSION_COOKIE_NAME)
        if not morsel or not morsel.value:
            return None
        token = morsel.value
        try:
            with get_db() as conn:
                row = conn.execute(
                    "SELECT token, email, created_at FROM admin_sessions WHERE token = ?",
                    (token,),
                ).fetchone()
                if row:
                    return dict(row)
        except Exception:
            pass
        # Respaldo stateless HMAC para instancias serverless en Vercel
        return verify_signed_session_token(token)

    def extract_form_and_receipt(self):
        raw_body = self.read_body()
        content_type = self.headers.get("Content-Type", "")
        fields = {}
        receipt_file = None

        if content_type.lower().startswith("multipart/form-data"):
            fields, files = parse_multipart_form(content_type, raw_body)
            receipt_file = files.get("receipt")
        elif content_type.lower().startswith("application/json"):
            data = json.loads(raw_body.decode("utf-8"))
            fields = {k: v for k, v in data.items() if k != "receipt_base64"}
            if data.get("receipt_base64"):
                b64_str = str(data["receipt_base64"])
                mime = data.get("receipt_type", "image/png")
                if "," in b64_str and b64_str.startswith("data:"):
                    header_part, b64_str = b64_str.split(",", 1)
                    if ":" in header_part and ";" in header_part:
                        mime = header_part.split(":", 1)[1].split(";", 1)[0]
                receipt_file = {
                    "filename": data.get("receipt_filename", "comprobante.png"),
                    "content_type": mime,
                    "data": base64.b64decode(b64_str),
                }
        else:
            raise ValueError("Tipo de contenido no soportado.")
        return fields, receipt_file

    def resolve_request_route(self):
        """Resuelve la ruta real y query params soportando tanto servidor local como rewrites de Vercel."""
        parsed = urllib.parse.urlparse(self.path)
        raw_path = urllib.parse.unquote(parsed.path)
        qs = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)

        if raw_path in ("/api/index", "/api/index.py"):
            route_vals = qs.pop("__route", None)
            if route_vals and route_vals[0]:
                raw_path = urllib.parse.unquote(route_vals[0])
            else:
                for hdr in (
                    "x-vercel-original-path",
                    "x-invoke-path",
                    "x-original-url",
                    "x-rewrite-url",
                    "x-forwarded-uri",
                ):
                    hdr_val = self.headers.get(hdr, "").strip()
                    if hdr_val and hdr_val not in ("/api/index", "/api/index.py"):
                        hdr_parsed = urllib.parse.urlparse(hdr_val)
                        raw_path = urllib.parse.unquote(hdr_parsed.path)
                        if hdr_parsed.query:
                            for k, v in urllib.parse.parse_qs(hdr_parsed.query, keep_blank_values=True).items():
                                qs.setdefault(k, v)
                        break

        if not raw_path.startswith("/"):
            raw_path = "/" + raw_path
        if raw_path.startswith("/api/") and len(raw_path) > 5:
            raw_path = raw_path.rstrip("/")

        return raw_path, qs

    # ---- GET ----
    def do_GET(self):
        try:
            ensure_runtime_ready()
            self._handle_get()
        except Exception as exc:
            print(f"[ERROR GET {self.path}] {exc}", flush=True)
            self.send_json(500, {"ok": False, "error": "Error interno procesando la solicitud."})

    def _handle_get(self):
        path, qs = self.resolve_request_route()

        if path == "/api/health":
            with get_db() as conn:
                p_cnt = conn.execute("SELECT COUNT(*) AS c FROM products").fetchone()["c"]
                o_cnt = conn.execute("SELECT COUNT(*) AS c FROM orders").fetchone()["c"]
            self.send_json(
                200,
                {
                    "ok": True,
                    "runtime": "vercel" if IS_VERCEL else "local",
                    "products_count": int(p_cnt),
                    "orders_count": int(o_cnt),
                },
            )
            return

        if path == "/api/exchange-rate":
            force_refresh = qs.get("refresh", ["0"])[0] in ("1", "true")
            info = get_live_bcv_rate(force=force_refresh)
            self.send_json(
                200,
                {
                    "ok": True,
                    "rate": info["rate"],
                    "source": info["source"],
                    "updated_at": info["updated_at"],
                    "fallback_rate": BCV_RATE,
                },
            )
            return

        if path == "/api/seats":
            with get_db() as conn:
                seats = get_course_seats_map(conn)
            self.send_json(200, {"ok": True, "seats": seats})
            return

        if path == "/api/featured":
            with get_db() as conn:
                featured = get_featured_medicube_product(conn)
            self.send_json(200, {"ok": True, "featured": featured})
            return

        if path == "/api/products":
            with get_db() as conn:
                rows = conn.execute("SELECT id, brand, title, price_usd FROM products ORDER BY id").fetchall()
            self.send_json(200, {"ok": True, "count": len(rows), "products": [dict(r) for r in rows]})
            return

        if path.startswith("/uploads/receipts/"):
            fname = os.path.basename(path)
            if not fname or fname in (".", ".."):
                self.send_error(404, "Comprobante no encontrado")
                return
            for candidate_dir in (UPLOADS_DIR, SOURCE_UPLOADS_DIR):
                candidate = os.path.join(candidate_dir, fname)
                if os.path.isfile(candidate):
                    self.send_file(candidate)
                    return
            self.send_error(404, "Comprobante no encontrado")
            return

        if path == "/api/admin/me":
            session = self.get_admin_session()
            if not session:
                self.send_json(401, {"ok": False, "authenticated": False})
                return
            self.send_json(200, {"ok": True, "authenticated": True, "email": session["email"]})
            return

        if path == "/api/admin/orders":
            session = self.get_admin_session()
            if not session:
                self.send_json(401, {"ok": False, "error": "Sesión administrativa requerida."})
                return
            status_filter = (qs.get("status", [""])[0] or "").strip()
            kind_filter = (qs.get("kind", [""])[0] or "").strip()
            search_q = (qs.get("q", [""])[0] or "").strip().lower()

            with get_db() as conn:
                all_rows = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()

            counts = {
                "all": len(all_rows),
                "Pago por verificar": 0,
                "Pago confirmado": 0,
                "Entregado / Completado": 0,
                "products_count": 0,
                "courses_count": 0,
            }
            total_revenue_usd = 0.0
            filtered_orders = []

            for r in all_rows:
                item_dict = serialize_order(r)
                st = item_dict["status"]
                if st in counts:
                    counts[st] += 1
                if item_dict["order_kind"] == "course":
                    counts["courses_count"] += 1
                else:
                    counts["products_count"] += 1
                total_revenue_usd += float(item_dict["total_usd"])

                if status_filter and status_filter in ALLOWED_STATUSES and st != status_filter:
                    continue
                if kind_filter in ("product", "course") and item_dict["order_kind"] != kind_filter:
                    continue
                if search_q:
                    haystack = " ".join(
                        [
                            item_dict["order_number"],
                            item_dict["customer_name"],
                            item_dict["customer_id_doc"],
                            item_dict["customer_email"],
                            item_dict["customer_phone"],
                            item_dict["payment_reference"],
                            item_dict["delivery_city"],
                            item_dict["delivery_address"],
                            item_dict["payment_method"],
                        ]
                    ).lower()
                    if search_q not in haystack:
                        continue
                filtered_orders.append(item_dict)

            self.send_json(
                200,
                {
                    "ok": True,
                    "counts": counts,
                    "total_revenue_usd": round(total_revenue_usd, 2),
                    "orders": filtered_orders,
                },
            )
            return

        if path.startswith("/api/"):
            self.send_json(404, {"ok": False, "error": "Ruta no encontrada."})
            return

        if path in ("/", "/index.html"):
            self.send_file(os.path.join(BASE_DIR, "index.html"))
            return

        if path in ("/admin", "/admin/", "/admin.html") or path.startswith("/admin/"):
            self.send_file(os.path.join(BASE_DIR, "admin.html"))
            return

        rel = path.lstrip("/").replace("/", os.sep)
        blocked_names = ("candyblush.db", "server.py", "serve.ps1")
        if os.path.basename(rel).lower() in blocked_names or rel.lower().endswith((".db", ".sqlite", ".py")):
            self.send_error(403, "Acceso denegado")
            return

        full_path = os.path.abspath(os.path.join(BASE_DIR, rel))
        root_abs = os.path.abspath(BASE_DIR)
        if not full_path.startswith(root_abs + os.sep) and full_path != root_abs:
            self.send_error(403, "Acceso denegado")
            return

        self.send_file(full_path)

    # ---- POST ----
    def do_POST(self):
        try:
            ensure_runtime_ready()
            path, _ = self.resolve_request_route()

            if path == "/api/orders":
                self.handle_create_product_order()
                return

            if path == "/api/enrollments":
                self.handle_create_course_enrollment()
                return

            if path == "/api/admin/login":
                self.handle_admin_login()
                return

            if path == "/api/admin/logout":
                self.handle_admin_logout()
                return

            m = re.match(r"^/api/admin/orders/(\d+)/status$", path)
            if m:
                self.handle_update_order_status(int(m.group(1)))
                return

            self.send_json(404, {"ok": False, "error": "Ruta no encontrada."})
        except Exception as exc:
            print(f"[ERROR POST {self.path}] {exc}", flush=True)
            self.send_json(500, {"ok": False, "error": "Error interno procesando el envío."})

    def do_PATCH(self):
        try:
            ensure_runtime_ready()
            path, _ = self.resolve_request_route()
            m = re.match(r"^/api/admin/orders/(\d+)/status$", path)
            if m:
                self.handle_update_order_status(int(m.group(1)))
                return
            self.send_json(404, {"ok": False, "error": "Ruta no encontrada."})
        except Exception as exc:
            print(f"[ERROR PATCH {self.path}] {exc}", flush=True)
            self.send_json(500, {"ok": False, "error": "Error interno actualizando el estado."})

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Allow", "GET, POST, PATCH, OPTIONS")
        self.end_headers()

    # ---- FLUJO A: PRODUCTOS FÍSICOS Y KITS ----
    def handle_create_product_order(self):
        try:
            fields, receipt_file = self.extract_form_and_receipt()
        except Exception as err:
            self.send_json(400, {"ok": False, "error": str(err)})
            return

        customer_name = str(fields.get("customer_name", "")).strip()
        customer_id_doc = str(fields.get("customer_id_doc", "")).strip()
        customer_email = str(fields.get("customer_email", "")).strip()
        customer_phone = str(fields.get("customer_phone", "")).strip()
        delivery_mode = str(fields.get("delivery_mode", "Envío Nacional / Delivery")).strip()
        delivery_agency = str(fields.get("delivery_agency", "")).strip()
        delivery_city = str(fields.get("delivery_city", "Lechería / Puerto La Cruz")).strip()
        delivery_address = str(fields.get("delivery_address", "")).strip()
        payment_method = str(fields.get("payment_method", "")).strip()
        payment_reference = str(fields.get("payment_reference", "")).strip()
        coupon_code = str(fields.get("coupon_code", "")).strip().upper() or None

        if not customer_name or not customer_email or not customer_phone:
            self.send_json(400, {"ok": False, "error": "Completa tu nombre y apellido, correo y teléfono de contacto."})
            return
        if not delivery_address:
            self.send_json(400, {"ok": False, "error": "Indica la dirección exacta de entrega o sede de retiro."})
            return
        if payment_method not in ("Pago Móvil", "Transferencia Bancaria", "Zelle", "Binance USDT"):
            self.send_json(400, {"ok": False, "error": "Selecciona un método de pago válido."})
            return
        if not payment_reference:
            self.send_json(400, {"ok": False, "error": "Ingresa el número de referencia del pago."})
            return
        if not receipt_file or not receipt_file.get("data"):
            self.send_json(400, {"ok": False, "error": "Debes subir la imagen del comprobante de pago (JPG, PNG o WEBP)."})
            return
        if len(receipt_file["data"]) > MAX_RECEIPT_BYTES:
            self.send_json(400, {"ok": False, "error": "El comprobante supera el tamaño máximo de 8 MB."})
            return

        ext = detect_image_extension(receipt_file.get("content_type"), receipt_file.get("filename"), receipt_file["data"])
        if not ext:
            self.send_json(400, {"ok": False, "error": "Formato de comprobante no permitido. Usa JPG, PNG o WEBP."})
            return

        raw_items = fields.get("items")
        try:
            items_input = json.loads(raw_items) if isinstance(raw_items, str) else (raw_items or [])
        except Exception:
            self.send_json(400, {"ok": False, "error": "Lista de productos inválida."})
            return

        normalized_items = []
        subtotal_usd = 0.0
        for it in items_input:
            item_id = str(it.get("id", "")).strip()
            try:
                qty = int(it.get("qty", 1))
            except (TypeError, ValueError):
                qty = 1
            if qty <= 0 or item_id not in CATALOG_PRODUCTS:
                continue
            cat = CATALOG_PRODUCTS[item_id]
            line_total = round(cat["price"] * qty, 2)
            subtotal_usd += line_total
            normalized_items.append(
                {
                    "type": "product",
                    "id": item_id,
                    "title": cat["title"],
                    "brand": cat["brand"],
                    "price": cat["price"],
                    "qty": qty,
                    "line_total": line_total,
                    "meta": str(it.get("meta", cat["brand"])),
                }
            )

        if not normalized_items:
            self.send_json(400, {"ok": False, "error": "Tu bolsa de productos está vacía."})
            return

        subtotal_usd = round(subtotal_usd, 2)
        valid_coupon = VIP_COUPON_CODE if coupon_code == VIP_COUPON_CODE else None
        discount_usd = round(subtotal_usd * VIP_COUPON_RATE, 2) if valid_coupon else 0.0
        discounted_subtotal = max(0.0, round(subtotal_usd - discount_usd, 2))

        if delivery_mode == "Envío Nacional / Delivery":
            city_rate = SHIPPING_CITIES.get(delivery_city, 5.0)
            shipping_usd = 0.0 if discounted_subtotal >= FREE_SHIPPING_THRESHOLD else city_rate
        else:
            shipping_usd = 0.0

        total_usd = round(discounted_subtotal + shipping_usd, 2)
        active_bcv_rate = float(get_live_bcv_rate()["rate"])
        total_bs = round(total_usd * active_bcv_rate, 2)
        full_address = f"[{delivery_agency}] {delivery_address}" if delivery_agency else delivery_address

        with get_db() as conn:
            order_number = generate_order_number(conn, prefix="RB")
            stored_filename, receipt_url = save_receipt_safely(order_number, ext, receipt_file["data"])
            created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            cur = conn.execute(
                """
                INSERT INTO orders (
                    order_number, order_kind, created_at, customer_name, customer_id_doc,
                    customer_email, customer_phone,
                    delivery_mode, delivery_city, delivery_address,
                    payment_method, payment_reference, receipt_filename, receipt_path,
                    coupon_code, subtotal_usd, discount_usd, shipping_usd, total_usd, total_bs,
                    status, items_json
                ) VALUES (?, 'product', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pago por verificar', ?)
                """,
                (
                    order_number,
                    created_at,
                    customer_name,
                    customer_id_doc,
                    customer_email,
                    customer_phone,
                    delivery_mode,
                    delivery_city,
                    full_address,
                    payment_method,
                    payment_reference,
                    stored_filename,
                    receipt_url,
                    valid_coupon,
                    subtotal_usd,
                    discount_usd,
                    shipping_usd,
                    total_usd,
                    total_bs,
                    json.dumps(normalized_items, ensure_ascii=False),
                ),
            )
            order_id = cur.lastrowid

            for it in normalized_items:
                conn.execute(
                    """
                    INSERT INTO order_items (
                        order_id, item_type, item_id, title, unit_price_usd, quantity, line_total_usd, meta_json
                    ) VALUES (?, 'product', ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        order_id,
                        it["id"],
                        it["title"],
                        it["price"],
                        it["qty"],
                        it["line_total"],
                        json.dumps({"brand": it["brand"], "meta": it["meta"]}, ensure_ascii=False),
                    ),
                )

            saved_row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            featured_after = get_featured_medicube_product(conn)

        self.send_json(201, {"ok": True, "order": serialize_order(saved_row), "featured": featured_after})

    # ---- FLUJO B: INSCRIPCIÓN EXCLUSIVA A CURSOS (CANDY BLUSH ACADEMY) ----
    def handle_create_course_enrollment(self):
        try:
            fields, receipt_file = self.extract_form_and_receipt()
        except Exception as err:
            self.send_json(400, {"ok": False, "error": str(err)})
            return

        course_id = str(fields.get("course_id", "")).strip()
        student_name = str(fields.get("student_name", "")).strip()
        student_id_doc = str(fields.get("student_id_doc", "")).strip()
        student_email = str(fields.get("student_email", "")).strip()
        student_phone = str(fields.get("student_phone", "")).strip()
        student_city = str(fields.get("student_city", "")).strip()
        cohort_date = str(fields.get("cohort_date", "")).strip()
        payment_method = str(fields.get("payment_method", "")).strip()
        payment_reference = str(fields.get("payment_reference", "")).strip()

        if course_id not in CATALOG_COURSES:
            self.send_json(400, {"ok": False, "error": "Curso no encontrado."})
            return
        if not student_name or not student_id_doc or not student_email or not student_phone or not student_city or not cohort_date:
            self.send_json(400, {"ok": False, "error": "Todos los datos de la alumna y la fecha/cohorte son obligatorios."})
            return
        if payment_method not in ("Pago Móvil", "Transferencia Bancaria", "Zelle", "Binance USDT"):
            self.send_json(400, {"ok": False, "error": "Selecciona un método de pago válido."})
            return
        if not payment_reference:
            self.send_json(400, {"ok": False, "error": "Ingresa el número de referencia del pago."})
            return
        if not receipt_file or not receipt_file.get("data"):
            self.send_json(400, {"ok": False, "error": "Debes subir la imagen del comprobante de pago (JPG, PNG o WEBP)."})
            return
        if len(receipt_file["data"]) > MAX_RECEIPT_BYTES:
            self.send_json(400, {"ok": False, "error": "El comprobante supera el tamaño máximo de 8 MB."})
            return

        ext = detect_image_extension(receipt_file.get("content_type"), receipt_file.get("filename"), receipt_file["data"])
        if not ext:
            self.send_json(400, {"ok": False, "error": "Formato de comprobante no permitido. Usa JPG, PNG o WEBP."})
            return

        course = CATALOG_COURSES[course_id]
        price_usd = round(float(course["price"]), 2)
        active_bcv_rate = float(get_live_bcv_rate()["rate"])
        total_bs = round(price_usd * active_bcv_rate, 2)

        course_item = {
            "type": "course",
            "id": course_id,
            "title": course["title"],
            "price": price_usd,
            "qty": 1,
            "line_total": price_usd,
            "meta": f"{course['modality']} · Cohorte: {cohort_date}",
            "student": {
                "name": student_name,
                "id_doc": student_id_doc,
                "email": student_email,
                "phone": student_phone,
                "city": student_city,
                "cohort": cohort_date,
            },
        }

        with get_db() as conn:
            seats_map = get_course_seats_map(conn)
            rem = seats_map.get(course_id, {}).get("remaining", 0)
            if rem <= 0:
                self.send_json(409, {"ok": False, "error": f"No quedan cupos disponibles para '{course['title']}'."})
                return

            order_number = generate_order_number(conn, prefix="CBA")
            stored_filename, receipt_url = save_receipt_safely(order_number, ext, receipt_file["data"])
            created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            delivery_mode = f"Inscripción Academy ({course['modality']})"
            delivery_address = f"Cohorte: {cohort_date} · Ciudad de residencia: {student_city}"

            cur = conn.execute(
                """
                INSERT INTO orders (
                    order_number, order_kind, created_at, customer_name, customer_id_doc,
                    customer_email, customer_phone,
                    delivery_mode, delivery_city, delivery_address,
                    payment_method, payment_reference, receipt_filename, receipt_path,
                    coupon_code, subtotal_usd, discount_usd, shipping_usd, total_usd, total_bs,
                    status, items_json
                ) VALUES (?, 'course', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 0.0, 0.0, ?, ?, 'Pago por verificar', ?)
                """,
                (
                    order_number,
                    created_at,
                    student_name,
                    student_id_doc,
                    student_email,
                    student_phone,
                    delivery_mode,
                    student_city,
                    delivery_address,
                    payment_method,
                    payment_reference,
                    stored_filename,
                    receipt_url,
                    price_usd,
                    price_usd,
                    total_bs,
                    json.dumps([course_item], ensure_ascii=False),
                ),
            )
            order_id = cur.lastrowid

            conn.execute(
                """
                INSERT INTO order_items (
                    order_id, item_type, item_id, title, unit_price_usd, quantity, line_total_usd, meta_json
                ) VALUES (?, 'course', ?, ?, ?, 1, ?, ?)
                """,
                (
                    order_id,
                    course_id,
                    course["title"],
                    price_usd,
                    price_usd,
                    json.dumps(course_item["student"], ensure_ascii=False),
                ),
            )

            saved_row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
            seats_after = get_course_seats_map(conn)

        self.send_json(
            201,
            {
                "ok": True,
                "order": serialize_order(saved_row),
                "seats": seats_after,
            },
        )

    # ---- LOGIN / LOGOUT / STATUS ADMIN ----
    def handle_admin_login(self):
        try:
            body = json.loads(self.read_body().decode("utf-8"))
        except Exception:
            self.send_json(400, {"ok": False, "error": "Solicitud inválida."})
            return

        email_in = str(body.get("email", "")).strip()
        pass_in = str(body.get("password", ""))

        valid_user = hmac.compare_digest(email_in.lower(), ADMIN_USER.lower())
        valid_pass = hmac.compare_digest(pass_in, ADMIN_PASS)

        if not (valid_user and valid_pass):
            self.send_json(401, {"ok": False, "error": "Usuario o contraseña incorrectos."})
            return

        token = create_signed_session_token(ADMIN_USER)
        created_at = datetime.now(timezone.utc).isoformat()
        try:
            with get_db() as conn:
                conn.execute(
                    "INSERT OR REPLACE INTO admin_sessions (token, email, created_at) VALUES (?, ?, ?)",
                    (token, ADMIN_USER, created_at),
                )
        except Exception as exc:
            print(f"[WARN] Sesión persistida solo por firma HMAC: {exc}", flush=True)

        secure_flag = "; Secure" if IS_VERCEL else ""
        cookie_val = f"{SESSION_COOKIE_NAME}={token}; HttpOnly; Path=/; SameSite=Lax; Max-Age={SESSION_TTL_SECONDS}{secure_flag}"
        self.send_json(
            200,
            {"ok": True, "email": ADMIN_USER},
            extra_headers=[("Set-Cookie", cookie_val)],
        )

    def handle_admin_logout(self):
        session = self.get_admin_session()
        if session:
            try:
                with get_db() as conn:
                    conn.execute("DELETE FROM admin_sessions WHERE token = ?", (session["token"],))
            except Exception:
                pass
        secure_flag = "; Secure" if IS_VERCEL else ""
        clear_cookie = f"{SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0{secure_flag}"
        self.send_json(200, {"ok": True}, extra_headers=[("Set-Cookie", clear_cookie)])

    def handle_update_order_status(self, order_id):
        session = self.get_admin_session()
        if not session:
            self.send_json(401, {"ok": False, "error": "No autorizado. Inicia sesión en /admin."})
            return

        try:
            body = json.loads(self.read_body().decode("utf-8"))
        except Exception:
            self.send_json(400, {"ok": False, "error": "JSON inválido."})
            return

        new_status = str(body.get("status", "")).strip()
        if new_status not in ALLOWED_STATUSES:
            self.send_json(
                400,
                {"ok": False, "error": f"Estado inválido. Permitidos: {', '.join(ALLOWED_STATUSES)}."},
            )
            return

        with get_db() as conn:
            existing = conn.execute("SELECT id FROM orders WHERE id = ?", (order_id,)).fetchone()
            if not existing:
                self.send_json(404, {"ok": False, "error": "Orden no encontrada."})
                return
            conn.execute("UPDATE orders SET status = ? WHERE id = ?", (new_status, order_id))
            updated = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()

        self.send_json(200, {"ok": True, "order": serialize_order(updated)})


def main():
    ensure_runtime_ready()
    server = http.server.ThreadingHTTPServer((HOST, PORT), CandyBlushHandler)
    print(f"Candy Blush & Roma's Beauty SQLite server running at http://localhost:{PORT}/", flush=True)
    print(f"Admin panel available at http://localhost:{PORT}/admin", flush=True)
    print(f"SQLite database: {DB_PATH}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.", flush=True)
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
