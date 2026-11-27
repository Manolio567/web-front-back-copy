export default function ProductCard({ product, onSelect }) {
  return (
    <article className="product-card" onClick={() => onSelect(product)}>
      <div className="star">★</div>
      <img src={product.image} alt={product.name} />
      <div className="brand">{product.brand}</div>
      <div className="name">{product.name}</div>
      <div className="divider" />
      <div className="price-row">
        <span className="price">${product.price}</span>
        <span className="available"><span className="dot-available"></span> Disponible</span>
      </div>
    </article>
  )
}
