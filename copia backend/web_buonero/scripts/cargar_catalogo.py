#!/usr/bin/env python3
"""Genera el catálogo de MongoDB desde un CSV usando pandas.

El CSV debe tener las columnas:
    nombre, categoria, descripcion, precio, stock_fisico, moneda, stock_reservado, activo

Las imágenes se buscan en la carpeta ``Foto catalogo``. El nombre del archivo
debe empezar con el nombre del arma y terminar en un número:
    bazuca1.jpeg, bazuca2.png, bazuca3.webp, ... (máximo 6)

Se insertan documentos en la colección ``productos`` de MongoDB con un _id
determinista, por lo que ejecutar el script varias veces actualiza en vez de
duplicar. Las imágenes se guardan como data URI para que el frontend pueda
mostrarlas sin necesidad de servir archivos locales.

Uso (desde la raíz del repo, con el stack Docker levantado):
    docker compose exec -T web python scripts/cargar_catalogo.py
    docker compose exec -T web python scripts/cargar_catalogo.py --borrar
    docker compose exec -T web python scripts/cargar_catalogo.py --solo-borrar
    docker compose exec -T web python scripts/cargar_catalogo.py --borrar-todo

Opciones útiles:
    --csv RUTA       CSV a leer (por defecto busca catalogo.csv y luego productos.csv)
    --imagenes RUTA  Carpeta de fotos (por defecto "Foto catalogo")
    --db NOMBRE      Base Mongo (por defecto MONGO_DB o "buhonero")
    --uri URI        URI Mongo (por defecto MONGO_URI o local con replica set)
"""

from __future__ import annotations

import argparse
import base64
import mimetypes
import os
import re
import sys
import unicodedata
import uuid
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from pymongo import MongoClient

BASE_DIR = Path(__file__).resolve().parent
ORIGEN = "cargar_catalogo.py"
COLUMNAS = [
    "nombre",
    "categoria",
    "descripcion",
    "precio",
    "stock_fisico",
    "moneda",
    "stock_reservado",
    "activo",
]
MAX_IMAGENES = 6


def normalizar(texto: object) -> str:
    """Quita acentos, espacios y signos para comparar nombres con archivos."""
    plano = unicodedata.normalize("NFKD", str(texto)).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "", plano.lower())


def a_booleano(valor: object) -> bool:
    texto = str(valor).strip().lower()
    if texto in {"true", "1", "si", "sí", "yes", "y"}:
        return True
    if texto in {"false", "0", "no", "n"}:
        return False
    raise ValueError(f"No se puede interpretar '{valor}' como booleano.")


def a_entero(valor: object, campo: str) -> int:
    texto = str(valor).strip()
    try:
        return int(texto)
    except ValueError:
        try:
            return int(float(texto))
        except ValueError as exc:
            raise ValueError(f"El campo '{campo}' debe ser entero, recibió '{valor}'.") from exc


