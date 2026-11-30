import { ShoppingCart } from 'lucide-react';
import '../pages/catalogoAgro.css';
import ProductImage from './ProductImage';
export default function ProductCard({
  producto,
  onAdd,
  showAdd = false
}) {
  const stock = Number(producto.stock || 0);
  const name = producto.nombre || '';
  return <article className="agro-product">
      
      
      <div className="agro-product-image">
        
        
        <ProductImage producto={producto} style={{
        width: "100%",
        height: "100%",
        objectFit: "cover"
      }} />
        
        
        <span className="agro-stock">
          
          
          {stock ? 'Disponible' : 'Agotado'}
        
        
        </span>
      
      
      </div>
      
      
      <div className="agro-product-content">
        
        
        <h3>
          
          
          {name}
        
        
        </h3>
        
        
        <p className="agro-product-desc">
          
          
          {producto.descripcion}
        
        
        </p>
        
        
        <p className="agro-product-meta">Agricultor: {producto.productor_nombre}</p>
        
        
        <div className="agro-product-price">
          
          
          <span className="agro-price">S/ {Number(producto.precio).toFixed(2)} / {producto.unidad || 'unidad'}</span>
          
          
          <span className="agro-stock-count">Stock: {stock} · mínimo {producto.minimo || 1}</span>
        
        
        </div>
        
        
        {showAdd && onAdd && <button 
          type="button" 
          className="agro-add" 
          disabled={!stock} 
          onClick={() => onAdd(producto)}>
          
          
          <ShoppingCart size={16} />
          
          
          {stock ? 'Agregar al pedido' : 'Sin stock'}
        
        
        </button>}
      
      
      </div>
    
    
    </article>;
}
