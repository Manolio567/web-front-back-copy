import { useState } from 'react'
import LoginModal from './LoginModal'

export default function Navbar({
  setView,
  user,
  onAuthenticated,
  onLogout,
  view,
}) {
  const [showLogin, setShowLogin] = useState(false)
  const activeClass = (route) => (view === route ? 'active' : '')

  return (
    <nav className="navbar" aria-label="Navegación principal">
      <div className="navbar-top">
        <div className="navbar-links">
          <a href="#inicio" className={activeClass('inicio')} aria-current={view === 'inicio' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); setView('inicio') }}>Inicio</a>
          <a href="#catalogo" className={activeClass('catalogo')} aria-current={view === 'catalogo' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); setView('catalogo') }}>Catálogo</a>
          <a href="#contacto" className={activeClass('contacto')} aria-current={view === 'contacto' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); setView('contacto') }}>Contacto</a>
          <a href="#nosotros" className={activeClass('nosotros')} aria-current={view === 'nosotros' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); setView('nosotros') }}>Quiénes somos</a>
          {user?.is_staff && <a href="#admin" className={activeClass('admin')} onClick={(event) => { event.preventDefault(); setView('admin') }}>Administración</a>}
        </div>
        <div className="navbar-brand">
          <strong>ARMERÍA<br />EL BUHONERO</strong>
          <span>Equipamiento y seguridad</span>
        </div>
        <div className="navbar-search">
          <input type="search" aria-label="Búsqueda de productos" placeholder="Búsqueda de productos" />
        </div>
        <div className="navbar-actions">
          {user && !user.is_staff && <button type="button" onClick={() => setView('historial')}>Mis pedidos</button>}
          {user ? (
            <button type="button" className="login-button" onClick={onLogout}>Cerrar sesión ({user.username})</button>
          ) : (
            <button type="button" className="login-button" onClick={() => setShowLogin(true)}>Iniciar sesión</button>
          )}
          <button type="button" className="action" aria-label="Carrito" onClick={() => setView('carrito')} title="Carrito">
            <div className="icon">🛒</div>
            Carrito
          </button>
        </div>
      </div>
      <div className="chips" tabIndex="0" role="region" aria-label="Categorías del catálogo">
        <div className="chip">Armas de fuego</div>
        <div className="chip">Munición</div>
        <div className="chip">Fundas</div>
        <div className="chip">Miras</div>
        <div className="chip">Seguridad</div>
        <div className="chip">Armas blancas</div>
        <div className="chip">Equipamiento</div>
      </div>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} onAuthenticated={onAuthenticated} />}
    </nav>
  )
}