def data_uri(ruta: Path) -> str:
    mime, _ = mimetypes.guess_type(ruta.name)
    if not mime:
        mime = "image/jpeg" if ruta.suffix.lower() in {".jpg", ".jpeg"} else "application/octet-stream"
    codificado = base64.b64encode(ruta.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{codificado}"


def imagenes_del_producto(nombre: str, carpeta: Path) -> list[str]:
    """Busca arma1.ext, arma2.ext... hasta 6, ordenadas por el número."""
    objetivo = normalizar(nombre)
    encontradas: list[tuple[int, Path]] = []

    for archivo in carpeta.iterdir():
        if not archivo.is_file():
            continue
        coincidencia = re.match(r"^(.*?)(\d+)$", archivo.stem)
        if not coincidencia:
            continue
        base, numero = coincidencia.groups()
        if normalizar(base) == objetivo:
            encontradas.append((int(numero), archivo))

    encontradas.sort(key=lambda item: item[0])
    return [data_uri(archivo) for _, archivo in encontradas[:MAX_IMAGENES]]


def resolver_csv(explicito: str | None) -> Path:
    if explicito:
        ruta = Path(explicito).expanduser().resolve()
        if not ruta.is_file():
            raise SystemExit(f"No existe el CSV: {ruta}")
        return ruta

    candidatos = [BASE_DIR / "catalogo.csv", BASE_DIR / "productos.csv"]
    for candidato in candidatos:
        if candidato.is_file():
            return candidato
    raise SystemExit(
        "No encontré catalogo.csv ni productos.csv en " + str(BASE_DIR) +
        ". Pasa --csv con la ruta correcta."
    )


def leer_filas(csv_path: Path) -> list[dict]:
    # sep=None detecta automáticamente coma o punto y coma.
    tabla = pd.read_csv(csv_path, sep=None, engine="python", dtype=str, keep_default_na=False)
    tabla.columns = [str(columna).strip() for columna in tabla.columns]

    faltan = [columna for columna in COLUMNAS if columna not in tabla.columns]
    if faltan:
        raise SystemExit(f"Faltan columnas en {csv_path.name}: {', '.join(faltan)}")

    filas = []
    for indice, fila in tabla.iterrows():
        numero_fila = int(indice) + 2  # +1 por encabezado, +1 porque pandas empieza en 0
        nombre = str(fila["nombre"]).strip()
        if not nombre:
            print(f"  ! Fila {numero_fila} sin nombre; se omite.", file=sys.stderr)
            continue
        try:
            filas.append({
                "nombre": nombre,
                "categoria": str(fila["categoria"]).strip(),
                "descripcion": str(fila["descripcion"]).strip(),
                "precio": a_entero(fila["precio"], "precio"),
                "stock_fisico": a_entero(fila["stock_fisico"], "stock_fisico"),
                "moneda": str(fila["moneda"]).strip() or "CLP",
                "stock_reservado": a_entero(fila["stock_reservado"], "stock_reservado"),
                "activo": a_booleano(fila["activo"]),
            })
        except ValueError as exc:
            raise SystemExit(f"Fila {numero_fila}: {exc}")
    return filas


def main() -> int:
    parser = argparse.ArgumentParser(description="Carga el catálogo desde CSV a MongoDB.")
    parser.add_argument("--csv", help="Ruta al CSV (por defecto catalogo.csv o productos.csv).")
    parser.add_argument("--imagenes", help="Carpeta con las fotos (por defecto 'Foto catalogo').")
    parser.add_argument("--uri", default=os.environ.get(
        "MONGO_URI", "mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true"
    ), help="URI de MongoDB.")
    parser.add_argument("--db", default=os.environ.get("MONGO_DB", "buhonero"), help="Base de datos Mongo.")
    parser.add_argument("--borrar", action="store_true",
                        help="Borra los productos generados por este script y vuelve a cargarlos.")
    parser.add_argument("--solo-borrar", action="store_true",
                        help="Solo borra los productos generados por este script, sin importar.")
    parser.add_argument("--borrar-todo", action="store_true",
                        help="Borra TODOS los documentos de la colección productos antes de importar.")
    args = parser.parse_args()

    csv_path = resolver_csv(args.csv)
    carpeta_imagenes = Path(args.imagenes).expanduser().resolve() if args.imagenes else BASE_DIR / "Foto catalogo"
    if not carpeta_imagenes.is_dir() and not args.solo_borrar:
        raise SystemExit(f"No existe la carpeta de imágenes: {carpeta_imagenes}")

    cliente = MongoClient(args.uri, serverSelectionTimeoutMS=5000)
    coleccion = cliente[args.db].productos

    if args.solo_borrar or args.borrar:
        borrados = coleccion.delete_many({"_origen": ORIGEN}).deleted_count
        print(f"Eliminados {borrados} producto(s) generados por este script.")
        if args.solo_borrar:
            return 0

    if args.borrar_todo:
        borrados = coleccion.delete_many({}).deleted_count
        print(f"Eliminados TODOS los {borrados} producto(s) de la colección.")

    filas = leer_filas(csv_path)
    print(f"Leyendo {len(filas)} fila(s) desde {csv_path.name}")

    creados = 0
    omitidos = 0
    for fila in filas:
        imagenes = imagenes_del_producto(fila["nombre"], carpeta_imagenes)
        if not imagenes:
            print(f"  ! Sin fotos para '{fila['nombre']}'; se omite.", file=sys.stderr)
            omitidos += 1
            continue

        identificado = str(uuid.uuid5(uuid.NAMESPACE_URL, f"catalogo:{normalizar(fila['nombre'])}"))
        documento = {
            **fila,
            "_id": identificado,
            "imagenes": imagenes,
            "_origen": ORIGEN,
            "_actualizado": datetime.now(timezone.utc),
        }
        coleccion.replace_one({"_id": identificado}, documento, upsert=True)
        creados += 1
        print(f"  + {fila['nombre']}: {len(imagenes)} imagen(es), id={identificado}")

    print(f"Listo: {creados} producto(s) cargado(s), {omitidos} omitido(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
