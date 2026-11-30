import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { imagenDeLinea, imagenFallback, resolverImagenesDeLineas } from '../services/carrito'

export const clp = valor => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(valor)

function IconoCarritoVacio() {
  return <svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
    <path d="M16 20h10l7 40h38l8-29H30" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M39 72h27M42 84h.1M70 84h.1" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    <circle cx="57" cy="35" r="17" fill="var(--wire-black, #0d0b10)" stroke="currentColor" strokeWidth="4" />
    <path d="m50 28 14 14m0-14L50 42" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
  </svg>
}

export default function Carrito({ setView, user, onLogin, onCartChange }) {
  const [data, setData] = useState(null)
  const [imagenesResueltas, setImagenesResueltas] = useState({})
  const [error, setError] = useState('')
  const [ajustes, setAjustes] = useState([])
  const [busy, setBusy] = useState(false)
  async function enriquecerImagenes(respuesta) {
    const nuevasImagenes = await resolverImagenesDeLineas(respuesta?.lineas || [])
    if (Object.keys(nuevasImagenes).length) setImagenesResueltas(actuales => ({ ...actuales, ...nuevasImagenes }))
    return respuesta
  }
  async function cargar() {
    setError('')
    try {
      const d = user
        ? await solicitar('/carrito/combinar/', { method: 'POST', datos: {} })
        : await solicitar('/carrito/')
      await enriquecerImagenes(d)
      setData(d); onCartChange?.(d); if (d.ajustes?.length) setAjustes(d.ajustes)
    } catch (e) { setError(e.message) }
  }
  useEffect(() => { cargar() }, [user])
  async function modificar(id, method, cantidad) {
    setBusy(true); setError('')
    try {
      const actualizado = await solicitar('/carrito/', { method, datos: { producto_id: id, ...(cantidad !== undefined ? { cantidad } : {}) } })
      await enriquecerImagenes(actualizado)
      setData(actualizado); onCartChange?.(actualizado)
    }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <section className="buho-panel cart-page" aria-label="Carrito de la compra">
    <header className="cart-header">
      <h1>Carrito de la compra</h1>
      <button type="button" className="cart-close" aria-label="Cerrar carrito" onClick={() => setView('catalogo')}>×</button>
    </header>
    {error && <div role="alert"><p>{error}</p><button onClick={cargar}>Reintentar</button></div>}
    {ajustes.length > 0 && <div role="status"><h2>Ajustes de tu carrito</h2>
      {ajustes.map(a => <p key={a.producto_id}>{a.mensaje} Cantidad final: {a.cantidad}.</p>)}</div>}
    {!data && !error && <p role="status">Cargando carrito…</p>}
    {data && (data.lineas.length === 0 ? <div className="cart-empty">
      <div className="cart-empty-icon"><IconoCarritoVacio /></div>
      <p>No hay productos en el carrito.</p>
      <button type="button" className="cart-store-button" onClick={() => setView('catalogo')}>Volver a la Tienda</button>
    </div> : <>
      <div className="cart-content">
        <p className="cart-note">Agregar productos no reserva existencias. Los importes se verifican nuevamente al comprar.</p>
        <div className="cart-items">
          {data.lineas.map(l => <article className="buho-cart-line" key={l.producto_id}>
            <div className="cart-item-image">
              <img src={imagenDeLinea(l, imagenesResueltas) || imagenFallback} alt="" onError={e => { e.currentTarget.hidden = true; e.currentTarget.nextElementSibling.hidden = false }} />
              <span className="cart-image-fallback" hidden aria-hidden="true">Sin imagen</span>
            </div>
            <div className="cart-item-details">
              <h2>{l.nombre}</h2>
              <div className="cart-item-meta"><span>{clp(l.precio)}</span></div>
              {l.estado !== 'disponible' && <p className="cart-item-warning" role="status">Revisa o elimina este producto antes de continuar.</p>}
              <div className="cart-item-controls">
                <form onSubmit={e => { e.preventDefault(); modificar(l.producto_id, 'PATCH', Number(new FormData(e.currentTarget).get('cantidad'))) }}>
                  <label htmlFor={`cantidad-${l.producto_id}`}>Cantidad:</label>
                  <input id={`cantidad-${l.producto_id}`} key={l.cantidad} name="cantidad" type="number" min="1" max="999" step="1" defaultValue={l.cantidad} required />
                  <button type="submit" aria-label="Actualizar cantidad" disabled={busy}>Actualizar</button>
                </form>
              </div>
              <div className="cart-item-bottom">
                <p className="cart-item-subtotal">Subtotal: <strong>{clp(l.subtotal)}</strong></p>
                <button type="button" className="cart-remove" disabled={busy} onClick={() => modificar(l.producto_id, 'DELETE')}>Eliminar</button>
              </div>
            </div>
          </article>)}
        </div>
        <div className="cart-summary">
          <h2>Total: <strong>{clp(data.total)}</strong></h2>
          {user ? <button className="buho-primary" disabled={!data.comprable || busy} onClick={() => setView('checkout')}>Continuar al checkout</button>
            : <button className="buho-primary" onClick={onLogin}>Inicia sesión para continuar</button>}
        </div>
      </div>
    </>)}
  </section>
}
