// Valores de ejemplo tomados de la guía visual. El administrador los reemplaza
// campo por campo desde "Editar páginas públicas → Contacto".
export const DATOS_CONTACTO_PLACEHOLDER = {
  direccion: 'Av. Los Ángeles, 1234, Providencia, Chile',
  telefono: '+549 0000 0000',
  correo: 'BuhoneroSPA@gmail.com',
  horario: 'Lun - Vie 09:00 a 19:00 hrs\nSab: 09:00 a 14:00 hrs',
}

export function obtenerDatosContacto(pagina) {
  return Object.fromEntries(Object.entries(DATOS_CONTACTO_PLACEHOLDER).map(([campo, placeholder]) => [
    campo,
    pagina?.[campo]?.trim() || placeholder,
  ]))
}
