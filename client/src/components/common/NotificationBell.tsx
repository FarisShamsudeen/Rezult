import { useState, useEffect, useRef, memo, useCallback } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { notificationService, type NotificationItem } from '../../services/notification.service';
import { getSocket } from '../../services/socket';
import { getCachedData, setCachedData } from '../../utils/queryCache';
import { useAuth } from '../../context/AuthContext';

const NOTIF_CACHE_KEY = 'notifications:my';
const NOTIF_SYNC_EVENT = 'rezult:notifications-sync';

interface NotifCache {
  notifications: NotificationItem[];
  unreadCount: number;
}

function updateNotifCache(next: NotifCache) {
  setCachedData(NOTIF_CACHE_KEY, next);
  window.dispatchEvent(new CustomEvent<NotifCache>(NOTIF_SYNC_EVENT, { detail: next }));
}

export const NotificationBell = memo(function NotificationBell() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const cached = getCachedData<NotifCache>(NOTIF_CACHE_KEY);
  const [notifications, setNotifications] = useState<NotificationItem[]>(cached?.notifications || []);
  const [unreadCount, setUnreadCount] = useState(cached?.unreadCount || 0);
  const containerRef = useRef<HTMLDivElement>(null);

  const applyState = useCallback((next: NotifCache, broadcast = false) => {
    setNotifications(next.notifications);
    setUnreadCount(next.unreadCount);
    if (broadcast) {
      updateNotifCache(next);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await notificationService.getMyNotifications();
      if (res.success && res.data) {
        applyState(
          {
            notifications: res.data.notifications || [],
            unreadCount: res.data.unreadCount || 0,
          },
          true
        );
      }
    } catch {
      // Ignore silent background failure
    }
  }, [applyState]);

  useEffect(() => {
    const syncHandler = (e: Event) => {
      const detail = (e as CustomEvent<NotifCache>).detail;
      if (detail) {
        setNotifications(detail.notifications);
        setUnreadCount(detail.unreadCount);
      }
    };
    window.addEventListener(NOTIF_SYNC_EVENT, syncHandler);

    if (!getCachedData(NOTIF_CACHE_KEY)) {
      fetchNotifications();
    }

    const socket = getSocket();
    let socketHandler: ((newNotif: NotificationItem) => void) | undefined;
    if (socket) {
      socketHandler = (newNotif: NotificationItem) => {
        const current = getCachedData<NotifCache>(NOTIF_CACHE_KEY) || { notifications: [], unreadCount: 0 };
        const next: NotifCache = {
          notifications: [newNotif, ...current.notifications].slice(0, 30),
          unreadCount: current.unreadCount + 1,
        };
        applyState(next, true);
      };
      socket.on('notification:new', socketHandler);
    }

    return () => {
      window.removeEventListener(NOTIF_SYNC_EVENT, syncHandler);
      if (socket && socketHandler) {
        socket.off('notification:new', socketHandler);
      }
    };
  }, [fetchNotifications, applyState]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkRead = async (notif: NotificationItem) => {
    if (!notif.isRead) {
      try {
        await notificationService.markAsRead(notif._id);
        const nextNotifs = notifications.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n));
        const nextCount = nextNotifs.filter((n) => !n.isRead).length;
        applyState({ notifications: nextNotifs, unreadCount: nextCount }, true);
      } catch {
        // Ignore
      }
    }
    setOpen(false);
    if (notif.relatedType === 'CHAT' && notif.relatedId) {
      navigate(`/chat?peerId=${notif.relatedId}`);
    } else if (notif.relatedType === 'EXAM' && notif.relatedId) {
      if (user?.role === 'rezulter') {
        navigate(`/assessments/${notif.relatedId}`);
      } else if (user?.role === 'super_admin') {
        navigate('/super-admin/assessments');
      } else {
        navigate(`/assessments/${notif.relatedId}/result`);
      }
    } else if (notif.relatedType === 'SUPPORT') {
      if (user?.role === 'super_admin') {
        navigate('/super-admin/reports');
      } else if (user?.role === 'rezulter') {
        navigate('/support');
      } else {
        navigate('/concerns');
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      const nextNotifs = notifications.map((n) => ({ ...n, isRead: true }));
      applyState({ notifications: nextNotifs, unreadCount: 0 }, true);
    } catch {
      // Ignore
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="text-white/70 hover:text-[#00EBD5] transition-colors relative p-1.5"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-[#00EBD5] text-black text-[10px] font-extrabold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#0F141B] border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-bold text-white">Notifications</span>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[11px] font-bold text-[#00EBD5] hover:underline flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-white/5 custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-white/40 text-xs">No notifications yet.</div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n._id}
                  onClick={() => handleMarkRead(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-white/[0.03] transition-colors ${
                    n.isRead ? 'opacity-60' : 'bg-[#00EBD5]/[0.04]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-white">{n.title}</span>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#00EBD5] shrink-0" />}
                  </div>
                  <p className="text-xs text-white/60 line-clamp-2">{n.message}</p>
                  <span className="text-[10px] text-white/30 mt-1 block">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
});
