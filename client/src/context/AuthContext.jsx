import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { api, getToken, setToken } from '../api.js';
import { DEFAULT_LOCATION } from '../data/areas.js';
import { useToast } from './Toast.jsx';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

const LOCATION_KEY = 'repairpulse.location';
const readLocation = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCATION_KEY)) || DEFAULT_LOCATION;
  } catch {
    return DEFAULT_LOCATION;
  }
};

export function AuthProvider({ children }) {
  const flash = useToast();
  const [token, setTok] = useState(getToken);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [config, setConfig] = useState({ responseTimeoutSec: 180, defaultRadiusKm: 5, maxRadiusKm: 30 });
  const [location, setLocationState] = useState(readLocation);

  const setLocation = useCallback((loc) => {
    setLocationState(loc);
    try {
      localStorage.setItem(LOCATION_KEY, JSON.stringify(loc));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    api('/config').then(setConfig).catch(() => {});
  }, []);

  const applyToken = useCallback((t) => {
    setToken(t);
    setTok(t);
  }, []);

  const refreshUser = useCallback(() => api('/auth/me').then((d) => setUser(d.user)), []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      setChecking(false);
      return;
    }
    refreshUser()
      .catch(() => applyToken(null))
      .finally(() => setChecking(false));
  }, [token, applyToken, refreshUser]);

  // One live connection per tab; reconnects with the new token on login/logout.
  useEffect(() => {
    const s = io({ auth: { token } });
    setSocket(s);
    return () => s.disconnect();
  }, [token]);

  useEffect(() => {
    if (!user) return setNotifications([]);
    api('/notifications').then(setNotifications).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (n) => {
      setNotifications((prev) => [n, ...prev]);
      flash(`🔔 ${n.title}`);
      try {
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification(n.title, { body: n.body });
      } catch {
        /* not supported */
      }
    };
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, flash]);

  const login = useCallback(
    async (email, password) => {
      const d = await api('/auth/login', { method: 'POST', body: { email, password } });
      applyToken(d.token);
      setUser(d.user);
      return d.user;
    },
    [applyToken]
  );

  const register = useCallback(
    async (data) => {
      const d = await api('/auth/register', { method: 'POST', body: data });
      applyToken(d.token);
      setUser(d.user);
      return d.user;
    },
    [applyToken]
  );

  const logout = useCallback(() => {
    applyToken(null);
    setUser(null);
    flash('Logged out.');
  }, [applyToken, flash]);

  const markAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    api('/notifications/read-all', { method: 'POST' }).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      user, checking, socket, config, location, setLocation, login, register, logout, refreshUser,
      notifications, unread: notifications.filter((n) => !n.read).length, markAllRead,
    }),
    [user, checking, socket, config, location, setLocation, login, register, logout, refreshUser, notifications, markAllRead]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
