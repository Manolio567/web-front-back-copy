import { useEffect, useMemo, useState } from 'react'
import { solicitar } from '../services/api'
import { CATEGORIAS, coincideCategoria, normalizarCategoria } from '../services/categorias'
import { clp } from './Carrito'

const PAGE_SIZE = 50

function extraerEspecificaciones(especs) {
  if (!especs) return ''
  if (Array.isArray(especs)) return especs.join(' ')
  if (typeof especs === 'object') {
    return Object.entries(especs).map(([k, v]) => `${k} ${v}`).join(' ')
  }
  return String(especs)
}

function variantesPalabra(palabra) {
  const variantes = [palabra]
  if (palabra.length > 3) {
    if (palabra.endsWith('ces')) {
      variantes.push(palabra.slice(0, -3) + 'z')
    } else if (palabra.endsWith('es') && palabra.length > 4) {
      variantes.push(palabra.slice(0, -2))
    }
    if (palabra.endsWith('s')) {
      variantes.push(palabra.slice(0, -1))
    }
  }
  return variantes
}

function coincideBusqueda(producto, terminoNormalizado) {
  if (!terminoNormalizado) return true
  const palabras = terminoNormalizado.split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return true

  const textoProducto = normalizarCategoria([
    producto.nombre,
    producto.marca,
    producto.sku,
    producto.categoria,
    producto.descripcion,
    extraerEspecificaciones(producto.especificaciones),
  ].filter(Boolean).join(' '))

  return palabras.every(palabra =>
    variantesPalabra(palabra).some(variante => textoProducto.includes(variante))
  )
}

function textoProducto(producto) {
  return normalizarCategoria([
    producto.nombre,
    producto.descripcion,
    extraerEspecificaciones(producto.especificaciones),
  ].filter(Boolean).join(' '))
}

const REGLAS_SUBCATEGORIA = {
  'armas de fuego': [
    ['Pistolas', /\bpistola\b/], ['Revólveres', /\brevolver(?:es)?\b/],
    ['Carabinas', /\bcarabina\b/], ['Escopetas', /\bescopeta\b/],
    ['Fusiles', /\bfusil\b/], ['Rifles', /\brifle\b/], ['Subfusiles', /\bsubfusil\b/],
  ],
  municion: [
    ['Balas', /\bbala\b/], ['Cartuchos', /\bcartucho\b/], ['Fogueo', /\bfogueo\b/],
    ['Perdigones / postas', /\bperdigon|\bshotshell\b|\bpostas? de goma\b|\bbrenneke\b/],
  ],
  fundas: [
    ['Fundas para arma corta', /\bfunda arma corta|funda.*pistola\b/],
    ['Fundas para arma larga', /\bfunda.*arma larga|funda.*rifle|funda.*carabina\b/],
    ['Fundas para escopeta', /\bfunda.*escopeta\b/], ['Sobaqueras', /\bsobaquera\b/],
  ],
  miras: [['Miras telescópicas', /\bmira telescopica\b/]],
  seguridad: [
    ['Armeros y cajas fuertes', /\barmero\b|\bcaja fuerte\b/], ['Chalecos', /\bchaleco\b/],
    ['Protección auditiva', /\bprotector auditivo|\btapones auditivos/],
    ['Lentes', /\blentes|\bgafas balisticas/], ['Gas pimienta', /\bgas pimienta\b/],
  ],
  'armas blancas': [
    ['Cuchillos automáticos', /\bcuchillo automatico\b/], ['Cuchillos de supervivencia', /\bcuchillo de supervivencia\b/],
    ['Cuchillos', /\bcuchillo\b/], ['Dagas', /\bdaga\b/], ['Hachas', /\bhacha\b/],
    ['Machetes', /\bmachete|kukri\b/], ['Manoplas', /\bmanopla\b/],
    ['Multiherramientas', /\bmultiherramienta/], ['Navajas', /\bnavaja/],
  ],
  equipamiento: [
    ['Balaclavas', /\bbalaclava\b/], ['Chalecos', /\bchaleco\b/], ['Cinturones', /\bcinturon/],
    ['Gorros', /\bgorro/], ['Guantes', /\bguantes/], ['Mochilas', /\bmochila/],
  ],
}

