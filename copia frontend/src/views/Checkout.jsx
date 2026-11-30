import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { clp } from './Carrito'
import { imagenDeLinea, imagenFallback, resolverImagenesDeLineas } from '../services/carrito'

export default function Checkout({ user, setView, onLogin, onOrden }) {
  const [cart, setCart] = useState(null)
  const [imagenesResueltas, setImagenesResueltas] = useState({})
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!user || user.is_staff) return
    const controller = new AbortController()
    solicitar('/carrito/', { signal: controller.signal }).then(async data => {
      const nuevasImagenes = await resolverImagenesDeLineas(data?.lineas || [])
      if (!controller.signal.aborted && Object.keys(nuevasImagenes).length) setImagenesResueltas(nuevasImagenes)
      if (!controller.signal.aborted) setCart(data)
    })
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
        metodo_pago: 'TRANSBANK',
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
      {cart && <><ul className="checkout-cart-lines">{cart.lineas.map(l => <li className="checkout-cart-line" key={l.producto_id}>
        <div className="checkout-cart-image">
          <img src={imagenDeLinea(l, imagenesResueltas) || imagenFallback} alt="" onError={e => { e.currentTarget.hidden = true; e.currentTarget.nextElementSibling.hidden = false }} />
          <span hidden aria-hidden="true">Sin imagen</span>
        </div>
        <div className="checkout-cart-line-content"><strong>{l.nombre}</strong><span>{l.cantidad} × {clp(l.subtotal)} · {l.estado}</span></div>
      </li>)}</ul>
        <h2>Total: {clp(cart.total)} CLP</h2>{!cart.comprable && <p role="alert">Revisa el carrito antes de continuar.</p>}</>}
      <button onClick={() => setView('carrito')}>Volver al carrito</button>
    </section><form className="buho-form buho-form-single" onSubmit={confirmar}>
      <h2>Datos del comprador</h2><label>Nombre completo<input name="nombre" autoComplete="name" required minLength="2" maxLength="160" /></label>
      <label>Correo electrónico<input name="correo" type="email" autoComplete="email" defaultValue={user.email} required /></label>
      <p>Confirmar la orden reserva los productos y fija el total. Luego pulsa «Completar pago»: Webpay te devolverá a esta tienda al terminar.</p>
      {error && <div role="alert"><p>{error.message}</p><p>Si la respuesta se interrumpió, vuelve a enviar para consultar el mismo intento.</p></div>}
      <button className="buho-primary" disabled={busy || !cart?.comprable}>{busy ? 'Confirmando…' : 'Confirmar compra'}</button>
    </form></div>
  </section>
}

const estados = {
  CONFIRMADA: ['Compra confirmada', 'Tu compra y su inventario están consolidados.'],
  PAGO_PENDIENTE: ['Pago pendiente', 'Tu compra está reservada. Completa el pago en Webpay para confirmarla.'],
  CONFIRMACION_PENDIENTE: ['Confirmación pendiente', 'Todavía no existe una confirmación definitiva. Actualiza el estado.'],
  REVISION_REQUERIDA: ['Compra en revisión', 'No se pudo verificar el resultado completo. No repitas la compra con otro intento.'],
  RECHAZADA: ['Compra rechazada', 'No se pudo reservar todo el pedido. Revisa la disponibilidad del carrito.'],
  VENCIDA: ['Reserva vencida', 'La reserva no se confirmó dentro del plazo.'],
  CANCELADA: ['Compra cancelada', 'Esta compra no se confirmó.'],
}

const mensajesPago = {
  autorizado: 'Pago aprobado en Webpay. Tu compra quedó confirmada.',
  rechazado: 'Webpay rechazó el pago. La reserva fue liberada.',
  cancelado: 'Cancelaste el pago en Webpay. La reserva fue liberada.',
  expirado: 'La reserva expiró antes de completar el pago.',
  revision: 'El pago quedó pendiente de verificación. Vuelve a consultar en unos minutos.',
  pendiente: 'El pago sigue pendiente. Vuelve a consultar en unos minutos.',
  error: 'No se pudo verificar el pago con Webpay. Vuelve a consultar el estado.',
}

