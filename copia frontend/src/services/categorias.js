export const CATEGORIAS = [
  'Armas de fuego',
  'Munición',
  'Fundas',
  'Miras',
  'Seguridad',
  'Armas blancas',
  'Equipamiento',
]

export function normalizarCategoria(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

export function coincideCategoria(valor, categoria) {
  return normalizarCategoria(valor) === normalizarCategoria(categoria)
}
