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
import { CargarTema } from './components/Tema'
import { cerrarSesion, obtenerPerfil } from './services/api'

export default function App() {
  const [view, updateView] = useState(() => window.location.hash.slice(1) || 'inicio')
  const setView = next => { window.location.hash = next; updateView(next) }
  const [user, setUser] = useState(null)
  const [productId, setProductId] = useState(() => sessionStorage.getItem('producto_seleccionado'))
  const [showLogin, setShowLogin] = useState(false)
  const [orderId, setOrderId] = useState(() => sessionStorage.getItem('orden_seleccionada'))
  const mostrarOrden = id => { sessionStorage.setItem('orden_seleccionada', id); setOrderId(id); setView('resumen') }
  useEffect(() => {
    const cambiar = () => updateView(window.location.hash.slice(1) || 'inicio')
    window.addEventListener('hashchange', cambiar)
    return () => window.removeEventListener('hashchange', cambiar)
  }, [])
  useEffect(() => {
    document.title = `${view} · Armería El Buhonero`
    document.getElementById('contenido-principal')?.focus()
  }, [view])
  const [sessionChecked, setSessionChecked] = useState(false)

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

  // Defensa adicional: aunque otra parte de React solicite esta vista, un cliente no entra.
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
        onAuthenticated={handleAuthenticated}
        onLogout={handleLogout}
      />
      <main className="page-container" id="contenido-principal" tabIndex="-1">
        {sessionError && <p role="alert">{sessionError}</p>}
        {['catalogo', 'carrito'].includes(view) && <Catalogo setView={setView} onSelect={id => { sessionStorage.setItem('producto_seleccionado', id); setProductId(id); setView('producto') }} />}
        {view === 'carrito' && <Carrito setView={setView} user={user} onLogin={() => setShowLogin(true)} />}
        {view === 'producto' && <Producto key={productId} productId={productId} setView={setView} />}
        {view === 'checkout' && <Checkout user={user} setView={setView} onLogin={() => setShowLogin(true)} onOrden={mostrarOrden} />}
        {view === 'resumen' && <ResumenOrden orderId={orderId} setView={setView} />}
        {view === 'historial' && <Historial onOrden={mostrarOrden} />}
        {['inicio', 'contacto', 'nosotros'].includes(view) && <PaginaPublica key={view} slug={view} />}
        {!['inicio', 'contacto', 'nosotros', 'catalogo', 'carrito', 'producto', 'checkout', 'resumen', 'historial'].includes(view) && <section className="buho-panel"><h1>Página no encontrada</h1><button onClick={() => setView('inicio')}>Volver al inicio</button></section>}
      </main>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} onAuthenticated={handleAuthenticated} />}
      <Footer setView={setView} />
    </div>
  )
}
