import { LoadingState, EmptyState, ErrorState } from './RequestFeedback';
import { useState, useEffect } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { LayoutDashboard, Package, ShoppingBag, CalendarDays, Users, Wallet, Star, UserRound, Store, ShoppingCart, Heart, Bell, FileText, ShieldCheck, X, Menu } from 'lucide-react';
import api, { errorText } from '../services/api';
import { fechaLocal } from './Logistica';
import './proWorkspace.css';
export const money = n => `S/ ${Number(n || 0).toFixed(2)}`;
export const estados = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  preparando: 'En preparación',
  en_camino: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado'
};
export const dayKey = d => new Date(d).toLocaleDateString('sv-SE', {
  timeZone: 'America/Lima'
});
export const today = () => dayKey(new Date());
export const active = p => !['entregado', 'cancelado'].includes(p.estado);
const iconMap = {
  resumen: LayoutDashboard,
  productos: Package,
  pedidos: ShoppingBag,
  agenda: CalendarDays,
  clientes: Users,
  ventas: Wallet,
  resenas: Star,
  perfil: UserRound,
  marketplace: Store,
  proveedores: Users,
  carrito: ShoppingCart,
  entregas: CalendarDays,
  favoritos: Heart,
  notificaciones: Bell,
  cotizaciones: FileText,
  recurrentes: CalendarDays,
  reportes: Wallet,
  verificaciones: ShieldCheck,
  auditoria: FileText
};
export function Workspace({
  role,
  name,
  tabs,
  children
}) {
  const {
    section
  } = useParams();
  const tab = tabs.some(([k]) => k === section) ? section : tabs[0][0];
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const prefix = role === 'agricultor' ? '/productor' : `/${role}`;
  useEffect(() => {
    let live = true;
    const f = () => api.get('gestion/eventos/', {
      feedbackSilent: true
    }).then(r => live && setUnread(r.data.filter(x => !x.leido).length)).catch(() => {});
    f();
    const t = setInterval(f, 30000);
    window.addEventListener('agro-notificaciones', f);
    return () => {
      live = false;
      clearInterval(t);
      window.removeEventListener('agro-notificaciones', f);
    };
  }, [tab]);
  return <main className="pro-shell">
      <aside className={'pro-sidebar ' + (open ? 'is-open' : '')}>
        <div className="pro-brand">
          <small>AGROCONECTA / OPERACIONES</small>
          <h2>
            {name}
          </h2>
          <span>
            {role.toUpperCase()}
          </span>
        </div>
        <nav>
          {tabs.map(([k, label]) => {
          const Icon = iconMap[k] || Package;
          return <NavLink 
            key={k} 
            to={`${prefix}/${k}`} 
            className={tab === k ? 'selected' : ''} 
            onClick={() => setOpen(false)}>
            <Icon size={19} />
            {label}
            {k === 'notificaciones' && unread > 0 && <b>
              {unread}
            </b>}
          </NavLink>;
        })}
        </nav>
        <p>Arequipa · Perú</p>
      </aside>
      <section className="pro-main">
        <div className="pro-top">
          <button 
            className="secondary pro-mobile" 
            onClick={() => setOpen(!open)} 
            aria-label="Menú">
            <Menu />
          </button>
          <span>Espacio de trabajo / {tabs.find(([k]) => k === tab)?.[1]}</span>
          <NavLink to={`${prefix}/notificaciones`} aria-label="Notificaciones">
            <Bell size={20} />
            {unread > 0 && <b>
              {unread}
            </b>}
          </NavLink>
        </div>
        {children(tab)}
      </section>
    </main>;
}
export function Heading({
  eyebrow = 'GESTIÓN COMERCIAL',
  title,
  desc,
  action
}) {
  return <header className="pro-heading">
      <div>
        <small>
          {eyebrow}
        </small>
        <h1>
          {title}
        </h1>
        <p>
          {desc}
        </p>
      </div>
      {action}
    </header>;
}
export function Modal({
  title,
  close,
  children
}) {
  useEffect(() => {
    const f = e => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, [close]);
  return <div className="pro-overlay" onMouseDown={e => e.target === e.currentTarget && close()}>
      <section 
        role="dialog" 
        aria-modal="true" 
        aria-label={title} 
        className="pro-modal">
        <header>
          <h2>
            {title}
          </h2>
          <button 
            className="secondary" 
            aria-label="Cerrar" 
            onClick={close}>
            <X size={20} />
          </button>
        </header>
        <div className="pro-modal-body">
          {children}
        </div>
      </section>
    </div>;
}
export function Metrics({
  items
}) {
  return <div className="pro-metrics">
      {items.map(([label, value, action]) => <button 
        key={label} 
        className="pro-metric" 
        onClick={action || undefined} 
        disabled={!action}>
        <small>
          {label}
        </small>
        <strong>
          {value}
        </strong>
        {action && <span>Ver detalle →</span>}
      </button>)}
    </div>;
}
export function Calendar({
  pedidos,
  farmer = false,
  refresh
}) {
  const [selected, setSelected] = useState(today());
  const [mode, setMode] = useState('week');
  const [blocks, setBlocks] = useState([]);
  const [blockLoading, setBlockLoading] = useState(farmer);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => {
    if (!farmer) return;
    setBlockLoading(true);
    setMsg('');
    return api.get('gestion/bloqueos/').then(r => setBlocks(r.data)).catch(e => setMsg(errorText(e))).finally(() => setBlockLoading(false));
  };
  useEffect(() => {
    load();
  }, [farmer]);
  const start = new Date(selected + 'T12:00:00-05:00');
  if (mode === 'week') start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);else start.setUTCDate(1);
  const days = mode === 'week' ? 7 : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const dates = Array.from({
    length: days
  }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    return dayKey(d);
  });
  const chosen = pedidos.filter(p => p.entrega_estimada && dayKey(p.entrega_estimada) === selected).sort((a, b) => new Date(a.entrega_estimada) - new Date(b.entrega_estimada));
  async function block() {
    try {
      await api.post('gestion/bloqueos/', {
        fecha: selected,
        motivo: reason
      });
      setReason('');
      load();
      refresh?.();
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  return <>
      <Heading title="Agenda de entregas" desc="Consulta las fechas y organiza la capacidad de atención." />
      <div className="pro-panel">
        <div className="pro-toolbar">
          <input 
            type="date" 
            value={selected} 
            onChange={e => e.target.value && setSelected(e.target.value)} />
          <button className={mode === 'week' ? 'primary' : 'secondary'} onClick={() => setMode('week')}>Semana</button>
          <button className={mode === 'month' ? 'primary' : 'secondary'} onClick={() => setMode('month')}>Mes</button>
        </div>
        {blockLoading && <LoadingState text="Cargando bloqueos de agenda…" />}
        <div className="pro-calendar">
          {dates.map(d => <button 
            key={d} 
            className={selected === d ? 'selected' : ''} 
            onClick={() => setSelected(d)}>
            <small>
              {new Date(d + 'T12:00:00-05:00').toLocaleDateString('es-PE', {
              weekday: 'short',
              timeZone: 'America/Lima'
            })}
            </small>
            <strong>
              {d.slice(-2)}
            </strong>
            <span>
              {blocks.some(b => b.fecha === d) ? 'Bloqueado' : `${pedidos.filter(p => p.entrega_estimada && dayKey(p.entrega_estimada) === d).length} pedidos`}
            </span>
          </button>)}
        </div>
      </div>
      <section className="pro-panel">
        <h2>
          {selected}
        </h2>
        {chosen.map(p => <div className="pro-line" key={p.id}>
          <strong>#{p.id} · {fechaLocal(p.entrega_estimada)}</strong>
          <span>
            {farmer ? p.restaurante_nombre : p.productor_nombre}
          </span>
          <span>
            {estados[p.estado]}
          </span>
        </div>)}
        {!chosen.length && <p>Sin entregas para este día.</p>}
        {farmer && !blockLoading && <div className="pro-toolbar">
          <input 
            placeholder="Motivo del bloqueo" 
            value={reason} 
            onChange={e => setReason(e.target.value)} />
          {blocks.some(b => b.fecha === selected) ? <button className="secondary" onClick={async () => {
          try {
            await api.delete(`gestion/bloqueos/${blocks.find(b => b.fecha === selected).id}/`);
            load();
            refresh?.();
          } catch (e) {
            setMsg(errorText(e));
          }
        }}>Desbloquear día</button> : <button className="secondary" onClick={block}>Bloquear día</button>}
        </div>}
        {msg && <p className="notice">
          {msg}
        </p>}
      </section>
    </>;
}
export function Notifications() {
  const [rows, setRows] = useState(null);
  const [msg, setMsg] = useState('');
  function load(silent = false) {
    if (!silent) setMsg('');
    api.get('gestion/eventos/', {
      feedbackSilent: silent
    }).then(r => {
      setRows(r.data);
      setMsg('');
    }).catch(e => {
      if (!silent) setMsg(errorText(e));
    });
  }
  useEffect(() => {
    load();
    const t = setInterval(() => load(true), 30000);
    return () => clearInterval(t);
  }, []);
  return <>
      <Heading 
        title="Notificaciones" 
        desc="Novedades de tus operaciones." 
        action={<button className="secondary" onClick={async () => {
      try {
        await api.post('gestion/eventos/');
        load();
        window.dispatchEvent(new Event('agro-notificaciones'));
      } catch (e) {
        setMsg(errorText(e));
      }
    }}>Marcar leídas</button>} />
      {msg && <p className="notice">
        {msg}
      </p>}
      {rows === null && !msg && <LoadingState text="Cargando notificaciones…" />}
      {rows === null && msg && <ErrorState message={msg} retry={() => load()} />}
      <div className="pro-panel">
        {(rows || []).map(r => <div key={r.id} className={'pro-line ' + (!r.leido ? 'unread' : '')}>
          <div>
            <strong>
              {r.titulo}
            </strong>
            <p>
              {r.mensaje}
            </p>
          </div>
          <small>
            {fechaLocal(r.creado)}
          </small>
        </div>)}
        {rows?.length === 0 && <EmptyState title="No tienes notificaciones" description="Las novedades de tus operaciones aparecerán aquí." />}
      </div>
    </>;
}
export function Report({
  role
}) {
  const [r, setR] = useState(null);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [msg, setMsg] = useState('');
  const params = {
    desde,
    hasta
  };
  function load() {
    setR(null);
    setMsg('');
    api.get('gestion/reporte/', {
      params
    }).then(x => setR(x.data)).catch(e => setMsg(errorText(e)));
  }
  useEffect(load, [desde, hasta]);
  async function csv(formato = 'csv') {
    try {
      const res = await api.get('gestion/reporte/', {
        params: {
          ...params,
          formato
        },
        responseType: 'blob'
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AgroConecta_reporte.' + formato;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  const months = {};
  r?.filas.filter(x => x.estado === 'entregado').forEach(x => {
    const k = dayKey(x.fecha).slice(0, 7);
    months[k] = (months[k] || 0) + Number(x.total);
  });
  return <><Heading title="Reportes comerciales" desc="Importes de pedidos entregados, no pagos bancarios conciliados." /><div className="pro-toolbar">
        <label>Desde<input 
            type="date" 
            value={desde} 
            onChange={e => setDesde(e.target.value)} /></label>
        <label>Hasta<input 
            type="date" 
            value={hasta} 
            onChange={e => setHasta(e.target.value)} /></label>
        <button className="secondary" onClick={() => csv('csv')}>Exportar CSV</button>
        <button className="secondary" onClick={() => csv('xlsx')}>Exportar Excel</button>
        <button className="secondary" onClick={() => window.print()}>Imprimir / PDF</button>
      </div>{msg && <p className="notice">
        {msg}
      </p>}{!r && !msg && <LoadingState text="Cargando reporte…" />}{!r && msg && <ErrorState message={msg} retry={load} />} {r && <>
        <Metrics items={[[role === 'restaurante' ? 'Compras entregadas' : 'Importe entregado', money(r.total)], ['Pedidos', r.pedidos], ['Entregados', r.entregados], ['Puntualidad', r.puntualidad === null ? 'Sin datos' : r.puntualidad + '%']]} />
        <div className="pro-panel">
          <h2>Importe por mes</h2>
          {Object.entries(months).sort().map(([m, n]) => <div key={m} className="pro-chart">
            <span>
              {m}
            </span>
            <i style={{
            width: `${n / Math.max(...Object.values(months), 1) * 100}%`
          }} />
            <strong>
              {money(n)}
            </strong>
          </div>)}
          {!Object.keys(months).length && <p>Sin ventas entregadas en el período.</p>}
        </div>
        <div className="pro-panel">
          <h2>Estimación de demanda semanal</h2>
          <p>Promedio de cantidades en pedidos entregados durante los últimos 28 días; no es una predicción garantizada.</p>
          {r.pronostico?.map((p, i) => <div className="pro-line" key={i}>
            <strong>
              {p.producto}
            </strong>
            <span>{p.promedio_semanal} {p.unidad} / semana</span>
          </div>)}
          {!r.pronostico?.length && <p>Sin historial reciente suficiente.</p>}
        </div>
        <div className="pro-panel pro-table">
          <table>
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Agricultor</th>
                <th>Restaurante</th>
                <th>Estado</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {r.filas.length === 0 && <tr>
                <td colSpan={5}>No hay pedidos en el período seleccionado.</td>
              </tr>}
              {r.filas.map(x => <tr key={x.id}>
                <td>#{x.id}</td>
                <td>
                  {x.productor__nombre_comercial}
                </td>
                <td>
                  {x.restaurante__nombre_comercial}
                </td>
                <td>
                  {estados[x.estado]}
                </td>
                <td>
                  {money(x.total)}
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </>}</>;
}
export function Quotes({
  role,
  providers = []
}) {
  const [rows, setRows] = useState(null),
    [form, setForm] = useState({
      agricultor: '',
      solicitud: ''
    }),
    [reply, setReply] = useState({}),
    [msg, setMsg] = useState('');
  function load() {
    setMsg('');
    api.get('gestion/cotizaciones/').then(r => setRows(r.data)).catch(e => setMsg(errorText(e)));
  }
  useEffect(load, []);
  async function act(fn) {
    try {
      await fn();
      load();
      setMsg('Guardado correctamente.');
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  return <><Heading title="Cotizaciones" desc="Coordina compras de volumen sin reservar stock todavía." />{role === 'restaurante' && <form className="pro-panel pro-form" onSubmit={e => {
      e.preventDefault();
      act(async () => {
        await api.post('gestion/cotizaciones/', form);
        setForm({
          agricultor: '',
          solicitud: ''
        });
      });
    }}>
        <label>Proveedor<select 
            required 
            value={form.agricultor} 
            onChange={e => setForm({
          ...form,
          agricultor: e.target.value
        })}>
            <option value="">Seleccionar</option>
            {providers.map(p => <option key={p.id} value={p.id}>
              {p.nombre}
            </option>)}
          </select></label>
        <label>Productos, cantidad y fecha deseada<textarea 
            required 
            value={form.solicitud} 
            onChange={e => setForm({
          ...form,
          solicitud: e.target.value
        })} /></label>
        <button className="primary">Solicitar cotización</button>
      </form>}{msg && <p className="notice">
        {msg}
      </p>}{rows === null && !msg && <LoadingState text="Cargando cotizaciones…" />}{rows === null && msg && <ErrorState message={msg} retry={load} />} {rows?.length === 0 && <div className="pro-empty-state">
        <FileText aria-hidden="true" />
        <h2>
          {role === 'agricultor' ? 'Aún no tienes solicitudes de cotización' : 'Aún no has solicitado cotizaciones'}
        </h2>
        <p>
          {role === 'agricultor' ? 'Cuando un restaurante solicite una cotización, aparecerá aquí para que puedas responder.' : 'Selecciona un proveedor y envía una solicitud para iniciar una negociación.'}
        </p>
      </div>}{(rows || []).map(r => <article className="pro-panel" key={r.id}>
        <h3>#{r.id} · {role === 'restaurante' ? r.agricultor_nombre : r.restaurante_nombre} · {r.estado}</h3>
        <p>
          {r.solicitud}
        </p>
        {r.importe && <p>{money(r.importe)} · {r.respuesta}</p>}
        {role === 'agricultor' && r.estado === 'pendiente' && <form className="pro-form" onSubmit={e => {
        e.preventDefault();
        act(() => api.patch(`gestion/cotizaciones/${r.id}/`, reply[r.id]));
      }}>
          <label>Importe<input 
              required 
              type="number" 
              min="0.01" 
              step=".01" 
              onChange={e => setReply({
            ...reply,
            [r.id]: {
              ...reply[r.id],
              importe: e.target.value
            }
          })} /></label>
          <label>Condiciones<input onChange={e => setReply({
            ...reply,
            [r.id]: {
              ...reply[r.id],
              respuesta: e.target.value
            }
          })} /></label>
          <button className="primary">Responder</button>
        </form>}
        {role === 'restaurante' && r.estado === 'respondida' && <div className="pro-toolbar">
          {['aceptada', 'rechazada'].map(s => <button 
            key={s} 
            className="secondary" 
            onClick={() => act(() => api.patch(`gestion/cotizaciones/${r.id}/`, {
          estado: s
        }))}>
            {s === 'aceptada' ? 'Aceptar propuesta' : 'Rechazar'}
          </button>)}
        </div>}
      </article>)}</>;
}
export function Relations({
  pedidos,
  farmer
}) {
  const key = farmer ? 'restaurante' : 'productor';
  const groups = {};
  pedidos.forEach(p => {
    const id = p[key];
    groups[id] ??= {
      nombre: p[key + '_nombre'],
      n: 0,
      total: 0
    };
    groups[id].n++;
    if (p.estado === 'entregado') groups[id].total += Number(p.total);
  });
  return <>
      <Heading title={farmer ? 'Mis clientes' : 'Mis proveedores'} desc="Relaciones comerciales calculadas a partir de pedidos reales." />
      {!Object.keys(groups).length && <div className="pro-empty-state">
        <Users aria-hidden="true" />
        <h2>
          {farmer ? 'Aún no tienes clientes registrados' : 'Aún no tienes proveedores registrados'}
        </h2>
        <p>Las relaciones comerciales aparecerán aquí cuando existan pedidos registrados.</p>
      </div>}
      <div className="pro-grid">
        {Object.values(groups).map(g => <div className="pro-panel" key={g.nombre}>
          <h3>
            {g.nombre}
          </h3>
          <p>{g.n} pedidos</p>
          <strong>{money(g.total)} entregado</strong>
        </div>)}
      </div>
    </>;
}
