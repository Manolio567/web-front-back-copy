import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'

export default function Footer({ setView }) {
  const [contacto, setContacto] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    solicitar('/paginas/contacto/', { signal: controller.signal }).then(setContacto).catch(() => {})
    return () => controller.abort()
  }, [])
  return <footer className="footer"><div className="footer-container">
    <div className="footer-brand"><strong>ARMERÍA EL BUHONERO</strong><p>Equipamiento, seguridad y atención responsable.</p></div>
    <nav className="footer-col" aria-label="Navegación del pie de página"><h2>Navegación</h2><ul>
      {[['inicio','Inicio'],['catalogo','Catálogo'],['carrito','Carrito'],['contacto','Contacto'],['nosotros','Quiénes somos']].map(([ruta,label]) =>
        <li key={ruta}><button onClick={() => setView(ruta)}>{label}</button></li>)}
    </ul></nav>
    <div className="footer-col"><h2>Contacto</h2>{contacto ? <ul>
      {contacto.direccion && <li>{contacto.direccion}</li>}
      {contacto.telefono && <li>{contacto.telefono}</li>}
      {contacto.correo && <li><a href={`mailto:${contacto.correo}`}>{contacto.correo}</a></li>}
      {contacto.horario && <li>{contacto.horario}</li>}
    </ul> : <p>Consulta la página de contacto.</p>}</div>
  </div><div className="footer-bottom">© 2026 ARMERÍA EL BUHONERO</div></footer>
}
