import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

const icons = {
  success: <CheckCircle size={18} color="#00D9A6" />, 
  error: <AlertCircle size={18} color="#FF6B6B" />,
  info: <Info size={18} color="#6C63FF" />,
  warning: <AlertTriangle size={18} color="#FFD93D" />,
};

const borderColors = {
  success: 'rgba(0,217,166,0.3)',
  error: 'rgba(255,107,107,0.3)',
  info: 'rgba(108,99,255,0.3)',
  warning: 'rgba(255,217,61,0.3)',
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const toast = useCallback((message, type = 'info', duration = 4000) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type, duration }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), duration + 300);
    return id;
  }, []);

  const dismiss = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 60, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 60, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              className="toast"
              style={{ borderLeft: `3px solid ${borderColors[t.type]}`, cursor: 'pointer' }}
              onClick={() => dismiss(t.id)}
            >
              {icons[t.type]}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>{t.message}</div>
              </div>
              <X size={14} color="var(--text-muted)" style={{ flexShrink: 0, cursor: 'pointer' }} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx.toast;
};
