import { useState } from 'react';
const fotos = [[/tomate/, 'cosecha-tomates.jpg'], [/arandano/, 'producto-arandano.jpg'], [/palta|aguacate/, 'producto-palta.jpg'], [/mango/, 'producto-mango.jpg'], [/papa|patata/, 'producto-papa.jpg'], [/cebolla/, 'producto-cebolla.jpg'], [/lechuga/, 'producto-lechuga.jpg'], [/uva/, 'producto-uva.jpg'], [/cafe/, 'producto-cafe.jpg'], [/cacao/, 'producto-cacao.jpg'], [/quinua|quinoa/, 'producto-quinua.jpg'], [/esparrago/, 'producto-esparrago.jpg'], [/fresa|frutilla/, 'producto-fresa.jpg'], [/brocoli/, 'producto-brocoli.jpg'], [/pimiento|morron/, 'producto-pimiento.jpg'], [/naranja/, 'producto-naranja.jpg'], [/mandarina/, 'producto-mandarina.jpg'], [/camote|batata/, 'producto-camote.jpg'], [/ajo/, 'producto-ajo.jpg'], [/jengibre|kion/, 'producto-jengibre.jpg'], [/zanahoria/, 'producto-zanahoria.jpg'], [/maiz|choclo/, 'producto-maiz.jpg'], [/manzana/, 'producto-manzana.jpg']];
export function localPhoto(nombre = '') {
  const n = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const hit = fotos.find(([pattern]) => pattern.test(n));
  return hit ? '/agro/' + hit[1] : '';
}
function Photo({
  sources,
  name,
  className,
  style
}) {
  const [index, setIndex] = useState(0);
  const current = sources[index];
  if (!current) return <span className={className} style={{
    ...style,
    display: 'grid',
    placeItems: 'center',
    background: '#e9ede3',
    color: '#52634b',
    fontSize: 12
  }}>Sin fotografía</span>;
  return <img 
      src={current} 
      alt={current === '/placeholder.svg' ? 'Sin fotografía: ' + name : name} 
      title={current.startsWith('/agro/') ? 'Imagen ilustrativa del producto' : name} 
      loading="lazy" 
      className={className} 
      style={style} 
      onError={() => setIndex(i => i + 1)} />;
}
export default function ProductImage({
  producto,
  className,
  style
}) {
  const p = producto || {};
  const name = p.nombre || 'Producto';
  const local = localPhoto(name);
  const external = typeof p.imagen === 'string' && /^https?:\/\//i.test(p.imagen) && !/source\.unsplash\.com/i.test(p.imagen) ? p.imagen : '';
  const uploaded = typeof p.foto === 'string' && p.foto ? p.foto.startsWith('/') ? new URL(p.foto, import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/').href : p.foto : '';
  const sources = [...new Set([uploaded, ...(p.productor_usuario === 'finca_elsol' || /example\.com\/demo\.jpg|images\.unsplash\.com/i.test(external) ? [local, external] : [external, local]), '/placeholder.svg'].filter(Boolean))];
  return <Photo 
      key={sources.join('|') + '|' + name} 
      sources={sources} 
      name={name} 
      className={className} 
      style={style} />;
}
