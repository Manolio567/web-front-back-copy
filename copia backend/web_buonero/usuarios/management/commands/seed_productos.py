import json
import uuid
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from catalogo.store import database

CATEGORIAS_OFICIALES = (
    "Armas de fuego",
    "Munición",
    "Fundas",
    "Miras",
    "Seguridad",
    "Armas blancas",
    "Equipamiento",
)
META_PRODUCTOS = 100
MIN_IMAGENES = 4
MAX_IMAGENES = 6
LOGO_BUHONERO_URL = "/logo-buonero.jpg"
RUTA_JSON_DEFECTO = Path(settings.BASE_DIR) / "catalogo" / "data" / "productos.json"


def _es_entero(valor):
    return isinstance(valor, int) and not isinstance(valor, bool)


def _cargar_json(ruta):
    if not ruta.exists():
        raise CommandError(f"No se encontró el archivo JSON en: {ruta}")
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise CommandError(f"El archivo {ruta} no es un JSON válido: {exc}") from exc

    if not isinstance(datos, list) or not datos:
        raise CommandError("El JSON debe ser un arreglo con al menos un producto.")
    return datos


def _validar_especificaciones(valor, etiqueta, sku):
    if valor is None:
        return []
    if isinstance(valor, list) and all(isinstance(x, str) and x.strip() for x in valor):
        return [x.strip() for x in valor]
    if isinstance(valor, dict) and all(
        isinstance(k, str) and k.strip() and isinstance(v, (str, int, float))
        for k, v in valor.items()
    ):
        return {k.strip(): v for k, v in valor.items()}
    raise CommandError(
        f"{etiqueta} ({sku}): 'especificaciones' debe ser una lista de textos o un objeto clave-valor."
    )


def _normalizar_imagenes(imagenes, etiqueta, sku):
    if not isinstance(imagenes, list) or not (1 <= len(imagenes) <= MAX_IMAGENES):
        raise CommandError(
            f"{etiqueta} ({sku}): 'imagenes' debe tener entre 1 y {MAX_IMAGENES} URLs."
        )
    resultado = []
    for img in imagenes:
        if not isinstance(img, str) or not img.startswith(("http://", "https://", "data:image/", "/")):
            raise CommandError(
                f"{etiqueta} ({sku}): cada imagen debe ser una URL http(s)://, data:image/ o una ruta relativa que empiece por /."
            )
        resultado.append(img.strip())

    # Completa hasta 4 URLs con el logo de Armería El Buhonero si faltan fotos.
    while len(resultado) < MIN_IMAGENES:
        resultado.append(LOGO_BUHONERO_URL)
    return resultado


def _validar_producto(item, indice, skus_json):
    etiqueta = f"Producto #{indice + 1}"
    if not isinstance(item, dict):
        raise CommandError(f"{etiqueta}: cada elemento debe ser un objeto JSON.")

    for campo in ("sku", "nombre", "marca", "descripcion"):
        valor = item.get(campo)
        if not isinstance(valor, str) or not valor.strip():
            raise CommandError(f"{etiqueta}: el campo '{campo}' debe ser un texto no vacío.")

    sku = item["sku"].strip()
    if sku in skus_json:
        raise CommandError(f"{etiqueta}: SKU duplicado en el JSON ('{sku}').")
    skus_json.add(sku)

    if not _es_entero(item.get("precio")) or item["precio"] <= 0:
        raise CommandError(f"{etiqueta} ({sku}): 'precio' debe ser un entero mayor que 0.")
    if item.get("moneda") != "CLP":
        raise CommandError(f"{etiqueta} ({sku}): 'moneda' debe ser 'CLP'.")
    if not _es_entero(item.get("stock_fisico")) or item["stock_fisico"] < 0:
        raise CommandError(f"{etiqueta} ({sku}): 'stock_fisico' debe ser un entero >= 0.")
    if not _es_entero(item.get("stock_reservado")) or item["stock_reservado"] < 0:
        raise CommandError(f"{etiqueta} ({sku}): 'stock_reservado' debe ser un entero >= 0.")
    if item.get("categoria") not in CATEGORIAS_OFICIALES:
        permitidas = ", ".join(CATEGORIAS_OFICIALES)
        raise CommandError(f"{etiqueta} ({sku}): 'categoria' inválida. Usa una de: {permitidas}.")
    if not isinstance(item.get("activo"), bool):
        raise CommandError(f"{etiqueta} ({sku}): 'activo' debe ser booleano (true/false).")

    especificaciones = _validar_especificaciones(item.get("especificaciones"), etiqueta, sku)
    imagenes = _normalizar_imagenes(item.get("imagenes"), etiqueta, sku)

    return {
        "sku": sku,
        "nombre": item["nombre"].strip(),
        "marca": item["marca"].strip(),
        "descripcion": item["descripcion"].strip(),
        "especificaciones": especificaciones,
        "precio": item["precio"],
        "moneda": "CLP",
        "stock_fisico": item["stock_fisico"],
        "stock_reservado": item["stock_reservado"],
        "categoria": item["categoria"],
        "activo": item["activo"],
        "imagenes": imagenes,
    }


