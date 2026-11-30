import { LoadingState, EmptyState } from '../components/RequestFeedback';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Verification, Audit } from '../components/AdminExtras';
import { Report, Notifications } from '../components/ProWorkspace';
import { LayoutDashboard, Users, Tractor, Utensils, Package, ShoppingBag, Star, Shield, KeyRound, Search, Plus, RefreshCw, Pencil, Trash2, X, Eye, Check, Menu } from 'lucide-react';
import api, { errorText, loadIndependent } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ProductImage from '../components/ProductImage';
import './administrador.css';
import { fechaLocal } from '../components/Logistica';
const tabs = [['resumen', 'Resumen', LayoutDashboard], ['usuarios', 'Usuarios', Users], ['verificaciones', 'Verificaciones', Shield], ['productos', 'Productos', Package], ['pedidos', 'Pedidos', ShoppingBag], ['resenas', 'Reseñas', Star], ['reportes', 'Reportes', LayoutDashboard], ['auditoria', 'Auditoría', Shield], ['notificaciones', 'Notificaciones', Star], ['accesos', 'Accesos internos', KeyRound], ['grupos', 'Grupos y permisos', Shield], ['tokens', 'Sesiones', KeyRound]];
const endpoint = t => t === 'usuarios' ? 'comerciales' : t === 'accesos' ? 'usuarios' : t;
const url = t => `control-admin/${endpoint(t)}/`;
const fmt = v => `S/ ${Number(v || 0).toFixed(2)}`;
const date = v => v ? new Date(v).toLocaleString('es-PE') : '—';
const yes = v => v ? 'Sí' : 'No';
const profileTab = t => t === 'usuarios';
const base = {
  comerciales: {
    rol: '',
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    activo: true,
    nombre_comercial: '',
    direccion: '',
    telefono: '',
    verificado: false
  },
  usuarios: {
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    is_active: true,
    is_staff: false,
    is_superuser: false,
    groups: [],
    user_permissions: []
  },
  productos: {
    productor: '',
    nombre: '',
    descripcion: '',
    precio: '',
    imagen: '',
    stock: 0,
    disponible: true,
    unidad: 'unidad',
    categoria: '',
    minimo: 1,
    stock_alerta: 5
  },
  pedidos: {
    restaurante: '',
    estado: 'pendiente',
    entrega_estimada: '',
    items: [{
      producto: '',
      cantidad: 1
    }]
  },
  resenas: {
    pedido: '',
    calificacion: 5,
    comentario: ''
  },
  grupos: {
    name: '',
    permissions: []
  },
  perfiles: {
    usuario: '',
    nombre_comercial: '',
    direccion: '',
    telefono: '',
    verificado: false
  }
};
function Field({
  label,
  type = 'text',
  value,
  onChange,
  options,
  required = false,
  disabled = false
}) {
  return <label className="ac-field">
      <span>
        {label}
      </span>
      {type === 'checkbox' ? <input 
        type="checkbox" 
        checked={!!value} 
        onChange={e => onChange(e.target.checked)} 
        disabled={disabled} /> : type === 'select' ? <select 
        value={value ?? ''} 
        onChange={e => onChange(e.target.value)} 
        required={required} 
        disabled={disabled}>
        <option value="">Seleccionar…</option>
        {options?.map(([id, n]) => <option key={id} value={id}>
          {n}
        </option>)}
      </select> : type === 'multi' ? <select 
        multiple 
        title="Ctrl + clic para seleccionar varios permisos" 
        value={(value || []).map(String)} 
        onChange={e => onChange(Array.from(e.target.selectedOptions, o => Number(o.value)))} 
        size={5} 
        disabled={disabled}>
        {options?.map(([id, n]) => <option key={id} value={id}>
          {n}
        </option>)}
      </select> : type === 'textarea' ? <textarea 
        value={value ?? ''} 
        onChange={e => onChange(e.target.value)} 
        disabled={disabled} /> : <input 
        type={type} 
        value={value ?? ''} 
        onChange={e => onChange(e.target.value)} 
        required={required} 
        disabled={disabled} 
        min={type === 'number' ? 0 : undefined} 
        step={type === 'number' ? 'any' : undefined} />}
    </label>;
}
function Pill({
  value
}) {
  return <span className={'ac-pill ' + (['entregado', 'confirmado', 'Verificado', 'Activo', 'Disponible'].includes(value) ? 'good' : ['cancelado', 'Inactivo', 'No disponible'].includes(value) ? 'muted' : 'waiting')}>
      {value}
    </span>;
}
export default function AdministradorDashboard() {
  const {
    user,
    logout
  } = useAuth();
  const navigate = useNavigate();
  const {
    section
  } = useParams();
  const tab = tabs.some(t => t[0] === section) ? section : 'resumen';
  const setTab = t => navigate('/administrador/' + t);
  const [data, setData] = useState({}),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [q, setQ] = useState(''),
    [filter, setFilter] = useState('todos'),
    [dialog, setDialog] = useState(null),
    [form, setForm] = useState({}),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [kind, setKind] = useState('todos'),
    [reviewRestaurant, setReviewRestaurant] = useState('todos'),
    [reviewFarmer, setReviewFarmer] = useState('todos'),
    [orderJump, setOrderJump] = useState('todos');
  async function load() {
    setLoading(true);
    setError('');
    try {
      const keys = ['comerciales', 'accesos', 'productos', 'pedidos', 'resenas', 'grupos', 'permisos', 'tokens'];
      await loadIndependent(keys.map(k => [url(k), d => setData(prev => ({
        ...prev,
        [k]: d.results || d
      })), k]), setError);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    setQ('');
    setFilter(tab === 'pedidos' ? orderJump : 'todos');
    setMenu(false);
    setReviewRestaurant('todos');
    setReviewFarmer('todos');
  }, [tab]);
  const profiles = data.comerciales || [],
    farmers = profiles.filter(x => x.rol === 'productor'),
    restaurants = profiles.filter(x => x.rol === 'restaurante'),
    products = data.productos || [],
    orders = data.pedidos || [];
  const rows = tab === 'usuarios' ? profiles.filter(x => kind === 'todos' || x.rol === kind) : tab === 'accesos' ? (data.accesos || []).filter(x => x.is_staff || x.is_superuser || !x.rol) : data[tab] || [];
  const linksFor = r => {
    const matching = orders.filter(o => r.rol === 'productor' ? o.productor === r.id : o.restaurante === r.id);
    const other = r.rol === 'productor' ? 'restaurante' : 'productor';
    return [...new Set(matching.map(o => o[other]))].map(id => {
      const records = matching.filter(o => o[other] === id);
      return {
        id,
        nombre: records[0][other + '_nombre'],
        count: records.length,
        entregados: records.filter(o => o.estado === 'entregado').length,
        total: records.filter(o => o.estado === 'entregado').reduce((a, o) => a + Number(o.total), 0)
      };
    }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  };
  const visible = useMemo(() => rows.filter(r => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()) && (filter === 'todos' || (tab === 'pedidos' ? r.estado === filter : tab === 'productos' ? r.disponible === (filter === 'si') : profileTab(tab) ? filter === 'incompleto' ? r.rol === 'productor' && !r.formulario_completo : filter === 'revision' ? r.rol === 'productor' && r.formulario_completo && !r.verificado : filter === 'verificado' ? r.rol === 'productor' && r.formulario_completo && r.verificado : r.activo === (filter === 'si') : tab === 'accesos' ? r.is_active === (filter === 'si') : true)) && (!['resenas', 'pedidos'].includes(tab) || (reviewRestaurant === 'todos' || String(r.restaurante_id ?? r.restaurante) === reviewRestaurant) && (reviewFarmer === 'todos' || String(r.productor_id ?? r.productor) === reviewFarmer))), [rows, q, filter, tab, reviewRestaurant, reviewFarmer]);
  const pick = (items, label) => items.map(x => [x.id, label(x)]);
  const permissions = pick(data.permisos || [], x => x.label),
    groups = pick(data.grupos || [], x => x.name);
  function open(mode, row) {
    setError('');
    setNotice('');
    setDialog({
      mode,
      row
    });
    const defaults = structuredClone(base[endpoint(tab)] || {});
    if (tab === 'usuarios' && !row && kind !== 'todos') defaults.rol = kind;
    if (tab === 'accesos' && !row) defaults.is_staff = true;
    if (row) {
      for (const k of Object.keys(defaults)) if (k in row) defaults[k] = row[k];
      if (tab === 'usuarios' && row.rol === 'productor' && !row.formulario_completo) defaults.verificado = false;
      if (tab === 'pedidos') {
        defaults.items = row.detalles.map(d => ({
          producto: d.producto,
          cantidad: d.cantidad
        }));
        defaults.entrega_estimada = row.entrega_estimada ? new Date(row.entrega_estimada).toLocaleString('sv-SE', {
          timeZone: 'America/Lima'
        }).replace(' ', 'T').slice(0, 16) : '';
      }
    }
    setForm(defaults);
  }
  const change = (k, v) => setForm(s => ({
    ...s,
    [k]: v
  }));
  const field = (k, label, opts = {}) => <Field 
      key={k} 
      label={label} 
      value={form[k]} 
      onChange={v => change(k, v)} 
      {...opts} />;
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const editing = dialog.mode === 'edit';
      const payload = {
        ...form
      };
      if (tab === 'pedidos') {
        if (payload.entrega_estimada) payload.entrega_estimada = payload.entrega_estimada + '-05:00';else delete payload.entrega_estimada;
        if (editing && dialog.row.estado !== 'pendiente') delete payload.entrega_estimada;
      }
      if (tab === 'usuarios') delete payload.verificado;
      if (['usuarios', 'accesos'].includes(tab) && !payload.password) delete payload.password;
      if (tab === 'accesos' && !editing) {
        payload.is_staff = true;
      }
      if (tab === 'pedidos' && editing) {
        if (dialog.row.estado !== 'pendiente' || payload.estado !== 'pendiente') {
          delete payload.items;
          delete payload.restaurante;
        } else if (JSON.stringify(payload.items.map(x => ({
          producto: Number(x.producto),
          cantidad: Number(x.cantidad)
        }))) === JSON.stringify(dialog.row.detalles.map(x => ({
          producto: x.producto,
          cantidad: x.cantidad
        })))) delete payload.items;
      }
      if (editing) await api.patch(`${url(tab)}${dialog.row.id}/`, payload);else await api.post(url(tab), payload);
      setDialog(null);
      setNotice('Cambios guardados correctamente.');
      if (tab === 'accesos' && editing && dialog.row.id === user?.id && payload.password) {
        logout();
        return;
      }
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError('');
    try {
      if (tab === 'tokens') await api.post(`${url(tab)}${dialog.row.id}/revocar/`);else await api.delete(`${url(tab)}${dialog.row.id}/`);
      setDialog(null);
      setNotice(tab === 'tokens' ? 'Sesión revocada.' : 'Registro eliminado.');
      await load();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const cols = profileTab(tab) ? ['Nombre comercial', 'Tipo', 'Usuario / contacto', 'Vínculos comerciales', 'Distrito', 'Verificación', 'Estado'] : {
    productos: ['Producto', 'Agricultor', 'Precio', 'Stock', 'Disponibilidad'],
    pedidos: ['Pedido', 'Restaurante', 'Agricultor', 'Distrito / entrega', 'Total', 'Estado'],
    resenas: ['Pedido', 'Restaurante (autor)', 'Agricultor (destinatario)', 'Calificación', 'Comentario', 'Fecha'],
    accesos: ['Usuario', 'Nombre', 'Correo', 'Rol / acceso', 'Estado'],
    grupos: ['Nombre', 'Permisos'],
    tokens: ['Usuario', 'Creado']
  }[tab] || [];
  function cells(r) {
    if (profileTab(tab)) return [<strong>
      {r.nombre_comercial}
    </strong>, r.rol === 'productor' ? 'Agricultor' : 'Restaurante', <>
      {r.username}
      <small>
        {r.email || r.telefono}
      </small>
    </>, <span>{linksFor(r).length} {r.rol === 'productor' ? 'restaurantes' : 'agricultores'}</span>, r.distrito || 'Sin distrito', r.rol === 'productor' ? <span className={'lg-status ' + (r.formulario_completo && r.verificado ? 'ok' : '')}>
      {!r.formulario_completo ? 'Formulario incompleto' : r.verificado ? 'Verificado' : 'Pendiente de revisión'}
    </span> : <Pill value={r.distrito ? 'Activo' : 'Pendiente'} />, <Pill value={r.activo ? 'Activo' : 'Inactivo'} />];
    switch (tab) {
      case 'productos':
        return [<div className="ac-product">
      <ProductImage producto={r} className="ac-thumb" />
      <strong>
        {r.nombre}
      </strong>
    </div>, r.productor_nombre, fmt(r.precio), r.stock, <Pill value={r.disponible ? 'Disponible' : 'No disponible'} />];
      case 'pedidos':
        return [<strong>#{r.id}<small>
        {date(r.fecha)}
      </small></strong>, r.restaurante_nombre, r.productor_nombre, <>
      {r.distrito_entrega || '—'}
      <small>
        {fechaLocal(r.entrega_estimada)}
      </small>
    </>, fmt(r.total), <Pill value={r.estado} />];
      case 'resenas':
        return [`#${r.pedido}`, r.restaurante_nombre, r.productor_nombre, <span className="ac-stars">★ {r.calificacion}/5</span>, r.comentario || '—', date(r.fecha)];
      case 'accesos':
        return [<strong>
      {r.username}
    </strong>, `${r.first_name || ''} ${r.last_name || ''}`, r.email || '—', r.is_superuser ? 'Administrador completo' : r.is_staff ? 'Personal' : r.rol === 'productor' ? 'Agricultor' : r.rol === 'restaurante' ? 'Restaurante' : 'Sin perfil', <Pill value={r.is_active ? 'Activo' : 'Inactivo'} />];
      case 'grupos':
        return [r.name, r.permissions.length];
      case 'tokens':
        return [r.username, date(r.created)];
      default:
        return [];
    }
  }
  const metrics = [['Agricultores', farmers.length, 'usuarios', Tractor, 'productor'], ['Restaurantes', restaurants.length, 'usuarios', Utensils, 'restaurante'], ['Productos', products.length, 'productos', Package], ['Pedidos', orders.length, 'pedidos', ShoppingBag], ['Usuarios comerciales', profiles.length, 'usuarios', Users, 'todos'], ['Reseñas', (data.resenas || []).length, 'resenas', Star]];
  return <main className="ac-admin">
      <aside className={'ac-sidebar ' + (menu ? 'open' : '')}>
        <div className="ac-brand">
          <span>agro<strong>conecta</strong></span>
          <small>ADMINISTRADOR</small>
        </div>
        <div className="ac-nav-label">ESPACIO DE GESTIÓN</div>
        {tabs.map(([k, label, Icon]) => <button 
          key={k} 
          className={tab === k ? 'active' : ''} 
          onClick={() => {
        if (k === 'usuarios') setKind('todos');
        if (k === 'pedidos') {
          setOrderJump('todos');
          setFilter('todos');
        }
        setTab(k);
      }}>
          <Icon size={19} />
          {label}
        </button>)}
        <div className="ac-sidebar-end">
          <Shield size={19} />
          <div>
            <strong>
              {user?.username}
            </strong>
            <small>Sesión administrativa</small>
          </div>
        </div>
      </aside>
      <div className="ac-content">
        <header className="ac-top">
          <button 
            className="ac-mobile" 
            onClick={() => setMenu(!menu)} 
            aria-label="Menú">
            <Menu />
          </button>
          <div>
            <span>ADMINISTRACIÓN / {tabs.find(t => t[0] === tab)?.[1].toUpperCase()}</span>
            <h1>
              {tabs.find(t => t[0] === tab)?.[1]}
            </h1>
            <p>
              {tab === 'resumen' ? 'Control operativo de AgroConecta.' : 'Gestiona los registros de la plataforma desde un solo lugar.'}
            </p>
          </div>
          <button 
            className="ac-btn" 
            onClick={load} 
            disabled={loading}><RefreshCw size={16} /> Actualizar</button>
        </header>
 
        {!dialog && error && <div className="ac-alert" role="alert">
          {error}
        </div>}
        {notice && <div className="ac-success" role="status">
          <Check size={18} />
          {notice}
        </div>}
        {loading && <LoadingState />}
 
        {tab === 'verificaciones' ? <Verification /> : tab === 'reportes' ? <Report role="administrador" /> : tab === 'auditoria' ? <Audit /> : tab === 'notificaciones' ? <Notifications /> : tab === 'resumen' ? <>
          <div className="ac-metrics">
            {metrics.map(([label, n, k, Icon, group]) => <button key={label} onClick={() => {
            if (group) setKind(group);
            if (k === 'pedidos') {
              setOrderJump('todos');
              setFilter('todos');
            }
            setTab(k);
          }}>
              <Icon size={22} />
              <span>
                {label}
              </span>
              <strong>
                {loading || !data.comerciales ? '—' : n}
              </strong>
              <small>Ver registros →</small>
            </button>)}
          </div>
          <div className="ac-summary-grid">
            <section className="ac-panel">
              <h2>Pedidos por estado</h2>
              {['pendiente', 'confirmado', 'preparando', 'en_camino', 'entregado', 'cancelado'].map(s => {
              const n = orders.filter(x => x.estado === s).length;
              return <div 
                className="ac-bar-row" 
                key={s} 
                role="button" 
                tabIndex={0} 
                onClick={() => {
                setOrderJump(s);
                setTab('pedidos');
                setFilter(s);
              }} 
                onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setOrderJump(s);
                  setTab('pedidos');
                  setFilter(s);
                }
              }}>
                <span>
                  {s}
                </span>
                <div>
                  <i style={{
                    width: `${orders.length ? n / orders.length * 100 : 0}%`
                  }} />
                </div>
                <strong>
                  {n}
                </strong>
              </div>;
            })}
            </section>
            <section className="ac-panel">
              <h2>Seguimiento</h2>
              <p><strong>
                  {farmers.filter(x => !x.verificado).length}
                </strong> agricultores pendientes de verificar.</p>
              <p><strong>
                  {products.filter(x => x.stock === 0).length}
                </strong> productos sin stock.</p>
              <p><strong>
                  {fmt(orders.filter(x => x.estado === 'entregado').reduce((a, x) => a + Number(x.total), 0))}
                </strong> en pedidos entregados.</p>
              <button className="ac-btn" onClick={() => {
              setKind('productor');
              setTab('usuarios');
            }}>Revisar agricultores</button>
            </section>
          </div>
          <section className="ac-panel">
            <h2>Últimos pedidos</h2>
            {orders.slice(0, 6).map(o => <div className="ac-recent" key={o.id}>
              <strong>#{o.id} · {o.restaurante_nombre}</strong>
              <Pill value={o.estado} />
              <span>
                {fmt(o.total)}
              </span>
            </div>)}
            {!orders.length && <p>No hay pedidos registrados.</p>}
          </section>
        </> : <section className="ac-panel">
          {tab === 'usuarios' && <div className="ac-user-tabs">
            {[['todos', 'Todos los usuarios', profiles.length], ['productor', 'Agricultores', farmers.length], ['restaurante', 'Restaurantes', restaurants.length]].map(([k, label, n]) => <button 
              key={k} 
              className={kind === k ? 'active' : ''} 
              onClick={() => {
            setKind(k);
            setQ('');
            setFilter('todos');
          }}>
              {label}
              <span>
                {n}
              </span>
            </button>)}
          </div>}
          <div className="ac-toolbar">
            <label className="ac-search">
              <Search size={18} />
              <input 
                value={q} 
                onChange={e => setQ(e.target.value)} 
                placeholder="Buscar registros…" />
            </label>
            {['pedidos', 'productos', 'usuarios', 'accesos'].includes(tab) && <select value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="todos">Todos los estados</option>
              {tab === 'pedidos' ? ['pendiente', 'confirmado', 'preparando', 'en_camino', 'entregado', 'cancelado'].map(s => <option key={s}>
                {s}
              </option>) : <>
                <option value="si">
                  {tab === 'productos' ? 'Disponible' : 'Activo'}
                </option>
                <option value="no">
                  {tab === 'productos' ? 'No disponible' : 'Inactivo'}
                </option>
                {tab === 'usuarios' && <>
                  <option value="incompleto">Formulario incompleto</option>
                  <option value="revision">Pendiente de revisión</option>
                  <option value="verificado">Verificado</option>
                </>}
              </>}
            </select>}
            {['resenas', 'pedidos'].includes(tab) && <>
              <select 
                aria-label="Filtrar restaurante" 
                value={reviewRestaurant} 
                onChange={e => setReviewRestaurant(e.target.value)}>
                <option value="todos">Todos los restaurantes</option>
                {restaurants.map(r => <option key={r.id} value={r.id}>
                  {r.nombre_comercial}
                </option>)}
              </select>
              <select 
                aria-label="Filtrar agricultor" 
                value={reviewFarmer} 
                onChange={e => setReviewFarmer(e.target.value)}>
                <option value="todos">Todos los agricultores</option>
                {farmers.map(r => <option key={r.id} value={r.id}>
                  {r.nombre_comercial}
                </option>)}
              </select>
            </>}
            {tab !== 'tokens' && <button className="ac-btn ac-primary" onClick={() => open('new')}><Plus size={18} /> {tab === 'usuarios' ? kind === 'productor' ? 'Nuevo agricultor' : kind === 'restaurante' ? 'Nuevo restaurante' : 'Nuevo usuario' : tab === 'accesos' ? 'Nuevo acceso' : 'Nuevo'}</button>}
          </div>
          {profileTab(tab) && <p className="ac-hint">Crea y administra cuentas comerciales en un solo formulario. Los vínculos se calculan a partir de los pedidos registrados, incluidos los cancelados.</p>}
          <div className="ac-table-wrap">
            <table>
              <thead>
                <tr>
                  {cols.map(c => <th key={c}>
                    {c}
                  </th>)}
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(r => <tr key={r.id} className={tab === 'usuarios' && r.rol === 'productor' && !r.formulario_completo ? 'ac-unverified' : ''}>
                  {cells(r).map((c, i) => <td key={i}>
                    {c}
                  </td>)}
                  <td>
                    <div className="ac-row-actions">
                      <button 
                        title="Ver detalle" 
                        aria-label="Ver detalle" 
                        onClick={() => open('view', r)}>
                        <Eye size={17} />
                      </button>
                      {tab !== 'tokens' && <button 
                        title="Editar" 
                        aria-label="Editar" 
                        onClick={() => open('edit', r)}>
                        <Pencil size={17} />
                      </button>}
                      <button 
                        title={tab === 'tokens' ? 'Revocar sesión' : 'Eliminar'} 
                        aria-label={tab === 'tokens' ? 'Revocar sesión' : 'Eliminar'} 
                        className="ac-delete" 
                        onClick={() => open('delete', r)}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
          {!visible.length && !loading && !error && <EmptyState title="No se encontraron registros" description="Prueba otros filtros o crea un registro cuando corresponda." />}
          <div className="ac-count">{visible.length} registros</div>
        </section>}
 
      </div>
      {dialog && <div className="ac-overlay" role="presentation">
        <section 
          className="ac-dialog" 
          role="dialog" 
          aria-modal="true" 
          aria-label="Gestionar registro">
          <div className="ac-dialog-head">
            <div>
              <span>
                {tabs.find(t => t[0] === tab)?.[1]}
              </span>
              <h2>
                {dialog.mode === 'new' ? 'Nuevo registro' : dialog.mode === 'edit' ? 'Editar registro' : dialog.mode === 'delete' ? 'Confirmar acción' : 'Detalle del registro'}
              </h2>
            </div>
            <button 
              onClick={() => {
            setDialog(null);
            setError('');
          }} 
              disabled={busy} 
              aria-label="Cerrar">
              <X />
            </button>
          </div>
          {error && <div className="ac-alert" role="alert">
            {error}
          </div>}
          {dialog.mode === 'delete' ? <>
            <p>¿Confirmas {tab === 'tokens' ? 'revocar esta sesión' : 'eliminar este registro'}? Esta acción puede ser irreversible.</p>
            <div className="ac-dialog-actions">
              <button className="ac-btn" onClick={() => setDialog(null)}>Cancelar</button>
              <button 
                className="ac-btn ac-danger" 
                disabled={busy} 
                onClick={remove}>
                {busy ? 'Procesando…' : 'Confirmar'}
              </button>
            </div>
          </> : dialog.mode === 'view' ? <>
            <dl className="ac-details">
              {cols.map((c, i) => <div key={c}>
                <dt>
                  {c}
                </dt>
                <dd>
                  {cells(dialog.row)[i]}
                </dd>
              </div>)}
            </dl>
            {tab === 'pedidos' && <div className="ac-order-lines">
              {dialog.row.detalles.map(d => <div className="ac-product" key={d.id}>
                <ProductImage producto={d} className="ac-thumb" />
                <div>
                  <strong>
                    {d.nombre}
                  </strong>
                  <small>{d.cantidad} × {fmt(d.precio_unitario)}</small>
                </div>
              </div>)}
            </div>}
            {profileTab(tab) && <>
              <p>{dialog.row.direccion} · {dialog.row.telefono}</p>
              {dialog.row.rol === 'productor' && <div className="lg-turn">
                <strong>Formulario logístico</strong>
                <p>
                  {dialog.row.formulario_completo ? `Plazo: ${dialog.row.plazo_dias} días + ${dialog.row.plazo_extra} para otros distritos. Horario: ${dialog.row.hora_inicio} – ${dialog.row.hora_fin}.` : 'Formulario incompleto: no aparece en ventas.'}
                </p>
                <p>Días: {(dialog.row.dias_entrega || []).map(d => ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][d]).join(', ')}</p>
                <p>Cobertura: {(dialog.row.distritos_entrega || []).join(', ')}</p>
              </div>}
              <section className="ac-related">
                <h3>
                  {dialog.row.rol === 'productor' ? 'Restaurantes vinculados' : 'Agricultores vinculados'}
                </h3>
                <p>Relaciones según los pedidos registrados.</p>
                {linksFor(dialog.row).length ? <div className="ac-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Negocio</th>
                        <th>Pedidos</th>
                        <th>Entregados</th>
                        <th>Total entregado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {linksFor(dialog.row).map(r => <tr key={r.id}>
                        <td>
                          {profiles.some(p => p.id === r.id) ? <button className="ac-link" onClick={() => open('view', profiles.find(p => p.id === r.id))}>
                            {r.nombre}
                          </button> : <strong>
                            {r.nombre}
                          </strong>}
                        </td>
                        <td>
                          {r.count}
                        </td>
                        <td>
                          {r.entregados}
                        </td>
                        <td>
                          {fmt(r.total)}
                        </td>
                      </tr>)}
                    </tbody>
                  </table>
                </div> : <p>Aún no hay pedidos con otros negocios.</p>}
              </section>
            </>}
            {tab === 'grupos' && <p>
              {permissions.filter(([id]) => dialog.row.permissions.includes(id)).map(([, n]) => n).join(' · ')}
            </p>}
            <div className="ac-dialog-actions">
              <button className="ac-btn" onClick={() => setDialog(null)}>Cerrar</button>
              {tab === 'resenas' && <>
                <select 
                  aria-label="Filtrar restaurante" 
                  value={reviewRestaurant} 
                  onChange={e => setReviewRestaurant(e.target.value)}>
                  <option value="todos">Todos los restaurantes</option>
                  {restaurants.map(r => <option key={r.id} value={r.id}>
                    {r.nombre_comercial}
                  </option>)}
                </select>
                <select 
                  aria-label="Filtrar agricultor" 
                  value={reviewFarmer} 
                  onChange={e => setReviewFarmer(e.target.value)}>
                  <option value="todos">Todos los agricultores</option>
                  {farmers.map(r => <option key={r.id} value={r.id}>
                    {r.nombre_comercial}
                  </option>)}
                </select>
              </>}
              {tab !== 'tokens' && <button className="ac-btn ac-primary" onClick={() => open('edit', dialog.row)}>Editar</button>}
            </div>
          </> : <form onSubmit={save}>
            <div className="ac-form">
 
              {profileTab(tab) && <>
                {field('rol', 'Tipo de usuario', {
                type: 'select',
                options: [['productor', 'AGRICULTOR'], ['restaurante', 'RESTAURANTE']],
                required: true,
                disabled: dialog.mode === 'edit'
              })}
                {field('username', 'Usuario', {
                required: true
              })}
                {field('email', 'Correo', {
                type: 'email'
              })}
                {field('first_name', 'Nombre')}
                {field('last_name', 'Apellido')}
                {field('password', dialog.mode === 'edit' ? 'Nueva contraseña (opcional)' : 'Contraseña', {
                type: 'password',
                required: dialog.mode === 'new'
              })}
                {field('nombre_comercial', 'Nombre comercial', {
                required: true
              })}
                {field('direccion', 'Dirección', {
                required: true
              })}
                {field('telefono', 'Teléfono', {
                required: true
              })}
                {form.rol === 'productor' && <>
                  {dialog.row?.formulario_completo ? <p>Formulario completo · {dialog.row.distrito} · plazo {dialog.row.plazo_dias} día(s)</p> : <p className="lg-warning">El agricultor debe llenar su formulario antes de verificarlo.</p>}
                  <p>Usa el módulo Verificaciones para aprobar u observar el formulario.</p>
                </>}
                {field('activo', 'Cuenta activa', {
                type: 'checkbox'
              })}
              </>}
 
              {tab === 'accesos' && <>
                {field('username', 'Usuario', {
                required: true
              })}
                {field('email', 'Correo', {
                type: 'email'
              })}
                {field('first_name', 'Nombre')}
                {field('last_name', 'Apellido')}
                {field('password', dialog.mode === 'edit' ? 'Nueva contraseña (opcional)' : 'Contraseña', {
                type: 'password',
                required: dialog.mode === 'new'
              })}
                {field('is_active', 'Cuenta activa', {
                type: 'checkbox'
              })}
                {field('is_staff', 'Acceso administrativo', {
                type: 'checkbox',
                disabled: dialog.mode === 'new'
              })}
                {field('is_superuser', 'Superusuario (control total)', {
                type: 'checkbox'
              })}
                {field('groups', 'Grupos', {
                type: 'multi',
                options: groups
              })}
                {field('user_permissions', 'Permisos individuales', {
                type: 'multi',
                options: permissions
              })}
              </>}
 
              {tab === 'productos' && <>
                {field('productor', 'Agricultor', {
                type: 'select',
                options: pick(farmers, x => x.nombre_comercial),
                required: true
              })}
                {field('nombre', 'Nombre', {
                required: true
              })}
                {field('descripcion', 'Descripción', {
                type: 'textarea',
                required: true
              })}
                {field('precio', 'Precio (S/)', {
                type: 'number',
                required: true
              })}
                {field('stock', 'Stock', {
                type: 'number',
                required: true
              })}
                {field('imagen', 'URL de imagen', {
                type: 'url'
              })}
                {field('unidad', 'Unidad', {
                type: 'select',
                options: ['unidad', 'kg', 'saco', 'atado', 'caja'].map(x => [x, x])
              })}
                {field('categoria', 'Categoría')}
                {field('minimo', 'Pedido mínimo', {
                type: 'number',
                required: true
              })}
                {field('stock_alerta', 'Alerta de stock', {
                type: 'number',
                required: true
              })}
                {field('disponible', 'Disponible', {
                type: 'checkbox'
              })}
              </>}
 
              {tab === 'pedidos' && <>
                {field('restaurante', 'Restaurante', {
                type: 'select',
                options: pick(restaurants, x => x.nombre_comercial),
                required: true,
                disabled: !!dialog.row && dialog.row.estado !== 'pendiente'
              })}
                {field('entrega_estimada', 'Entrega estimada (hora de Perú)', {
                type: 'datetime-local',
                required: !dialog.row,
                disabled: !!dialog.row && dialog.row.estado !== 'pendiente'
              })}
                {field('estado', 'Estado', {
                type: 'select',
                options: (dialog.row ? {
                  pendiente: ['pendiente', 'confirmado', 'cancelado'],
                  confirmado: ['confirmado', 'preparando', 'cancelado'],
                  preparando: ['preparando', 'en_camino', 'cancelado'],
                  en_camino: ['en_camino', 'entregado'],
                  entregado: ['entregado'],
                  cancelado: ['cancelado']
                }[dialog.row.estado] : ['pendiente']).map(x => [x, x]),
                required: true
              })}
                <div className="ac-lines">
                  <strong>Productos del pedido</strong>
                  {form.items?.map((item, i) => <div className="ac-line" key={i}>
                    <Field 
                      label="Producto" 
                      type="select" 
                      options={pick(products, x => `${x.nombre} · ${x.productor_nombre}`)} 
                      value={item.producto} 
                      required 
                      disabled={form.estado !== 'pendiente'} 
                      onChange={v => change('items', form.items.map((x, j) => i === j ? {
                    ...x,
                    producto: v
                  } : x))} />
                    <Field 
                      label="Cantidad" 
                      type="number" 
                      value={item.cantidad} 
                      required 
                      disabled={form.estado !== 'pendiente'} 
                      onChange={v => change('items', form.items.map((x, j) => i === j ? {
                    ...x,
                    cantidad: v
                  } : x))} />
                    <button 
                      type="button" 
                      disabled={form.estado !== 'pendiente' || form.items.length === 1} 
                      onClick={() => change('items', form.items.filter((_, j) => j !== i))}>
                      <Trash2 size={18} />
                    </button>
                  </div>)}
                  <button 
                    type="button" 
                    className="ac-btn" 
                    disabled={form.estado !== 'pendiente'} 
                    onClick={() => change('items', [...form.items, {
                  producto: '',
                  cantidad: 1
                }])}>Añadir producto</button>
                </div>
              </>}
 
              {tab === 'resenas' && <>
                {field('pedido', 'Pedido entregado', {
                type: 'select',
                options: pick(orders.filter(o => o.estado === 'entregado' && (!(data.resenas || []).some(r => r.pedido === o.id) || dialog.row?.pedido === o.id)), o => `#${o.id} · ${o.restaurante_nombre} → ${o.productor_nombre}`),
                required: true
              })}
                {field('calificacion', 'Calificación', {
                type: 'select',
                options: [1, 2, 3, 4, 5].map(x => [x, `${x}/5`]),
                required: true
              })}
                {field('comentario', 'Comentario', {
                type: 'textarea'
              })}
              </>}
 
              {tab === 'grupos' && <>
                {field('name', 'Nombre del grupo', {
                required: true
              })}
                {field('permissions', 'Permisos del grupo', {
                type: 'multi',
                options: permissions
              })}
              </>}
 
            </div>
            <div className="ac-dialog-actions">
              <button 
                type="button" 
                className="ac-btn" 
                onClick={() => setDialog(null)} 
                disabled={busy}>Cancelar</button>
              <button 
                className="ac-btn ac-primary" 
                type="submit" 
                disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>}
        </section>
      </div>}
    </main>;
}
