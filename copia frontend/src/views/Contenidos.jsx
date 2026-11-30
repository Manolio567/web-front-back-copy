import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'
import fotoNosotros from '../assets/image/foto_quienes_somos.jpg'
import bannerDefault from '../assets/image/banner_dafult.jpeg'
import contenidoDefault from '../assets/image/foto_contenido_default.jpeg'

const campos = [
  ['titulo', 'Título', 'text', 160], ['texto', 'Texto', 'textarea', 10000],
  ['imagen', 'URL de imagen', 'url', 1000], ['imagen_alt', 'Descripción de imagen', 'text', 240],
  ['banner', 'URL de banner decorativo', 'url', 1000],
  ['enlace', 'URL de enlace', 'url', 1000], ['enlace_texto', 'Texto del enlace', 'text', 100],
  ['correo', 'Correo de contacto', 'email', 254], ['telefono', 'Teléfono', 'tel', 40],
  ['direccion', 'Dirección', 'text', 240], ['horario', 'Horario', 'text', 240],
]

const TEXTO_INICIO_DEFAULT = '¿Buscas potencia de fuego real, forastero? En Armería El Buhonero reunimos el mejor acero, munición de alto rendimiento y equipamiento táctico para quienes no se conforman con menos. Entra, elige tu herramienta y prepárate.'

const TEXTO_NOSOTROS_DEFAULT = `En Armería El Buhonero nos dedicamos a brindar soluciones confiables para quienes viven la pasión por el mundo táctico, deportivo y de la seguridad.

Contamos con la más amplia variedad de armas, munición, equipamiento y accesorios a nivel nacional. Seleccionamos bajo los más altos estándares de calidad y con el respaldo de un equipo de expertos comprometidos con el rubro.

Nuestra misión es acompañarte en cada objetivo, brindándote una excelente asesoría, productos confiables y un servicio cercano.`

// Texto semilla del backend: no cuenta como una edición del administrador.
const TEXTO_NOSOTROS_SEMILLA = 'En Armería El Buhonero nos dedicamos al equipamiento deportivo y de seguridad, con atención responsable y personalizada.'

const CONTENIDO_FIJO = {
  inicio: { texto: TEXTO_INICIO_DEFAULT },
  nosotros: {
    texto: TEXTO_NOSOTROS_DEFAULT,
    imagen: fotoNosotros,
    imagen_alt: 'Equipo de Armería El Buhonero',
  },
}

const PILARES = [
  { icono: 'confianza', titulo: 'CONFIANZA', texto: 'Productos originales y asesoría experta.' },
  { icono: 'seguridad', titulo: 'SEGURIDAD', texto: 'Siempre a tu lado en cada decisión.' },
  { icono: 'compromiso', titulo: 'COMPROMISO', texto: 'Atención personalizada y soporte continuo.' },
  { icono: 'pasión', titulo: 'PASIÓN', texto: 'Por lo que hacemos.' },
]

