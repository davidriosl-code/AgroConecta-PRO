import { LoadingState, EmptyState, ErrorState } from '../components/RequestFeedback';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { errorText, loadIndependent } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Logistica, { fechaLocal } from '../components/Logistica';
import Pedidos from '../components/Pedidos';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import { Workspace, Heading, Metrics, Modal, Calendar, Notifications, Report, Quotes, money, active, today, dayKey } from '../components/ProWorkspace';
const tabs = [['resumen', 'Resumen'], ['marketplace', 'Marketplace'], ['proveedores', 'Proveedores'], ['carrito', 'Mi carrito'], ['pedidos', 'Mis pedidos'], ['entregas', 'Entregas'], ['favoritos', 'Favoritos'], ['cotizaciones', 'Cotizaciones'], ['recurrentes', 'Compras recurrentes'], ['reportes', 'Mis compras'], ['notificaciones', 'Notificaciones'], ['perfil', 'Mi perfil']];
const photos = ['/agro/portada-principal.jpg', '/agro/visita-tecnica.jpg', '/agro/alianza-andina.jpg', '/agro/agricultura-inteligente.jpg'];
export default function RestauranteDashboard() {
  const {
    user
  } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [unidad, setUnidad] = useState('');
  const [productos, setProductos] = useState([]),
    [pedidos, setPedidos] = useState([]),
    [proveedores, setProveedores] = useState([]),
    [distrito, setDistrito] = useState(''),
    [favorites, setFavorites] = useState([]),
    [carrito, setCarrito] = useState([]),
    [turnos, setTurnos] = useState({}),
    [q, setQ] = useState(''),
    [sort, setSort] = useState('rapido'),
    [selected, setSelected] = useState(''),
    [zona, setZona] = useState(''),
    [providerSort, setProviderSort] = useState('rapido'),
    [providerZone, setProviderZone] = useState(''),
    [price, setPrice] = useState(''),
    [qty, setQty] = useState(''),
    [deadline, setDeadline] = useState(''),
    [rating, setRating] = useState(''),
    [modal, setModal] = useState(null),
    [msg, setMsg] = useState(''),
    [busy, setBusy] = useState(false),
    [rec, setRec] = useState([]),
    [recForm, setRecForm] = useState({
      pedido: '',
      proxima: today(),
      cada_dias: 7
    });
  const [initialLoading, setInitialLoading] = useState(true),
    [loadError, setLoadError] = useState('');
  async function load() {
    setLoadError('');
    try {
      await loadIndependent([['productos/', d => setProductos(d.results || d), 'Productos'], ['pedidos/', d => setPedidos(d.results || d), 'Pedidos'], ['logistica/proveedores/', setProveedores, 'Proveedores'], ['logistica/mia/', d => setDistrito(d.perfil.distrito), 'Distrito'], ['gestion/favoritos/', setFavorites, 'Favoritos'], ['gestion/recurrentes/', setRec, 'Compras recurrentes']], setLoadError);
    } finally {
      setInitialLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  const byId = Object.fromEntries(proveedores.map(p => [p.id, p]));
  const visible = productos.filter(p => {
    const a = byId[p.productor];
    return a && p.stock > 0 && (!unidad || p.unidad === unidad) && (!selected || String(p.productor) === selected) && (!zona || a.distrito === zona) && (!price || Number(p.precio) <= Number(price)) && (!qty || p.stock >= Number(qty)) && (!deadline || a.proximo && dayKey(a.proximo) <= deadline) && (!rating || a.rating !== null && Number(a.rating) >= Number(rating)) && `${p.nombre} ${p.descripcion} ${p.categoria} ${a.nombre}`.toLowerCase().includes(q.toLowerCase());
  }).sort((a, b) => sort === 'precio' ? Number(a.precio) - Number(b.precio) : sort === 'rating' ? Number(byId[b.productor].rating || 0) - Number(byId[a.productor].rating || 0) : String(byId[a.productor].proximo || '9999').localeCompare(String(byId[b.productor].proximo || '9999')));
  const groups = useMemo(() => {
    const g = {};
    carrito.forEach(x => (g[x.producto.productor] ??= []).push(x));
    return g;
  }, [carrito]);
  const subtotal = items => items.reduce((s, x) => s + Math.round(Number(x.producto.precio) * 100) * x.cantidad, 0) / 100;
  const total = Object.entries(groups).reduce((s, [id, items]) => s + subtotal(items) + Number(byId[id]?.costo_envio || 0), 0);
  function add(p) {
    if (!byId[p.productor] || p.stock < (p.minimo || 1)) {
      setMsg('Proveedor sin cobertura o stock insuficiente.');
      return;
    }
    setCarrito(prev => {
      const x = prev.find(x => x.producto.id === p.id);
      return x ? prev.map(x => x.producto.id === p.id ? {
        ...x,
        cantidad: Math.min(p.stock, x.cantidad + 1)
      } : x) : [...prev, {
        producto: p,
        cantidad: p.minimo || 1
      }];
    });
    setMsg('Producto agregado a tu carrito.');
  }
  function change(p, v) {
    setCarrito(prev => prev.map(x => x.producto.id === p.id ? {
      ...x,
      cantidad: Math.min(p.stock, Math.max(p.minimo || 1, Number(v) || 1))
    } : x));
  }
  async function buy() {
    setBusy(true);
    const errors = [];
    let n = 0;
    for (const [id, items] of Object.entries(groups)) {
      if (!byId[id]?.turnos.includes(turnos[id])) {
        errors.push(`${byId[id]?.nombre || id}: selecciona un turno vigente.`);
        continue;
      }
      try {
        await api.post('pedidos/', {
          entrega_estimada: turnos[id],
          items: items.map(x => ({
            producto: x.producto.id,
            cantidad: x.cantidad
          }))
        });
        setCarrito(prev => prev.filter(x => String(x.producto.productor) !== id));
        setTurnos(prev => ({
          ...prev,
          [id]: ''
        }));
        n++;
      } catch (e) {
        errors.push(`${byId[id]?.nombre || id}: ${errorText(e)}`);
      }
    }
    setMsg(`${n} pedido(s) enviado(s). ${errors.join(' · ')}`);
    setBusy(false);
    load();
  }
  async function favorite(p) {
    try {
      if (favorites.includes(p.id)) await api.delete(`gestion/favoritos/${p.id}/`);else await api.post(`gestion/favoritos/${p.id}/`);
      load();
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  function repeat(p) {
    const missing = [];
    for (const d of p.detalles) {
      const x = productos.find(x => x.id === d.producto);
      if (!x || !byId[x.productor] || x.stock < Math.max(d.cantidad, x.minimo || 1)) {
        missing.push(d.producto_info.nombre);
        continue;
      }
      setCarrito(prev => [...prev.filter(y => y.producto.id !== x.id), {
        producto: x,
        cantidad: Math.max(d.cantidad, x.minimo || 1)
      }]);
    }
    setMsg(missing.length ? 'Sin disponibilidad: ' + missing.join(', ') : 'Productos cargados con precios actuales. Selecciona un nuevo turno.');
    nav('/restaurante/carrito');
  }
  const jump = (t, s = '') => nav('/restaurante/' + t + (s ? '?estado=' + s : ''));
  const compared = proveedores.filter(p => !providerZone || p.distrito === providerZone).sort((a, b) => providerSort === 'envio' ? Number(a.costo_envio) - Number(b.costo_envio) : providerSort === 'rating' ? Number(b.rating || 0) - Number(a.rating || 0) : providerSort === 'plazo' ? a.plazo - b.plazo : String(a.proximo || '9999').localeCompare(String(b.proximo || '9999')));
  function providerCard(p) {
    return <article className="pro-panel" key={p.id}>
      <img 
        className="pro-cover" 
        src={photos[p.id % photos.length]} 
        alt="Imagen agrícola ilustrativa" />
      <span className="pro-pill">Verificado</span>
      <h3>
        {p.nombre}
      </h3>
      <p>{p.distrito} · Arequipa</p>
      <small>Imagen ilustrativa</small>
      <p>Desde {p.plazo} día(s) · {p.proximo ? fechaLocal(p.proximo) : 'Sin turnos próximos'}</p>
      <p>★ {p.rating === null ? 'Sin reseñas' : Number(p.rating).toFixed(1)} · {p.entregados} entregados</p>
      <p>Envío: {money(p.costo_envio)}</p>
      <div className="pro-toolbar">
        <button className="primary" onClick={() => setModal(p)}>Ver perfil</button>
        <button className="secondary" onClick={() => favorite(p)}>
          {favorites.includes(p.id) ? '♥ Guardado' : '♡ Favorito'}
        </button>
      </div>
    </article>;
  }
  return <Workspace 
      role="restaurante" 
      name={user.perfil.nombre_comercial} 
      tabs={tabs}>
      {tab => initialLoading ? <LoadingState /> : <>{loadError && <ErrorState message={loadError} retry={load} />} {msg && <p className="notice" role="status">{msg} <button onClick={() => setMsg('')}>Cerrar</button></p>}{tab === 'resumen' && <>
          <Heading title="Tu centro de abastecimiento" desc="Compra a agricultores verificados y planifica tus entregas." />
          <Metrics items={[["Proveedores disponibles", proveedores.length, () => jump('proveedores')], ['Pedidos pendientes', pedidos.filter(p => p.estado === 'pendiente').length, () => jump('pedidos', 'pendiente')], ['Entregas activas', pedidos.filter(active).length, () => jump('entregas')], ['Carrito', money(total), () => jump('carrito')]]} />
          {!distrito && <p className="notice">Registra el distrito de recepción para comenzar. <button onClick={() => jump('perfil')}>Completar perfil</button></p>}
          <div className="pro-grid">
            {proveedores.slice(0, 3).map(providerCard)}
          </div>
        </>}{tab === 'marketplace' && <>
          <Heading 
            title="Marketplace agrícola" 
            desc={`Compara precio, stock y fecha de entrega para ${distrito || 'tu distrito'}.`} 
            action={<button className="primary" onClick={() => jump('carrito')}>Carrito ({carrito.length})</button>} />
          <div className="pro-panel pro-form">
            <label>Producto o proveedor<input 
                value={q} 
                onChange={e => setQ(e.target.value)} 
                placeholder="Tomates, papas…" /></label>
            <label>Ordenar<select value={sort} onChange={e => setSort(e.target.value)}>
                <option value="rapido">Próxima entrega</option>
                <option value="precio">Menor precio (compara misma unidad)</option>
                <option value="rating">Mejor calificación</option>
              </select></label>
            <label>Agricultor<select value={selected} onChange={e => setSelected(e.target.value)}>
                <option value="">Todos</option>
                {proveedores.map(p => <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>)}
              </select></label>
            <label>Distrito de producción<select value={zona} onChange={e => setZona(e.target.value)}>
                <option value="">Todos</option>
                {[...new Set(proveedores.map(p => p.distrito))].map(d => <option key={d}>
                  {d}
                </option>)}
              </select></label>
            <label>Unidad de venta<select value={unidad} onChange={e => setUnidad(e.target.value)}>
                <option value="">Todas</option>
                {['unidad', 'kg', 'saco', 'atado', 'caja'].map(x => <option key={x}>
                  {x}
                </option>)}
              </select></label>
            <label>Precio máximo por unidad<input 
                type="number" 
                min="0" 
                value={price} 
                onChange={e => setPrice(e.target.value)} /></label>
            <label>Cantidad necesaria<input 
                type="number" 
                min="1" 
                value={qty} 
                onChange={e => setQty(e.target.value)} /></label>
            <label>Fecha límite<input 
                type="date" 
                min={today()} 
                value={deadline} 
                onChange={e => setDeadline(e.target.value)} /></label>
            <label>Calificación mínima<select value={rating} onChange={e => setRating(e.target.value)}>
                <option value="">Todas</option>
                {[3, 4, 5].map(n => <option key={n}>
                  {n}
                </option>)}
              </select></label>
          </div>
          <p>{visible.length} productos con cobertura</p>
          {!visible.length && <div className="pro-empty-state">
            <h2>
              {distrito ? "No hay productos con estos filtros" : "Configura tu distrito"}
            </h2>
            <p>
              {distrito ? "Prueba otros filtros o consulta la disponibilidad de los proveedores." : "Registra tu distrito para encontrar agricultores que puedan entregarte productos."}
            </p>
            {!distrito && <button className="primary" onClick={() => jump("perfil")}>Registrar distrito</button>}
          </div>}
          <div className="pro-grid">
            {visible.map(p => <div key={p.id}>
              <ProductCard 
                producto={p} 
                showAdd 
                onAdd={add} />
              <div className="pro-panel">
                <p>
                  {byId[p.productor].proximo ? fechaLocal(byId[p.productor].proximo) : 'Sin turnos'}
                </p>
                <p>★ {byId[p.productor].rating ?? 'Sin reseñas'} · Envío {money(byId[p.productor].costo_envio)}</p>
                <button className="secondary" onClick={() => setModal(byId[p.productor])}>Perfil del agricultor</button>
              </div>
            </div>)}
          </div>
        </>}{['proveedores', 'favoritos'].includes(tab) && <>
          <Heading title={tab === 'favoritos' ? 'Proveedores favoritos' : 'Proveedores verificados'} desc="Conoce cobertura, reputación y disponibilidad de entrega." />
          <div className="pro-panel pro-form">
            <label>Distrito de origen<select value={providerZone} onChange={e => setProviderZone(e.target.value)}>
                <option value="">Todos los distritos</option>
                {[...new Set(proveedores.map(p => p.distrito))].sort().map(d => <option key={d}>
                  {d}
                </option>)}
              </select></label>
            <label>Ordenar proveedores<select value={providerSort} onChange={e => setProviderSort(e.target.value)}>
                <option value="rapido">Próxima entrega disponible</option>
                <option value="plazo">Menor anticipación</option>
                <option value="envio">Menor costo de envío</option>
                <option value="rating">Mejor calificación</option>
              </select></label>
          </div>
          {!distrito ? <div className="pro-empty-state">
            <h2>Registra tu distrito de entrega</h2>
            <p>Así podremos mostrar agricultores que realizan entregas en tu zona.</p>
            <button className="primary" onClick={() => jump('perfil')}>Completar perfil</button>
          </div> : !compared.some(p => tab !== 'favoritos' || favorites.includes(p.id)) ? <div className="pro-empty-state">
            <h2>
              {tab === 'favoritos' ? 'Todavía no hay favoritos' : 'No hay proveedores con estos filtros'}
            </h2>
            <p>Prueba otro distrito de origen o consulta los proveedores disponibles para tu zona.</p>
            <button className="secondary" onClick={() => {
            setProviderZone('');
            jump('proveedores');
          }}>Ver proveedores</button>
          </div> : <>
            <div className="pro-panel pro-table">
              <h2>Comparación para {distrito}</h2>
              <table>
                <thead>
                  <tr>
                    <th>Agricultor</th>
                    <th>Distrito</th>
                    <th>Anticipación</th>
                    <th>Próxima entrega</th>
                    <th>Envío</th>
                    <th>Calificación</th>
                  </tr>
                </thead>
                <tbody>
                  {compared.filter(p => tab !== 'favoritos' || favorites.includes(p.id)).map(p => <tr key={p.id}>
                    <td>
                      <button className="secondary" onClick={() => setModal(p)}>
                        {p.nombre}
                      </button>
                    </td>
                    <td>
                      {p.distrito}
                    </td>
                    <td>{p.plazo} día(s)</td>
                    <td>
                      {fechaLocal(p.proximo)}
                    </td>
                    <td>
                      {money(p.costo_envio)}
                    </td>
                    <td>
                      {p.rating == null ? 'Sin reseñas' : Number(p.rating).toFixed(1)}
                    </td>
                  </tr>)}
                </tbody>
              </table>
              <p>Los plazos se basan en la cobertura, la agenda y las condiciones declaradas por el agricultor.</p>
            </div>
            <div className="pro-grid">
              {compared.filter(p => tab !== 'favoritos' || favorites.includes(p.id)).map(providerCard)}
            </div>
          </>}
        </>}{tab === 'carrito' && <>
          <Heading title="Mi abastecimiento" desc="Un pedido y un horario independiente por cada agricultor." />
          {!carrito.length && <div className="pro-empty-state">
            <h2>Tu carrito está vacío</h2>
            <p>Agrega productos de los agricultores que tienen cobertura en tu distrito.</p>
            <button className="primary" onClick={() => jump("marketplace")}>Explorar marketplace</button>
          </div>}
          {Object.entries(groups).map(([id, items]) => <article key={id} className="pro-panel">
            <h2>
              {byId[id]?.nombre || items[0].producto.productor_nombre}
            </h2>
            {items.map(({
            producto: p,
            cantidad
          }) => <div className="pro-line" key={p.id}>
              <ProductImage producto={p} style={{
              width: 64,
              height: 64,
              objectFit: 'cover',
              borderRadius: 8
            }} />
              <div>
                <strong>
                  {p.nombre}
                </strong>
                <p>{money(p.precio)} / {p.unidad}</p>
              </div>
              <input 
                style={{
              width: 90
            }} 
                type="number" 
                min={p.minimo} 
                max={p.stock} 
                disabled={busy} 
                value={cantidad} 
                onChange={e => change(p, e.target.value)} />
              <strong>
                {money(p.precio * cantidad)}
              </strong>
              <button 
                className="secondary" 
                disabled={busy} 
                onClick={() => setCarrito(x => x.filter(y => y.producto.id !== p.id))}>Quitar</button>
            </div>)}
            <div className="pro-toolbar">
              <label>Entrega<select 
                  value={turnos[id] || ''} 
                  disabled={busy} 
                  onChange={e => setTurnos({
                ...turnos,
                [id]: e.target.value
              })}>
                  <option value="">Selecciona fecha y hora</option>
                  {(byId[id]?.turnos || []).map(t => <option key={t} value={t}>
                    {fechaLocal(t)}
                  </option>)}
                </select></label>
            </div>
            <p>Productos: {money(subtotal(items))} · Envío: {money(byId[id]?.costo_envio)}</p>
          </article>)}
          {!carrito.length ? <p>Tu carrito está vacío.</p> : <div className="pro-panel">
            <h2>Total estimado: {money(total)}</h2>
            <p>Se enviarán solicitudes independientes. Si alguna falla, permanecerá en el carrito.</p>
            <button 
              className="primary" 
              disabled={busy || Object.keys(groups).some(id => !byId[id]?.turnos.includes(turnos[id]))} 
              onClick={buy}>
              {busy ? 'Enviando…' : `Solicitar ${Object.keys(groups).length} pedido(s)`}
            </button>
          </div>}
        </>}{tab === 'pedidos' && <>
          <Heading title="Mis pedidos" desc="Historial, seguimiento, recepción y reseñas." />
          <select value={params.get('estado') || ''} onChange={e => jump('pedidos', e.target.value)}>
            <option value="">Todos los estados</option>
            {['pendiente', 'confirmado', 'preparando', 'en_camino', 'entregado', 'cancelado'].map(x => <option key={x}>
              {x}
            </option>)}
          </select>
          <Pedidos 
            pedidos={pedidos.filter(p => !params.get('estado') || p.estado === params.get('estado'))} 
            rol="restaurante" 
            recargar={load} 
            repetir={repeat} />
        </>}{tab === 'entregas' && <Calendar pedidos={pedidos} />}{tab === 'cotizaciones' && <Quotes role="restaurante" providers={proveedores} />}{tab === 'reportes' && <Report role="restaurante" />}{tab === 'notificaciones' && <Notifications />}{tab === 'perfil' && <>
          <Heading title="Mi perfil" desc="Distrito de recepción de tus pedidos." />
          <Logistica onChange={() => load()} />
        </>}{tab === 'recurrentes' && <>
          <Heading title="Abastecimiento recurrente" desc="Recibe recordatorios para repetir compras con precio, stock y horarios vigentes. No realiza compras automáticas." />
          <form className="pro-panel pro-form" onSubmit={async e => {
          e.preventDefault();
          try {
            await api.post('gestion/recurrentes/', recForm);
            load();
          } catch (e) {
            setMsg(errorText(e));
          }
        }}>
            <label>Pedido de referencia<select 
                required 
                value={recForm.pedido} 
                onChange={e => setRecForm({
              ...recForm,
              pedido: e.target.value
            })}>
                <option value="">Seleccionar</option>
                {pedidos.filter(p => p.estado === 'entregado').map(p => <option key={p.id} value={p.id}>#{p.id} · {p.productor_nombre}</option>)}
              </select></label>
            <label>Próximo recordatorio<input 
                type="date" 
                required 
                min={today()} 
                value={recForm.proxima} 
                onChange={e => setRecForm({
              ...recForm,
              proxima: e.target.value
            })} /></label>
            <label>Cada cuántos días<input 
                type="number" 
                min="1" 
                max="90" 
                required 
                value={recForm.cada_dias} 
                onChange={e => setRecForm({
              ...recForm,
              cada_dias: e.target.value
            })} /></label>
            <button className="primary">Programar</button>
          </form>
          {!rec.length && !loadError && <EmptyState title="Sin compras recurrentes" description="Selecciona un pedido entregado y programa un recordatorio." />}
          {rec.map(r => <div className="pro-panel" key={r.id}>
            <p>Pedido #{r.pedido_id} · cada {r.cada_dias} días · próximo {r.proxima}</p>
            <button className="secondary" onClick={() => {
            const p = pedidos.find(p => p.id === r.pedido_id);
            if (p) repeat(p);
          }}>Repetir ahora</button>
            <button className="secondary" onClick={async () => {
            try {
              await api.delete(`gestion/recurrentes/${r.id}/`);
              load();
            } catch (e) {
              setMsg(errorText(e));
            }
          }}>Eliminar recordatorio</button>
          </div>)}
        </>}{modal && <Modal title={modal.nombre} close={() => setModal(null)}>
          <img 
            className="pro-cover" 
            src={photos[modal.id % photos.length]} 
            alt="Fotografía ilustrativa de campo" />
          <p className="pro-pill">Verificado</p>
          <p>{modal.distrito} · Arequipa</p>
          <small>Fotografía ilustrativa. Las entregas se organizan por distrito y agenda del proveedor.</small>
          <p>
            {modal.descripcion || 'Sin descripción comercial.'}
          </p>
          <Metrics items={[["Calificación", modal.rating === null ? 'Sin reseñas' : Number(modal.rating).toFixed(1)], ['Entregados', modal.entregados], ['Puntualidad', modal.puntualidad == null ? 'Sin datos' : modal.puntualidad + '%']]} />
          <div className="pro-panel logistics-details">
            <h3>Condiciones de entrega</h3>
            <p>Origen: {modal.distrito} · Destino: {distrito}</p>
            <p>Anticipación mínima: {modal.plazo} día(s)</p>
            <p>Días: {(modal.dias || []).map(d => ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"][d]).join(", ")} · {modal.hora_inicio?.slice(0, 5)}–{modal.hora_fin?.slice(0, 5)}</p>
            <p>Distritos cubiertos: {(modal.cobertura || []).join(", ")}</p>
            <p>Próxima entrega: {fechaLocal(modal.proximo)} · Envío: {money(modal.costo_envio)}</p>
          </div>
          <div className="pro-grid">
            {productos.filter(p => p.productor === modal.id).map(p => <ProductCard 
              key={p.id} 
              producto={p} 
              showAdd 
              onAdd={add} />)}
          </div>
          <button className="primary" onClick={() => {
          setSelected(String(modal.id));
          setModal(null);
          jump('marketplace');
        }}>Ver catálogo</button>
        </Modal>}</>}
    </Workspace>;
}
