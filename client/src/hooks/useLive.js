import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

/** Subscribe to one or more Socket.IO events for the lifetime of a component. */
export function useLive(events, handler) {
  const { socket } = useAuth();
  const ref = useRef(handler);
  ref.current = handler;
  const key = [].concat(events).join('|');

  useEffect(() => {
    if (!socket) return;
    const list = key.split('|');
    const fn = (...args) => ref.current(...args);
    list.forEach((e) => socket.on(e, fn));
    const onReconnect = () => ref.current({ reconnect: true });
    socket.io.on('reconnect', onReconnect);
    return () => {
      list.forEach((e) => socket.off(e, fn));
      socket.io.off('reconnect', onReconnect);
    };
  }, [socket, key]);
}

/** Re-render every `ms` (for timers and "x min ago" labels). */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
