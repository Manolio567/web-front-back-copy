#!/usr/bin/env python3

"""docker compose exec web python -m scripts.guardar_compras 
comando para ejecutar el csv de compras y cliente previos al agregar una
 nueva compra se actualiza solo"""

from __future__ import annotations

import argparse
import csv
import os
import tempfile
from pathlib import Path

from django.conf import settings

COLUMNAS = [
    "orden_id", "fecha_compra", "usuario_id", "nombre_cliente", "correo",
    "estado", "producto_id", "producto", "precio_unitario", "cantidad",
    "subtotal", "total_orden", "moneda",
]


def ruta_csv() -> Path:
    return Path(__file__).resolve().parent / "compras.csv"


def guardar_compras_csv(destino: str | Path | None = None) -> Path:
    """Recrea el CSV con todas las órdenes confirmadas, sin duplicarlas."""
    from comercio.models import Orden

    archivo = Path(destino).expanduser().resolve() if destino else ruta_csv()
    archivo.parent.mkdir(parents=True, exist_ok=True)
    ordenes = Orden.objects.filter(estado="CONFIRMADA").order_by("creada", "id")
    temporal = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", newline="", encoding="utf-8-sig", dir=archivo.parent,
            prefix=archivo.name + ".", suffix=".tmp", delete=False,
        ) as salida:
            temporal = Path(salida.name)
            escritor = csv.DictWriter(salida, fieldnames=COLUMNAS)
            escritor.writeheader()
            for orden in ordenes.iterator():
                for linea in orden.snapshot or []:
                    escritor.writerow({
                        "orden_id": str(orden.id),
                        "fecha_compra": orden.creada.isoformat() if orden.creada else "",
                        "usuario_id": str(orden.usuario_id),
                        "nombre_cliente": orden.nombre,
                        "correo": orden.correo,
                        "estado": orden.estado,
                        "producto_id": linea.get("producto_id", linea.get("id", "")),
                        "producto": linea.get("nombre", ""),
                        "precio_unitario": linea.get("precio", ""),
                        "cantidad": linea.get("cantidad", ""),
                        "subtotal": linea.get("subtotal", ""),
                        "total_orden": orden.total,
                        "moneda": linea.get("moneda", "CLP"),
                    })
        temporal.replace(archivo)
    finally:
        if temporal and temporal.exists():
            temporal.unlink()
    return archivo


def main() -> int:
    parser = argparse.ArgumentParser(description="Exporta las compras confirmadas a CSV.")
    parser.add_argument("--csv", help="Ruta de destino (por defecto data/compras.csv).")
    args = parser.parse_args()
    archivo = guardar_compras_csv(args.csv)
    print(f"Compras exportadas correctamente en: {archivo}")
    return 0


if __name__ == "__main__":
    import django
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "web_buonero.settings")
    django.setup()
    raise SystemExit(main())
