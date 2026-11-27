import { useState } from 'react'

const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const initialValues = { nombre: '', descripcion: '', precio: '', stock: '', activo: true }

function validate(values, images, alts) {
  const errors = {}
  if (values.nombre.trim().length < 3) errors.nombre = 'Ingresa un nombre de al menos 3 caracteres.'
  if (values.nombre.trim().length > 100) errors.nombre = 'El nombre no puede superar 100 caracteres.'
  if (values.descripcion.trim().length < 10) errors.descripcion = 'La descripción debe tener al menos 10 caracteres.'
  if (!/^\d+$/.test(values.precio) || Number(values.precio) <= 0) errors.precio = 'Ingresa un precio mayor que 0.'
  if (!/^\d+$/.test(values.stock)) errors.stock = 'El stock debe ser un número entero igual o mayor que 0.'
  if (!images.length) errors.imagenes = 'Agrega al menos una imagen.'
  else if (images.length < 4 || images.length > 6) errors.imagenes = 'Se permiten de 4 a 6 imágenes solamente.'
  else if (images.some((image) => !ALLOWED_IMAGE_TYPES.includes(image.type))) errors.imagenes = 'Usa imágenes JPG, PNG o WebP.'
  else if (images.some((image) => image.size > MAX_IMAGE_SIZE)) errors.imagenes = 'Cada imagen debe pesar 5 MB o menos.'
  if (images.length > 0 && (alts.length !== images.length || alts.some((alt) => !alt.trim()))) errors.alts = 'Debes ingresar un texto alternativo para todas las imágenes.'
  return errors
}