def _construir_documento(base, sku=None, nombre=None):
    return {
        "_id": str(uuid.uuid4()),
        "sku": sku or base["sku"],
        "nombre": nombre or base["nombre"],
        "marca": base["marca"],
        "descripcion": base["descripcion"],
        "especificaciones": (
            dict(base["especificaciones"])
            if isinstance(base["especificaciones"], dict)
            else list(base["especificaciones"])
        ),
        "precio": base["precio"],
        "moneda": base["moneda"],
        "stock_fisico": base["stock_fisico"],
        "stock_reservado": base["stock_reservado"],
        "categoria": base["categoria"],
        "activo": base["activo"],
        "imagenes": list(base["imagenes"]),
    }


def _generar_variantes(plantillas, faltantes, skus_existentes):
    variantes = []
    contador = 1
    while len(variantes) < faltantes:
        base = plantillas[(contador - 1) % len(plantillas)]
        sufijo = contador
        sku_variante = f"{base['sku']}-V{sufijo:03d}"
        while sku_variante in skus_existentes:
            sufijo += 1
            sku_variante = f"{base['sku']}-V{sufijo:03d}"
        skus_existentes.add(sku_variante)
        variantes.append(
            _construir_documento(
                base,
                sku=sku_variante,
                nombre=f"{base['nombre']} - Variante {sufijo}",
            )
        )
        contador += 1
    return variantes


class Command(BaseCommand):
    """Carga productos en MongoDB desde catalogo/data/productos.json."""

    help = "Inserta productos desde productos.json en MongoDB (con --completar-100 y --reset)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--archivo",
            default=str(RUTA_JSON_DEFECTO),
            help="Ruta al archivo JSON de productos.",
        )
        parser.add_argument(
            "--completar-100",
            action="store_true",
            help="Genera variantes numeradas usando tus mismas fotos hasta llegar a 100 productos.",
        )
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Vacía la colección 'productos' de MongoDB antes de cargar el JSON.",
        )

    def handle(self, *args, **options):
        datos = _cargar_json(Path(options["archivo"]))
        skus_json = set()
        productos_validos = [
            _validar_producto(item, indice, skus_json) for indice, item in enumerate(datos)
        ]

        coleccion = database().productos
        if options["reset"]:
            eliminados = coleccion.delete_many({}).deleted_count
            self.stdout.write(self.style.WARNING(f"Colección limpiada: {eliminados} eliminados."))

        skus_existentes = {sku for sku in coleccion.distinct("sku") if isinstance(sku, str)}
        por_insertar = []
        omitidos = 0
        for item in productos_validos:
            if item["sku"] in skus_existentes:
                omitidos += 1
                continue
            skus_existentes.add(item["sku"])
            por_insertar.append(_construir_documento(item))

        if por_insertar:
            coleccion.insert_many(por_insertar)

        variantes_creadas = 0
        if options["completar_100"]:
            total_actual = coleccion.count_documents({})
            faltantes = max(0, META_PRODUCTOS - total_actual)
            if faltantes > 0:
                variantes = _generar_variantes(productos_validos, faltantes, skus_existentes)
                coleccion.insert_many(variantes)
                variantes_creadas = len(variantes)

        total_final = coleccion.count_documents({})
        self.stdout.write(
            self.style.SUCCESS(
                f"Listo: {len(por_insertar)} base insertados, {omitidos} ya existentes omitidos, "
                f"{variantes_creadas} variantes creadas. Total en MongoDB: {total_final}."
            )
        )
