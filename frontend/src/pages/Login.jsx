import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleOf, roleLabel, panelFor } from '../data/roles';
import { ShieldCheck, Tractor, Store, ArrowRight } from 'lucide-react';
import './loginDemo.css';
const roles = [['administrador', ShieldCheck, 'Gestión de la plataforma'], ['productor', Tractor, 'Publicación y ventas'], ['restaurante', Store, 'Compras y pedidos']];
const localDemo = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
function demoFor(role) {
  if (!localDemo) return null;
  const accounts = {
    administrador: [import.meta.env.VITE_AGRO_DEMO_ADMIN_USER, import.meta.env.VITE_AGRO_DEMO_ADMIN_PASSWORD],
    productor: [import.meta.env.VITE_AGRO_DEMO_AGRI_USER, import.meta.env.VITE_AGRO_DEMO_AGRI_PASSWORD],
    restaurante: [import.meta.env.VITE_AGRO_DEMO_REST_USER, import.meta.env.VITE_AGRO_DEMO_REST_PASSWORD]
  };
  const values = accounts[role];
  return values?.every(Boolean) ? values : null;
}
export default function Login() {
  const {
    login,
    logout
  } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const initialRole = roles.some(([r]) => r === params.get('rol')) ? params.get('rol') : '';
  const [role, setRole] = useState(initialRole);
  const [username, setUsername] = useState(() => demoFor(initialRole)?.[0] || '');
  const [password, setPassword] = useState(() => demoFor(initialRole)?.[1] || '');
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [copyStatus, setCopyStatus] = useState('');
  const demo = demoFor(role);
  function selectRole(r) {
    setRole(r);
    setError('');
    setCopyStatus('');
    const values = demoFor(r);
    setUsername(values?.[0] || '');
    setPassword(values?.[1] || '');
  }
  async function copy(value, label) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(`${label} copiado.`);
    } catch {
      setCopyStatus('Selecciona el texto y cópialo con Ctrl+C.');
    }
  }
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(username, password);
      if (role && roleOf(user) !== role) {
        logout();
        setError('Esta cuenta no corresponde al acceso seleccionado. Elige tu tipo de cuenta.');
        return;
      }
      nav(panelFor(user), {
        replace: true
      });
    } catch {
      setError('No se pudo iniciar sesión. Comprueba tus credenciales y que el servidor esté activo.');
    } finally {
      setBusy(false);
    }
  }
  return <main className="access-page">
    
      <div className="access-photo">
        <img src="/agro/alianza-andina.jpg" alt="Agricultura peruana" />
        <div>
          <span>AGROCONECTA / PERÚ</span>
          <h1>El campo, más cerca.</h1>
          <p>Compra y vende de forma directa.</p>
        </div>
      </div>
    
      <section className="access-form">
      
        <span className="editorial-kicker">ACCESO A LA PLATAFORMA</span>
        <h2>Bienvenido.</h2>
        <p>Selecciona tu tipo de cuenta e inicia sesión.</p>
      
        <div className="role-options">
          {roles.map(([r, Icon, desc]) => <button 
            type="button" 
            key={r} 
            disabled={busy} 
            aria-pressed={role === r} 
            className={role === r ? 'selected' : ''} 
            onClick={() => selectRole(r)}>
            <Icon size={22} />
            <span>
              <strong>
                {roleLabel[r]}
              </strong>
              <small>
                {desc}
              </small>
            </span>
          </button>)}
        </div>
      
        {localDemo && !role && <p className="agro-demo-hint">Demostración local: selecciona un rol para completar sus credenciales.</p>}
      
        {demo && <div className="agro-demo-box">
          <div className="agro-demo-heading">
            <strong>Cuenta de demostración</strong>
            <span>Solo local</span>
          </div>
        
          <div className="agro-demo-line">
            <div>
              <small>Usuario</small>
              <code>
                {demo[0]}
              </code>
            </div>
            <button type="button" onClick={() => copy(demo[0], 'Usuario')}>Copiar</button>
          </div>
        
          <div className="agro-demo-line">
            <div>
              <small>Contraseña</small>
              <code>
                {demo[1]}
              </code>
            </div>
            <button type="button" onClick={() => copy(demo[1], 'Contraseña')}>Copiar</button>
          </div>
        
          <button 
            type="button" 
            className="agro-demo-fill" 
            disabled={busy} 
            onClick={() => selectRole(role)}>Rellenar campos</button>
          <span className="agro-demo-status" role="status">
            {copyStatus}
          </span>
      
        </div>}
      
        <form onSubmit={submit}>
          <label htmlFor="user-name">Usuario</label>
          <input 
            id="user-name" 
            autoComplete="username" 
            required 
            value={username} 
            onChange={e => setUsername(e.target.value)} />
          <label htmlFor="user-password">Contraseña</label>
          <input 
            id="user-password" 
            type="password" 
            autoComplete="current-password" 
            required 
            value={password} 
            onChange={e => setPassword(e.target.value)} />
          {error && <p className="notice" role="alert">
            {error}
          </p>}
          <button className="brand-button access-submit" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'} <ArrowRight size={17} /></button>
        </form>
      
        <p className="access-register">¿No tienes cuenta? <Link to="/register">Regístrate</Link></p>
        <small>El acceso de administrador está reservado a cuentas autorizadas.</small>
    
      </section>
  
    </main>;
}
