import { useEffect, useState, useRef } from 'react'
import { iniciarSesion } from '../services/api'
import { RegistrarUsuario } from '../services/api'
export default function LoginModal({ onClose, onAuthenticated }) {
  const dialog = useRef(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordver, setPasswordver] = useState('')
  const [username, setUsername] = useState('')

  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const [esRegistro, setEsRegistro] = useState(false)

  useEffect(() => {
    const previous = document.activeElement
    dialog.current?.querySelector('button, input')?.focus()
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'Tab') {
        const controls = [...dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled)')]
        const first = controls[0], last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => { window.removeEventListener('keydown', handleKeyDown); previous?.focus() }
  }, [onClose])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setCargando(true)

    try {
      const datos = await iniciarSesion(email, password)
      const Usuario=datos?.user
      //credencial(rol)
      if (Usuario?.is_staff || Usuario?.is_superuser || Usuario?.rol === 'admin') {
        window.location.href = '/admin' //admin va al panel
      } else{
        window.location.href = '/carrito' //cliente va al carritp
      }
      onAuthenticated?.(datos?.user)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }
  const handleRegistarUnaCuenta = async (event) => {
    event.preventDefault()
    setError('')

    if (password !== passwordver) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setCargando(true)
    try {
      const datos = await RegistrarUsuario(email, password, username)
      onAuthenticated?.(datos?.user)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setCargando(false)
    }
  }

  const handleCrearCuenta = () => {
    setError('')
    setEsRegistro(true)
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div ref={dialog} className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title">
        
        {esRegistro ? (
          //!CREAR CUENTA
          <div>
            <div className="login-modal-header">
              <h2 id="login-title">Crear una cuenta</h2>
              <button type="button" className="login-modal-close" onClick={onClose} aria-label="Cerrar">
                ×
              </button>
            </div>

            <p className="login-modal-subtitle">Completa tus datos para registrarte.</p>

            {error && <p role="alert" style={{ color: 'red', marginBottom: '1rem' }}>{error}</p>}

             <form onSubmit={handleRegistarUnaCuenta}>
              <label className="login-field">
                Correo electrónico
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="tu@correo.com"
                  disabled={cargando}
                  required
                />
              </label>
              <label className="login-field">
                Nombre de Usuario
                <input
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="Asesino777"
                  disabled={cargando}
                  required
                />
              </label>
              <label className="login-field">
                Contraseña
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  disabled={cargando}
                  required
                />
              </label>
              <label className="login-field">
                Confirmar contraseña
                <input
                  type="password"
                  value={passwordver}
                  onChange={(event) => setPasswordver(event.target.value)}
                  placeholder="••••••••"
                  disabled={cargando}
                  required
                />
              </label>

              <button type="submit" className="login-submit" disabled={cargando}>
                {cargando ? 'Creando cuenta...' : 'Crear cuenta'}
              </button>
            </form>

            <button
              type="button"
              className="login-submit"
              onClick={() => setEsRegistro(false)}
              style={{ marginTop: '10px' }}
            >
              Volver a Iniciar sesión
            </button>
          </div>
        ) : (
          <div>
            <div className="login-modal-header">
              <h2 id="login-title">Iniciar sesión</h2>
              <button type="button" className="login-modal-close" onClick={onClose} aria-label="Cerrar">
                ×
              </button>
            </div>

            <p className="login-modal-subtitle">Ingresá con tu cuenta para continuar.</p>

            {error && <p style={{ color: 'red', marginBottom: '1rem' }}>{error}</p>}

            <form onSubmit={handleSubmit}>
              <label className="login-field">
                Correo electrónico
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="tu@correo.com"
                  disabled={cargando}
                  required
                />
              </label>

              <label className="login-field">
                Contraseña
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  disabled={cargando}
                  required
                />
              </label>

              <button type="submit" className="login-submit" disabled={cargando}>
                {cargando ? 'Entrando...' : 'Entrar'}
              </button>

              <button
                type="button"
                className="login-submit login-register-submit"
                disabled={cargando}
                style={{ backgroundColor: '#146c39', color: 'white', marginTop: '10px' }}
                onClick={handleCrearCuenta}
              >
                Crear una cuenta
              </button>
            </form>
          </div>
        )}

      </div>
    </div>
  )
}
