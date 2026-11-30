import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { obtenerDatosContacto } from '../services/contacto'
import { CATEGORIAS } from '../services/categorias'

export default function Footer({ setView, onCategoria, onBusqueda }) {
  const [contacto, setContacto] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    solicitar('/paginas/contacto/', { signal: controller.signal }).then(setContacto).catch(() => {})
    return () => controller.abort()
  }, [])
  const datos = obtenerDatosContacto(contacto)
  const telefonoHref = datos.telefono.replace(/[^\d+]/g, '')
  const navegar = (ruta, categoria = '') => {
    if (ruta === 'catalogo') {
      onCategoria?.(categoria)
      onBusqueda?.('')
    }
    setView(ruta)
  }

  return <footer className="footer">
    <div className="footer-container">
      <div className="footer-brand">
        <div className="brand-row">
          <img className="brand-logo" src="/logo-buonero.svg" alt="" />
          <strong>ARMERÍA<br />EL BUHONERO</strong>
        </div>
        <p>El Buhonero Armería y distribución de armas, munición, óptica y accesorios para tiradores, clubes y canales comerciales en Chile.</p>
      </div>

      <nav className="footer-col footer-catalog" aria-label="Categorías del catálogo">
        <h2>Catálogo</h2>
        <ul>
          {CATEGORIAS.map(categoria => <li key={categoria}>
            <a href="#catalogo" onClick={event => { event.preventDefault(); navegar('catalogo', categoria) }}>{categoria}</a>
          </li>)}
        </ul>
      </nav>

      <nav className="footer-col" aria-label="Navegación del pie de página">
        <h2>Navegación</h2>
        <ul>
          {[['inicio', 'Inicio'], ['catalogo', 'Catálogo'], ['carrito', 'Carrito'], ['contacto', 'Contacto'], ['nosotros', 'Quiénes somos']].map(([ruta, label]) =>
            <li key={ruta}>
              <a href={`#${ruta}`} onClick={event => { event.preventDefault(); navegar(ruta) }}>{label}</a>
            </li>
          )}
        </ul>
      </nav>

      <div className="footer-col">
        <h2>Contacto</h2>
        <ul>
          <li>{datos.direccion}</li>
          <li><a href={`tel:${telefonoHref}`}>{datos.telefono}</a></li>
          <li><a href={`mailto:${datos.correo}`}>{datos.correo}</a></li>
          <li className="footer-contacto-horario">{datos.horario}</li>
        </ul>
      </div>
    </div>
    <div className="footer-bottom">© 2026 ARMERÍA EL BUHONERO</div>
  </footer>
}
