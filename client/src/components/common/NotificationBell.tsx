import { useState, useEffect, useRef, memo, useCallback } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { notificationService, type NotificationItem } from '../../services/notification.service';
import { getSocket } from '../../services/socket';
import { getCachedData, setCachedData } from '../../utils/queryCache';

const NOTIF_CACHE_KEY = 'notifications:my';

export const NotificationBell = memo(function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const cached = getCachedData<{ notifications: NotificationItem[]; unreadCount: number }>(NOTIF_CACHE_KEY);
  const [notifications, setNotifications] = useState<NotificationItem[]>(cached?.notifications || []);
  const [unreadCount, setUnreadCount] = useState(cached?.unreadCount || 0);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await notificationService.getMyNotifications();
      if (res.success && res.data) {
        const nextNotifs = res.data.notifications || [];
        const nextCount = res.data.unreadCount || 0;
        setNotifications(nextNotifs);
        setUnreadCount(nextCount);
        setCachedData(NOTIF_CACHE_KEY, { notifications: nextNotifs, unreadCount: nextCount });
      }
    } catch {
      // Ignore silent background failure
    }
  }, []);

  useEffect(() => {
    if (!getCachedData(NOTIF_CACHE_KEY)) {
      fetchNotifications();
    }
    const socket = getSocket();
    if (socket) {
      const handler = (newNotif: NotificationItem) => {
        setNotifications((prev) => {
          const next = [newNotif, ...prev].slice(0, 30);
          setUnreadCount((c) => {
            const nextCount = c + 1;
            setCachedData(NOTIF_CACHE_KEY, { notifications: next, unreadCount: nextCount });
            return nextCount;
          });
          return next;
        });
      };
      socket.on('notification:new', handler);
      return () => {
        socket.off('notification:new', handler);
      };
    }
  }, [fetchNotifications]);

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
        setNotifications((prev) => prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    setOpen(false);
    if (notif.relatedType === 'CHAT' && notif.relatedId) {
      navigate(`/chat?peerId=${notif.relatedId}`);
    } else if (notif.relatedType === 'EXAM' && notif.relatedId) {
      navigate(`/assessments/${notif.relatedId}/result`);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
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
