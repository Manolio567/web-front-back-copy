const values = [
  ['✓', 'CONFIANZA', 'Productos originales y asesoria experta.'],
  ['◎', 'SEGURIDAD', 'Siempre a tu lado en cada decision.'],
  ['◇', 'COMPROMISO', 'Atencion personalizada y soporte.'],
  ['☆', 'PASION', 'Por lo que hacemos.'],
]

export default function QuienesSomos() {
  return (
    <section className="content-page">
      <header className="banner">
        <h1>Quienes somos</h1>
        <p>Pasion, seguridad y compromiso en un solo lugar</p>
      </header>

      <div className="about-content">
        <div className="blank-image" />
        <article className="about-copy">
          <h2>SOBRE NOSOTROS</h2>
          <p>
            En Armeria El Buhonero nos dedicamos a brindar soluciones
            confiables para quienes viven la pasion por el mundo tactico,
            deportivo y de la seguridad.
          </p>
          <p>
            Contamos con variedad de productos y accesorios. Nuestro equipo
            busca entregar asesoria y un servicio cercano.
          </p>
          <h2>TUS NECESIDADES SON NUESTRA PRIORIDAD</h2>
        </article>
      </div>

      <div className="values">
        {values.map(([icon, title, description]) => (
          <div className="value" key={title}>
            <b>{icon}</b>
            <span>
              <strong>{title}</strong>
              <br />
              {description}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
