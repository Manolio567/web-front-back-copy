import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import { obtenerDatosContacto } from '../services/contacto'
import { IconoPilar } from './Contenidos'

export default function Contacto() {
  const [pagina, setPagina] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [exito, setExito] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    solicitar('/paginas/contacto/', { signal: controller.signal })
      .then(setPagina)
      .catch(e => { if (e.name !== 'AbortError') console.warn('No se pudo cargar la información de contacto.') })
    return () => controller.abort()
  }, [])

  async function manejarEnvio(event) {
    event.preventDefault()
    setEnviando(true)
    setError('')
    setExito('')

    const form = event.currentTarget
    const datos = Object.fromEntries(new FormData(form).entries())

    try {
      await solicitar('/contacto/', { method: 'POST', datos })
      setExito('Mensaje enviado correctamente. Te responderemos pronto.')
      form.reset()
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  const titulo = pagina?.titulo?.trim() || 'CONTACTO'
  const subtitulo = 'Estamos para ayudarte'
  const parrafos = subtitulo.split(/\n{2,}/).filter(Boolean)
  const datos = obtenerDatosContacto(pagina)
  const datosContacto = [
    { icono: 'direccion', titulo: 'DIRECCIÓN', texto: datos.direccion },
    { icono: 'telefono', titulo: 'TELÉFONO', texto: datos.telefono },
    { icono: 'correo', titulo: 'CORREO ELECTRÓNICO', texto: <a href={`mailto:${datos.correo}`}>{datos.correo}</a> },
    { icono: 'horario', titulo: 'HORARIO DE ATENCIÓN', texto: datos.horario },
  ]

  return (
    <section className="content-page contact-content">
      <header className="contact-hero">
        <h1>{titulo}</h1>
        {parrafos.map((parrafo, indice) => <p key={indice}>{parrafo}</p>)}
      </header>

      <div className="contact-grid">
        <form className="contact-form" onSubmit={manejarEnvio}>
          <h2>Envíanos un mensaje</h2>
          <p>Completa el formulario y nos pondremos en contacto contigo.</p>

          {exito && <p className="contact-aviso contact-aviso-exito" role="status">{exito}</p>}
          {error && <p className="contact-aviso contact-aviso-error" role="alert">{error}</p>}

          <div className="form-row">
            <input name="nombre" required minLength={2} maxLength={100} placeholder="Nombre completo *" aria-label="Nombre completo" disabled={enviando} />
            <input name="correo" type="email" required placeholder="Correo electrónico *" aria-label="Correo electrónico" disabled={enviando} />
          </div>
          <input name="asunto" required maxLength={150} placeholder="Asunto *" aria-label="Asunto" disabled={enviando} />
          <textarea name="mensaje" required minLength={10} maxLength={2000} placeholder="Mensaje *" aria-label="Mensaje" disabled={enviando} />
          <button type="submit" disabled={enviando}>
            {enviando ? 'ENVIANDO...' : 'ENVIAR MENSAJE'}
          </button>
        </form>

        <aside className="contact-data" aria-label="Nuestros datos">
          <h2>Nuestros Datos</h2>
          <dl>
            {datosContacto.map(item => <div className="contact-dato" key={item.titulo}>
              <dt><span className="contact-dato-icono"><IconoPilar tipo={item.icono} /></span>{item.titulo}</dt>
              <dd>{item.texto}</dd>
            </div>)}
          </dl>
        </aside>
      </div>
    </section>
  )
}
