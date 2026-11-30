import { LoadingState, EmptyState, ErrorState } from '../components/RequestFeedback';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowLeft, Search, Pause, Play, Tractor, Store, ShieldCheck } from 'lucide-react';
import api, { errorText } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { panelFor } from '../data/roles';
import ProductCard from '../components/ProductCard';
import './catalogoAgro.css';
const slides = [{
  image: 'alianza-andina.jpg',
  label: '01 / COMERCIO DIRECTO',
  title: 'Del campo peruano a tu negocio.',
  text: 'Conectamos agricultores y restaurantes para comprar y vender sin intermediarios.'
}, {
  image: 'portada-principal.jpg',
  label: '02 / ORIGEN',
  title: 'Una cosecha, muchas oportunidades.',
  text: 'Descubre la diversidad de los productos del campo y encuentra tu próximo proveedor.'
}, {
  image: 'abundancia-mercado.jpg',
  label: '03 / ABASTECIMIENTO',
  title: 'Frescura que empieza en la tierra.',
  text: 'Consulta los productos disponibles, sus precios y existencias.'
}];
const familias = [['Todos', ''], ['Frutas', 'arándan|arandan|palta|uva|mango|fresa|naranja|mandarina|manzana'], ['Hortalizas', 'tomate|lechuga|zanahoria|cebolla|brócoli|brocoli|pimiento|espárrago|esparrago|ajo|jengibre'], ['Andinos y granos', 'papa|quinua|camote|maíz|maiz'], ['Especialidades', 'café|cafe|cacao']];
const stories = [{
  img: 'cosecha-tomates.jpg',
  name: 'El valor de una buena cosecha',
  label: '01 / PRODUCTOS',
  text: 'Encuentra alimentos frescos para tu cocina y consulta su disponibilidad directamente en el mercado.'
}, {
  img: 'visita-tecnica.jpg',
  name: 'Conocer el origen',
  label: '02 / CAMPO',
  text: 'El trabajo de los agricultores es el punto de partida de cada producto.'
}, {
  img: 'agricultura-inteligente.jpg',
  name: 'Un mercado que conecta',
  label: '03 / TECNOLOGÍA',
  text: 'La digitalización facilita la publicación de productos y la gestión de pedidos.'
}];
export default function Catalogo() {
  const {
    user
  } = useAuth();
  const {
    hash
  } = useLocation();
  const [productos, setProductos] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [q, setQ] = useState(''),
    [familia, setFamilia] = useState('Todos'),
    [slide, setSlide] = useState(0),
    [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  async function cargar() {
    setLoading(true);
    setError('');
    try {
      let next = 'productos/',
        all = [];
      const seen = new Set();
      while (next && !seen.has(next)) {
        seen.add(next);
        const r = await api.get(next);
        if (Array.isArray(r.data)) {
          all.push(...r.data);
          break;
        }
        all.push(...(r.data.results || []));
        next = r.data.next || null;
      }
      setProductos(all);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    cargar();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setSlide(x => (x + 1) % slides.length), 8500);
    return () => clearInterval(timer);
  }, [playing]);
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      el?.scrollIntoView({
        block: 'start'
      });
    }
  }, [hash]);
  const filtrados = useMemo(() => {
    const pattern = familias.find(f => f[0] === familia)?.[1];
    return productos.filter(p => (!pattern || new RegExp(pattern, 'i').test(p.nombre)) && `${p.nombre} ${p.descripcion} ${p.productor_nombre}`.toLowerCase().includes(q.toLowerCase()));
  }, [productos, q, familia]);
  const panel = user ? panelFor(user) : '/register';
  const productores = new Set(productos.map(p => p.productor)).size;
  const hero = slides[slide];
  function move(delta) {
    setSlide(x => (x + delta + slides.length) % slides.length);
    setPlaying(false);
  }
  return <main className="agro-home">
<section className="editorial-hero" aria-label="Presentación de AgroConecta">
        <div className="editorial-hero-photo">
          {slides.map((s, i) => <img 
            key={s.image} 
            src={'/agro/' + s.image} 
            className={i === slide ? 'active' : ''} 
            alt="" 
            aria-hidden="true" 
            loading={i === 0 ? 'eager' : 'lazy'} />)}
        </div>
        <div className="editorial-hero-copy">
          <span className="editorial-kicker">
            {hero.label}
          </span>
          <h1>
            {hero.title}
          </h1>
          <p>
            {hero.text}
          </p>
          <a href="#mercado" className="brand-button">Explorar el mercado <ArrowRight size={18} /></a>
          <div className="slide-controls">
            <button 
              type="button" 
              onClick={() => move(-1)} 
              aria-label="Imagen anterior">
              <ArrowLeft size={19} />
            </button>
            <span>0{slide + 1} / 0{slides.length}</span>
            <button 
              type="button" 
              onClick={() => move(1)} 
              aria-label="Siguiente imagen">
              <ArrowRight size={19} />
            </button>
            <button 
              type="button" 
              onClick={() => setPlaying(x => !x)} 
              aria-label={playing ? 'Pausar imágenes' : 'Reproducir imágenes'}>
              {playing ? <Pause size={17} /> : <Play size={17} />}
            </button>
          </div>
        </div>
      </section>
