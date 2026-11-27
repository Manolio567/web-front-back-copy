import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'

export const clp = valor => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(valor)

export default function Carrito({ setView, user, onLogin }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [ajustes, setAjustes] = useState([])
  const [busy, setBusy] = useState(false)
  async function cargar() {
    setError('')
    try {
      const d = user
        ? await solicitar('/carrito/combinar/', { method: 'POST', datos: {} })
        : await solicitar('/carrito/')
      setData(d); if (d.ajustes?.length) setAjustes(d.ajustes)
    } catch (e) { setError(e.message) }
  }
  useEffect(() => { cargar() }, [user])
  async function modificar(id, method, cantidad) {
    setBusy(true); setError('')
    try { setData(await solicitar('/carrito/', { method, datos: { producto_id: id, ...(cantidad !== undefined ? { cantidad } : {}) } })) }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <section className="buho-panel cart-page"><h1>Carrito de la compra</h1>
    <button onClick={() => setView('catalogo')}>Cerrar y volver a la tienda</button>
    {error && <div role="alert"><p>{error}</p><button onClick={cargar}>Reintentar</button></div>}
    {ajustes.length > 0 && <div role="status"><h2>Ajustes de tu carrito</h2>
      {ajustes.map(a => <p key={a.producto_id}>{a.mensaje} Cantidad final: {a.cantidad}.</p>)}</div>}
    {!data && !error && <p role="status">Cargando carrito…</p>}
    {data && (data.lineas.length === 0 ? <p>No hay productos en el carrito.</p> : <>
      <p>Agregar productos no reserva existencias. Los importes se verifican nuevamente al comprar.</p>
      {data.lineas.map(l => <article className="buho-cart-line" key={l.producto_id}>
        <div><h2>{l.nombre}</h2><p>{clp(l.precio)} · {l.estado}</p>
          {l.estado !== 'disponible' && <p role="status">Revisa o elimina este producto antes de continuar.</p>}</div>
        <form onSubmit={e => { e.preventDefault(); modificar(l.producto_id, 'PATCH', Number(new FormData(e.currentTarget).get('cantidad'))) }}>
          <label>Cantidad de {l.nombre}<input key={l.cantidad} name="cantidad" type="number" min="1" max="999" step="1" defaultValue={l.cantidad} required /></label>
          <button disabled={busy}>Actualizar cantidad</button>
        </form><p>Subtotal: {clp(l.subtotal)}</p>
        <button disabled={busy} onClick={() => modificar(l.producto_id, 'DELETE')}>Eliminar {l.nombre}</button>
      </article>)}
      <h2>Total: {clp(data.total)} CLP</h2>
      {user ? <button className="buho-primary" disabled={!data.comprable || busy} onClick={() => setView('checkout')}>Continuar al checkout</button>
        : <button className="buho-primary" onClick={onLogin}>Inicia sesión para continuar</button>}
    </>)}
  </section>
}
