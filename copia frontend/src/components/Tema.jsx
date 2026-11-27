import { useEffect, useState } from 'react'
import { solicitar } from '../services/api'

export function aplicarTema(tema) { document.documentElement.dataset.tema = tema }

export function CargarTema() {
  useEffect(() => {
    const controller = new AbortController()
    solicitar('/configuracion/', { signal: controller.signal }).then(d => aplicarTema(d.tema))
      .catch(e => { if (e.name !== 'AbortError') console.warn('No se pudo cargar el tema del sitio.') })
    return () => controller.abort()
  }, [])
  return null
}

export default function SelectorTema() {
  const [tema, setTema] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { solicitar('/configuracion/').then(d => setTema(d.tema)).catch(e => setAviso(e.message)) }, [])
  async function guardar(e) {
    e.preventDefault(); setOcupado(true); setAviso('')
    try {
      const d = await solicitar('/configuracion/', { method: 'PATCH', datos: { tema } })
      aplicarTema(d.tema); setAviso('Tema guardado para todas las páginas públicas.')
    } catch (e) { setAviso(e.message) } finally { setOcupado(false) }
  }
  return <form className="buho-panel" onSubmit={guardar}><h2>Tema de la tienda</h2>
    <label>Tema visual<select required value={tema} onChange={e => setTema(e.target.value)}>
      <option value="" disabled>Selecciona un tema</option>
      <option value="violeta">Violeta</option><option value="bosque">Bosque</option>
      <option value="oceano">Océano</option><option value="claro">Claro</option>
    </select></label><button className="buho-primary" disabled={!tema || ocupado}>Guardar tema</button>
    <p role="status">{aviso}</p></form>
}