<section className="editorial-strip">
        <span>COMERCIO AGRÍCOLA DIGITAL <i /> PERÚ</span>
        <div><strong>
            {loading || error ? '—' : productos.length}
          </strong> productos publicados</div>
        <div><strong>
            {loading || error ? '—' : productores}
          </strong> agricultores en catálogo</div>
        <div><strong>4</strong> familias de productos</div>
      </section>
<section id="cultivos" className="editorial-section">
        <div className="editorial-heading">
          <div>
            <span className="editorial-kicker">01 / NUESTRO CAMPO</span>
            <h2>La riqueza de nuestra tierra.</h2>
          </div>
          <p>El origen de los alimentos y las personas que los cultivan.</p>
        </div>
        <div className="editorial-stories">
          {stories.map((s, i) => <article key={s.name}>
            <div className="editorial-image">
              <img 
                src={'/agro/' + s.img} 
                alt={s.name} 
                loading="lazy" />
            </div>
            <span className="editorial-kicker">
              {s.label}
            </span>
            <h3>
              {s.name}
            </h3>
            <p>
              {s.text}
            </p>
            {i === 0 && <a href="#mercado">Ver productos <ArrowRight size={16} /></a>}
          </article>)}
        </div>
      </section>
<section id="mercado" className="agro-market">
        <div className="editorial-section">
          <div className="editorial-heading">
            <div>
              <span className="editorial-kicker">02 / MERCADO AGRÍCOLA</span>
              <h2>Directo de la cosecha.</h2>
            </div>
            <p>Elige productos, compara precios y consulta las existencias publicadas.</p>
          </div>
          <div className="agro-toolbar">
            <div className="agro-filter" aria-label="Familias de productos">
              {familias.map(([f]) => <button 
                key={f} 
                aria-pressed={familia === f} 
                className={familia === f ? 'active' : ''} 
                onClick={() => setFamilia(f)}>
                {f}
              </button>)}
            </div>
            <label className="agro-search">
              <Search size={18} />
              <input 
                aria-label="Buscar productos" 
                placeholder="Producto o agricultor" 
                value={q} 
                onChange={e => setQ(e.target.value)} />
            </label>
          </div>
          <p className="agro-count">
            {loading ? 'Cargando catálogo…' : `${filtrados.length} productos encontrados`}
          </p>
          {error ? <ErrorState message={error} retry={cargar} /> : loading ? <LoadingState text="Cargando catálogo…" /> : !filtrados.length ? <EmptyState title="No se encontraron productos" action={<button className="secondary" onClick={() => {
          setQ('');
          setFamilia('Todos');
        }}>Ver todos</button>} /> : <div className="agro-grid">
            {filtrados.map(p => <ProductCard key={p.id} producto={p} />)}
          </div>}
        </div>
      </section>
<section id="nosotros" className="editorial-section editorial-split">
        <div className="editorial-image">
          <img 
            src="/agro/hero-colaboracion.jpg" 
            alt="Colaboración entre agricultores" 
            loading="lazy" />
        </div>
        <div>
          <span className="editorial-kicker">03 / NUESTRA COMUNIDAD</span>
          <h2>Cultivamos conexiones.</h2>
          <p>AgroConecta facilita el encuentro entre quienes producen alimentos y quienes los necesitan para sus negocios.</p>
          <div className="editorial-roles">
            {[[Tractor, 'AGRICULTOR', 'Publica tu cosecha y administra ventas.', '/productor'], [Store, 'RESTAURANTE', 'Encuentra productos y organiza pedidos.', '/restaurante'], [ShieldCheck, 'ADMINISTRADOR', 'Acceso reservado a gestión y verificación.', '/administrador']].map(([Icon, title, text, path]) => <Link to={path} key={title}>
              <Icon size={25} />
              <span>
                <strong>
                  {title}
                </strong>
                <small>
                  {text}
                </small>
              </span>
              <ArrowRight size={17} />
            </Link>)}
          </div>
          <Link to={panel} className="brand-button">{user ? 'Ir a mi panel' : 'Únete a AgroConecta'} <ArrowRight size={17} /></Link>
        </div>
      </section>
</main>;
}
