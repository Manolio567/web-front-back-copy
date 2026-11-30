export default function ProductCard({ product, onSelect }) {
  const estado = product.Estado || product.estado || 'Disponible';
  const esDisponible = estado.toLowerCase() ==='Disponible';

  const configEstado = {
    disponible: {text: "Disponible",dotClass: "dot-available"},
    agotado: {text: "Agotado",dotClass: "dot-sold-out"},
    descontinuado: {text: "Descontinuado",dotClass: "dot-discontinued"},
  }

  const actualConfig = configEstado[estado.toLowerCase()] || configEstado.disponible;

  return (
    <article className="product-card" onClick={() => onSelect(product)}>
      <img src={product.image} alt={product.name} />
      <div className="brand">{product.brand}</div>
      <div className="name">{product.name}</div>
      <div className="divider" />
      <div className="price-row">
        <span className="price">${product.price}</span>
        <span className={`available status-${estado.toLowerCase()}`}>
          <span className={actualConfig.dotClass}></span>{actualConfig.text}
      </span>
      </div>
    </article>
  )
}
