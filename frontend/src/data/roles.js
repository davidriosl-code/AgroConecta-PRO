export function roleOf(user) {
  return user?.is_staff && user?.is_superuser ? 'administrador' : user?.perfil?.rol || null;
}
export const roleLabel = {
  administrador: 'ADMINISTRADOR',
  productor: 'AGRICULTOR',
  restaurante: 'RESTAURANTE'
};
export const rolePath = {
  administrador: '/administrador',
  productor: '/productor',
  restaurante: '/restaurante'
};
export function panelFor(user) {
  return rolePath[roleOf(user)] || '/login';
}
