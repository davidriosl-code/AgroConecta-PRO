// Shared request lifecycle. Only user-facing requests contribute to the UI.
let snapshot = {
  pending: 0,
  messages: []
};
let sequence = 0;
const listeners = new Set();
function update(next) {
  snapshot = next;
  listeners.forEach(fn => fn());
}
export const subscribe = fn => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const getSnapshot = () => snapshot;
export function beginRequest(config) {
  if (config.feedbackSilent) return;
  config.agroFeedbackActive = true;
  update({
    ...snapshot,
    pending: snapshot.pending + 1
  });
}
export function dismissFeedback(id) {
  update({
    ...snapshot,
    messages: snapshot.messages.filter(m => m.id !== id)
  });
}
export function notify(kind, text) {
  if (!text) return;
  const id = ++sequence;
  update({
    ...snapshot,
    messages: [...snapshot.messages.filter(m => m.text !== text), {
      id,
      kind,
      text
    }].slice(-4)
  });
  if (kind === 'success') setTimeout(() => dismissFeedback(id), 4500);
}
export function endRequest(config, error, cancelled = false) {
  if (!config?.agroFeedbackActive) return;
  config.agroFeedbackActive = false;
  update({
    ...snapshot,
    pending: Math.max(0, snapshot.pending - 1)
  });
  if (cancelled) return;
  if (error) notify('error', error);else if (['post', 'put', 'patch', 'delete'].includes((config.method || 'get').toLowerCase())) notify('success', 'Operación completada correctamente.');
}
