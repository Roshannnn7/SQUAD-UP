import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../services/api';
import { communityService } from '../services/communityService';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ui/Toast';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { isAuthenticated, user, refreshUser } = useAuth();
  const toast = useToast();
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 });
  const socketRef = useRef(null);

  const refreshCounts = useCallback(async () => {
    if (!localStorage.getItem('squadup_token')) return;
    try {
      const res = await communityService.getNotifications();
      if (res?.counts) {
        setCounts(res.counts);
      }
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    const userId = user?.id;
    if (!isAuthenticated || !userId) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
      setOnlineUserIds([]);
      setCounts({ notifications: 0, messages: 0 });
      return;
    }

    const token = localStorage.getItem('squadup_token');
    const s = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = s;
    setSocket(s);

    s.on('connect', () => {
      s.emit('get_online_users', (ids) => {
        if (Array.isArray(ids)) setOnlineUserIds(ids);
      });
    });

    s.on('presence:update', ({ onlineUserIds: ids }) => {
      if (Array.isArray(ids)) setOnlineUserIds(ids);
    });

    s.on('notification:new', (notif) => {
      refreshCounts();
      if (notif?.title) {
        toast(notif.title, notif.type === 'badge' ? 'success' : 'info');
      }
    });

    s.on('dm:notification', () => {
      refreshCounts();
    });

    s.on('user:xp_updated', (payload) => {
      refreshUser();
      if (payload?.xpEarned) {
        toast(`+${payload.xpEarned} XP — ${payload.reason}`, 'success');
      }
    });

    refreshCounts();

    return () => {
      s.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated, user?.id, refreshCounts, refreshUser, toast]);

  return (
    <SocketContext.Provider value={{ socket, onlineUserIds, counts, refreshCounts }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  return ctx || { socket: null, onlineUserIds: [], counts: { notifications: 0, messages: 0 }, refreshCounts: () => {} };
};
