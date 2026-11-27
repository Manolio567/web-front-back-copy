import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { clp } from './Carrito'

export default function Checkout({ user, setView, onLogin, onOrden }) {
  const [cart, setCart] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!user || user.is_staff) return
    const controller = new AbortController()
    solicitar('/carrito/', { signal: controller.signal }).then(setCart)
      .catch(e => { if (e.name !== 'AbortError') setError(e) })
    return () => controller.abort()
  }, [user])
  async function confirmar(e) {
    e.preventDefault(); setBusy(true); setError(null)
    const form = new FormData(e.currentTarget)
    const key = `checkout_clave_${user.id}`
    let clave = localStorage.getItem(key)
    if (!clave) { clave = crypto.randomUUID(); localStorage.setItem(key, clave) }
    try {
      const orden = await solicitar('/checkout/', { method: 'POST', datos: {
        clave, nombre: form.get('nombre'), correo: form.get('correo'),
      } })
      if (['CONFIRMADA', 'RECHAZADA', 'VENCIDA'].includes(orden.estado)) localStorage.removeItem(key)
      onOrden(orden.id)
    } catch (e) { setError(e) } finally { setBusy(false) }
  }
  if (!user) return <section className="buho-panel"><h1>Inicia sesión para comprar</h1><button onClick={onLogin}>Iniciar sesión</button></section>
  if (user.is_staff) return <p role="alert">Las cuentas administradoras no pueden comprar.</p>
  return <section className="buho-page"><header className="buho-banner"><h1>Checkout</h1><p>Revisa y confirma tu compra</p></header>
    <ol className="buho-steps" aria-label="Progreso de compra"><li>1. Carrito</li><li aria-current="step">2. Revisión</li><li>3. Confirmación</li></ol>
    <div className="buho-panel buho-content"><section><h2>Resumen previo</h2>
      {!cart && !error && <p role="status">Consultando precios y disponibilidad…</p>}
      {cart && <><ul>{cart.lineas.map(l => <li key={l.producto_id}>{l.nombre} × {l.cantidad} — {clp(l.subtotal)} · {l.estado}</li>)}</ul>
        <h2>Total: {clp(cart.total)} CLP</h2>{!cart.comprable && <p role="alert">Revisa el carrito antes de continuar.</p>}</>}
      <button onClick={() => setView('carrito')}>Volver al carrito</button>
    </section><form className="buho-form buho-form-single" onSubmit={confirmar}>
      <h2>Datos del comprador</h2><label>Nombre completo<input name="nombre" autoComplete="name" required minLength="2" maxLength="160" /></label>
      <label>Correo electrónico<input name="correo" type="email" autoComplete="email" defaultValue={user.email} required /></label>
      <p>Los precios y existencias se verifican al confirmar. Esta compra no utiliza pasarela de pago.</p>
      {error && <div role="alert"><p>{error.message}</p><p>Si la respuesta se interrumpió, vuelve a enviar para consultar el mismo intento.</p></div>}
      <button className="buho-primary" disabled={busy || !cart?.comprable}>{busy ? 'Confirmando…' : 'Confirmar compra'}</button>
    </form></div>
  </section>
}

const estados = {
  CONFIRMADA: ['Compra confirmada', 'Tu compra y su inventario están consolidados.'],
  CONFIRMACION_PENDIENTE: ['Confirmación pendiente', 'Todavía no existe una confirmación definitiva. Actualiza el estado.'],
  REVISION_REQUERIDA: ['Compra en revisión', 'No se pudo verificar el resultado completo. No repitas la compra con otro intento.'],
  RECHAZADA: ['Compra rechazada', 'No se pudo reservar todo el pedido. Revisa la disponibilidad del carrito.'],
  VENCIDA: ['Reserva vencida', 'La reserva no se confirmó dentro del plazo.'],
  CANCELADA: ['Compra cancelada', 'Esta compra no se confirmó.'],
}

export function ResumenOrden({ orderId, setView }) {
  const [orden, setOrden] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function cargar() {
    if (!orderId) { setError('Selecciona una orden desde tu historial.'); return }
    setBusy(true); setError('')
    try { setOrden(await solicitar(`/ordenes/${orderId}/`)) }
    catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  useEffect(() => { cargar() }, [orderId])
  const estado = estados[orden?.estado] || ['Resultado pendiente', 'No existe una confirmación verificable.']
  return <section className="buho-panel buho-order"><h1>{orden ? estado[0] : 'Resumen de compra'}</h1>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Consultando estado…</p>}
    {orden && <><p role="status">{estado[1]}</p><dl><dt>Número de orden</dt><dd>{orden.id}</dd>
      <dt>Fecha</dt><dd>{new Date(orden.creada).toLocaleString('es-CL', { timeZone: 'America/Santiago' })}</dd></dl>
      <h2>Resumen de tu orden</h2><ul>{orden.snapshot.map(l => <li key={l.producto_id}>
        <strong>{l.nombre}</strong><span>Cantidad: {l.cantidad} · {clp(l.precio)} · Subtotal: {clp(l.subtotal)}</span>
      </li>)}</ul><h2>Total: {clp(orden.total)} CLP</h2>
      {orden.estado === 'CONFIRMADA' && <p role="status">{orden.notificacion === 'ENVIADA' ? 'Notificación enviada.' : 'Notificación pendiente de envío o reintento. Tu compra sigue confirmada.'}</p>}
    </>}
    <div className="buho-actions"><button className="buho-primary" disabled={busy} onClick={cargar}>Actualizar estado</button>
      <button onClick={() => setView('historial')}>Ver mis pedidos</button><button onClick={() => setView('inicio')}>Volver al inicio</button></div>
  </section>
}

export function Historial({ onOrden }) {
  const [ordenes, setOrdenes] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { solicitar('/ordenes/').then(setOrdenes).catch(e => setError(e.message)) }, [])
  return <section className="buho-panel"><h1>Mis pedidos</h1>{error && <p role="alert">{error}</p>}
    {!ordenes && !error && <p role="status">Cargando pedidos…</p>}
    {ordenes?.length === 0 && <p>No tienes pedidos todavía.</p>}
    <ul>{ordenes?.map(o => <li className="buho-cart-line" key={o.id}><span>{o.id} · {o.estado} · {clp(o.total)}</span>
      <button onClick={() => onOrden(o.id)}>Ver resumen</button></li>)}</ul>
  </section>
}

export function GestionOrdenes() {
  const [ordenes, setOrdenes] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { solicitar('/gestion/ordenes/').then(setOrdenes).catch(e => setError(e.message)) }, [])
  async function reintentar(id) {
    setBusy(true); setError('')
    try {
      const result = await solicitar(`/gestion/ordenes/${id}/reintentar/`, { method: 'POST', datos: {} })
      setOrdenes(prev => prev.map(o => o.id === id ? result : o))
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <section className="buho-panel"><h2>Órdenes y notificaciones</h2>{error && <p role="alert">{error}</p>}
    {ordenes.length === 0 && <p>No hay órdenes.</p>}
    {ordenes.map(o => <article className="buho-cart-line" key={o.id}><p>{o.id} · {o.estado}</p>
      <p>Notificación: {o.notificacion} · Intentos: {o.intentos_notificacion}</p>
      <button disabled={busy} onClick={() => reintentar(o.id)}>Conciliar y reintentar notificación</button></article>)}
  </section>
}
