import { useState, useEffect } from 'react'
import { coincideCategoria } from '../services/categorias'
import { solicitar } from '../services/api'
import ProductCard from '../components/ProductCard'

// Slides destacados para el Hero Carrusel con imágenes PNG sin fondo sobre el fondo oscuro 'carrusel.jpg'
const SLIDES = [
  {
    titulo: 'TAURUS TH9 9MM',
    subtitulo: 'Pistola de tamaño estándar SA/DA de 17 tiros. Fiabilidad y precisión táctica de nivel policial.',
    precio: '$750.000',
    imagen: '/img%20pagina%20inicio/TaurusTH99mmsinfondo.png',
    alt: 'Pistola Taurus TH9 9mm sin fondo'
  },
  {
    titulo: 'SMITH & WESSON M&P 15-22',
    subtitulo: 'Plataforma deportiva calibre .22 LR ligera, modular y lista para entrenamiento de precisión.',
    precio: '$980.000',
    imagen: '/img%20pagina%20inicio/Smith&WessonM&P1522sinfondo.png',
    alt: 'Rifle Smith & Wesson M&P 15-22 sin fondo'
  },
  {
    titulo: 'BUL SAS 2 BULLESTEROS',
    subtitulo: 'Pistola IPSC Open 9mm con compensador integrado, acabado plateado y gatillo de competición.',
    precio: '$3.200.000',
    imagen: '/img%20pagina%20inicio/BULSAS2BULLESTEROSsinfondo.png',
    alt: 'Pistola Bul SAS 2 Bullesteros 9mm sin fondo'
  }
]

// 4 categorías principales mostradas en una sola fila en el Inicio
const CATEGORIAS_INICIO = [
  {
    nombre: 'Armas de fuego',
    imagen: '/img%20pagina%20inicio/armas%20de%20fuego.jpeg'
  },
  {
    nombre: 'Munición',
    imagen: '/img%20pagina%20inicio/municion.jpeg'
  },
  {
    nombre: 'Fundas',
    imagen: '/img%20pagina%20inicio/fundas.JPG'
  },
  {
    nombre: 'Miras',
    imagen: '/img%20pagina%20inicio/miras.JPG'
  }
]

