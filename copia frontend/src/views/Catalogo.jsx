import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { clp } from './Carrito'

export default function Catalogo({ setView, onSelect }) {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setData(null); setError('')
    solicitar(`/productos/?page=${page}`, { signal: controller.signal }).then(setData)
      .catch(e => { if (e.name !== 'AbortError') setError(e.message) })
    return () => controller.abort()
  }, [page])
  async function agregar(p) {
    setBusy(true); setError(''); setNotice('')
    try {
      await solicitar('/carrito/', { method: 'POST', datos: { producto_id: p.id, cantidad: 1 } })
      setNotice(`${p.nombre} agregado al carrito.`)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  return <section className="buho-panel catalog-page"><h1>Catálogo</h1>
    {error && <p role="alert">{error}</p>}<p role="status">{notice}</p>
    {!data && !error && <p role="status">Cargando catálogo…</p>}
    {data && <><p>{data.count} productos</p><div className="buho-products">
      {data.results.map(p => <article className="buho-product" key={p.id}>
        <img src={p.imagenes[0]} alt={p.nombre} onError={e => { e.currentTarget.hidden = true }} />
        <h2><button onClick={() => onSelect(p.id)}>{p.nombre}</button></h2>
        <p>{clp(p.precio)}</p><p>{p.disponible ? `${p.disponible} disponibles` : 'Agotado'}</p>
        <button className="buho-primary" disabled={!p.disponible || busy} onClick={() => agregar(p)}>Agregar al carrito</button>
      </article>)}
    </div>{data.count === 0 && <p>No hay productos publicados.</p>}
    <nav aria-label="Paginación"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
      <span> Página {page} </span><button disabled={page * 50 >= data.count} onClick={() => setPage(page + 1)}>Siguiente</button></nav></>}
    <button onClick={() => setView('carrito')}>Ver carrito</button>
  </section>
}
