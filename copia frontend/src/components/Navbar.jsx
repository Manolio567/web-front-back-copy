import { useEffect, useState } from 'react'
import LoginModal from './LoginModal'
import { CATEGORIAS, coincideCategoria } from '../services/categorias'

export default function Navbar({setView, user, onAuthenticated, onLogout, view, categoria, onCategoria, onOpenCatalogo, busqueda = '', onBusqueda, cartCount = 0}) {
  const [showLogin, setShowLogin] = useState(false)
  const [texto, setTexto] = useState(busqueda)
  const activeClass = (route) => (view === route ? 'active' : '')

  useEffect(() => {
    setTexto(busqueda)
  }, [busqueda])

  const ejecutarBusqueda = (event) => {
    event.preventDefault()
    onBusqueda?.(texto.trim())
    setView('catalogo')
  }

  const manejarCambio = (event) => {
    setTexto(event.target.value)
  }

  const limpiarBusqueda = () => {
    setTexto('')
    onBusqueda?.('')
  }

  return (
    <nav className="navbar" aria-label="Navegación principal">
      <div className="navbar-top">
        <div className="navbar-links">
          <a href="#inicio" className={activeClass('inicio')} aria-current={view === 'inicio' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); setView('inicio') }}>Inicio</a>
          <a href="#catalogo" className={activeClass('catalogo')} aria-current={view === 'catalogo' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); onOpenCatalogo ? onOpenCatalogo('') : (onCategoria(''), onBusqueda?.(''), setView('catalogo')) }}>Catálogo</a>
          <a href="#contacto" className={activeClass('contacto')} aria-current={view === 'contacto' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); setView('contacto') }}>Contacto</a>
          <a href="#nosotros" className={activeClass('nosotros')} aria-current={view === 'nosotros' ? 'page' : undefined} onClick={(event) => { event.preventDefault(); setView('nosotros') }}>Quiénes somos</a>
          {user?.is_staff && <a href="#admin" className={activeClass('admin')} onClick={(event) => { event.preventDefault(); setView('admin') }}>Administración</a>}
        </div>
        <div className="navbar-main">
          <div className="navbar-brand">
            <img className="brand-logo" src="/logo-buonero.svg" alt="" />
            <div className="brand-copy">
              <strong>ARMERÍA<br />EL BUHONERO</strong>
              <span>Equipamiento y seguridad</span>
            </div>
          </div>
          <form className="navbar-search" role="search" onSubmit={ejecutarBusqueda}>
            <input
              type="search"
              aria-label="Búsqueda de productos"
              placeholder="Búsqueda de productos"
              value={texto}
              onChange={manejarCambio}
            />
            {texto && (
              <button
                type="button"
                className="navbar-search-clear"
                aria-label="Limpiar búsqueda"
                onClick={limpiarBusqueda}
                title="Limpiar búsqueda"
              >
                ×
              </button>
            )}
            <button type="submit" className="navbar-search-btn" aria-label="Buscar productos" title="Buscar">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </button>
          </form>
          <div className="navbar-actions">
            {user && !user.is_staff && <button type="button" onClick={() => setView('historial')}>Mis pedidos</button>}
            {user ? (
              <button type="button" className="login-button" onClick={onLogout}>Cerrar sesión ({user.username})</button>
            ) : (
              <button type="button" className="login-button" onClick={() => setShowLogin(true)}>Iniciar sesión</button>
            )}
            <button type="button" className="action" aria-label={`Carrito${cartCount ? `, ${cartCount} unidades` : ''}`} onClick={() => setView('carrito')} title="Carrito">
              <div className="icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 4h2l2.15 10.1a2 2 0 0 0 1.95 1.6h8.1a2 2 0 0 0 1.9-1.45L21 8H6" />
                  <path d="M9 8h10" />
                  <circle cx="10" cy="19" r="1.25" fill="#ffffff" stroke="none" />
                  <circle cx="18" cy="19" r="1.25" fill="#ffffff" stroke="none" />
                </svg>
              </div>
              {cartCount > 0 && <span className="cart-badge" aria-hidden="true">{cartCount}</span>}
              Carrito
            </button>
          </div>
        </div>
      </div>
      <div className="chips" role="region" aria-label="Categorías del catálogo">
        {CATEGORIAS.map(nombre => {
          const seleccionada = coincideCategoria(categoria, nombre)
          return <button key={nombre} type="button" className="chip" aria-pressed={seleccionada}
            onClick={() => onOpenCatalogo ? onOpenCatalogo(seleccionada ? '' : nombre) : (onCategoria(seleccionada ? '' : nombre), setView('catalogo'))}>{nombre}</button>
        })}
      </div>
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} onAuthenticated={onAuthenticated} />}
    </nav>
  )
}
