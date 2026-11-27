export default function Contacto() {
  return (
    <section className="content-page contact-content">
      <header className="banner">
        <h1>CONTACTO</h1>
        <p>Estamos para ayudarte</p>
      </header>

      <div className="contact-grid">
        <form
          className="contact-form"
          onSubmit={(event) => event.preventDefault()}
        >
          <h2>Envianos un Mensaje</h2>
          <p>Completa el formulario y nos pondremos en contacto contigo.</p>

          <div className="form-row">
            <input required placeholder="Nombre completo *" />
            <input
              type="email"
              required
              placeholder="Correo electronico *"
            />
          </div>
          <input required placeholder="Asunto *" />
          <textarea required placeholder="Mensaje *" />
          <button>ENVIAR MENSAJE</button>
        </form>

        <aside className="contact-data">
          <h2>Nuestros Datos</h2>
          <p>
            <b>Direccion</b>
            <br />
            Av. Los Angeles, Providencia, Chile
          </p>
          <p>
            <b>Telefono</b>
            <br />
            +56 9 0000 0000
          </p>
          <p>
            <b>Correo Electronico</b>
            <br />
            BuhoneroSPA@gmail.com
          </p>
          <p>
            <b>Horario de Atencion</b>
            <br />
            Lun - Vie: 09:00 a 19:00 hrs
            <br />
            Sab: 09:00 a 14:00 hrs
          </p>
        </aside>
      </div>
    </section>
  )
}