export default function Inicio({ setView, onCategoria, onSelect }) {
  const [slideActual, setSlideActual] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [armasDestacadas, setArmasDestacadas] = useState([])
  const [cargandoArmas, setCargandoArmas] = useState(true)

  // Autoplay cada 6 segundos, pausándose al pasar el mouse
  useEffect(() => {
    if (pausado) return
    const timer = setInterval(() => {
      setSlideActual(prev => (prev + 1) % SLIDES.length)
    }, 6000)
    return () => clearInterval(timer)
  }, [pausado])

  // Consultar productos reales desde la API y filtrar únicamente "Armas de fuego"
  useEffect(() => {
    const controller = new AbortController()
    setCargandoArmas(true)

    solicitar('/productos/?page=1', { signal: controller.signal })
      .then((respuesta) => {
        const lista = Array.isArray(respuesta?.results) ? respuesta.results : []
        const soloArmas = lista
          .filter(p => coincideCategoria(p.categoria, 'Armas de fuego'))
          .slice(0, 8)
        setArmasDestacadas(soloArmas)
      })
      .catch((e) => {
        if (e.name !== 'AbortError') {
          setArmasDestacadas([])
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCargandoArmas(false)
        }
      })

    return () => controller.abort()
  }, [])

  const irAnterior = () => {
    setSlideActual(prev => (prev - 1 + SLIDES.length) % SLIDES.length)
  }

  const irSiguiente = () => {
    setSlideActual(prev => (prev + 1) % SLIDES.length)
  }

  const navegarCategoria = (cat) => {
    if (onCategoria) onCategoria(cat)
    if (setView) setView('catalogo')
  }

  const slide = SLIDES[slideActual]

  return (
    <div className="inicio-page">
      {/* ========================================================= */}
      {/* SECCIÓN 1: HERO CARRUSEL (FONDO OSCURO + PNG FLOTANTES)   */}
      {/* ========================================================= */}
      <section
        className="hero-carousel"
        aria-label="Productos destacados de Armería El Buhonero"
        onMouseEnter={() => setPausado(true)}
        onMouseLeave={() => setPausado(false)}
      >
        <div className="hero-slide-container" key={slideActual}>
          <div className="hero-slide-content">
            <h1 className="hero-title">{slide.titulo}</h1>
            <p className="hero-description">{slide.subtitulo}</p>

            <div className="hero-meta">
              <span className="hero-price">{slide.precio}</span>
              <span className="hero-stock-badge">
                <span className="stock-dot" aria-hidden="true"></span> Stock Inmediato
              </span>
            </div>

            <div className="hero-actions">
              <button
                type="button"
                className="hero-btn-primary"
                onClick={() => navegarCategoria('')}
              >
                Ver más
              </button>
            </div>
          </div>

          <div className="hero-slide-media">
            <img
              src={slide.imagen}
              alt={slide.alt}
              className="hero-image-floating"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
            />
          </div>
        </div>

        {/* Flechas laterales */}
        <button
          type="button"
          className="hero-arrow hero-arrow-left"
          onClick={irAnterior}
          aria-label="Slide anterior"
        >
          &#8249;
        </button>
        <button
          type="button"
          className="hero-arrow hero-arrow-right"
          onClick={irSiguiente}
          aria-label="Slide siguiente"
        >
          &#8250;
        </button>

        {/* Puntos indicadores */}
        <div className="hero-dots" role="tablist" aria-label="Selector de diapositiva">
          {SLIDES.map((_, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={slideActual === index}
              aria-label={`Ir al slide ${index + 1}`}
              className={`hero-dot ${slideActual === index ? 'active' : ''}`}
              onClick={() => setSlideActual(index)}
            />
          ))}
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECCIÓN 2: CATEGORÍAS CLICABLES (FONDO OSCURO NAVBAR)     */}
      {/* ========================================================= */}
      <section className="home-categories-section" aria-label="Categorías de la armería">
        <div className="home-categories-inner">
          <div className="home-categories-header">
            <h2 className="home-categories-title">Categorías</h2>
            <button
              type="button"
              className="home-view-all-btn"
              onClick={() => navegarCategoria('')}
            >
              Ver todo el catálogo &rarr;
            </button>
          </div>

          <div className="categories-grid">
            {CATEGORIAS_INICIO.map(({ nombre, imagen }) => (
              <div
                key={nombre}
                role="button"
                tabIndex={0}
                className="category-card"
                onClick={() => navegarCategoria(nombre)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    navegarCategoria(nombre)
                  }
                }}
                aria-label={`Ver categoría ${nombre}`}
              >
                <img
                  src={imagen}
                  alt={nombre}
                  className="category-card-bg"
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = '/logo-buonero.jpg' }}
                />
                <div className="category-card-overlay" aria-hidden="true" />
                <span className="category-card-label">{nombre.toUpperCase()}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECCIÓN 3: ARMAS DE FUEGO DESTACADAS                      */}
      {/* ========================================================= */}
      <section className="home-featured-section" aria-label="Armas de Fuego Destacadas">
        <div className="home-featured-inner">
          <div className="home-featured-header">
            <h2 className="home-featured-title">Armas de Fuego Destacadas</h2>
            <button
              type="button"
              className="home-featured-btn"
              onClick={() => navegarCategoria('Armas de fuego')}
            >
              Ver todas las armas de fuego &rarr;
            </button>
          </div>

          {cargandoArmas && (
            <p className="home-featured-status" role="status">Cargando armas destacadas…</p>
          )}

          {!cargandoArmas && armasDestacadas.length === 0 && (
            <p className="home-featured-status">No hay armas de fuego disponibles en este momento.</p>
          )}

          {!cargandoArmas && armasDestacadas.length > 0 && (
            <div className="home-featured-grid">
              {armasDestacadas.map((p) => {
                const adaptado = {
                  ...p,
                  image: p.imagenes?.[0] || '/logo-buonero.jpg',
                  name: p.nombre,
                  brand: p.marca || 'Armería El Buhonero',
                  price: Number(p.precio || 0).toLocaleString('es-CL'),
                  Estado: p.disponible > 0 ? 'Disponible' : 'Agotado'
                }

                return (
                  <ProductCard
                    key={p.id}
                    product={adaptado}
                    onSelect={(item) => {
                      if (onSelect) {
                        onSelect(item.id)
                      } else {
                        navegarCategoria('Armas de fuego')
                      }
                    }}
                  />
                )
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
