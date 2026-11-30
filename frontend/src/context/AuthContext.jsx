import { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';
const AuthContext = createContext();
export function AuthProvider({
  children
}) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      api.get('me/').then(res => setUser(res.data)).catch(() => {
        localStorage.removeItem('token');
        setUser(null);
      }).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);
  const login = async (username, password) => {
    const res = await api.post('login/', {
      username,
      password
    });
    localStorage.setItem('token', res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };
  const register = async data => {
    const res = await api.post('register/', data);
    localStorage.setItem('token', res.data.token);
    setUser(res.data.user);
    return res.data.user;
  };
  const logout = async () => {
    try {
      await api.post('gestion/logout/');
    } catch {/* se elimina la sesión local incluso sin conexión */}
    localStorage.removeItem('token');
    setUser(null);
  };
  return <AuthContext.Provider value={{
    user,
    login,
    register,
    logout,
    loading
  }}>
      
      
      
      {children}
    
    
    
    </AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
