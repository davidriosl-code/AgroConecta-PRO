import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorText } from '../services/api';
import { Building2, Mail, MapPin, Phone, ShieldCheck, User, Wheat } from 'lucide-react';
export default function Register() {
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    rol: 'restaurante',
    nombre_comercial: '',
    direccion: '',
    telefono: ''
  });
  const [error, setError] = useState('');
  const {
    register
  } = useAuth();
  const navigate = useNavigate();
  const handleSubmit = async e => {
    e.preventDefault();
    try {
      const user = await register(form);
      if (user.perfil?.rol === 'productor') navigate('/productor');else navigate('/restaurante');
    } catch (err) {
      setError(errorText(err));
    }
  };
  const handleChange = e => setForm({
    ...form,
    [e.target.name]: e.target.value
  });
  return <main className="page-shell workspace register-workspace">
      
      
      
      <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        
        
        
        <section className="hero-panel">
          
          
          
          <span className="chip border-white/20 bg-white/10 text-white">Nuevo acceso</span>
          
          
          
          <h1 className="mt-4 text-4xl font-black tracking-tight md:text-5xl">Crea tu cuenta en AgroConecta</h1>
          
          
          
          <p className="mt-4 max-w-xl text-base leading-7 text-emerald-50">
            Regístrate como agricultor o restaurante y administra compras, productos y pedidos desde una sola plataforma.
          </p>

          
          
          
          <div className="mt-8 grid gap-4">
            
            
            
            {['Agricultores publican sus productos y gestionan pedidos recibidos.', 'Restaurantes compran, organizan pedidos y dejan reseñas.', 'El administrador puede verificar agricultores desde Django Admin.'].map(text => <div key={text} className="rounded-[24px] border border-white/10 bg-white/10 p-4 text-sm text-emerald-50 backdrop-blur">
                
              
              
              {text}
              
            
            
            </div>)}
          
          
          
          </div>
        
        
        
        </section>

        
        
        
        <section className="panel">
          
          
          
          <div className="mb-6">
            
            
            
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Registro de usuario</h2>
            
            
            
            <p className="mt-1 text-sm text-slate-500">Completa los datos para crear tu cuenta.</p>
          
          
          
          </div>

          
          
          
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            
            
            
            <div className="md:col-span-2">
              
              
              
              <label className="field-label">Tipo de cuenta</label>
              
              
              
              <select 
                name="rol" 
                value={form.rol} 
                onChange={handleChange}>
                
                
                
                <option value="restaurante">RESTAURANTE</option>
                
                
                
                <option value="productor">AGRICULTOR</option>
              
              
              
              </select>
            
            
            
            </div>

            
            
            
            <div>
              
              
              
              <label className="field-label">Usuario</label>
              
              
              
              <div className="relative">
                
                
                
                <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                
                
                
                <input 
                  name="username" 
                  placeholder="Ej. agro_arequipa" 
                  onChange={handleChange} 
                  className="pl-11" 
                  required />
              
              
              
              </div>
            
            
            
            </div>

            
            
            
            <div>
              
              
              
              <label className="field-label">Correo electrónico</label>
              
              
              
              <div className="relative">
                
                
                
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                
                
                
                <input 
                  name="email" 
                  type="email" 
                  placeholder="correo@ejemplo.com" 
                  onChange={handleChange} 
                  className="pl-11" 
                  required />
              
              
              
              </div>
            
            
            
            </div>

            
            
            
            <div>
              
              
              
              <label className="field-label">Contraseña</label>
              
              
              
              <div className="relative">
                
                
                
                <ShieldCheck className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                
                
                
                <input 
                  name="password" 
                  type="password" 
                  minLength={8} 
                  placeholder="Mínimo 8 caracteres" 
                  onChange={handleChange} 
                  className="pl-11" 
                  required />
              
              
              
              </div>
            
            
            
            </div>

            
            
            
            <div>
              
              
              
              <label className="field-label">Nombre comercial</label>
              
              
              
              <div className="relative">
                
                
                
                <Building2 className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                
                
                
                <input 
                  name="nombre_comercial" 
                  placeholder="Nombre de tu negocio" 
                  onChange={handleChange} 
                  className="pl-11" 
                  required />
              
              
              
              </div>
            
            
            
            </div>

            
            
            
            <div>
              
              
              
              <label className="field-label">Dirección</label>
              
              
              
              <div className="relative">
                
                
                
                <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                
                
                
                <input 
                  name="direccion" 
                  placeholder="Ubicación comercial" 
                  onChange={handleChange} 
                  className="pl-11" 
                  required />
              
              
              
              </div>
            
            
            
            </div>

            
            
            
            <div>
              
              
              
              <label className="field-label">Teléfono</label>
              
              
              
              <div className="relative">
                
                
                
                <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                
                
                
                <input 
                  name="telefono" 
                  placeholder="Número de contacto" 
                  onChange={handleChange} 
                  className="pl-11" 
                  required />
              
              
              
              </div>
            
            
            
            </div>

            
            
            
            {error && <p className="notice md:col-span-2">
              
              
              {error}
            
            
            </p>}

            
            
            
            <div className="md:col-span-2 flex flex-wrap gap-3">
              
              
              
              <button type="submit" className="primary">
                <Wheat className="h-4 w-4" />
                Registrarse
              </button>
              
              
              
              <Link to="/login" className="secondary">Ya tengo cuenta</Link>
            
            
            
            </div>
          
          
          
          </form>
        
        
        
        </section>
      
      
      
      </div>
    
    
    
    </main>;
}
