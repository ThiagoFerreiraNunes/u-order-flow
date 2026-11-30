'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import { getOrders } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { OrderSummaryResponse } from '@/types/order';

export type NotificationType = 'ORDER_CREATED' | 'ORDER_READY';

export interface AppNotification {
  id: string;
  type: NotificationType;
  orderId: number;
  title: string;
  message: string;
  table?: number | null;
  customer?: string;
  totalPrice?: string;
  createdAt: string;
  read: boolean;
}

interface NotificationsContextValue {
  notifications: AppNotification[];
  createdNotifications: AppNotification[];
  readyNotifications: AppNotification[];
  unreadCount: number;
  unreadCreatedCount: number;
  unreadReadyCount: number;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearAll: () => void;
  clearByType: (type: NotificationType) => void;
  playTestSound: (type: NotificationType) => void;
  toasts: AppNotification[];
  dismissToast: (id: string) => void;
  notifyOrderCreatedManually: (order: OrderSummaryResponse) => void;
  notifyOrderReadyManually: (order: OrderSummaryResponse) => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

const STORAGE_KEY = 'uorder_notifications';
const SOUND_KEY = 'uorder_sound_enabled';
const MAX_PER_TYPE = 10;

// ─── Web Audio API Sound Generator ───────────────────────────────────────────
let audioContextInstance: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioContextInstance || audioContextInstance.state === 'closed') {
      audioContextInstance = new AudioCtx();
    }
    if (audioContextInstance.state === 'suspended') {
      audioContextInstance.resume().catch(() => {});
    }
    return audioContextInstance;
  } catch {
    return null;
  }
}

/**
 * Play distinct synthesized sounds for:
 * 1) ORDER_CREATED: melodic warm chime (C5 -> E5 -> G5)
 * 2) ORDER_READY: sharp restaurant counter bell "ding-ding" (880Hz -> 1046Hz with metallic harmonics)
 */
export function playNotificationSound(type: NotificationType) {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    if (type === 'ORDER_CREATED') {
      // 3-note ascending warm chime: C5 (523.25), E5 (659.25), G5 (783.99)
      const notes = [
        { freq: 523.25, time: now },
        { freq: 659.25, time: now + 0.1 },
        { freq: 783.99, time: now + 0.2 },
      ];

      notes.forEach(({ freq, time }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);

        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(0.25, time + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(time);
        osc.stop(time + 0.38);
      });
    } else {
      // ORDER_READY: double kitchen service bell "ding-ding" with high metallic resonance
      const rings = [
        { baseFreq: 880, time: now, duration: 0.28 },
        { baseFreq: 1046.5, time: now + 0.16, duration: 0.38 },
      ];

      rings.forEach(({ baseFreq, time, duration }) => {
        // Fundamental tone
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(baseFreq, time);

        gain1.gain.setValueAtTime(0, time);
        gain1.gain.linearRampToValueAtTime(0.35, time + 0.01);
        gain1.gain.exponentialRampToValueAtTime(0.001, time + duration);

        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(time);
        osc1.stop(time + duration + 0.02);

        // Harmonic overtone for metallic desk bell timbre (2x frequency)
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(baseFreq * 2.2, time);

        gain2.gain.setValueAtTime(0, time);
        gain2.gain.linearRampToValueAtTime(0.18, time + 0.008);
        gain2.gain.exponentialRampToValueAtTime(0.001, time + (duration * 0.7));

        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(time);
        osc2.stop(time + duration);
      });
    }
  } catch {
    // Gracefully ignore audio errors (e.g. autoplay blocked before user gesture)
  }
}

function normalizeStatus(status?: string | null): string {
  if (!status) return 'WAITING';
  const s = status.toLowerCase();
  if (s.includes('ready') || s.includes('pronto') || s === 'ready') return 'READY';
  if (s.includes('await') || s.includes('aguardando') || s === 'waiting') return 'WAITING';
  if (s.includes('prepar') || s.includes('andamento') || s === 'preparing') return 'PREPARING';
  if (s.includes('deliver') || s.includes('entregue') || s === 'delivered') return 'DELIVERED';
  if (s.includes('cancel') || s.includes('cancelado') || s === 'cancelled') return 'CANCELLED';
  return 'WAITING';
}