export function ResumenOrden({ orderId, setView }) {
  const [orden, setOrden] = useState(null)
  const [imagenesResueltas, setImagenesResueltas] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pagando, setPagando] = useState(false)
  const [aviso] = useState(() => new URLSearchParams(window.location.search).get('pago') || '')

  async function cargar() {
    if (!orderId) { setError('Selecciona una orden desde tu historial.'); return }
    setBusy(true); setError('')
    try {
      const datos = await solicitar(`/ordenes/${orderId}/`)
      const nuevasImagenes = await resolverImagenesDeLineas(datos.snapshot || [])
      setImagenesResueltas(nuevasImagenes)
      if (datos.metodo_pago === 'TRANSBANK') {
        // El resumen normal no consulta la pasarela; este sí recupera pagos
        // aprobados cuyo callback no llegó (por ejemplo, al cerrar el navegador).
        try {
          const pago = await solicitar(`/pagos/transbank/${orderId}/estado/`)
          setOrden(pago.orden || datos)
          if (!pago.orden && pago.pago_estado) setError(mensajesPago[pago.pago_estado.toLowerCase()] || '')
        } catch { setOrden(datos) }
      } else {
        setOrden(datos)
      }
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  useEffect(() => { cargar() }, [orderId])
  useEffect(() => {
    if (!aviso) return
    window.history.replaceState({}, '', window.location.pathname + window.location.hash)
  }, [aviso])

  async function completarPago() {
    setPagando(true); setError('')
    try {
      const pago = await solicitar(`/pagos/transbank/iniciar/${orderId}/`, {
        method: 'POST', datos: {},
      })
      if (!pago.url || !pago.token) throw new Error('Transbank no entregó los datos de pago.')
      // Webpay Plus exige POST con token_ws; window.location haría un GET.
      const formulario = document.createElement('form')
      formulario.method = 'POST'
      formulario.action = pago.url
      const campo = document.createElement('input')
      campo.type = 'hidden'
      campo.name = 'token_ws'
      campo.value = pago.token
      formulario.appendChild(campo)
      document.body.appendChild(formulario)
      formulario.submit()
    } catch (e) { setError(e.message); setPagando(false) }
  }

  const estado = estados[orden?.estado] || ['Resultado pendiente', 'No existe una confirmación verificable.']
  const puedePagar = orden?.metodo_pago === 'TRANSBANK' && orden.estado === 'PAGO_PENDIENTE'

  return <section className="buho-panel buho-order"><h1>{orden ? estado[0] : 'Resumen de compra'}</h1>
    {error && <p role="alert">{error}</p>}
    {aviso && mensajesPago[aviso] && <p role="status" className="pago-aviso">{mensajesPago[aviso]}</p>}
    {busy && <p role="status">Consultando estado…</p>}
    {orden && <><p role="status">{estado[1]}</p><dl><dt>Número de orden</dt><dd>{orden.id}</dd>
      <dt>Fecha</dt><dd>{new Date(orden.creada).toLocaleString('es-CL', { timeZone: 'America/Santiago' })}</dd>
      <dt>Pago</dt><dd>{orden.metodo_pago === 'TRANSBANK' ? `Webpay Plus (${orden.pago_estado || 'pendiente'})` : 'Directo'}</dd></dl>
      <h2>Resumen de tu orden</h2>
      <ul className="order-summary-list">{orden.snapshot.map(l => <li className="order-summary-item" key={l.producto_id}>
        <div className="order-summary-image">
          <img src={imagenDeLinea(l, imagenesResueltas) || imagenFallback} alt="" onError={e => { e.currentTarget.hidden = true; e.currentTarget.nextElementSibling.hidden = false }} />
          <span hidden aria-hidden="true">Sin imagen</span>
        </div>
        <div className="order-summary-content">
          <strong>{l.nombre}</strong>
          <span>Cantidad: {l.cantidad} · {clp(l.precio)} · Subtotal: {clp(l.subtotal)}</span>
        </div>
      </li>)}</ul><h2>Total: {clp(orden.total)} CLP</h2>
      {orden.estado === 'CONFIRMADA' && <p role="status">{orden.notificacion === 'ENVIADA' ? 'Notificación enviada.' : 'Notificación pendiente de envío o reintento. Tu compra sigue confirmada.'}</p>}
    </>}
    <div className="buho-actions"><button className="buho-primary" disabled={busy} onClick={cargar}>Actualizar estado</button>
      {puedePagar && <button className="buho-primary pago-button" disabled={busy || pagando} onClick={completarPago}>{pagando ? 'Abriendo Webpay…' : 'Completar pago'}</button>}
      <button onClick={() => setView('historial')}>Ver mis pedidos</button><button onClick={() => setView('inicio')}>Volver al inicio</button></div>
  </section>
}

function etiquetaPedido(orden) {
  if (orden.metodo_pago === 'TRANSBANK') {
    if (orden.estado === 'CONFIRMADA' && orden.pago_estado === 'AUTORIZADA') return 'Pago completado'
    if (orden.pago_estado === 'RECHAZADA') return 'Pago rechazado'
    if (orden.pago_estado === 'ANULADA' || orden.estado === 'CANCELADA') return 'Pago cancelado'
    if (orden.pago_estado === 'VENCIDA' || orden.estado === 'VENCIDA') return 'Pago vencido'
    if (orden.pago_estado === 'REVISION_REQUERIDA' || orden.estado === 'REVISION_REQUERIDA') return 'Pago en revisión'
    return 'Pago pendiente'
  }
  return orden.estado === 'CONFIRMADA' ? 'Pago completado' : orden.estado
}

export function Historial({ onOrden }) {
  const [ordenes, setOrdenes] = useState(null)
  const [imagenesResueltas, setImagenesResueltas] = useState({})
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    solicitar('/ordenes/').then(async datos => {
      const primerasLineas = (datos || []).flatMap(orden => orden.snapshot?.[0] ? [orden.snapshot[0]] : [])
      const nuevasImagenes = await resolverImagenesDeLineas(primerasLineas)
      if (active) {
        setImagenesResueltas(nuevasImagenes)
        setOrdenes(datos)
      }
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [])

  return <section className="buho-panel order-history-page"><h1>Mis pedidos</h1>{error && <p role="alert">{error}</p>}
    {!ordenes && !error && <p role="status">Cargando pedidos…</p>}
    {ordenes?.length === 0 && <p>No tienes pedidos todavía.</p>}
    <ul className="order-history-list">{ordenes?.map(o => {
      const primerProducto = o.snapshot?.[0]
      return <li className="order-history-card" key={o.id}>
        <div className="order-history-product">
          <div className="order-history-image">
            <img src={imagenDeLinea(primerProducto, imagenesResueltas) || imagenFallback} alt="" onError={e => { e.currentTarget.hidden = true; e.currentTarget.nextElementSibling.hidden = false }} />
            <span hidden aria-hidden="true">Sin imagen</span>
          </div>
          <div className="order-history-product-copy">
            <strong>{primerProducto?.nombre || 'Pedido sin productos'}</strong>
            <span className="order-history-id" title={o.id}>Orden: {o.id}</span>
            {o.snapshot?.length > 1 && <span>{o.snapshot.length} productos en total</span>}
          </div>
        </div>
        <div className="order-history-status">
          <span className="order-status" title={`Estado: ${o.estado}${o.metodo_pago === 'TRANSBANK' ? ` · Pago: ${o.pago_estado || 'pendiente'}` : ''}`}>{etiquetaPedido(o)}</span>
          <strong>Total: {clp(o.total)}</strong>
        </div>
        <button className="order-history-action" onClick={() => onOrden(o.id)}>Ver resumen</button>
      </li>
    })}</ul>
  </section>
}

function formatearFecha(valor) {
  if (!valor) return '—'
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })
}

