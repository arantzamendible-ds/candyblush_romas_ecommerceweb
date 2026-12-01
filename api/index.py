"""
Vercel Python Serverless Function Entry Point — Candy Blush & Roma's Beauty.
Delega todas las rutas /api/* y /uploads/receipts/* al mismo handler HTTP + SQLite
de `server.py`, gestionando automáticamente el sistema de archivos de solo lectura
en Vercel mediante copia segura en /tmp y sesiones firmadas por HMAC.
"""

import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from server import CandyBlushHandler, ensure_runtime_ready  # noqa: E402

# Inicializa almacenamiento seguro (/tmp/candyblush_runtime/candyblush.db) en cold-start
try:
    ensure_runtime_ready()
except Exception as _boot_exc:
    print(f"[WARN] ensure_runtime_ready en boot: {_boot_exc}", flush=True)


class handler(CandyBlushHandler):
    """Handler HTTP compatible con @vercel/python (BaseHTTPRequestHandler)."""

    pass
