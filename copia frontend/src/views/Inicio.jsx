const categories = ['Armas de fuego', 'Municion', 'Fundas', 'Miras']

export default function Inicio({ setView }) {
  return (
    <section className="content-page">
      <div className="home-hero">
        <button aria-label="Imagen anterior">‹</button>
        <div className="home-product">
          <div className="home-product-image" />
          <h2>ARMA DEL MOMENTO</h2>
        </div>
        <button aria-label="Imagen siguiente">›</button>
      </div>

      <section className="home-categories">
        <h2>Categorias</h2>
        <div>
          {categories.map((category) => (
            <button key={category} onClick={() => setView('catalogo')}>
              {category}
            </button>
          ))}
        </div>
      </section>
    </section>
  )
}
