import { LoadingState, ErrorState } from './RequestFeedback';
import { useEffect, useRef, useState } from 'react';
import api, { errorText } from '../services/api';
import { CalendarDays, MapPin, Clock, ShieldCheck, ClipboardList, X, CheckCircle2 } from 'lucide-react';
import './logistica.css';
export const fechaLocal = v => v ? new Date(v).toLocaleString('es-PE', {
  timeZone: 'America/Lima',
  dateStyle: 'medium',
  timeStyle: 'short'
}) : 'Sin fecha asignada';
const days = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const fullDays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
function payload(p, agricultor) {
  return agricultor ? {
    distrito: p.distrito,
    plazo_dias: p.plazo_dias === null || p.plazo_dias === '' ? null : Number(p.plazo_dias),
    plazo_extra: Number(p.plazo_extra),
    dias_entrega: p.dias_entrega,
    distritos_entrega: p.distritos_entrega,
    hora_inicio: p.hora_inicio,
    hora_fin: p.hora_fin
  } : {
    distrito: p.distrito
  };
}
function Distrito({
  value,
  onChange,
  districts
}) {
  return <label className="lgm-field">Distrito de Arequipa<select 
        required 
        value={value || ''} 
        onChange={e => onChange(e.target.value)}>
        <option value="">Seleccionar distrito</option>
        {districts.map(d => <option key={d}>
          {d}
        </option>)}
      </select></label>;
}
export default function Logistica({
  agricultor = false,
  onChange
}) {
  const [p, setP] = useState(null),
    [draft, setDraft] = useState(null),
    [districts, setDistricts] = useState([]),
    [msg, setMsg] = useState(''),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState('');
  const dialog = useRef(null),
    trigger = useRef(null);
  useEffect(() => {
    let active = true;
    api.get('logistica/mia/').then(r => {
      if (active) {
        setP(r.data.perfil);
        setDistricts(r.data.distritos);
        onChange?.(r.data.perfil);
      }
    }).catch(e => {
      if (active) setMsg(errorText(e));
    });
    return () => {
      active = false;
    };
  }, []);
  const isOpen = !!draft;
  useEffect(() => {
    if (isOpen && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [isOpen]);
  const set = (k, v) => setDraft(x => ({
    ...x,
    [k]: v
  }));
  const toggle = (k, v) => setDraft(x => ({
    ...x,
    [k]: (x[k] || []).includes(v) ? x[k].filter(a => a !== v) : [...(x[k] || []), v]
  }));
  function open() {
    setDraft({
      ...p,
      dias_entrega: [...(p.dias_entrega || [])],
      distritos_entrega: [...(p.distritos_entrega || [])]
    });
    setErr('');
    setMsg('');
    setSearch('');
  }
  function close() {
    if (!busy) dialog.current?.close();
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const data = agricultor ? draft : p;
    if (!data) return;
    setErr('');
    setMsg('');
    if (agricultor) {
      if (!data.dias_entrega.length) {
        setErr('Selecciona al menos un día de entrega.');
        return;
      }
      if (!data.distritos_entrega.length) {
        setErr('Selecciona al menos un distrito de cobertura.');
        return;
      }
      if (!data.hora_inicio || !data.hora_fin || data.hora_fin.slice(0, 5) <= data.hora_inicio.slice(0, 5)) {
        setErr('La hora de cierre debe ser posterior a la hora de inicio.');
        return;
      }
    }
    setBusy(true);
    try {
      const r = await api.put('logistica/mia/', payload(data, agricultor));
      setP(r.data);
      onChange?.(r.data);
      if (agricultor) dialog.current?.close();
      setMsg(agricultor ? r.data.verificado ? 'Perfil logístico guardado. Tu verificación continúa activa.' : 'Formulario guardado. Espera la aprobación del administrador.' : 'Distrito guardado. Disponibilidad actualizada.');
    } catch (e) {
      const message = errorText(e);
      if (agricultor) setErr(message);else setMsg(message);
    } finally {
      setBusy(false);
    }
  }
  if (!p) return msg ? <ErrorState message={msg} retry={() => window.location.reload()} /> : <LoadingState text="Cargando logística…" />;
  if (!agricultor) return <section className="panel mt-6 lg-form">
      <header>
        <div>
          <span className="lg-label">UBICACIÓN DE ENTREGA</span>
          <h2>¿En qué distrito recibes tus compras?</h2>
        </div>
        <span className={'lg-status ' + (p.distrito ? 'ok' : '')}>
          {p.distrito ? 'Distrito registrado' : 'Distrito pendiente'}
        </span>
      </header>
      <form onSubmit={save}>
        <div className="lg-fields">
          <Distrito 
            value={p.distrito} 
            onChange={v => setP(x => ({
          ...x,
          distrito: v
        }))} 
            districts={districts} />
        </div>
        <button className="primary mt-4" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar distrito'}
        </button>
        {msg && <p role="status" className="notice">
          {msg}
        </p>}
      </form>
    </section>;
  const verified = p.formulario_completo && p.verificado;
  const status = verified ? 'Verificado' : p.formulario_completo ? 'Pendiente de revisión' : 'Formulario incompleto';
  const filtered = districts.filter(d => d.toLocaleLowerCase('es').normalize('NFD').replace(/\p{Diacritic}/gu, '').includes(search.toLocaleLowerCase('es').normalize('NFD').replace(/\p{Diacritic}/gu, '')));
  return <section className={'panel mt-6 lgm-summary ' + (!p.formulario_completo ? 'lg-muted' : '')}>
   
      <div className="lgm-summary-head">
        <div className="lgm-symbol">
          <ClipboardList size={25} />
        </div>
        <div className="lgm-summary-copy">
          <span className="lg-label">PERFIL LOGÍSTICO</span>
          <h2>Disponibilidad y cobertura</h2>
          <p>Organiza tus entregas y permite que los restaurantes conozcan tus condiciones.</p>
        </div>
        <span className={'lg-status ' + (verified ? 'ok' : '')}>{verified && <ShieldCheck size={14} />} {status}</span>
      </div>
   
      {!verified && <p className="lgm-warning">{p.formulario_completo ? 'Tu formulario está en revisión.' : 'Completa el formulario obligatorio.'} Tus productos no estarán visibles para los restaurantes hasta que el administrador te verifique.</p>}
   
      {p.formulario_completo && <div className="lgm-overview">
        <div>
          <MapPin size={18} />
          <div>
            <small>Distrito de producción</small>
            <strong>
              {p.distrito}
            </strong>
          </div>
        </div>
        <div>
          <Clock size={18} />
          <div>
            <small>Anticipación mínima</small>
            <strong>{p.plazo_dias} día(s)</strong>
          </div>
        </div>
        <div>
          <CalendarDays size={18} />
          <div>
            <small>Días de entrega</small>
            <strong>
              {(p.dias_entrega || []).map(d => days[d]).join(' · ')}
            </strong>
          </div>
        </div>
      </div>}
   
      <div className="lgm-summary-actions">
        <button 
          ref={trigger} 
          type="button" 
          className="lgm-main-button" 
          onClick={open}>
          <ClipboardList size={18} />
          {p.formulario_completo ? 'Editar formulario' : 'Completar formulario'}
        </button>
      </div>
   
      {msg && <p role="status" className="lgm-success">
        <CheckCircle2 size={18} />
        {msg}
      </p>}
   
      <dialog 
        ref={dialog} 
        className="lgm-dialog" 
        aria-labelledby="lgm-title" 
        onCancel={e => {
      if (busy) e.preventDefault();
    }} 
        onClose={() => {
      setDraft(null);
      setErr('');
      trigger.current?.focus();
    }}>
    
        {draft && <form onSubmit={save} className="lgm-form">
      
          <header className="lgm-dialog-head">
            <div>
              <span className="lg-label">AGRICULTOR · VERIFICACIÓN</span>
              <h2 id="lgm-title">Configura tus entregas</h2>
              <p>Completa los datos para mostrar tu disponibilidad a los restaurantes.</p>
            </div>
            <button 
              type="button" 
              aria-label="Cerrar formulario" 
              className="lgm-close" 
              disabled={busy} 
              onClick={close}>
              <X size={22} />
            </button>
          </header>
      
          <div className="lgm-body">
       
            <fieldset className="lgm-section" disabled={busy}>
              <legend><span>01</span> Ubicación y plazos</legend>
              <p>Indica dónde produces y cuánto tiempo necesitas para preparar un pedido.</p>
              <div className="lgm-grid">
                <div className="lgm-wide">
                  <Distrito 
                    value={draft.distrito} 
                    onChange={v => set('distrito', v)} 
                    districts={districts} />
                </div>
                <label className="lgm-field">Anticipación mínima (días)<input 
                    type="number" 
                    required 
                    min="0" 
                    max="14" 
                    value={draft.plazo_dias ?? ''} 
                    onChange={e => set('plazo_dias', e.target.value)} /><small>Tiempo mínimo antes de la entrega.</small></label>
                <label className="lgm-field">Días extra para otros distritos<input 
                    required 
                    type="number" 
                    min="0" 
                    max="14" 
                    value={draft.plazo_extra ?? 1} 
                    onChange={e => set('plazo_extra', e.target.value)} /><small>Tiempo adicional fuera de tu distrito.</small></label>
              </div>
            </fieldset>
       
            <fieldset className="lgm-section" disabled={busy}>
              <legend><span>02</span> Días y horarios disponibles</legend>
              <p>Selecciona los días en los que puedes entregar pedidos.</p>
              <div className="lgm-days">
                {fullDays.map((d, i) => <button 
                  type="button" 
                  key={d} 
                  aria-label={d} 
                  aria-pressed={draft.dias_entrega.includes(i)} 
                  className={draft.dias_entrega.includes(i) ? 'selected' : ''} 
                  onClick={() => toggle('dias_entrega', i)}>
                  {days[i]}
                </button>)}
              </div>
              <div className="lgm-grid">
                <label className="lgm-field">Hora de inicio<input 
                    type="time" 
                    step="3600" 
                    required 
                    value={draft.hora_inicio?.slice(0, 5) || ''} 
                    onChange={e => set('hora_inicio', e.target.value)} /></label>
                <label className="lgm-field">Hora de cierre<input 
                    type="time" 
                    step="3600" 
                    required 
                    value={draft.hora_fin?.slice(0, 5) || ''} 
                    onChange={e => set('hora_fin', e.target.value)} /></label>
              </div>
              <p className="lgm-hint"><Clock size={16} /> Usa horas completas. Cada turno dura {p.duracion_turno || 1} hora(s).</p>
            </fieldset>
       
            <fieldset className="lgm-section" disabled={busy}>
              <legend><span>03</span> Distritos de cobertura</legend>
              <p>Marca los distritos de Arequipa donde puedes entregar tus productos.</p>
              <div className="lgm-coverage-tools">
                <label className="lgm-field">Buscar distrito<input 
                    type="search" 
                    value={search} 
                    placeholder="Ej. Yanahuara" 
                    onChange={e => setSearch(e.target.value)} /></label>
                <span>{draft.distritos_entrega.length} seleccionados</span>
              </div>
              <div className="lgm-coverage">
                {filtered.map(d => <label key={d} className={'lgm-check ' + (draft.distritos_entrega.includes(d) ? 'selected' : '')}>
                  <input 
                    type="checkbox" 
                    checked={draft.distritos_entrega.includes(d)} 
                    onChange={() => toggle('distritos_entrega', d)} />
                  <span>
                    {d}
                  </span>
                </label>)}
                {!filtered.length && <p>No se encontraron distritos.</p>}
              </div>
            </fieldset>
       
            {verified && <p className="lgm-hint">Si cambias las condiciones de entrega, el administrador deberá aprobarlas nuevamente.</p>}
      
          </div>
      
          <footer className="lgm-footer">
            {err && <p role="alert" className="lgm-error">
              {err}
            </p>}
            <div>
              <button 
                type="button" 
                className="lgm-cancel" 
                disabled={busy} 
                onClick={close}>Cancelar</button>
              <button 
                className="lgm-main-button" 
                type="submit" 
                disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar formulario'}
              </button>
            </div>
          </footer>
    
        </form>}
   
      </dialog>
 
    </section>;
}
export function Proveedores({
  items,
  selected,
  onSelect,
  distrito
}) {
  return <section className="lg-providers mt-6">
      <h2 className="section-title">Compara agricultores</h2>
      <p className="section-subtitle">
        {distrito ? `Entregas disponibles para ${distrito} · hora de Perú` : 'Registra tu distrito para consultar proveedores.'}
      </p>
      {!items.length ? <p className="notice">No hay agricultores verificados con cobertura en tu distrito.</p> : <div className="lg-provider-grid">
        <button className={'lg-provider ' + (!selected ? 'chosen' : '')} onClick={() => onSelect('')}>
          <strong>Todos los proveedores</strong>
          <small>Ver productos de los agricultores con cobertura</small>
        </button>
        {items.map(p => <button 
          key={p.id} 
          className={'lg-provider ' + (String(p.id) === String(selected) ? 'chosen' : '')} 
          onClick={() => onSelect(String(p.id))}>
          <span className="lg-status ok"><ShieldCheck size={14} /> Verificado</span>
          <strong>
            {p.nombre}
          </strong>
          <small><MapPin size={14} /> {p.distrito} · {p.plazo} día(s) mínimo</small>
          <small><Clock size={14} /> {String(p.hora_inicio).slice(0, 5)} – {String(p.hora_fin).slice(0, 5)}</small>
          <small><CalendarDays size={14} /> {p.proximo ? fechaLocal(p.proximo) : 'Sin turnos próximos'}</small>
          <small>
            {p.dias.map(d => days[d]).join(' · ')}
          </small>
        </button>)}
      </div>}
    </section>;
}
export function Cola({
  pedidos
}) {
  const sorted = pedidos.filter(p => ['pendiente', 'confirmado', 'preparando', 'en_camino'].includes(p.estado)).sort((a, b) => (a.entrega_estimada || '9999').localeCompare(b.entrega_estimada || '9999') || a.id - b.id);
  return <section className="panel mt-6">
      <span className="lg-label">AGENDA DE ENTREGAS</span>
      <h2 className="section-title">Cola de pedidos</h2>
      <p className="section-subtitle">Orden por fecha y hora solicitada. Confirma desde el detalle de cada pedido.</p>
      <div className="lg-table">
        <table>
          <thead>
            <tr>
              <th>Turno</th>
              <th>Restaurante</th>
              <th>Distrito</th>
              <th>Entrega aproximada</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p, i) => <tr key={p.id}>
              <td>
                <a href={`/productor/pedidos#pedido-${p.id}`} style={{
                textDecoration: "underline"
              }}>{i + 1} · #{p.id}</a>
              </td>
              <td>
                {p.restaurante_nombre}
              </td>
              <td>
                {p.distrito_entrega || '—'}
              </td>
              <td>
                {fechaLocal(p.entrega_estimada)}
              </td>
              <td>
                {p.estado}
              </td>
            </tr>)}
          </tbody>
        </table>
        {!sorted.length && <p>No hay pedidos pendientes ni confirmados.</p>}
      </div>
    </section>;
}
