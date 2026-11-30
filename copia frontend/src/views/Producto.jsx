import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { clp } from './Carrito'

function obtenerEspecificaciones(producto) {
  if (!producto?.especificaciones) return []
  if (Array.isArray(producto.especificaciones)) {
    return producto.especificaciones.filter(Boolean)
  }
  if (typeof producto.especificaciones === 'object') {
    return Object.entries(producto.especificaciones).map(([clave, valor]) => `${clave}: ${valor}`)
  }
  return []
}

export default function Producto({ productId, setView, onCartChange }) {
  const [p, setP] = useState(null)
  const [image, setImage] = useState(0)
  const [zoomActivo, setZoomActivo] = useState(false)
  const [hoverZoom, setHoverZoom] = useState(false)
  const [origenZoom, setOrigenZoom] = useState({ x: 50, y: 50 })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    solicitar(`/productos/${productId}/`, { signal: controller.signal }).then(setP)
      .catch(e => { if (e.name !== 'AbortError') setError(e.message) })
    return () => controller.abort()
  }, [productId])

  async function agregar(e) {
    e.preventDefault(); setBusy(true); setError('')
    try {
      const actualizado = await solicitar('/carrito/', {
        method: 'POST',
        datos: { producto_id: p.id, cantidad: Number(new FormData(e.currentTarget).get('cantidad')) },
      })
      onCartChange?.(actualizado)
      setNotice('Producto agregado al carrito.')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  function actualizarPosicionZoom(e) {
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
    setOrigenZoom({ x, y })
  }

  const especificaciones = obtenerEspecificaciones(p)
  const zoomEnUso = zoomActivo || hoverZoom

  return (
    <section className="buho-panel product-detail-page">
      <div className="product-detail-topbar">
        {p && (
          <p className="product-breadcrumb">
            Catálogo &gt; {p.categoria || 'Productos'} &gt; {p.nombre}
          </p>
        )}
        <button type="button" className="product-back-btn" onClick={() => setView('catalogo')}>
          Volver al catálogo
        </button>
      </div>

      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      {!p && !error && <p role="status">Cargando producto…</p>}

      {p && (
        <div className="product-detail-grid">
          <div className="buho-thumbs" role="group" aria-label="Galería de imágenes">
            {p.imagenes.map((src, i) => (
              <button
                type="button"
                key={`${src}-${i}`}
                onClick={() => { setImage(i); setZoomActivo(false) }}
                aria-label={`Imagen ${i + 1} de ${p.nombre}`}
                aria-pressed={i === image}>
                <img
                  src={src}
                  alt=""
                  onError={e => { e.currentTarget.hidden = true }}
                />
              </button>
            ))}
          </div>

          <div className="product-gallery-main">
            <button
              type="button"
              className={`product-zoom-stage ${zoomEnUso ? 'is-zoomed' : ''}`}
              aria-pressed={zoomActivo}
              aria-label={zoomActivo ? 'Alejar imagen del producto' : 'Acercar imagen del producto'}
              onClick={() => setZoomActivo(activo => !activo)}
              onMouseEnter={() => setHoverZoom(true)}
              onMouseLeave={() => setHoverZoom(false)}
              onMouseMove={actualizarPosicionZoom}>
              <img
                src={p.imagenes[image]}
                alt={`${p.nombre}, imagen ${image + 1}`}
                style={
                  zoomEnUso
                    ? { transformOrigin: `${origenZoom.x}% ${origenZoom.y}%`, transform: 'scale(2)' }
                    : undefined
                }
                onError={e => {
                  e.currentTarget.alt = 'Imagen no disponible'
                  e.currentTarget.removeAttribute('src')
                }}
              />
            </button>
            <div className="product-gallery-footer">
              <span className="product-zoom-hint">
                {zoomActivo ? 'Zoom fijo (haz clic para alejar)' : 'Pasa el cursor o haz clic para acercar'}
              </span>
              <div className="product-dots" aria-hidden="true">
                {p.imagenes.map((src, i) => (
                  <span key={`dot-${src}-${i}`} className={i === image ? 'is-active' : ''} />
                ))}
              </div>
            </div>
          </div>

          <div className="product-info-card">
            {p.marca && <p className="product-detail-brand">{p.marca}</p>}
            <h1>{p.nombre}</h1>
            <p className="product-detail-desc">{p.descripcion}</p>

            <div className="product-detail-price-row">
              <strong>{clp(p.precio)}</strong>
              <span className={`buho-product-stock ${p.disponible > 0 ? 'is-available' : 'is-out'}`}>
                <span className="stock-dot" aria-hidden="true" />
                {p.disponible > 0 ? `Disponible (${p.disponible})` : 'Agotado'}
              </span>
            </div>

            {especificaciones.length > 0 && (
              <ul className="product-specs" aria-label="Especificaciones del producto">
                {especificaciones.map((esp, idx) => (
                  <li key={`${esp}-${idx}`}>{esp}</li>
                ))}
              </ul>
            )}

            <form onSubmit={agregar}>
              <label>
                Cantidad
                <input name="cantidad" type="number" defaultValue="1" min="1" max={p.disponible || 1} required />
              </label>
              <button type="submit" className="buho-primary" disabled={!p.disponible || busy}>
                Agregar al carrito
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
