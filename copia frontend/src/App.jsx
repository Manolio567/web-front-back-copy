import { useEffect, useState } from 'react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Catalogo from './views/Catalogo'
import Carrito from './views/Carrito'
import Producto from './views/Producto'
import Admin from './views/Admin'
import LoginModal from './components/LoginModal'
import Checkout, { ResumenOrden, Historial } from './views/Checkout'
import PaginaPublica from './views/Contenidos'
import Inicio from './views/Inicio'
import { CargarTema } from './components/Tema'
import { cerrarSesion, obtenerPerfil, solicitar } from './services/api'
import { contarUnidadesCarrito } from './services/carrito'
import Contacto from './views/Contacto'

export default function App() {
  const [view, updateView] = useState(() => window.location.hash.slice(1) || 'inicio')
  const setView = next => { window.location.hash = next; updateView(next) }
  const abrirCatalogo = categoriaNueva => {
    setCategoria(categoriaNueva)
    setBusqueda('')
    setView('catalogo')
  }
  const [categoria, setCategoria] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [user, setUser] = useState(null)
  const [productId, setProductId] = useState(() => sessionStorage.getItem('producto_seleccionado'))
  const [showLogin, setShowLogin] = useState(false)
  const [cartCount, setCartCount] = useState(0)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [orderId, setOrderId] = useState(() => sessionStorage.getItem('orden_seleccionada')
    || new URLSearchParams(window.location.search).get('orden'))
  const mostrarOrden = id => {
    sessionStorage.setItem('orden_seleccionada', id)
    setOrderId(id)
    setView('resumen')
    solicitar('/carrito/').then(sincronizarCarrito).catch(() => {})
  }
  const sincronizarCarrito = data => setCartCount(contarUnidadesCarrito(data))
  useEffect(() => {
    const cambiar = () => updateView(window.location.hash.slice(1) || 'inicio')
    window.addEventListener('hashchange', cambiar)
    return () => window.removeEventListener('hashchange', cambiar)
  }, [])

  useEffect(() => {
    if (!sessionChecked || user?.is_staff) return undefined
    let active = true
    solicitar('/carrito/')
      .then(data => { if (active) sincronizarCarrito(data) })
      .catch(() => {})
    return () => { active = false }
  }, [sessionChecked, user])
  useEffect(() => {
    document.title = `${view} · Armería El Buhonero`
    document.getElementById('contenido-principal')?.focus()
  }, [view])
  useEffect(() => {
    let active = true
    const token = localStorage.getItem('token')

    if (!token) {
      setSessionChecked(true)
      return () => { active = false }
    }

    obtenerPerfil()
      .then((profile) => {
        if (active) setUser(profile)
      })
      .catch(() => {
        localStorage.removeItem('token')
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setSessionChecked(true)
      })

    return () => { active = false }
  }, [])

  const handleAuthenticated = (authenticatedUser) => {
    setUser(authenticatedUser)
    setView(authenticatedUser?.is_staff ? 'admin' : 'carrito')
  }

  const [sessionError, setSessionError] = useState('')
  const handleLogout = async () => {
    try {
      await cerrarSesion()
      setUser(null)
      setView('catalogo')
    } catch (e) { setSessionError(e.message) }
  }

  if (!sessionChecked) {
    return <div className="session-loading">Verificando sesión...</div>
  }

  // El administrador usa el panel administrativo, no el espacio de compra.
  if (user?.is_staff) {
    return <>{sessionError && <p role="alert">{sessionError}</p>}<Admin user={user} onExit={handleLogout} /></>
  }

  // Cliente no entra al panel de administración.
  if (view === 'admin') {
    return (
      <main className="access-denied">
        <section>
          <span className="access-denied-icon" aria-hidden="true">!</span>
          <h1>Acceso restringido</h1>
          <p>El panel de administración es exclusivo para cuentas administradoras.</p>
          <button type="button" onClick={() => setView('catalogo')}>Volver a la tienda</button>
        </section>
      </main>
    )
  }

  return (
    <div className="app">
      <a className="buho-skip" href="#contenido-principal" onClick={e => { e.preventDefault(); document.getElementById('contenido-principal')?.focus() }}>Saltar al contenido</a>
      <CargarTema />
      <Navbar
        setView={setView}
        view={view}
        user={user}
        categoria={categoria}
        onCategoria={setCategoria}
        onOpenCatalogo={abrirCatalogo}
        busqueda={busqueda}
        onBusqueda={setBusqueda}
        onAuthenticated={handleAuthenticated}
        onLogout={handleLogout}
        cartCount={cartCount}
      />
      <main className="page-container" id="contenido-principal" tabIndex="-1">
        {sessionError && <p role="alert">{sessionError}</p>}
        {['catalogo', 'carrito'].includes(view) && <Catalogo setView={setView} categoria={categoria} onCategoria={setCategoria} busqueda={busqueda} onBusqueda={setBusqueda} onCartChange={sincronizarCarrito} onSelect={id => { sessionStorage.setItem('producto_seleccionado', id); setProductId(id); setView('producto') }} />}
        {view === 'carrito' && <Carrito setView={setView} user={user} onLogin={() => setShowLogin(true)} onCartChange={sincronizarCarrito} />}
        {view === 'producto' && <Producto key={productId} productId={productId} setView={setView} onCartChange={sincronizarCarrito} />}
        {view === 'checkout' && <Checkout user={user} setView={setView} onLogin={() => setShowLogin(true)} onOrden={mostrarOrden} />}
        {view === 'resumen' && <ResumenOrden orderId={orderId} setView={setView} />}
        {view === 'historial' && <Historial onOrden={mostrarOrden} />}
        {view === 'inicio' && <Inicio setView={setView} onCategoria={setCategoria} onSelect={id => { sessionStorage.setItem('producto_seleccionado', id); setProductId(id); setView('producto') }} />}
        {view === 'nosotros' && <PaginaPublica key={view} slug={view} />}
        {view === 'contacto' && <Contacto />}
        {!['inicio', 'contacto', 'nosotros', 'catalogo', 'carrito', 'producto', 'checkout', 'resumen', 'historial'].includes(view) && <section className="buho-panel"><h1>Página no encontrada</h1><button onClick={() => setView('inicio')}>Volver al inicio</button></section>}
      </main>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} onAuthenticated={handleAuthenticated} />}
      <Footer setView={setView} onCategoria={setCategoria} onBusqueda={setBusqueda} />
    </div>
  )
}
