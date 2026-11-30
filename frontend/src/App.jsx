import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { roleOf, panelFor } from './data/roles';
import { RequestFeedback, LoadingState } from './components/RequestFeedback';
import Header from './components/Header';
import Footer from './components/Footer';
import Login from './pages/Login';
import Register from './pages/Register';
import Catalogo from './pages/Catalogo';
import ProductorDashboard from './pages/ProductorDashboard';
import RestauranteDashboard from './pages/RestauranteDashboard';
import AdministradorDashboard from './pages/AdministradorDashboard';
function RutaProtegida({
  children,
  rol
}) {
  const {
    user,
    loading
  } = useAuth();
  if (loading) return <main className="page-shell">
      
      
      <LoadingState text="Cargando sesión…" />
    
    
    </main>;
  // Sin sesión: todo pasa primero por el login. Sin "rol": basta con estar logueado.
  if (!user) return <Navigate to={rol ? `/login?rol=${rol}` : '/login'} replace />;
  if (rol && roleOf(user) !== rol) return <Navigate to={panelFor(user) === '/login' ? '/' : panelFor(user)} replace />;
  return children;
}
export default function App() {
  return <AuthProvider>
      
      
      <BrowserRouter>
        
        
        <div className="site-frame">
          
          
          <Header />
          
          
          <RequestFeedback />
          
          
          <Routes>
            
            
            <Route path="/" element={<RutaProtegida><Catalogo /></RutaProtegida>} />
            
            
            <Route path="/login" element={<Login />} />
            
            
            <Route path="/register" element={<Register />} />
            
            
            <Route path="/administrador/:section?" element={<RutaProtegida rol="administrador">
                
                
                <AdministradorDashboard />
              
              
              </RutaProtegida>} />
            
            
            <Route path="/productor/:section?" element={<RutaProtegida rol="productor">
                
                
                <ProductorDashboard />
              
              
              </RutaProtegida>} />
            
            
            <Route path="/agricultor" element={<Navigate to="/productor" replace />} />
            
            
            <Route path="/restaurante/:section?" element={<RutaProtegida rol="restaurante">
                
                
                <RestauranteDashboard />
              
              
              </RutaProtegida>} />
            
            
            <Route path="*" element={<Navigate to="/" replace />} />
          
          
          </Routes>
          
          
          <Footer />
        
        
        </div>
      
      
      </BrowserRouter>
    
    
    </AuthProvider>;
}
