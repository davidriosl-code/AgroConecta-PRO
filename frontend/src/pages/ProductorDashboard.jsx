import { LoadingState, EmptyState, ErrorState } from '../components/RequestFeedback';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { errorText, loadIndependent } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Pedidos from '../components/Pedidos';
import Logistica, { Cola } from '../components/Logistica';
import ProductImage from '../components/ProductImage';
import { Workspace, Heading, Modal, Metrics, Calendar, Notifications, Report, Quotes, Relations, money, active } from '../components/ProWorkspace';
const tabs = [['resumen', 'Resumen'], ['productos', 'Mis productos'], ['pedidos', 'Pedidos'], ['agenda', 'Agenda'], ['clientes', 'Mis clientes'], ['ventas', 'Mis ventas'], ['resenas', 'Reseñas'], ['cotizaciones', 'Cotizaciones'], ['notificaciones', 'Notificaciones'], ['perfil', 'Mi perfil']];
const empty = {
  nombre: '',
  descripcion: '',
  precio: '',
  imagen: '',
  stock: 0,
  disponible: true,
  unidad: 'unidad',
  categoria: '',
  minimo: 1,
  stock_alerta: 5,
  cosecha: '',
  temporada: '',
  lote: '',
  origen: ''
};
export default function ProductorDashboard() {
  const {
    user
  } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [productos, setProductos] = useState([]),
    [pedidos, setPedidos] = useState([]),
    [log, setLog] = useState(null),
    [cfg, setCfg] = useState(null),
    [form, setForm] = useState(null),
    [foto, setFoto] = useState(null),
    [preview, setPreview] = useState(''),
    [msg, setMsg] = useState(''),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState('');
  const verified = !!(log?.verificado && log?.formulario_completo);
  const [initialLoading, setInitialLoading] = useState(true),
    [loadError, setLoadError] = useState('');
  async function load() {
    setLoadError('');
    try {
      await loadIndependent([['mis-productos/', d => setProductos(d.results || d), 'Productos'], ['pedidos/', d => setPedidos(d.results || d), 'Pedidos'], ['logistica/mia/', d => setLog(d.perfil), 'Perfil logístico'], ['gestion/config/', setCfg, 'Configuración']], setLoadError);
    } finally {
      setInitialLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (!foto) {
      setPreview('');
      return;
    }
    const u = URL.createObjectURL(foto);
    setPreview(u);
    return () => URL.revokeObjectURL(u);
  }, [foto]);
  function edit(p) {
    setFoto(null);
    setForm(p ? {
      ...empty,
      ...Object.fromEntries(Object.keys(empty).map(k => [k, p[k] ?? empty[k]])),
      id: p.id
    } : {
      ...empty
    });
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      const payload = new FormData();
      for (const k of Object.keys(empty)) payload.append(k, form[k] ?? '');
      if (foto) payload.append('foto', foto);
      if (form.id) await api.patch(`productos/${form.id}/`, payload);else await api.post('productos/', payload);
      setForm(null);
      setFoto(null);
      await load();
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function config(e) {
    e.preventDefault();
    try {
      const r = await api.put('gestion/config/', cfg);
      setCfg(r.data);
      setMsg('Configuración guardada.');
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  const jump = (tab, filter = '') => navigate('/productor/' + tab + (filter ? '?estado=' + filter : ''));
  const filtered = pedidos.filter(p => !params.get('estado') || p.estado === params.get('estado'));
  return <Workspace 
      role="agricultor" 
      name={user.perfil.nombre_comercial} 
      tabs={tabs}>
      {tab => initialLoading ? <LoadingState /> : <>{loadError && <ErrorState message={loadError} retry={load} />} {msg && <p className="notice" role="status">{msg} <button onClick={() => setMsg('')}>Cerrar</button></p>}{tab === 'resumen' && <>
          <Heading title="Tu operación agrícola" desc="Organiza inventario, clientes y entregas en un solo lugar." />
          <Metrics items={[["Productos", productos.length, () => jump('productos')], ['Pendientes', pedidos.filter(p => p.estado === 'pendiente').length, () => jump('pedidos', 'pendiente')], ['Entregas activas', pedidos.filter(active).length, () => jump('agenda')], ['Ventas entregadas', money(pedidos.filter(p => p.estado === 'entregado').reduce((s, p) => s + Number(p.total), 0)), () => jump('ventas')]]} />
          <Logistica agricultor onChange={setLog} />
          {log?.observacion && <p className="notice">Observación: {log.observacion}</p>}
          <div className="pro-panel">
            <h2>Inventario por revisar</h2>
            {productos.filter(p => p.stock <= p.stock_alerta).map(p => <div className="pro-line" key={p.id}>
              <span>
                {p.nombre}
              </span>
              <strong>{p.stock} {p.unidad}</strong>
              <button className="secondary" onClick={() => jump('productos')}>Revisar</button>
            </div>)}
            {!productos.some(p => p.stock <= p.stock_alerta) && <p>Sin alertas de stock.</p>}
          </div>
          <Cola pedidos={pedidos} />
        </>}{tab === 'productos' && <>
          <Heading 
            title="Mis productos" 
            desc="Inventario, unidades, cosecha, fotos y publicación." 
            action={<button 
              className="primary" 
              disabled={!verified} 
              onClick={() => edit(null)}>Nuevo producto</button>} />
          {!verified && <p className="notice">Completa la verificación para publicar o modificar productos. <button onClick={() => jump('perfil')}>Ir a mi perfil</button></p>}
          <input 
            placeholder="Buscar producto o categoría" 
            value={search} 
            onChange={e => setSearch(e.target.value)} />
          {!productos.filter(p => `${p.nombre} ${p.categoria}`.toLowerCase().includes(search.toLowerCase())).length && !loadError && <EmptyState title="No se encontraron productos" description="Crea un producto o cambia los filtros de búsqueda." />}
          <div className="pro-grid mt-5">
            {productos.filter(p => `${p.nombre} ${p.categoria}`.toLowerCase().includes(search.toLowerCase())).map(p => <article className={'pro-panel ' + (!verified ? 'pro-muted' : '')} key={p.id}>
              <ProductImage producto={p} className="pro-cover" />
              <h3>
                {p.nombre}
              </h3>
              <p>Lote: {p.lote || 'Sin registrar'} · {p.origen || 'Origen sin registrar'}</p>
              <p>{p.categoria || 'Sin categoría'} · {p.temporada || 'Sin temporada'}</p>
              <strong className="pro-price">{money(p.precio)} / {p.unidad}</strong>
              <p>Stock: {p.stock} {p.unidad} · mínimo: {p.minimo}</p>
              <p>
                {p.stock <= p.stock_alerta ? '⚠ Stock bajo' : 'Stock suficiente'}
              </p>
              <p>
                {verified && p.disponible ? 'Publicado' : 'Oculto'}
              </p>
              <div className="pro-toolbar">
                <button 
                  className="secondary" 
                  disabled={!verified} 
                  onClick={() => edit(p)}>Editar</button>
                <button 
                  className="secondary" 
                  disabled={!verified || !p.disponible} 
                  onClick={async () => {
                if (!window.confirm('¿Desactivar producto?')) return;
                try {
                  await api.delete(`productos/${p.id}/`);
                  load();
                } catch (e) {
                  setMsg(errorText(e));
                }
              }}>Desactivar</button>
              </div>
            </article>)}
          </div>
        </>}{tab === 'pedidos' && <>
          <Heading title="Pedidos recibidos" desc="Confirma, prepara y despacha tus pedidos." />
          <select value={params.get('estado') || ''} onChange={e => jump('pedidos', e.target.value)}>
            <option value="">Todos los estados</option>
            {['pendiente', 'confirmado', 'preparando', 'en_camino', 'entregado', 'cancelado'].map(x => <option key={x}>
              {x}
            </option>)}
          </select>
          <Pedidos 
            pedidos={filtered} 
            rol="productor" 
            recargar={load} />
        </>}{tab === 'agenda' && <Calendar 
          pedidos={pedidos} 
          farmer 
          refresh={load} />}{tab === 'clientes' && <Relations pedidos={pedidos} farmer />}{tab === 'ventas' && <Report role="agricultor" />}{tab === 'resenas' && <>
          <Heading title="Reseñas" desc="Opiniones de restaurantes que recibieron tus productos." />
          {!loadError && !pedidos.some(p => p.resena) && <div className="pro-empty-state">
            <h2>Aún no hay reseñas para mostrar</h2>
            <p>Las opiniones de los restaurantes aparecerán aquí cuando califiquen sus pedidos entregados.</p>
          </div>}
          {pedidos.filter(p => p.resena).map(p => <article className="pro-panel" key={p.id}>
            <h3>{p.restaurante_nombre} · #{p.id}</h3>
            <strong>★ {p.resena.calificacion}/5</strong>
            <p>
              {p.resena.comentario}
            </p>
          </article>)}
        </>}{tab === 'cotizaciones' && <Quotes role="agricultor" />}{tab === 'notificaciones' && <Notifications />}{tab === 'perfil' && <>
          <Heading title="Mi perfil comercial" desc="Ubicación, cobertura, condiciones y verificación." />
          <Logistica agricultor onChange={setLog} />
          {log?.observacion && <p className="notice">Observación del administrador: {log.observacion}</p>}
          {cfg && <form className="pro-panel pro-form" onSubmit={config}>
            <label className="wide">Descripción comercial<textarea 
                maxLength={1500} 
                value={cfg.descripcion} 
                onChange={e => setCfg({
              ...cfg,
              descripcion: e.target.value
            })} /></label>
            <label>Costo de envío (S/)<input 
                required 
                type="number" 
                min="0" 
                step=".01" 
                value={cfg.costo_envio} 
                onChange={e => setCfg({
              ...cfg,
              costo_envio: e.target.value
            })} /></label>
            <label>Plazo para confirmar (horas)<input 
                required 
                type="number" 
                min="1" 
                max="72" 
                value={cfg.confirmacion_horas} 
                onChange={e => setCfg({
              ...cfg,
              confirmacion_horas: e.target.value
            })} /></label>
            <label>Duración del turno (horas)<input 
                type="number" 
                required 
                min="1" 
                max="4" 
                value={cfg.duracion_turno} 
                onChange={e => setCfg({
              ...cfg,
              duracion_turno: e.target.value
            })} /></label>
            <label>Capacidad simultánea por turno<input 
                type="number" 
                required 
                min="1" 
                max="5" 
                value={cfg.capacidad_turno} 
                onChange={e => setCfg({
              ...cfg,
              capacidad_turno: e.target.value
            })} /></label>
            <p className="wide">Solo puedes modificar la capacidad y duración cuando no tengas turnos reservados próximos.</p>
            <button className="primary">Guardar condiciones comerciales</button>
          </form>}
        </>}{form && <Modal title={form.id ? 'Editar producto' : 'Nuevo producto'} close={() => !busy && setForm(null)}>
          <form className="pro-form" onSubmit={save}>
            {[['nombre', 'Nombre', 'text'], ['categoria', 'Categoría', 'text'], ['precio', 'Precio (S/)', 'number'], ['stock', 'Stock', 'number'], ['minimo', 'Pedido mínimo', 'number'], ['stock_alerta', 'Alerta de stock', 'number'], ['cosecha', 'Fecha de cosecha', 'date'], ['temporada', 'Temporada', 'text'], ['lote', 'Código de lote', 'text'], ['origen', 'Origen de cosecha', 'text']].map(([k, l, t]) => <label key={k}>
              {l}
              <input 
                type={t} 
                step={k === 'precio' ? '.01' : undefined} 
                min={t === 'number' ? k === 'precio' ? '.01' : k === 'minimo' ? 1 : 0 : undefined} 
                required={['nombre', 'precio', 'stock', 'minimo', 'stock_alerta'].includes(k)} 
                value={form[k]} 
                onChange={e => setForm({
              ...form,
              [k]: e.target.value
            })} />
            </label>)}
            <label>Unidad<select value={form.unidad} onChange={e => setForm({
              ...form,
              unidad: e.target.value
            })}>
                {['unidad', 'kg', 'saco', 'atado', 'caja'].map(x => <option key={x}>
                  {x}
                </option>)}
              </select></label>
            <label>Fotografía (máx. 5 MB)<input 
                type="file" 
                accept="image/jpeg,image/png,image/webp" 
                onChange={e => setFoto(e.target.files?.[0] || null)} /></label>
            {preview && <img 
              className="pro-cover wide" 
              src={preview} 
              alt="Vista previa" />}
            <label className="wide">URL alternativa (opcional)<input 
                type="url" 
                value={form.imagen} 
                onChange={e => setForm({
              ...form,
              imagen: e.target.value
            })} /></label>
            <label className="wide">Descripción<textarea 
                required 
                value={form.descripcion} 
                onChange={e => setForm({
              ...form,
              descripcion: e.target.value
            })} /></label>
            <label><input 
                type="checkbox" 
                checked={form.disponible} 
                onChange={e => setForm({
              ...form,
              disponible: e.target.checked
            })} /> Disponible</label>
            {msg && <p className="notice wide">
              {msg}
            </p>}
            <div className="pro-toolbar wide">
              <button 
                type="button" 
                className="secondary" 
                disabled={busy} 
                onClick={() => setForm(null)}>Cancelar</button>
              <button className="primary" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar producto'}
              </button>
            </div>
          </form>
        </Modal>}</>}
    </Workspace>;
}
