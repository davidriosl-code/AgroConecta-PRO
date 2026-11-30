import { useSyncExternalStore } from 'react';
import { LoaderCircle, CheckCircle2, AlertCircle, Inbox, X } from 'lucide-react';
import { subscribe, getSnapshot, dismissFeedback } from '../services/requestFeedback';
import './requestFeedback.css';
export function LoadingState({
  text = 'Cargando información…'
}) {
  return <div 
      className="agro-feedback-state agro-loading" 
      role="status" 
      aria-live="polite">
      
      
      <LoaderCircle 
        className="agro-spin" 
        size={24} 
        aria-hidden="true" />
      
      
      <span>
        
        
        {text}
      
      
      </span>
    
    
    </div>;
}
export function EmptyState({
  title = 'No hay registros',
  description = 'Los registros aparecerán aquí cuando estén disponibles.',
  action
}) {
  return <section className="agro-feedback-state agro-empty">
      
      
      <Inbox size={28} aria-hidden="true" />
      
      
      <h3>
        
        
        {title}
      
      
      </h3>
      
      
      <p>
        
        
        {description}
      
      
      </p>
      
      
      {action}
    
    
    </section>;
}
export function ErrorState({
  message,
  retry
}) {
  return <section className="agro-feedback-state agro-error" role="alert">
      
      
      <AlertCircle size={24} aria-hidden="true" />
      
      
      <h3>No se pudo cargar la información</h3>
      
      
      <p>
        
        
        {message}
      
      
      </p>
      
      
      {retry && <button className="secondary" onClick={retry}>Reintentar</button>}
    
    
    </section>;
}
export function RequestFeedback() {
  const {
    pending,
    messages
  } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return <>
      
      
      <div 
        className="agro-request-progress" 
        role="status" 
        aria-live="polite">
        
        
        {pending > 0 && <>
          
          
          <span className="agro-progress-line" />
          
          
          <span className="agro-progress-label"><LoaderCircle className="agro-spin" size={15} /> Procesando solicitud…</span>
        
        
        </>}
      
      
      </div>
      
      
      <div className="agro-toast-stack">
        
        
        {messages.map(m => <div 
          key={m.id} 
          className={'agro-toast ' + m.kind} 
          role={m.kind === 'error' ? 'alert' : 'status'}>
          
          
          {m.kind === 'error' ? <AlertCircle size={21} /> : <CheckCircle2 size={21} />}
          
          
          <div>
            
            
            <strong>
              
              
              {m.kind === 'error' ? 'No se pudo completar' : 'Operación exitosa'}
            
            
            </strong>
            
            
            <p>
              
              
              {m.text}
            
            
            </p>
          
          
          </div>
          
          
          <button 
            type="button" 
            onClick={() => dismissFeedback(m.id)} 
            aria-label="Cerrar mensaje">
            
            
            <X size={18} />
          
          
          </button>
        
        
        </div>)}
      
      
      </div>
    
    
    </>;
}
