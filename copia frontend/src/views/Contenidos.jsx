import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'

const campos = [
  ['titulo', 'Título', 'text', 160], ['texto', 'Texto', 'textarea', 10000],
  ['imagen', 'URL de imagen', 'url', 1000], ['imagen_alt', 'Descripción de imagen', 'text', 240],
  ['banner', 'URL de banner decorativo', 'url', 1000],
  ['enlace', 'URL de enlace', 'url', 1000], ['enlace_texto', 'Texto del enlace', 'text', 100],
  ['correo', 'Correo de contacto', 'email', 254], ['telefono', 'Teléfono', 'tel', 40],
  ['direccion', 'Dirección', 'text', 240], ['horario', 'Horario', 'text', 240],
]

export function EditorContenidos() {
  const [slug, setSlug] = useState('inicio')
  return <section className="buho-panel"><h2>Editar páginas públicas</h2>
    <label>Página<select value={slug} onChange={e => setSlug(e.target.value)}>
      <option value="inicio">Inicio</option><option value="contacto">Contacto</option>
      <option value="nosotros">Quiénes somos</option>
    </select></label><EditorPagina key={slug} slug={slug} />
  </section>
}

function EditorPagina({ slug }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const [aviso, setAviso] = useState('')
  const [guardando, setGuardando] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    solicitar(`/paginas/${slug}/`, { signal: controller.signal }).then(setDatos)
      .catch(e => { if (e.name !== 'AbortError') setError(e) })
    return () => controller.abort()
  }, [slug])
  async function guardar(e) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso('')
    try {
      const cambios = Object.fromEntries(campos.map(([campo]) => [campo, datos[campo]]))
      setDatos(await solicitar(`/paginas/${slug}/`, { method: 'PATCH', datos: cambios }))
      setAviso('Cambios guardados y publicados.')
    } catch (e) { setError(e) } finally { setGuardando(false) }
  }
  if (!datos) return <p role={error ? 'alert' : 'status'}>{error?.message || 'Cargando contenido…'}</p>
  return <form className="buho-form" onSubmit={guardar}>
    {error && <p role="alert">{error.message}</p>}
    {campos.map(([campo, etiqueta, tipo, maxLength]) => <label key={campo} htmlFor={`editor-${campo}`}>
      {etiqueta}{['titulo', 'texto'].includes(campo) ? ' *' : ''}
      {tipo === 'textarea'
        ? <textarea disabled={guardando} id={`editor-${campo}`} required maxLength={maxLength} value={datos[campo]} onChange={e => setDatos({ ...datos, [campo]: e.target.value })} aria-invalid={!!error?.campos?.[campo]} aria-describedby={error?.campos?.[campo] ? `error-${campo}` : undefined} />
        : <input disabled={guardando} id={`editor-${campo}`} type={tipo} maxLength={maxLength} required={campo === 'titulo'} value={datos[campo]} onChange={e => setDatos({ ...datos, [campo]: e.target.value })} aria-invalid={!!error?.campos?.[campo]} aria-describedby={error?.campos?.[campo] ? `error-${campo}` : undefined} />}
      {error?.campos?.[campo] && <span id={`error-${campo}`} className="buho-error">{error.campos[campo].join(' ')}</span>}
    </label>)}
    <button className="buho-primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar y publicar'}</button>
    <p role="status">{aviso}</p>
  </form>
}

export default function PaginaPublica({ slug }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    solicitar(`/paginas/${slug}/`, { signal: controller.signal }).then(setDatos)
      .catch(e => { if (e.name !== 'AbortError') setError(e.message) })
    return () => controller.abort()
  }, [slug])
  if (!datos) return <p className="buho-panel" role={error ? 'alert' : 'status'}>{error || 'Cargando página…'}</p>
  return <article className={`buho-page page-${slug}`}>
    <header className="buho-banner" style={datos.banner ? { backgroundImage: `linear-gradient(#0009,#0009), url("${datos.banner}")` } : undefined}>
      <p>ARMERÍA EL BUHONERO</p><h1>{datos.titulo}</h1>
    </header>
    <div className="buho-panel buho-content">
      {datos.imagen && <img src={datos.imagen} alt={datos.imagen_alt} onError={e => { e.currentTarget.hidden = true }} />}
      <div><p className="buho-copy">{datos.texto}</p>
        {datos.enlace && <a className="buho-primary" href={datos.enlace}>{datos.enlace_texto}</a>}
        {datos.direccion && <p>Dirección: {datos.direccion}</p>}
        {datos.telefono && <p>Teléfono: {datos.telefono}</p>}
        {datos.correo && <p>Correo: <a href={`mailto:${datos.correo}`}>{datos.correo}</a></p>}
        {datos.horario && <p>Horario: {datos.horario}</p>}
      </div>
    </div>
  </article>
}
