import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleOf, roleLabel, panelFor } from '../data/roles';
import { Wheat, LogOut, ArrowUpRight } from 'lucide-react';
export default function Header() {
  const {
    user,
    logout
  } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const role = roleOf(user);
  const sections = [['cultivos', 'Cultivos'], ['mercado', 'Mercado'], ['nosotros', 'Nosotros']];
  return <header className="brand-header">
      
      
      <div className="brand-inner">
        
        
        <Link to="/" className="brand-mark">
          
          
          <Wheat size={30} strokeWidth={1.7} />
          
          
          <span>agro<span>conecta</span><small>DEL CAMPO A TU NEGOCIO</small></span>
        
        
        </Link>
        
        
        {/* El menú solo se muestra con sesión iniciada (el catálogo requiere login) */}
        {user && <nav aria-label="Principal" className="brand-nav">
          
          
          <Link to="/">Inicio</Link>
          
          
          {sections.map(([id, label]) => location.pathname === '/' ? <a key={id} href={`#${id}`}>
            
            
            {label}
          
          
          </a> : <Link key={id} to={`/#${id}`}>
            
            
            {label}
          
          
          </Link>)}


        </nav>}
        
        
        <div className="brand-access">
          
          
          {user ? <>
            
            
            <Link className="role-link" to={panelFor(user)}>
              
              
              {roleLabel[role] || 'Mi cuenta'}
            
            
            </Link>
            
            
            <button className="brand-exit" onClick={async () => {
            await logout();
            nav('/login');
          }}><LogOut size={17} /> Salir</button>
          
          
          </> : <>
            
            
            <Link to="/login" className="brand-signin">Ingresar</Link>
            
            
            <Link to="/register" className="brand-button">Registrarme <ArrowUpRight size={16} /></Link>
          
          
          </>}
        
        
        </div>
      
      
      </div>
    
    
    </header>;
}
