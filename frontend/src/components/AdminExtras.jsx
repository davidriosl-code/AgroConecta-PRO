import { LoadingState, EmptyState, ErrorState } from './RequestFeedback';
import { useState, useEffect } from 'react';
import api, { errorText } from '../services/api';
import { Modal, Heading } from './ProWorkspace';
import { fechaLocal } from './Logistica';
export function Verification() {
  const [rows, setRows] = useState(null),
    [selected, setSelected] = useState(null),
    [reason, setReason] = useState(''),
    [msg, setMsg] = useState('');
  function load() {
    setMsg('');
    api.get('gestion/revision/').then(r => setRows(r.data)).catch(e => setMsg(errorText(e)));
  }
  useEffect(load, []);
  async function save(aprobar) {
    try {
      await api.post(`gestion/revision/${selected.id}/`, {
        aprobar,
        motivo: reason
      });
      setSelected(null);
      setMsg('Revisión guardada.');
      load();
    } catch (e) {
      setMsg(errorText(e));
    }
  }
  return <><Heading title="Verificaciones comerciales" desc="Revisa el formulario, registra observaciones y conserva la trazabilidad." />{msg && <p className="notice">
        {msg}
      </p>}{rows === null && !msg && <LoadingState />}{rows === null && msg && <ErrorState message={msg} retry={load} />} {rows?.length === 0 && <EmptyState title="No hay agricultores para revisar" />}<div className="pro-grid">
        {(rows || []).map(p => <article key={p.id} className={'pro-panel ' + (!p.formulario_completo ? 'pro-muted' : '')}>
          <h3>
            {p.nombre_comercial}
          </h3>
          <p>
            {p.distrito || 'Sin distrito'}
          </p>
          <p>
            {p.verificado ? 'Verificado' : p.observacion ? 'Observado' : p.formulario_completo ? 'Pendiente de revisión' : 'Formulario incompleto'}
          </p>
          <button className="secondary" onClick={() => {
          setSelected(p);
          setReason('');
        }}>Revisar formulario</button>
        </article>)}
      </div>{selected && <Modal title={selected.nombre_comercial} close={() => setSelected(null)}>
        <div className="pro-panel">
          <p>Distrito: {selected.distrito || '—'}</p>
          <p>Plazos: {selected.plazo_dias ?? '—'} días + {selected.plazo_extra} adicionales</p>
          <p>Horario: {selected.hora_inicio || '—'} – {selected.hora_fin || '—'}</p>
          <p>Días: {(selected.dias_entrega || []).map(d => ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][d]).join(', ')}</p>
          <p>Cobertura: {(selected.distritos_entrega || []).join(', ')}</p>
          <p>Última revisión: {fechaLocal(selected.revisado_en)}</p>
          <p>
            {selected.observacion}
          </p>
        </div>
        <label>Observación (obligatoria al rechazar)<textarea value={reason} onChange={e => setReason(e.target.value)} /></label>
        <div className="pro-toolbar">
          <button 
            className="primary" 
            disabled={!selected.formulario_completo} 
            onClick={() => save(true)}>Aprobar</button>
          <button 
            className="secondary" 
            disabled={!reason.trim()} 
            onClick={() => save(false)}>Observar / rechazar</button>
        </div>
        {msg && <p className="notice">
          {msg}
        </p>}
      </Modal>}</>;
}
export function Audit() {
  const [rows, setRows] = useState(null),
    [msg, setMsg] = useState('');
  function load() {
    setMsg('');
    api.get('gestion/auditoria/').then(r => setRows(r.data)).catch(e => setMsg(errorText(e)));
  }
  useEffect(load, []);
  return <><Heading title="Auditoría administrativa" desc="Historial de acciones registradas desde la administración." />{msg && <p className="notice">
        {msg}
      </p>}{rows === null && !msg && <LoadingState text="Cargando auditoría…" />}{rows === null && msg && <ErrorState message={msg} retry={load} />} {rows?.length === 0 && <EmptyState title="Sin registros de auditoría" description="Las acciones administrativas se registrarán aquí." />}<div className="pro-panel pro-table">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Administrador</th>
              <th>Acción</th>
              <th>Registro</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {(rows || []).map((r, i) => <tr key={i}>
              <td>
                {fechaLocal(r.creado)}
              </td>
              <td>
                {r.actor__username || 'Sistema'}
              </td>
              <td>
                {r.accion}
              </td>
              <td>
                {r.objetivo}
              </td>
              <td>
                {r.detalle}
              </td>
            </tr>)}
          </tbody>
        </table>
      </div></>;
}
