
import { useEffect, useMemo, useState } from 'react'
import './Admin.css'
import AdminProductos from './AdminProductos'
import { EditorContenidos } from './Contenidos'
import SelectorTema from '../components/Tema'
import { GestionOrdenes } from './Checkout'
import { solicitar } from '../services/api'
import { clp } from './Carrito'

const CLAVE_INACTIVOS = 'admin_productos_inactivos'

function leerInactivos() {
  try {
    const ids = JSON.parse(localStorage.getItem(CLAVE_INACTIVOS) || '[]')
    return Array.isArray(ids) ? ids : []
  } catch { return [] }
}

function recordarInactivo(id, activo) {
  const ids = new Set(leerInactivos())
  if (activo) ids.delete(id)
  else ids.add(id)
  localStorage.setItem(CLAVE_INACTIVOS, JSON.stringify([...ids]))
}

async function listarProductos() {
  const primera = await solicitar('/productos/?page=1')
  const paginas = Math.max(1, Math.ceil((primera?.count ?? 0) / 50))
  const resto = await Promise.all(
    Array.from({ length: paginas - 1 }, (_, i) => solicitar(`/productos/?page=${i + 2}`))
  )
  const activos = [primera, ...resto].flatMap(pagina => pagina?.results ?? [])
  const inactivos = await Promise.all(
    leerInactivos().map(id => solicitar(`/gestion/productos/${id}/`).catch(() => null))
  )
  return [...activos, ...inactivos.filter(Boolean)]
}

const sections = [
  { id: 'dashboard', icon: '▦', label: 'Resumen' },
  { id: 'catalogo', icon: '▤', label: 'Catálogo' },
  { id: 'contenidos', icon: '▧', label: 'Contenidos' },
  { id: 'ajustes', icon: '⚙', label: 'Configuración' }
  ,{ id: 'ordenes', icon: '▤', label: 'Órdenes' }
  ,{ id: 'usuarios', icon: '☺', label: 'Usuarios' }
]