function clampNotifications(list: AppNotification[]): AppNotification[] {
  const created = list.filter((n) => n.type === 'ORDER_CREATED').slice(0, MAX_PER_TYPE);
  const ready = list.filter((n) => n.type === 'ORDER_READY').slice(0, MAX_PER_TYPE);
  return [...created, ...ready].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
  const { role } = useSession();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(true);

  // Hydrate notifications and settings from localStorage after mount
  useEffect(() => {
    try {
      const storedNotifs = localStorage.getItem(STORAGE_KEY);
      if (storedNotifs) {
        const parsed = JSON.parse(storedNotifs) as AppNotification[];
        if (Array.isArray(parsed)) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setNotifications(clampNotifications(parsed));
        }
      }
    } catch {
      // Local storage disabled or corrupted
    }

    try {
      const storedSound = localStorage.getItem(SOUND_KEY);
      if (storedSound !== null) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSoundEnabledState(storedSound === 'true');
      }
    } catch {
      // Local storage disabled
    }
  }, []);

  const [toasts, setToasts] = useState<AppNotification[]>([]);
  const knownOrdersRef = useRef<Map<number, string>>(new Map());
  const isInitializedRef = useRef(false);

  // Unlock AudioContext on first user interaction anywhere
  useEffect(() => {
    function unlockAudio() {
      getAudioContext();
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    }
    window.addEventListener('click', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => {
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // Save sound setting
  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundEnabledState(enabled);
    try {
      localStorage.setItem(SOUND_KEY, String(enabled));
    } catch {
      // Ignore
    }
  }, []);

  // Save notifications to localStorage whenever they change
  const saveNotifications = useCallback((updated: AppNotification[]) => {
    const clamped = clampNotifications(updated);
    setNotifications(clamped);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clamped));
    } catch {
      // Ignore
    }
  }, []);

  const addNotification = useCallback(
    (notif: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => {
      const newNotif: AppNotification = {
        ...notif,
        id: `${notif.type}-${notif.orderId}-${Date.now()}`,
        createdAt: new Date().toISOString(),
        read: false,
      };

      setNotifications((prev) => {
        // Filter out if duplicate notification for same order and type exists
        const withoutDuplicate = prev.filter(
          (n) => !(n.type === notif.type && n.orderId === notif.orderId),
        );
        const updated = [newNotif, ...withoutDuplicate];
        const clamped = clampNotifications(updated);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(clamped));
        } catch {
          // Ignore
        }
        return clamped;
      });

      // Play sound if enabled
      if (soundEnabled) {
        playNotificationSound(notif.type);
      }

      // Add to floating toast
      setToasts((prev) => [newNotif, ...prev.slice(0, 2)]);
    },
    [soundEnabled],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Auto-dismiss toasts after 5 seconds
  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setTimeout(() => {
      setToasts((prev) => prev.slice(0, -1));
    }, 5000);
    return () => clearTimeout(timer);
  }, [toasts]);

  const markAsRead = useCallback(
    (id: string) => {
      setNotifications((prev) => {
        const updated = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
        saveNotifications(updated);
        return updated;
      });
    },
    [saveNotifications],
  );

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      saveNotifications(updated);
      return updated;
    });
  }, [saveNotifications]);

  const clearAll = useCallback(() => {
    saveNotifications([]);
  }, [saveNotifications]);

  const clearByType = useCallback(
    (type: NotificationType) => {
      setNotifications((prev) => {
        const updated = prev.filter((n) => n.type !== type);
        saveNotifications(updated);
        return updated;
      });
    },
    [saveNotifications],
  );

  const playTestSound = useCallback((type: NotificationType) => {
    playNotificationSound(type);
  }, []);

  const notifyOrderCreatedManually = useCallback(
    (order: OrderSummaryResponse) => {
      knownOrdersRef.current.set(order.id, normalizeStatus(order.status));
      addNotification({
        type: 'ORDER_CREATED',
        orderId: order.id,
        title: `Novo Pedido #${order.id}`,
        message: order.restaurantTable
          ? `Mesa ${order.restaurantTable} · Cliente: ${order.customer || 'Não informado'}`
          : `Balcão · Cliente: ${order.customer || 'Não informado'}`,
        table: order.restaurantTable,
        customer: order.customer,
        totalPrice: order.totalPrice,
      });
    },
    [addNotification],
  );

  const notifyOrderReadyManually = useCallback(
    (order: OrderSummaryResponse) => {
      knownOrdersRef.current.set(order.id, 'READY');
      addNotification({
        type: 'ORDER_READY',
        orderId: order.id,
        title: `Pedido #${order.id} Pronto!`,
        message: order.restaurantTable
          ? `Mesa ${order.restaurantTable} · Pedido pronto para entrega`
          : `Balcão · Pedido pronto para entrega`,
        table: order.restaurantTable,
        customer: order.customer,
        totalPrice: order.totalPrice,
      });
    },
    [addNotification],
  );

  // ─── Polling for new orders and status transitions ────────────────────────
  useEffect(() => {
    // Only poll when user is authenticated
    if (!role) return;

    let mounted = true;

    async function checkOrders() {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }

      try {
        const data = await getOrders({ size: 50 });
        if (!mounted || !data?.content) return;

        const currentOrders = data.content;

        // On first run, record existing baseline without triggering notifications
        if (!isInitializedRef.current) {
          currentOrders.forEach((o) => {
            knownOrdersRef.current.set(o.id, normalizeStatus(o.status));
          });
          isInitializedRef.current = true;
          return;
        }

        // Subsequent runs: detect newly created orders or orders transitioning to READY
        currentOrders.forEach((order) => {
          const currentStatus = normalizeStatus(order.status);
          const hadOrder = knownOrdersRef.current.has(order.id);
          const prevStatus = knownOrdersRef.current.get(order.id);

          if (!hadOrder) {
            // New order created!
            knownOrdersRef.current.set(order.id, currentStatus);
            if (currentStatus !== 'CANCELLED') {
              addNotification({
                type: 'ORDER_CREATED',
                orderId: order.id,
                title: `Novo Pedido #${order.id}`,
                message: order.restaurantTable
                  ? `Mesa ${order.restaurantTable} · Cliente: ${order.customer || 'Não informado'}`
                  : `Balcão · Cliente: ${order.customer || 'Não informado'}`,
                table: order.restaurantTable,
                customer: order.customer,
                totalPrice: order.totalPrice,
              });
            }
          } else if (prevStatus !== 'READY' && currentStatus === 'READY') {
            // Order transitioned to READY!
            knownOrdersRef.current.set(order.id, 'READY');
            addNotification({
              type: 'ORDER_READY',
              orderId: order.id,
              title: `Pedido #${order.id} Pronto!`,
              message: order.restaurantTable
                ? `Mesa ${order.restaurantTable} · Pedido pronto para entrega`
                : `Balcão · Pedido pronto para entrega`,
              table: order.restaurantTable,
              customer: order.customer,
              totalPrice: order.totalPrice,
            });
          } else {
            // Update known status
            knownOrdersRef.current.set(order.id, currentStatus);
          }
        });
      } catch {
        // Silently catch background poll error
      }
    }

    // Initial check
    checkOrders();

    // Poll every 8 seconds
    const interval = setInterval(checkOrders, 8000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [role, addNotification]);

  const createdNotifications = useMemo(
    () => notifications.filter((n) => n.type === 'ORDER_CREATED').slice(0, MAX_PER_TYPE),
    [notifications],
  );

  const readyNotifications = useMemo(
    () => notifications.filter((n) => n.type === 'ORDER_READY').slice(0, MAX_PER_TYPE),
    [notifications],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const unreadCreatedCount = useMemo(
    () => createdNotifications.filter((n) => !n.read).length,
    [createdNotifications],
  );

  const unreadReadyCount = useMemo(
    () => readyNotifications.filter((n) => !n.read).length,
    [readyNotifications],
  );

  const value: NotificationsContextValue = {
    notifications,
    createdNotifications,
    readyNotifications,
    unreadCount,
    unreadCreatedCount,
    unreadReadyCount,
    soundEnabled,
    setSoundEnabled,
    markAsRead,
    markAllAsRead,
    clearAll,
    clearByType,
    playTestSound,
    toasts,
    dismissToast,
    notifyOrderCreatedManually,
    notifyOrderReadyManually,
  };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      <NotificationToasts toasts={toasts} onDismiss={dismissToast} />
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return context;
}

// ─── Floating Toast Alerts at Top-Right ───────────────────────────────────────
function NotificationToasts({
  toasts,
  onDismiss,
}: {
  toasts: AppNotification[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-16 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const isCreated = toast.type === 'ORDER_CREATED';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 bg-white rounded-xl shadow-xl border border-gray-100 transition-all transform animate-in slide-in-from-top-2 duration-200 ${
              isCreated ? 'border-l-4 border-l-blue-500' : 'border-l-4 border-l-emerald-500'
            }`}
          >
            {/* Icon */}
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                isCreated ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {isCreated ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-xs text-[#1a1a1a] truncate">{toast.title}</span>
                <span className="text-[10px] text-gray-400">Agora</span>
              </div>
              <p className="text-xs text-[#4b5563] mt-0.5 line-clamp-2">{toast.message}</p>
              {toast.totalPrice && (
                <p className="text-[11px] font-semibold text-[#f97316] mt-1">{toast.totalPrice}</p>
              )}
            </div>

            <button
              onClick={() => onDismiss(toast.id)}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-md transition-colors cursor-pointer"
              aria-label="Fechar notificação"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
