import React, {
  createContext,
  useContext,
  useState
} from 'react';

import api from '../api/axios';

const AuthContext = createContext(null);

function readStoredUser() {
  const savedUser = localStorage.getItem('smartcart_user');
  if (!savedUser || savedUser === 'undefined' || savedUser === 'null') {
    localStorage.removeItem('smartcart_user');
    return null;
  }
  try {
    const parsed = JSON.parse(savedUser);
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage and clear stale session below.
  }
  localStorage.removeItem('smartcart_user');
  localStorage.removeItem('smartcart_token');
  return null;
}

function persistAuthSession(data) {
  const accessToken = data?.access_token;
  const userData = data?.user;
  if (typeof accessToken !== 'string' || !accessToken || !userData || typeof userData !== 'object') {
    throw new Error('Invalid authentication response from server');
  }
  localStorage.setItem('smartcart_token', accessToken);
  localStorage.setItem('smartcart_user', JSON.stringify(userData));
  return userData;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);

  const [loading, setLoading] = useState(false);

  // Login function
  const login = async (email, password) => {
    setLoading(true);

    try {
      const response = await api.post('/auth/login', {
        email,
        password
      });

      const userData = persistAuthSession(response.data);

      setUser(userData);

      return { success: true, user: userData };

    } catch (error) {
      return {
        success: false,
        message:
          error.response?.data?.detail ||
          error.response?.data?.message ||
          error.message ||
          'Authentication failed'
      };

    } finally {
      setLoading(false);
    }
  };

  // Register function
  const register = async (formData) => {
    setLoading(true);

    try {
      const response = await api.post('/auth/register', formData);
      const userData = persistAuthSession(response.data);

      setUser(userData);

      return response.data;
    } finally {
      setLoading(false);
    }
  };

  // Logout function
  const logout = () => {
    localStorage.removeItem('smartcart_token');
    localStorage.removeItem('smartcart_user');

    setUser(null);

    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider
      value={{ user, login, register, logout, loading }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook
export const useAuth = () => useContext(AuthContext);