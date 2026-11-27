import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { clp } from './Carrito'

export default function Producto({ productId, setView }) {
  const [p, setP] = useState(null)
  const [image, setImage] = useState(0)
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
      await solicitar('/carrito/', { method: 'POST', datos: { producto_id: p.id, cantidad: Number(new FormData(e.currentTarget).get('cantidad')) } })
      setNotice('Producto agregado al carrito.')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <section className="buho-panel product-detail-page"><button onClick={() => setView('catalogo')}>Volver al catálogo</button>
    {error && <p role="alert">{error}</p>}<p role="status">{notice}</p>
    {!p && !error && <p role="status">Cargando producto…</p>}
    {p && <><h1>{p.nombre}</h1><div className="buho-content"><div>
      <img src={p.imagenes[image]} alt={`${p.nombre}, imagen ${image + 1}`} onError={e => { e.currentTarget.alt = 'Imagen no disponible'; e.currentTarget.removeAttribute('src') }} />
      <div className="buho-thumbs">{p.imagenes.map((src, i) => <button key={src + i} onClick={() => setImage(i)} aria-pressed={i === image}>Imagen {i + 1}</button>)}</div>
    </div><div><p>{p.descripcion}</p><p>{clp(p.precio)} CLP</p><p>{p.disponible ? `${p.disponible} disponibles` : 'Agotado'}</p>
      <form onSubmit={agregar}><label>Cantidad<input name="cantidad" type="number" defaultValue="1" min="1" max={p.disponible || 1} required /></label>
      <button className="buho-primary" disabled={!p.disponible || busy}>Agregar al carrito</button></form>
    </div></div></>}
  </section>
}