export function IconoPilar({ tipo }) {
  const props = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  if (tipo === 'confianza') return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><path d="M12 2 20 5v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3Z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></svg>
  if (tipo === 'seguridad') return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 1v4M12 19v4M1 12h4M19 12h4" /></svg>
  if (tipo === 'compromiso') return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><path d="m3 12.5 3.5-3.5a2 2 0 0 1 2.8 0L12 11.7l2.7-2.7a2 2 0 0 1 2.8 0L21 12.5" /><path d="m6.5 9-2.5 2.5a2 2 0 0 0 0 2.8l3.7 3.7a2 2 0 0 0 2.8 0l1.5-1.5" /><path d="m12 11.7 2.7 2.7a2 2 0 0 0 2.8 0l3-3" /></svg>
  if (tipo === 'direccion') return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
  if (tipo === 'telefono') return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><path d="M6 3h4l2 5-2.5 1.5a12 12 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 3-2Z" /></svg>
  if (tipo === 'correo') return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
  if (tipo === 'horario') return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...props}><path d="m12 2 3 6.5 7 .9-5 4.8 1.3 7L12 18l-6.3 3.2L7 14.2 2 9.4l7-.9L12 2Z" /></svg>
}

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
  const fijo = CONTENIDO_FIJO[slug] || {}
  const imagen = datos.imagen || fijo.imagen || contenidoDefault
  const imagenAlt = datos.imagen_alt || fijo.imagen_alt || 'Imagen de Armería El Buhonero'
  const banner = datos.banner || fijo.banner || bannerDefault
  const guardado = datos.texto?.trim()
  const esSemillaNosotros = slug === 'nosotros' && guardado === TEXTO_NOSOTROS_SEMILLA
  const texto = (!esSemillaNosotros && guardado) ? guardado : fijo.texto
  const meta = <>
    {datos.enlace && <a className="buho-primary" href={datos.enlace}>{datos.enlace_texto}</a>}
    {datos.direccion && <p>Dirección: {datos.direccion}</p>}
    {datos.telefono && <p>Teléfono: {datos.telefono}</p>}
    {datos.correo && <p>Correo: <a href={`mailto:${datos.correo}`}>{datos.correo}</a></p>}
    {datos.horario && <p>Horario: {datos.horario}</p>}
  </>

  if (slug === 'nosotros') {
    const parrafos = texto.split(/\n{2,}/).filter(Boolean)
    return <article className="buho-page pagina-clara page-nosotros">
      <section className="nosotros-hero">
        <div className="nosotros-imagen">
          <img src={imagen} alt={imagenAlt} onError={e => { e.currentTarget.hidden = true }} />
        </div>
        <div className="nosotros-texto">
          <h2 className="nosotros-titulo">SOBRE NOSOTROS</h2>
          {parrafos.map((parrafo, indice) => <p className="nosotros-parrafo" key={indice}>{parrafo}</p>)}
        </div>
      </section>
      <p className="nosotros-lema">TUS NECESIDADES SON NUESTRA PRIORIDAD</p>
      <section className="nosotros-pilares" aria-label="Nuestros compromisos">
        {PILARES.map(pilar => <article className="pilar" key={pilar.titulo}>
          <span className="pilar-icono"><IconoPilar tipo={pilar.icono} /></span>
          <h3 className="pilar-titulo">{pilar.titulo}</h3>
          <p className="pilar-texto">{pilar.texto}</p>
        </article>)}
      </section>
      <div className="nosotros-meta">{meta}</div>
    </article>
  }

  if (slug === 'contacto') {
    const parrafos = (texto || '').split(/\n{2,}/).filter(Boolean)
    const datosContacto = [
      { icono: 'direccion', titulo: 'DIRECCIÓN', texto: datos.direccion },
      { icono: 'telefono', titulo: 'TELÉFONO', texto: datos.telefono },
      { icono: 'correo', titulo: 'CORREO', texto: datos.correo ? <a href={`mailto:${datos.correo}`}>{datos.correo}</a> : '' },
      { icono: 'horario', titulo: 'HORARIO', texto: datos.horario },
    ].filter(item => item.texto)
    return <article className="buho-page pagina-clara page-contacto">
      <section className="nosotros-hero">
        <div className="nosotros-imagen">
          <img src={imagen} alt={imagenAlt} onError={e => { e.currentTarget.hidden = true }} />
        </div>
        <div className="nosotros-texto">
          <h2 className="nosotros-titulo">CONTACTO</h2>
          {parrafos.map((parrafo, indice) => <p className="nosotros-parrafo" key={indice}>{parrafo}</p>)}
        </div>
      </section>
      {datosContacto.length > 0 && <section className="nosotros-pilares" aria-label="Datos de contacto">
        {datosContacto.map(item => <article className="pilar" key={item.titulo}>
          <span className="pilar-icono"><IconoPilar tipo={item.icono} /></span>
          <h3 className="pilar-titulo">{item.titulo}</h3>
          <p className="pilar-texto">{item.texto}</p>
        </article>)}
      </section>}
    </article>
  }

  return <article className={`buho-page page-${slug}`}>
    <header className="buho-banner" style={banner ? { backgroundImage: `linear-gradient(#0009,#0009), url("${banner}")` } : undefined}>
      <p>ARMERÍA EL BUHONERO</p><h1>{datos.titulo}</h1>
    </header>
    <div className="buho-panel buho-content">
      {imagen && <img src={imagen} alt={imagenAlt} onError={e => { e.currentTarget.hidden = true }} />}
      <div><p className="buho-copy">{texto}</p>{meta}</div>
    </div>
  </article>
}
