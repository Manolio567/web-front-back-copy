
import { useMemo, useState } from 'react'
import './Admin.css'
import AdminProductos from './AdminProductos'
import { EditorContenidos } from './Contenidos'
import SelectorTema from '../components/Tema'
import { GestionOrdenes } from './Checkout'

const initialProducts = [
  {
    id: 'CAT-001',
    name: 'Producto de catálogo A',
    category: 'Catálogo',
    status: 'Publicado',
    stock: 12
  },
  {
    id: 'CAT-002',
    name: 'Producto de catálogo B',
    category: 'Accesorios',
    status: 'Borrador',
    stock: 0
  },
  {
    id: 'CAT-003',
    name: 'Producto de catálogo C',
    category: 'Equipamiento',
    status: 'Publicado',
    stock: 7
  },
  {
    id: 'CAT-004',
    name: 'Producto de catálogo D',
    category: 'Seguridad',
    status: 'Publicado',
    stock: 4
  }
]

const sections = [
  { id: 'dashboard', icon: '▦', label: 'Resumen' },
  { id: 'catalogo', icon: '▤', label: 'Catálogo' },
  { id: 'contenidos', icon: '▧', label: 'Contenidos' },
  { id: 'categorias', icon: '▥', label: 'Categorías' },
  { id: 'ajustes', icon: '⚙', label: 'Configuración' }
  ,{ id: 'ordenes', icon: '▤', label: 'Órdenes' }
]

export default function Admin({ onExit, user }) {

  const [section, setSection] = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState(initialProducts)
  const [notice, setNotice] = useState('')
  const [creatingProduct, setCreatingProduct] = useState(false)

  const filtered = useMemo(() => {
    return products.filter(product =>
      `${product.id} ${product.name} ${product.category}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  }, [products, search])

  const title = sections.find(
    item => item.id === section
  )?.label || 'Administración'

  const handleProductCreated = (product) => {
    const id = product.id || product._id || `CAT-${String(products.length + 1).padStart(3, '0')}`
    setProducts(current => [{
      id: String(id),
      name: product.nombre || product.name || 'Nuevo producto',
      category: product.categoria || product.category || 'Sin categoría',
      status: product.activo === false ? 'Borrador' : 'Publicado',
      stock: Number(product.stock_fisico ?? product.stock ?? 0)
    }, ...current])
    setCreatingProduct(false)
    setNotice('Producto creado correctamente.')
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
                  : section === 'dashboard'
                  ? 'Resumen general'
                  : title}
              </h1>
              <p className="admin-description">
                {creatingProduct
                  ? 'Completa los datos para incorporar un producto al catálogo.'
                  : section === 'dashboard'
                  ? 'Vista general de la actividad y accesos a las herramientas de gestión.'
                  : `Administra ${title.toLowerCase()} desde este espacio de trabajo.`}
              </p>
            </div>

            {section === 'catalogo' && !creatingProduct && (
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
                  <small>Registros de demostración</small>
                </article>

                <article className="admin-stat-card">
                  <span className="stat-icon">▧</span>
                  <p>Contenidos publicados</p>
                  <strong>8</strong>
                  <small>Secciones visibles en la tienda</small>
                </article>

                <article className="admin-stat-card">
                  <span className="stat-icon">◷</span>
                  <p>Pendientes de revisión</p>
                  <strong>3</strong>
                  <small>Requieren atención</small>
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

                  <button
                    className="admin-shortcut"
                    onClick={() => setSection('categorias')}>
                    <span>▥</span>
                    <div>
                      <strong>Ver categorías</strong>
                      <small>Organizar la navegación del catálogo</small>
                    </div>
                    <b>→</b>
                  </button>
                </section>

                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <div>
                      <h2>Actividad reciente</h2>
                      <p>Últimos movimientos de ejemplo</p>
                    </div>
                  </div>

                  <div className="admin-activity">
                    <i />
                    <div>
                      <strong>Catálogo actualizado</strong>
                      <small>Hoy · 10:42</small>
                    </div>
                  </div>

                  <div className="admin-activity">
                    <i />
                    <div>
                      <strong>Contenido guardado</strong>
                      <small>Ayer · 16:20</small>
                    </div>
                  </div>

                  <div className="admin-activity">
                    <i />
                    <div>
                      <strong>Revisión pendiente</strong>
                      <small>Ayer · 12:05</small>
                    </div>
                  </div>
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

          {section === 'catalogo' && !creatingProduct && (
            <section className="admin-panel admin-table-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Elementos del catálogo</h2>
                  <p>Listado de registros de ejemplo para la interfaz.</p>
                </div>

                <span className="admin-total">
                  {products.length} registros
                </span>
              </div>

              <div className="admin-table-toolbar">

                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar por nombre, código o categoría..."
                  aria-label="Buscar elementos"/>
                <button onClick={() => setSearch('')}>
                  Limpiar
                </button>
              </div>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>CÓDIGO</th>
                      <th>NOMBRE</th>
                      <th>CATEGORÍA</th>
                      <th>ESTADO</th>
                      <th>UNIDADES</th>
                      <th>ACCIÓN</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map(product => (
                      <tr key={product.id}>
                        <td className="table-code">
                          {product.id}
                        </td>
                        <td>
                          <strong>{product.name}</strong>
                        </td>
                        <td>{product.category}</td>
                        <td>
                          <span className={`admin-pill ${
                            product.status === 'Publicado'
                              ? 'published'
                              : 'draft'
                          }`}>
                            {product.status}
                          </span>
                        </td>
                        <td>{product.stock}</td>
                        <td>
                          <button
                            className="table-action"
                            onClick={() => setNotice(
                              `Vista de edición preparada para ${product.id}. Conectar API.`
                            )}>
                            Ver / editar
                          </button>
                        </td>
                      </tr>
                    ))}

                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan="6" className="admin-empty">
                          No hay resultados para esa búsqueda.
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

          {section === 'categorias' && (
            <Placeholder
              icon="▥"
              title="Organización de categorías"
              description="Espacio destinado a crear, ordenar y mantener las categorías del catálogo público."
              items={[
                'Categorías principales|Clasificación general',
                'Subcategorías|Jerarquía y agrupación'
              ]}/>
          )}

          {section === 'ajustes' && (
            <SelectorTema />
          )}
          {section === 'ordenes' && <GestionOrdenes />}

          <footer className="admin-footer">
            BUONERO · Panel de administración
            <span>Interfaz de demostración</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

function Placeholder({
  icon,
  title,
  description,
  items
}) {

  return (
    <section className="admin-panel admin-placeholder">
      <span>{icon}</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="admin-placeholder-grid">
        {items.map(item => {
          const [name, desc] = item.split('|')
          return (
            <div key={name}>
              <strong>{name}</strong>
              <small>{desc}</small>
            </div>
          )
        })}
      </div>
    </section>
  )
}