export default function AdminProductos({ setView, onCreated, embedded = false }) {
  const [values, setValues] = useState(initialValues)
  const [images, setImages] = useState([])
  const [alts, setAlts] = useState([])
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (event) => {
    const { name, value, type, checked } = event.target
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    setStatus('')
  }

  const handleImageSelect = (event) => {
    const selectedFiles = Array.from(event.target.files || [])
    setImages(selectedFiles)
    setAlts(new Array(selectedFiles.length).fill(''))
    setErrors((current) => ({ ...current, imagenes: '', alts: '' }))
    setStatus('')
  }

  const updateAlt = (index, value) => {
    const newAlts = [...alts]
    newAlts[index] = value
    setAlts(newAlts)
    setErrors((current) => ({ ...current, alts: '' }))
    setStatus('')
  }

  const submit = async (event) => {
    event.preventDefault()
    const validationErrors = validate(values, images, alts)
    setErrors(validationErrors)
    setStatus('')
    if (Object.keys(validationErrors).length) return

    const endpoint = import.meta.env.VITE_PRODUCTS_API_URL
    if (!endpoint) {
      setStatus('Configura VITE_PRODUCTS_API_URL para conectar el formulario con el servidor.')
      return
    }

    const body = new FormData()
    body.append('nombre', values.nombre.trim())
    body.append('descripcion', values.descripcion.trim())
    body.append('precio', values.precio)
    body.append('stock_fisico', values.stock)
    body.append('activo', values.activo)
    body.append('moneda', 'CLP')
    images.forEach((image, index) => {
      body.append('imagenes', image)
      body.append('textos_alt', alts[index].trim())
    })
    setSubmitting(true)
    try {
      const token = localStorage.getItem('admin_token')
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          ...(token ? {'Authorization': `Bearer ${token}`} : {})
        },
        body
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.detail || `El servidor respondió con estado ${response.status}.`)
      setValues(initialValues)
      setImages([])
      setAlts([])
      event.target.reset()
      setStatus('Producto creado correctamente.')
      onCreated?.({
        ...(data?.product || data || {}),
        nombre: values.nombre.trim(),
        descripcion: values.descripcion.trim(),
        precio: values.precio,
        stock_fisico: Number(values.stock),
        activo: values.activo,
      })
    } catch (error) {
      setStatus(`No se pudo guardar el producto. ${error.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  const fieldError = (name) => errors[name] && <span className="admin-field-error" id={`${name}-error`}>{errors[name]}</span>

  return (
    <section className={embedded ? 'admin-product-embedded' : 'admin-page fade-in'}>
      {!embedded && <>
      <div className="breadcrumbs">Inicio &gt; Administración &gt; Nuevo producto</div>
      <header className="admin-heading">
        <div><p className="admin-eyebrow">PANEL DE ADMINISTRACIÓN</p><h1>Agregar producto</h1><p>Completa los datos para incorporar un producto al catálogo.</p></div>
        <button className="admin-back" type="button" onClick={() => setView('catalogo')}>← Volver al catálogo</button>
      </header>
      </>}
      <form className="product-form" onSubmit={submit} noValidate>
        <div className="form-section-title"><span>01</span><div><h2>Información del producto</h2><p>Los campos marcados con * son obligatorios.</p></div></div>
        <div className="form-grid">
          <label className="form-field form-field-wide" htmlFor="nombre">
            Nombre del producto <b>*</b>
            <input id="nombre" name="nombre" value={values.nombre} onChange={update} minLength="3" maxLength="100" required placeholder="Ej. Mochila táctica 30 L" aria-invalid={Boolean(errors.nombre)} aria-describedby={errors.nombre ? 'nombre-error' : undefined} disabled={submitting} />
            {fieldError('nombre')}
          </label>
          
          <label className="form-field form-field-wide" htmlFor="descripcion">
            Descripción <b>*</b>
            <textarea id="descripcion" name="descripcion" value={values.descripcion} onChange={update} minLength="10" maxLength="1000" rows="5" required placeholder="Describe las características principales del producto" aria-invalid={Boolean(errors.descripcion)} aria-describedby={errors.descripcion ? 'descripcion-error' : undefined} disabled={submitting} />
            {fieldError('descripcion')}
          </label>
          
          <label className="form-field" htmlFor="precio">
            Precio (CLP) <b>*</b>
            <div className="price-input">
              <span>$</span>
              <input id="precio" name="precio" type="number" min="1" step="1" value={values.precio} onChange={update} required placeholder="0" aria-invalid={Boolean(errors.precio)} aria-describedby={errors.precio ? 'precio-error' : undefined} disabled={submitting} />
            </div>
            {fieldError('precio')}
          </label>
          
          <label className="form-field" htmlFor="stock">
            Stock físico inicial <b>*</b>
            <input id="stock" name="stock" type="number" min="0" step="1" value={values.stock} onChange={update} required placeholder="0" aria-invalid={Boolean(errors.stock)} aria-describedby={errors.stock ? 'stock-error' : undefined} disabled={submitting} />
            {fieldError('stock')}
          </label>

          <label className="form-field form-field-wide active-product-field" htmlFor="activo">
            <input id="activo" name="activo" type="checkbox" checked={values.activo} onChange={update} disabled={submitting} />
            Producto activo (visible en el catálogo público)
          </label>
          <div className="form-field form-field-wide">
            <label htmlFor="imagenes">Imágenes del producto (Mínimo 4, Máximo 6)<b>*</b></label>
            <label className="image-dropzone" htmlFor="imagenes">
              <span className="upload-icon">↑</span><strong>Haz clic para seleccionar imágenes</strong>
              <span>JPG, PNG o WebP * máximo 5 MB por archivo * puedes seleccionar varias</span>
              <input id="imagenes" name="imagenes" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={handleImageSelect} aria-invalid={Boolean(errors.imagenes)} aria-describedby={errors.imagenes ? 'imagenes-error' : undefined} disabled={submitting} />
            </label>
            {fieldError('imagenes')}
            {images.length > 0 && (
              <div className="image-alt-list">
                <p className="image-alt-heading">Textos alternativos por accesibilidad (Requerido):</p>
                {images.map((image, idx) => (
                  <div key={`${image.name}-${image.lastModified}-${idx}`} className="image-alt-row">
                    <label className="image-alt-filename" htmlFor={`image-alt-${idx}`} title={image.name}>{image.name}</label>
                    <input 
                      id={`image-alt-${idx}`}
                      type="text" 
                      value={alts[idx] || ''} 
                      onChange={(e) => updateAlt(idx, e.target.value)} 
                      placeholder={`Ej: Vista frontal de ${values.nombre || 'producto'}`}
                      aria-invalid={Boolean(errors.alts)}
                      aria-describedby={errors.alts ? 'alts-error' : undefined}
                      required
                      disabled={submitting}
                    />
                  </div>
                ))}
                {fieldError('alts')}
              </div>
            )}
          </div>
        </div>

        <div className="form-actions">
          {embedded && <button className="admin-back" type="button" onClick={() => setView?.('catalogo')} disabled={submitting}>Cancelar</button>}
          <p role="status" className={status.startsWith('No se pudo') || status.startsWith('Configura') ? 'form-status form-status-error' : 'form-status'}>
            {status}
          </p>
          <button className="submit-product" type="submit" disabled={submitting}>
            {submitting ? 'Guardando…' : 'Guardar producto'} <span>→</span>
          </button>
        </div>
      </form>
    </section>
  )
}
