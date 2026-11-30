import Link from 'next/link';
export default function ProductNotFound() {
  return <div className="r5-container rpm-empty"><h1>Producto no encontrado</h1><p>Este artículo ya no está disponible en el catálogo.</p><Link className="rpm-btn" href="/tienda">Volver a la tienda</Link></div>;
}
