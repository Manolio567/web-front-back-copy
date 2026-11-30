import { solicitar } from './api'

export const imagenFallback = '/logo-buonero.svg'

export function imagenDeLinea(linea, imagenesResueltas = {}) {
  const imagenes = linea?.imagenes || linea?.images
  const src = linea?.imagen || linea?.img || linea?.foto || imagenes?.[0] || imagenesResueltas[linea?.producto_id]
  return typeof src === 'string' ? src : ''
}

export async function resolverImagenesDeLineas(lineas = []) {
  const faltantes = lineas.filter(linea => !imagenDeLinea(linea))
  if (!faltantes.length) return {}

  const resultados = await Promise.all(faltantes.map(async linea => {
    try {
      const detalle = await solicitar(`/productos/${encodeURIComponent(linea.producto_id)}/`)
      return [linea.producto_id, detalle?.imagenes?.[0] || detalle?.imagen || '']
    } catch {
      return [linea.producto_id, '']
    }
  }))

  return Object.fromEntries(resultados.filter(([, src]) => src))
}

export function contarUnidadesCarrito(data) {
  return (data?.lineas || []).reduce((total, linea) => total + (Number(linea.cantidad) || 0), 0)
}