export function GestionOrdenes() {
  const [ordenes, setOrdenes] = useState([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [busy, setBusy] = useState(false)
  const [eliminando, setEliminando] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    solicitar('/gestion/ordenes/', { signal: controller.signal })
      .then(datos => { if (!controller.signal.aborted) setOrdenes(Array.isArray(datos) ? datos : []) })
      .catch(e => { if (e.name !== 'AbortError') setError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setCargando(false) })
    return () => controller.abort()
  }, [])
  async function reintentar(id) {
    setBusy(true); setError('')
    try {
      const result = await solicitar(`/gestion/ordenes/${id}/reintentar/`, { method: 'POST', datos: {} })
      setOrdenes(prev => prev.map(o => o.id === id ? result : o))
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function eliminarOrden(id) {
    setEliminando(id); setError('')
    try {
      await solicitar(`/gestion/ordenes/${id}/`, { method: 'DELETE' })
      setOrdenes(prev => prev.filter(o => o.id !== id))
    } catch (e) { setError(e.message) } finally { setEliminando('') }
  }
  return <section className="admin-panel admin-table-panel">
    <div className="admin-panel-head">
      <div><h2>Órdenes y notificaciones</h2><p>Datos registrados en la API.</p></div>
      <span className="admin-total">{ordenes.length} órdenes</span>
    </div>
    {error && <p role="alert" className="admin-field-error">{error}</p>}
    {cargando && <p role="status">Cargando órdenes…</p>}
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr>
          <th>NOMBRE DEL USUARIO</th>
          <th>NÚMERO DE ORDEN</th>
          <th>ESTADO</th>
          <th>NOTIFICACIÓN</th>
          <th>FECHA VENCIMIENTO</th>
          <th>ACCIÓN</th>
        </tr></thead>
        <tbody>
          {ordenes.map(o => <tr key={o.id}>
            <td><strong title={o.correo}>{o.nombre || '—'}</strong></td>
            <td className="table-code" title={o.id}>{o.id}</td>
            <td><span className={`admin-pill ${o.estado === 'CONFIRMADA' ? 'published' : 'draft'}`}>{o.estado}</span></td>
            <td>
              {o.notificacion || '—'}{o.intentos_notificacion > 0 && ` (${o.intentos_notificacion})`}
              {o.notificacion !== 'ENVIADA' && <>
                {' '}<button className="table-action" disabled={busy} onClick={() => reintentar(o.id)}>Reintentar</button>
              </>}
            </td>
            <td>{formatearFecha(o.vence)}</td>
            <td>
              <button
                type="button"
                className="order-delete"
                title="Eliminar orden"
                aria-label={`Eliminar orden ${o.id}`}
                disabled={eliminando === o.id}
                onClick={() => eliminarOrden(o.id)}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                  strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M10 11v5M14 11v5" />
                </svg>
              </button>
            </td>
          </tr>)}
          {!cargando && ordenes.length === 0 && (
            <tr><td colSpan="6" className="admin-empty">No hay órdenes.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  </section>
}