function detectarSubcategoria(producto) {
  const texto = textoProducto(producto)
  const categoria = normalizarCategoria(producto.categoria)
  return REGLAS_SUBCATEGORIA[categoria]?.find(([, patron]) => patron.test(texto))?.[0] || ''
}

async function cargarProductos(signal) {
  const primera = await solicitar('/productos/?page=1', { signal })
  const paginas = Math.ceil(primera.count / PAGE_SIZE)
  const demas = await Promise.all(
    Array.from({ length: Math.max(0, paginas - 1) }, (_, i) =>
      solicitar(`/productos/?page=${i + 2}`, { signal })
    )
  )
  const todos = [primera, ...demas].flatMap(respuesta => respuesta.results)
  return todos
}

export default function Catalogo({ setView, onSelect, categoria = '', onCategoria, busqueda = '', onBusqueda, onCartChange }) {
  const [productos, setProductos] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [orden, setOrden] = useState('predeterminado')
  const [subcategoria, setSubcategoria] = useState('')
  const [minPrecio, setMinPrecio] = useState('')
  const [maxPrecio, setMaxPrecio] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { setPage(1) }, [categoria, subcategoria, busqueda, orden, minPrecio, maxPrecio])
  useEffect(() => { setSubcategoria('') }, [categoria])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true); setError(''); setNotice('')
    cargarProductos(controller.signal)
      .then(res => { setProductos(res); setLoading(false) })
      .catch(e => {
        if (e.name !== 'AbortError') {
          setError(e.message)
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [])

  const productosBase = useMemo(() => {
    const termino = normalizarCategoria(busqueda)
    return productos.filter(producto =>
      (!categoria || coincideCategoria(producto.categoria, categoria)) &&
      coincideBusqueda(producto, termino)
    )
  }, [productos, categoria, busqueda])

  const subcategoriasDisponibles = useMemo(() => {
    const conteos = new Map()
    productosBase.forEach(producto => {
      const nombre = detectarSubcategoria(producto)
      if (nombre) conteos.set(nombre, (conteos.get(nombre) || 0) + 1)
    })
    return [...conteos.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'))
  }, [productosBase])

  useEffect(() => {
    if (subcategoria && !subcategoriasDisponibles.some(([nombre]) => nombre === subcategoria)) {
      setSubcategoria('')
    }
  }, [subcategoria, subcategoriasDisponibles])

  const categoriasDisponibles = useMemo(() => {
    const presentes = new Set(productos.map(producto => normalizarCategoria(producto.categoria)).filter(Boolean))
    const principales = CATEGORIAS.filter(nombre => presentes.has(normalizarCategoria(nombre)))
    const adicionales = [...new Set(productos.map(producto => producto.categoria).filter(Boolean))]
      .filter(nombre => !principales.some(principal => coincideCategoria(principal, nombre)))
      .sort((a, b) => a.localeCompare(b, 'es'))
    return [...principales, ...adicionales]
  }, [productos])

  const maxPrecioCatalogo = useMemo(
    () => Math.max(0, ...productos.map(producto => Number(producto.precio) || 0)),
    [productos]
  )

  const productosFiltrados = useMemo(() => {
    const minimo = minPrecio === '' ? null : Number(minPrecio)
    const maximo = maxPrecio === '' ? null : Number(maxPrecio)
    const filtrados = productosBase.filter(producto => {
      const precio = Number(producto.precio) || 0
      const coincideSubcategoria = !subcategoria || detectarSubcategoria(producto) === subcategoria
      return coincideSubcategoria && (minimo === null || precio >= minimo) && (maximo === null || precio <= maximo)
    })

    return filtrados
      .map((producto, indice) => ({ producto, indice }))
      .sort((a, b) => {
        if (orden === 'precio-asc') return Number(a.producto.precio) - Number(b.producto.precio)
        if (orden === 'precio-desc') return Number(b.producto.precio) - Number(a.producto.precio)
        if (orden === 'nombre') return a.producto.nombre.localeCompare(b.producto.nombre, 'es', { sensitivity: 'base' })
        return a.indice
      })
      .map(({ producto }) => producto)
  }, [productosBase, subcategoria, minPrecio, maxPrecio, orden])

  const totalPaginas = Math.max(1, Math.ceil(productosFiltrados.length / PAGE_SIZE))
  const productosPagina = productosFiltrados.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const hayFiltros = Boolean(categoria || subcategoria || busqueda || minPrecio !== '' || maxPrecio !== '' || orden !== 'predeterminado')

  useEffect(() => {
    if (page > totalPaginas) setPage(totalPaginas)
  }, [page, totalPaginas])

  async function agregar(producto) {
    setBusy(true); setError(''); setNotice('')
    try {
      const actualizado = await solicitar('/carrito/', { method: 'POST', datos: { producto_id: producto.id, cantidad: 1 } })
      onCartChange?.(actualizado)
      setNotice(`${producto.nombre} agregado al carrito.`)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  function seleccionarCategoria(valor) {
    onCategoria?.(valor)
    setSubcategoria('')
  }

  function limpiarFiltros() {
    onCategoria?.('')
    onBusqueda?.('')
    setSubcategoria('')
    setMinPrecio('')
    setMaxPrecio('')
    setOrden('predeterminado')
  }

  const tituloCatalogo = categoria || 'Tienda'

  return <section className="buho-panel catalog-page">
    <h1>{tituloCatalogo}</h1>
    <p className="catalog-breadcrumb">
      <span>Inicio / </span>
      <button type="button" className="catalog-breadcrumb-link" onClick={() => seleccionarCategoria('')}>Tienda</button>
      {categoria && <><span> / </span><span aria-current="page">{categoria}</span></>}
    </p>
    {error && <p role="alert">{error}</p>}
    <p role="status">{notice}</p>

    <div className="catalog-layout">
      <aside className="catalog-filters" aria-label="Filtros de la tienda">
        <div className="catalog-filters-header">
          <h2>FILTRAR POR</h2>
          {hayFiltros && <button type="button" className="catalog-clear-filters" onClick={limpiarFiltros}>Limpiar filtros</button>}
        </div>

        <section className="catalog-filter-group" aria-labelledby="catalog-category-title">
          <h3 id="catalog-category-title">Categorías</h3>
          <div className="catalog-category-list">
            <button type="button" className={!categoria ? 'is-active' : ''} aria-pressed={!categoria} onClick={() => seleccionarCategoria('')}>
              <span>Todas las categorías</span><small>{productosBase.length}</small>
            </button>
            {categoriasDisponibles.map(nombre => {
              const activo = coincideCategoria(categoria, nombre)
              const cantidad = productos.filter(producto => coincideCategoria(producto.categoria, nombre)).length
              return <button type="button" key={nombre} className={activo ? 'is-active' : ''} aria-pressed={activo} onClick={() => seleccionarCategoria(nombre)}>
                <span>{nombre}</span><small>{cantidad}</small>
              </button>
            })}
          </div>
        </section>

        {subcategoriasDisponibles.length > 0 && <section className="catalog-filter-group" aria-labelledby="catalog-subcategory-title">
          <h3 id="catalog-subcategory-title">Subcategorías</h3>
          <div className="catalog-category-list catalog-subcategory-list">
            <button type="button" className={!subcategoria ? 'is-active' : ''} aria-pressed={!subcategoria} onClick={() => setSubcategoria('')}>
              <span>Todas</span><small>{productosBase.length}</small>
            </button>
            {subcategoriasDisponibles.map(([nombre, cantidad]) => (
              <button type="button" key={nombre} className={subcategoria === nombre ? 'is-active' : ''} aria-pressed={subcategoria === nombre} onClick={() => setSubcategoria(nombre)}>
                <span>{nombre}</span><small>{cantidad}</small>
              </button>
            ))}
          </div>
        </section>}

        <section className="catalog-filter-group catalog-price-filter" aria-labelledby="catalog-price-title">
          <h3 id="catalog-price-title">Precio</h3>
          <div className="catalog-price-fields">
            <label>Precio mínimo<input type="number" min="0" max={maxPrecioCatalogo || undefined} value={minPrecio} onChange={event => setMinPrecio(event.target.value)} placeholder="Desde" /></label>
            <label>Precio máximo<input type="number" min="0" max={maxPrecioCatalogo || undefined} value={maxPrecio} onChange={event => setMaxPrecio(event.target.value)} placeholder="Hasta" /></label>
          </div>
          <p className="catalog-price-range">Rango disponible: {clp(0)} – {clp(maxPrecioCatalogo)}</p>
        </section>
      </aside>

      <div className="catalog-results">
        <div className="catalog-toolbar">
          <div>
            <p className="catalog-result-count">{productosFiltrados.length} productos</p>
            {(categoria || busqueda) && <p className="catalog-active-filters">
              {categoria && <>Categoría: <strong>{categoria}</strong>. </>}
              {busqueda && <>Búsqueda: <strong>“{busqueda}”</strong>.</>}
            </p>}
          </div>
          <label className="catalog-sort">Ordenar por
            <select value={orden} onChange={event => setOrden(event.target.value)} aria-label="Ordenar productos">
              <option value="predeterminado">Orden predeterminado</option>
              <option value="precio-asc">Precio: menor a mayor</option>
              <option value="precio-desc">Precio: mayor a menor</option>
              <option value="nombre">Nombre: A - Z</option>
            </select>
          </label>
        </div>

        {loading && <p role="status">Cargando catálogo…</p>}
        {!loading && productosPagina.length > 0 && <div className="buho-products">
          {productosPagina.map(producto => <article className="buho-product" key={producto.id} onClick={() => onSelect(producto.id)}>
            <div className="buho-product-media">
              <img src={producto.imagenes[0]} alt={producto.nombre} onError={event => { event.currentTarget.hidden = true }} />
            </div>
            {producto.marca && <p className="buho-product-brand">{producto.marca}</p>}
            <h2>
              <button type="button" onClick={event => { event.stopPropagation(); onSelect(producto.id) }}>
                {producto.nombre}
              </button>
            </h2>
            <div className="buho-product-meta">
              <p className="buho-product-price">{clp(producto.precio)}</p>
              <p className={`buho-product-stock ${producto.disponible > 0 ? 'is-available' : 'is-out'}`}>
                <span className="stock-dot" aria-hidden="true" />
                {producto.disponible > 0 ? 'Disponible' : 'Agotado'}
              </p>
            </div>
            <button type="button" className="buho-primary" disabled={!producto.disponible || busy} onClick={event => { event.stopPropagation(); agregar(producto) }}>
              Agregar al carrito
            </button>
          </article>)}
        </div>}
        {!loading && productosFiltrados.length === 0 && <p className="catalog-empty">No se encontraron productos con los filtros actuales.</p>}

        <nav className="catalog-pagination" aria-label="Paginación">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span>Página {page} de {totalPaginas}</span>
          <button disabled={page >= totalPaginas} onClick={() => setPage(page + 1)}>Siguiente</button>
        </nav>
        <button className="catalog-cart-button" type="button" onClick={() => setView('carrito')}>Ver carrito</button>
      </div>
    </div>
  </section>
}
