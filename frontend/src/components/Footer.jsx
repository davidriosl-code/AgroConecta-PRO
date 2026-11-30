import { Link } from 'react-router-dom';
import { Wheat } from 'lucide-react';
export default function Footer() {
  return <footer className="brand-footer">
      
      
      <div className="brand-footer-inner">
        
        
        <div>
          
          
          <div className="brand-footer-logo"><Wheat size={29} /> agroconecta</div>
          
          
          <p>Una conexión directa entre el campo peruano y la gastronomía.</p>
          
          
          <small>Proyecto académico · Perú · Imágenes agrícolas ilustrativas.</small>
        
        
        </div>
        
        
        <div>
          
          
          <h3>Accesos</h3>
          
          
          <Link to="/administrador">ADMINISTRADOR</Link>
          
          
          <Link to="/productor">AGRICULTOR</Link>
          
          
          <Link to="/restaurante">RESTAURANTE</Link>
        
        
        </div>
        
        
        <div>
          
          
          <h3>Explora</h3>
          
          
          <Link to="/">Inicio</Link>
          
          
          <Link to="/#mercado">Mercado agrícola</Link>
          
          
          <Link to="/register">Crear cuenta</Link>
        
        
        </div>
      
      
      </div>
    
    
    </footer>;
}