export default function Admin({ onExit, user }) {

  const [section, setSection] = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState([])
  const [cantidadUsuarios, setCantidadUsuarios] = useState(null)
  const [cantidadOrdenes, setCantidadOrdenes] = useState(null)
  const [usuarios, setUsuarios] = useState([])
  const [usuariosError, setUsuariosError] = useState('')
  const [usuariosCargando, setUsuariosCargando] = useState(true)
  const [catalogoError, setCatalogoError] = useState('')
  const [catalogoCargando, setCatalogoCargando] = useState(true)
  const [editing, setEditing] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const [notice, setNotice] = useState('')
  const [creatingProduct, setCreatingProduct] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setCatalogoCargando(true)
    setCatalogoError('')
    listarProductos()
      .then(datos => { if (!controller.signal.aborted) setProducts(datos) })
      .catch(e => { if (e.name !== 'AbortError') setCatalogoError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setCatalogoCargando(false) })
    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    const controller = new AbortController()
    solicitar('/usuarios/cantidad/', { signal: controller.signal })
      .then(datos => { if (!controller.signal.aborted) setCantidadUsuarios(datos?.cantidad ?? 0) })
      .catch(e => { if (e.name !== 'AbortError') setCantidadUsuarios(null) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    solicitar('/ordenes/cantidad/', { signal: controller.signal })
      .then(datos => { if (!controller.signal.aborted) setCantidadOrdenes(datos?.cantidad ?? 0) })
      .catch(e => { if (e.name !== 'AbortError') setCantidadOrdenes(null) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setUsuariosCargando(true)
    setUsuariosError('')
    solicitar('/usuarios/listado/', { signal: controller.signal })
      .then(datos => { if (!controller.signal.aborted) setUsuarios(datos) })
      .catch(e => { if (e.name !== 'AbortError') setUsuariosError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setUsuariosCargando(false) })
    return () => controller.abort()
  }, [])

  const filtered = useMemo(() => {
    return products.filter(product =>
      `${product.id} ${product.nombre} ${product.categoria || ''}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  }, [products, search])

  const title = sections.find(
    item => item.id === section
  )?.label || 'Administración'

  const handleProductCreated = (product) => {
    recordarInactivo(product.id, product.activo !== false)
    setProducts(current => [product, ...current])
    setCreatingProduct(false)
    setNotice('Producto creado correctamente.')
  }

  const handleProductSaved = (actualizado) => {
    recordarInactivo(actualizado.id, actualizado.activo)
    setProducts(current => current.map(p => p.id === actualizado.id ? actualizado : p))
    setEditing(null)
    setNotice('Producto actualizado correctamente.')
  }

  async function cambiarEstado(product) {
    const activo = !product.activo
    setCatalogoError('')
    try {
      const result = await solicitar(`/gestion/productos/${product.id}/`, { method: 'PATCH', datos: { activo } })
      recordarInactivo(product.id, activo)
      setProducts(current => current.map(p => p.id === product.id ? { ...p, ...result } : p))
      setNotice(activo ? 'Producto publicado en el catálogo.' : 'Producto desactivado.')
    } catch (e) { setCatalogoError(e.message) }
  }

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar ${sidebarOpen ? 'is-open' : '' }`}>
        <div className="admin-brand">
          <div className="admin-brand-mark"> A </div>
          <div>
            <strong>BUONERO</strong>
            <span>Panel de administración</span>
          </div>
        </div>

        <div className="admin-nav-caption">
          GESTIÓN
        </div>

        <nav className="admin-nav" aria-label="Navegación administrativa">
          {sections.map(item => (
            <button
              key={item.id}
              className={section === item.id ? 'active' : ''}
              onClick={() => {
                setSection(item.id)
                setCreatingProduct(false)
                setEditing(null)
                setSidebarOpen(false)
              }}
            >
              <span className="admin-nav-icon">{item.icon}</span>
              {item.label}
              {item.id === 'contenidos' && <span className="nav-count">3</span>}
            </button>
          ))}

        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-user">
            <div className="admin-avatar">{(user?.username || "AD").slice(0, 2).toUpperCase()}</div>
            <div>
              <strong>{user?.username || "Administrador"}</strong>
              <span>Cuenta de gestión</span>
            </div>
          </div>

          <button className="admin-exit" type="button" onClick={onExit}>
            ↩ <span>Cerrar sesión</span>
          </button>
        </div>

      </aside>
      {sidebarOpen && (
        <button
          className="admin-scrim"
          aria-label="Cerrar menú"
          onClick={() => setSidebarOpen(false)}/>
      )}

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            className="admin-menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Abrir menú">
            ☰
          </button>

          <div className="admin-breadcrumb">Panel <span>/</span> <strong>{title}</strong></div>

          <div className="admin-top-actions">
            <span className="admin-status"><i />Sistema operativo</span>
            <div className="admin-avatar">{(user?.username || "AD").slice(0, 2).toUpperCase()}</div>
          </div>
        </header>

        <main className="admin-content">
          <div className="admin-heading-row">
            <div>
              <p className="admin-eyebrow">ESPACIO PRIVADO</p>
              <h1>
                {creatingProduct
                  ? 'Agregar producto'
                  : editing
                  ? 'Editar producto'
                  : section === 'dashboard'
                  ? 'Resumen general'
                  : title}
              </h1>
              <p className="admin-description">
                {creatingProduct
                  ? 'Completa los datos para incorporar un producto al catálogo.'
                  : editing
                  ? 'Modifica los datos guardados en el inventario. El stock se gestiona en el backend.'
                  : section === 'dashboard'
                  ? 'Vista general de la actividad y accesos a las herramientas de gestión.'
                  : `Administra ${title.toLowerCase()} desde este espacio de trabajo.`}
              </p>
            </div>

            {section === 'catalogo' && !creatingProduct && !editing && (
              <button
                className="admin-primary-btn"
                onClick={() => setCreatingProduct(true)}>
                ＋ Agregar elemento
              </button>
            )}
          </div>

          {notice && (
            <div className="admin-notice" role="status">
              {notice}
              <button onClick={() => setNotice('')}>
                ×
              </button>
            </div>
          )}

          {section === 'dashboard' && (
            <>
              <div className="admin-stats">
                <article className="admin-stat-card">
                  <span className="stat-icon">▤</span>
                  <p>Elementos en catálogo</p>
                  <strong>{products.length}</strong>
                  <small>Productos del inventario</small>
                </article>

                <article className="admin-stat-card">
                  <span className="stat-icon">▧</span>
                  <p>Usuarios registrados</p>
                  <strong>{cantidadUsuarios ?? '—'}</strong>
                  <small>Cuentas creadas en el sistema</small>
                </article>

                <article className="admin-stat-card">
                  <span className="stat-icon">▤</span>
                  <p>Número de órdenes</p>
                  <strong>{cantidadOrdenes ?? '—'}</strong>
                  <small>Pedidos registrados en el sistema</small>
                </article>
              </div>

              <div className="admin-dashboard-grid">
                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <div>
                      <h2>Accesos directos</h2>
                      <p>Continúa con una tarea de gestión</p>
                    </div>
                  </div>

                  <button
                    className="admin-shortcut"
                    onClick={() => setSection('catalogo')}>
                    <span>▤</span>
                    <div>
                      <strong>Gestionar catálogo</strong>
                      <small>Consultar y organizar registros</small>
                    </div>
                    <b>→</b>
                  </button>

                  <button
                    className="admin-shortcut"
                    onClick={() => setSection('contenidos')}>
                    <span>▧</span>
                    <div>
                      <strong>Editar contenidos</strong>
                      <small>Administrar páginas y textos</small>
                    </div>
                    <b>→</b>
                  </button>

                </section>
              </div>
            </>
          )}

          {section === 'catalogo' && creatingProduct && (
            <AdminProductos
              embedded
              setView={() => setCreatingProduct(false)}
              onCreated={handleProductCreated}
            />
          )}

          {section === 'catalogo' && !creatingProduct && editing && (
            <EditorProducto
              producto={editing}
              onSaved={handleProductSaved}
              onCancel={() => setEditing(null)}
            />
          )}

          {section === 'catalogo' && !creatingProduct && (
            <section className="admin-panel admin-table-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Elementos del catálogo</h2>
                  <p>Productos reales del inventario de MongoDB.</p>
                </div>

                <span className="admin-total">
                  {products.length} registros
                </span>
              </div>

              {catalogoError && <p role="alert" className="admin-field-error">{catalogoError}</p>}
              {catalogoCargando && <p role="status">Cargando productos…</p>}

              <div className="admin-table-toolbar">

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar por ID o nombre..."
                  aria-label="Buscar elementos"/>
                <button onClick={() => setSearch('')}>
                  Limpiar
                </button>
                <button onClick={() => setRefresh(n => n + 1)}>
                  Actualizar
                </button>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>NOMBRE</th>
                      <th>PRECIO</th>
                      <th>ESTADO</th>
                      <th>STOCK</th>
                      <th>ACCIÓN</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map(product => (
                      <tr key={product.id}>
                        <td className="table-code" title={product.id}>
                          {String(product.id).slice(0, 8)}
                        </td>
                        <td>
                          <strong>{product.nombre}</strong>
                        </td>
                        <td>{clp(product.precio)}</td>
                        <td>
                          <span className={`admin-pill ${
                            product.activo ? 'published' : 'draft'
                          }`}>
                            {product.activo ? 'Publicado' : 'Inactivo'}
                          </span>
                        </td>
                        <td>
                          {product.stock_fisico ?? 0}
                          {product.stock_reservado > 0 && ` (${product.stock_reservado} reservados)`}
                        </td>
                        <td>
                          <button
                            className="table-action"
                            onClick={() => { setEditing(product); setNotice('') }}>
                            Editar
                          </button>{' '}
                          <button
                            className="table-action"
                            onClick={() => cambiarEstado(product)}>
                            {product.activo ? 'Desactivar' : 'Activar'}
                          </button>
                        </td>
                      </tr>
                    ))}

                    {!catalogoCargando && filtered.length === 0 && (
                      <tr>
                        <td colSpan="6" className="admin-empty">
                          No hay productos para mostrar.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {section === 'contenidos' && (
            <EditorContenidos />
          )}

          {section === 'ajustes' && (
            <SelectorTema />
          )}
          {section === 'ordenes' && <GestionOrdenes />}

          {section === 'usuarios' && (
            <section className="admin-panel admin-table-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Usuarios registrados</h2>
                  <p>Cuentas creadas y órdenes asociadas.</p>
                </div>
                <span className="admin-total">{usuarios.length} registros</span>
              </div>

              {usuariosError && <p role="alert" className="admin-field-error">{usuariosError}</p>}

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>USUARIO</th>
                      <th>CORREO</th>
                      <th>ÓRDENES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usuarios.map(usuario => (
                      <tr key={usuario.id}>
                        <td><strong>{usuario.username}</strong></td>
                        <td>{usuario.email || '—'}</td>
                        <td>{usuario.ordenes}</td>
                      </tr>
                    ))}

                    {!usuariosCargando && usuarios.length === 0 && (
                      <tr>
                        <td colSpan="3" className="admin-empty">
                          No hay usuarios para mostrar.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <footer className="admin-footer">
            BUONERO · Panel de administración
            <span>Interfaz de demostración</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

function EditorProducto({ producto, onSaved, onCancel }) {
  const [values, setValues] = useState({
    nombre: producto.nombre || '',
    descripcion: producto.descripcion || '',
    precio: String(producto.precio ?? ''),
    activo: producto.activo !== false,
    imagenes: '',
  })
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  function update(event) {
    const { name, value, type, checked } = event.target
    setValues(current => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setError(null)
  }

  async function guardar(event) {
    event.preventDefault()
    const cambios = {
      nombre: values.nombre.trim(),
      descripcion: values.descripcion.trim(),
      precio: Number(values.precio),
      activo: values.activo,
    }
    const urls = values.imagenes.split('\n').map(url => url.trim()).filter(Boolean)
    if (urls.length) {
      if (urls.length < 4 || urls.length > 6) {
        setError(new Error('Debes ingresar entre 4 y 6 URLs de imagen.'))
        return
      }
      if (urls.some(url => !/^https?:\/\//.test(url) || url.length > 1000)) {
        setError(new Error('Las imágenes deben ser URLs http(s) de hasta 1000 caracteres.'))
        return
      }
      cambios.imagenes = urls
    }
    setGuardando(true)
    setError(null)
    try {
      const result = await solicitar(`/gestion/productos/${producto.id}/`, { method: 'PATCH', datos: cambios })
      onSaved({ ...producto, ...result })
    } catch (e) { setError(e) } finally { setGuardando(false) }
  }

  return <section className="admin-panel">
    <div className="admin-panel-head">
      <div><h2>Editar {producto.nombre}</h2><p>ID: {producto.id}</p></div>
      <button className="admin-back" type="button" onClick={onCancel} disabled={guardando}>← Cancelar</button>
    </div>
    <form className="product-form" onSubmit={guardar}>
      <div className="form-grid">
        <label className="form-field form-field-wide" htmlFor="editar-nombre">
          Nombre del producto *
          <input id="editar-nombre" name="nombre" value={values.nombre} onChange={update} minLength="3" maxLength="160" required disabled={guardando} />
        </label>
        <label className="form-field form-field-wide" htmlFor="editar-descripcion">
          Descripción *
          <textarea id="editar-descripcion" name="descripcion" value={values.descripcion} onChange={update} minLength="10" maxLength="10000" rows="4" required disabled={guardando} />
        </label>
        <label className="form-field" htmlFor="editar-precio">
          Precio (CLP) *
          <input id="editar-precio" name="precio" type="number" min="1" step="1" value={values.precio} onChange={update} required disabled={guardando} />
        </label>
        <label className="form-field active-product-field" htmlFor="editar-activo">
          <input id="editar-activo" name="activo" type="checkbox" checked={values.activo} onChange={update} disabled={guardando} />
          Producto activo (visible en el catálogo público)
        </label>
        <div className="form-field form-field-wide">
          <label htmlFor="editar-imagenes">Reemplazar imágenes (opcional)</label>
          <textarea id="editar-imagenes" name="imagenes" value={values.imagenes} onChange={update} rows="4" placeholder="Una URL http(s) por línea, entre 4 y 6" disabled={guardando} />
          <p className="admin-description">Este producto tiene {producto.imagenes?.length ?? 0} imágenes. Déjalo vacío para conservarlas.</p>
        </div>
      </div>
      <p className="admin-description">Stock físico: {producto.stock_fisico ?? 0} · Reservado: {producto.stock_reservado ?? 0}. El stock no se edita aquí.</p>
      {error && <p role="alert" className="form-status form-status-error">{error.message}</p>}
      <div className="form-actions">
        <button className="admin-back" type="button" onClick={onCancel} disabled={guardando}>Cancelar</button>
        <button className="submit-product" type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
      </div>
    </form>
  </section>
}

