import ProductImage from './ProductImage';
import { useState } from 'react';
import { Modal, estados, money } from './ProWorkspace';
import { fechaLocal } from './Logistica';
import api, { errorText } from '../services/api';
import { CheckCircle2, ClipboardList, MessageSquareText, PackageCheck, Truck, XCircle } from 'lucide-react';
function estadoClase(estado) {
  return {
    pendiente: 'bg-amber-100 text-amber-800',
    confirmado: 'bg-sky-100 text-sky-800',
    entregado: 'bg-emerald-100 text-emerald-800',
    cancelado: 'bg-rose-100 text-rose-800'
  }[estado] || 'bg-slate-100 text-slate-700';
}
export default function Pedidos({
  pedidos,
  rol,
  recargar,
  repetir
}) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState({});
  const [comments, setComments] = useState({});
  const [extra, setExtra] = useState(null),
    [turns, setTurns] = useState([]),
    [turn, setTurn] = useState(''),
    [chat, setChat] = useState([]),
    [text, setText] = useState('');
  async function open(p, mode) {
    setMsg('');
    setExtra({
      p,
      mode
    });
    setTurn('');
    setChat([]);
    setTurns([]);
    try {
      const r = await api.get(`gestion/pedidos/${p.id}/${mode === 'chat' ? 'chat' : 'reprogramar'}/`);
      if (mode === 'chat') setChat(r.data);else setTurns(r.data);
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  async function proposal(p, action) {
    try {
      await api.post(`gestion/pedidos/${p.id}/reprogramar/`, {
        accion: action,
        fecha: turn
      });
      setExtra(null);
      await recargar();
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  async function send() {
    try {
      await api.post(`gestion/pedidos/${extra.p.id}/chat/`, {
        texto: text
      });
      setText('');
      await open(extra.p, 'chat');
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  async function accion(id, estado) {
    setBusy(true);
    setMsg('');
    try {
      await api.patch(`pedidos/${id}/`, {
        estado
      });
      await recargar();
      setMsg(`Pedido #${id} actualizado a ${estado}.`);
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function enviarResena(id) {
    setBusy(true);
    setMsg('');
    try {
      await api.post(`pedidos/${id}/resena/`, {
        calificacion: Number(rating[id] || 5),
        comentario: comments[id] || ''
      });
      await recargar();
      setMsg(`Reseña del pedido #${id} registrada correctamente.`);
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return <section className="mt-10">
      
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        
        <div>
          
          <span className="chip">Gestión de pedidos</span>
          
          <h2 className="section-title mt-3">
            {rol === 'productor' ? 'Pedidos recibidos' : 'Historial de pedidos'}
          </h2>
          
          <p className="section-subtitle">
            
            {rol === 'productor' ? 'Confirma, entrega o cancela pedidos de tus clientes.' : 'Haz seguimiento de cada pedido y califica el servicio recibido.'}
          
          </p>
        
        </div>
        
        <div className="stat-card min-w-[150px]">
          
          <p className="metric">
            {pedidos.length}
          </p>
          
          <p className="metric-label">Pedidos registrados</p>
        
        </div>
      
      </div>

      
      {msg && <p className="notice">
        {msg}
      </p>}

      
      {!pedidos.length ? <div className="empty-state">
          
        <ClipboardList className="mb-3 h-10 w-10 text-emerald-700" />
          
        <h3 className="text-lg font-bold text-slate-900">Aún no hay pedidos</h3>
          
        <p className="mt-2 max-w-md text-slate-500">
            
          {rol === 'productor' ? 'Cuando un restaurante realice una compra, aparecerá aquí para que la gestiones.' : 'Tus pedidos confirmados aparecerán aquí junto a su estado y detalle.'}
          
        </p>
        
      </div> : <div className="grid gap-4">
          
        {pedidos.map(p => <article 
          id={`pedido-${p.id}`} 
          key={p.id} 
          className="panel" 
          style={{
        scrollMarginTop: 100
      }}>
              
          <div className="flex flex-wrap items-start justify-between gap-4">
                
            <div>
                  
              <div className="flex flex-wrap items-center gap-2">
                    
                <h3 className="text-xl font-bold text-slate-900">Pedido #{p.id}</h3>
                    
                <span className={`status-badge ${estadoClase(p.estado)}`}>
                  {estados[p.estado] || p.estado}
                </span>
                  
              </div>
                  
              <p className="mt-2 text-sm text-slate-500">
                    
                {rol === 'productor' ? `Restaurante: ${p.restaurante_nombre}` : `Productor: ${p.productor_nombre}`}
                  
              </p>
                  
              <p className="mt-1 text-sm text-slate-400">
                {new Date(p.fecha).toLocaleString('es-PE')}
              </p>
              <p className="mt-2 font-semibold text-emerald-900">Entrega aproximada: {fechaLocal(p.entrega_estimada)}</p>
              <p className="text-sm">Distrito de entrega: {p.distrito_entrega || '—'}</p>
                
            </div>
                
            <div className="rounded-2xl bg-emerald-50 px-4 py-3 text-right">
                  
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Total</p>
                  
              <p className="text-2xl font-black text-emerald-900">S/ {p.total}</p>
                
            </div>
              
          </div>

              
          <div className="pro-timeline">
            {['pendiente', 'confirmado', 'preparando', 'en_camino', 'entregado'].map((s, i) => <span key={s} className={p.estado !== 'cancelado' && i <= ['pendiente', 'confirmado', 'preparando', 'en_camino', 'entregado'].indexOf(p.estado) ? 'done' : ''}>
              {estados[s]}
            </span>)}
          </div>
              
          {p.vence_en && p.estado === 'pendiente' && <p>Confirmar antes de {fechaLocal(p.vence_en)}</p>}
          {p.motivo_cancelacion && <p>
            {p.motivo_cancelacion}
          </p>}
          <p>Envío: {money(p.costo_envio)} · Duración del turno: {p.turno_duracion || 1} h</p>
              
          {p.historial?.length > 0 && <details>
            <summary>Historial de cambios</summary>
            {p.historial.map((h, i) => <p key={i}>{fechaLocal(h.creado)} · {estados[h.estado]} · {h.detalle}</p>)}
          </details>}
              
          <div className="soft-divider my-5" />

              
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-2">
                
            {p.detalles.map(d => <div key={d.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    
              <div className="flex items-center gap-4">
                      
                <ProductImage producto={d.producto_info} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                      
                <div className="min-w-0 flex-1">
                        
                  <p className="font-bold text-slate-900">
                    {d.producto_info.nombre}
                  </p>
                        
                  <p className="mt-1 text-sm text-slate-500">Cantidad: {d.cantidad} {d.unidad || d.producto_info.unidad}</p>
                        
                  <p className="mt-1 text-sm text-slate-500">Precio unitario: S/ {d.precio_unitario}</p>
                        
                  <p className="mt-1 text-xs text-slate-400">
                    {d.producto_info.productor_nombre}
                  </p>
                  {d.lote && <p className="text-sm">Lote: {d.lote} · {d.origen || "Sin origen indicado"} · {d.fecha_cosecha || "Sin fecha"}</p>}
                      
                </div>
                    
              </div>
                  
            </div>)}
              
          </div>

              
          <div className="mt-5 flex flex-wrap gap-3">
                
            {rol === 'productor' && p.estado === 'pendiente' && <button 
              className="primary" 
              disabled={busy} 
              onClick={() => accion(p.id, 'confirmado')}>
                    <CheckCircle2 className="h-4 w-4" />
                    Confirmar pedido
                  </button>}

                
            {rol === 'productor' && p.estado === 'confirmado' && <button 
              className="primary" 
              disabled={busy} 
              onClick={() => accion(p.id, 'preparando')}>
                    <Truck className="h-4 w-4" />
                    Iniciar preparación
                  </button>}

                
            {rol === 'productor' && p.estado === 'preparando' && <button 
              className="primary" 
              disabled={busy} 
              onClick={() => accion(p.id, 'en_camino')}>Despachar pedido</button>}
                
            {rol === 'restaurante' && p.estado === 'en_camino' && <button 
              className="primary" 
              disabled={busy} 
              onClick={() => accion(p.id, 'entregado')}>Confirmar recepción</button>}
                
            <button className="secondary" onClick={() => open(p, 'chat')}>Chat del pedido</button>
                
            {rol === 'productor' && ['pendiente', 'confirmado', 'preparando'].includes(p.estado) && <button className="secondary" onClick={() => open(p, 'fecha')}>Proponer nueva fecha</button>}
                
            {rol === 'restaurante' && repetir && <button className="secondary" onClick={() => repetir(p)}>Repetir pedido</button>}
                
            {(p.estado === 'pendiente' || rol === 'productor' && ['confirmado', 'preparando'].includes(p.estado)) && <button 
              className="danger" 
              disabled={busy} 
              onClick={() => accion(p.id, 'cancelado')}>
                    <XCircle className="h-4 w-4" />
                    Cancelar
                  </button>}
              
          </div>

              
          {p.propuesta_entrega && <div className="notice">Propuesta: {fechaLocal(p.propuesta_entrega)} {rol === 'restaurante' && <><button className="secondary" onClick={() => proposal(p, 'aceptar')}>Aceptar</button> <button className="secondary" onClick={() => proposal(p, 'rechazar')}>Rechazar</button></>}</div>}
              
          {p.resena ? <div className="success mt-5">
                  
            <div className="mb-1 flex items-center gap-2 font-semibold">
                    <PackageCheck className="h-4 w-4" />
                    Reseña publicada
                  </div>
                  
            <p>Calificación: {p.resena.calificacion}/5</p>
                  
            <p className="mt-1">Comentario: {p.resena.comentario || 'Sin comentario adicional.'}</p>
                
          </div> : rol === 'restaurante' && p.estado === 'entregado' ? <div className="mt-5 rounded-[24px] border border-emerald-100 bg-emerald-50/60 p-4">
                  
            <div className="mb-3 flex items-center gap-2 text-emerald-900">
                    
              <MessageSquareText className="h-5 w-5" />
                    
              <h4 className="font-bold">Registrar reseña</h4>
                  
            </div>
                  
            <div className="grid gap-3 md:grid-cols-[160px_1fr_200px]">
                    
              <select 
                aria-label="Calificación" 
                value={rating[p.id] || 5} 
                onChange={e => setRating({
              ...rating,
              [p.id]: e.target.value
            })}>
                      
                {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n}/5</option>)}
                    
              </select>
                    
              <input 
                placeholder="Comentario del pedido" 
                value={comments[p.id] || ''} 
                onChange={e => setComments({
              ...comments,
              [p.id]: e.target.value
            })} />
                    
              <button 
                className="secondary" 
                disabled={busy} 
                onClick={() => enviarResena(p.id)}>
                      Enviar reseña
                    </button>
                  
            </div>
                
          </div> : null}
            
        </article>)}
        
      </div>}
      
      {extra && <Modal title={extra.mode === 'chat' ? `Chat del pedido #${extra.p.id}` : 'Reprogramar entrega'} close={() => setExtra(null)}>
        {extra.mode === 'chat' ? <>
          <div>
            {chat.map((m, i) => <div className="pro-line" key={i}>
              <strong>
                {m.autor__username}
              </strong>
              <p>
                {m.texto}
              </p>
              <small>
                {fechaLocal(m.creado)}
              </small>
            </div>)}
          </div>
          <form className="pro-toolbar" onSubmit={e => {
          e.preventDefault();
          send();
        }}>
            <input 
              required 
              maxLength={1000} 
              value={text} 
              onChange={e => setText(e.target.value)} 
              placeholder="Escribir mensaje" />
            <button className="primary">Enviar</button>
          </form>
          <button className="secondary" onClick={() => open(extra.p, 'chat')}>Actualizar chat</button>
        </> : <>
          <p>El turno original se mantiene hasta que el restaurante acepte y el nuevo horario siga disponible.</p>
          <select value={turn} onChange={e => setTurn(e.target.value)}>
            <option value="">Seleccionar turno</option>
            {turns.map(t => <option key={t} value={t}>
              {fechaLocal(t)}
            </option>)}
          </select>
          <button 
            className="primary mt-3" 
            disabled={!turn} 
            onClick={() => proposal(extra.p, 'proponer')}>Enviar propuesta</button>
        </>}
        {msg && <p className="notice">
          {msg}
        </p>}
      </Modal>}
    
    </section>;
}
