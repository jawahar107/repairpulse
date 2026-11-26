import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const flash = useCallback((message, kind = 'info') => {
    const id = ++nextId.current;
    setToasts((t) => [...t.slice(-2), { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={flash}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[3000] flex flex-col items-center gap-2 px-4" role="status">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`max-w-md rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-lg ${t.kind === 'error' ? 'bg-rose-600' : 'bg-slate-900'}`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
