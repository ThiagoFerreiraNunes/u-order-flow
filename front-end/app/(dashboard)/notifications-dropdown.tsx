'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useNotifications } from '@/lib/notifications';

function formatRelativeTime(isoString: string): string {
  try {
    if (!isoString) return '';
    const trimmed = isoString.trim();
    const hasZone = trimmed.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(trimmed);
    const date = new Date(trimmed.includes('T') && !hasZone ? `${trimmed}Z` : trimmed);
    if (Number.isNaN(date.getTime())) return '';
    const diffMs = Date.now() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 45) return 'Agora';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `Há ${diffMin}m`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `Há ${diffHours}h`;
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

export function NotificationsDropdown({ light = false }: { light?: boolean }) {
  const {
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
    playTestSound,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'ALL' | 'ORDER_CREATED' | 'ORDER_READY'>('ALL');
  const [mounted, setMounted] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const displayedNotifications = useMemo(() => {
    if (activeTab === 'ORDER_CREATED') return createdNotifications;
    if (activeTab === 'ORDER_READY') return readyNotifications;
    // ALL: merged up to 10 of each type sorted by time
    return notifications;
  }, [activeTab, createdNotifications, readyNotifications, notifications]);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* ─── Notification Bell Button ─── */}
      <button
        id={light ? "menu-notifications-btn" : "header-notifications-btn"}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label="Notificações"
        aria-expanded={isOpen}
        className={`relative transition-colors p-2 rounded-xl cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#f97316]/50 ${
          light
            ? 'text-[#374151] hover:text-[#1a1a1a] bg-white hover:bg-gray-50 border border-[#e5e7eb] shadow-xs'
            : 'text-[#9ca3af] hover:text-white hover:bg-white/10'
        }`}
        title="Notificações de pedidos"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>

        {/* Unread Badge Counter */}
        {mounted && unreadCount > 0 && (
          <span
            id="notifications-badge"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#f97316] text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-sm animate-pulse"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* ─── Notification Dropdown Panel ─── */}
      {isOpen && (
        <div
          id="header-notifications-dropdown"
          className="absolute right-0 top-11 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#e5e7eb] z-50 text-xs overflow-hidden flex flex-col"
          style={{ maxHeight: '85vh' }}
        >
          {/* Header */}
          <div className="p-3.5 border-b border-[#f3f4f6] bg-[#fafafa]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-[#1a1a1a]">Notificações</span>
                {unreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fff1e8] text-[#f97316] border border-[#fde0cf]">
                    {unreadCount} nova{unreadCount !== 1 ? 's' : ''}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {/* Sound Mute/Unmute Toggle */}
                <button
                  type="button"
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    soundEnabled
                      ? 'text-[#f97316] hover:bg-[#fff1e8]'
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                  }`}
                  title={soundEnabled ? 'Sons ativados (clique para silenciar)' : 'Sons silenciados (clique para ativar)'}
                  aria-label={soundEnabled ? 'Silenciar notificações' : 'Ativar som de notificações'}
                >
                  {soundEnabled ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                    </svg>
                  )}
                </button>

                {/* Mark all as read */}
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="text-[11px] font-semibold text-[#f97316] hover:text-[#ea580c] cursor-pointer"
                  >
                    Marcar lidas
                  </button>
                )}
              </div>
            </div>

            {/* Sound preview buttons */}
            <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-[#f0f0f0] text-[10px]">
              <span className="text-gray-400 font-medium">Testar som:</span>
              <button
                type="button"
                onClick={() => playTestSound('ORDER_CREATED')}
                className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
                title="Tocar som de Pedido Criado"
              >
                <span>🔔</span> Criado
              </button>
              <button
                type="button"
                onClick={() => playTestSound('ORDER_READY')}
                className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
                title="Tocar som de Pedido Pronto"
              >
                <span>🛎️</span> Pronto
              </button>
            </div>
          </div>

          {/* ─── Tabs: Todas | Criados (até 10) | Prontos (até 10) ─── */}
          <div className="flex border-b border-[#f3f4f6] px-2 pt-1 bg-white">
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                activeTab === 'ALL'
                  ? 'border-[#f97316] text-[#f97316]'
                  : 'border-transparent text-[#6b7280] hover:text-[#1a1a1a]'
              }`}
            >
              Todas ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ORDER_CREATED')}
              className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                activeTab === 'ORDER_CREATED'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-[#6b7280] hover:text-[#1a1a1a]'
              }`}
            >
              <span>Criados ({createdNotifications.length})</span>
              {unreadCreatedCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ORDER_READY')}
              className={`flex-1 py-2 text-center text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                activeTab === 'ORDER_READY'
                  ? 'border-emerald-600 text-emerald-600'
                  : 'border-transparent text-[#6b7280] hover:text-[#1a1a1a]'
              }`}
            >
              <span>Prontos ({readyNotifications.length})</span>
              {unreadReadyCount > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              )}
            </button>
          </div>

          {/* ─── Notifications List ─── */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#f3f4f6] max-h-72">
            {displayedNotifications.length === 0 ? (
              <div className="p-8 text-center text-[#6b7280]">
                <div className="w-10 h-10 rounded-full bg-gray-100 mx-auto mb-2 flex items-center justify-center text-gray-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                </div>
                <p className="font-medium text-xs text-[#374151]">Nenhuma notificação</p>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {activeTab === 'ORDER_CREATED'
                    ? 'Nenhum pedido criado recente'
                    : activeTab === 'ORDER_READY'
                      ? 'Nenhum pedido pronto recente'
                      : 'Novos pedidos e atualizações aparecerão aqui'}
                </p>
              </div>
            ) : (
              displayedNotifications.map((notif) => {
                const isCreated = notif.type === 'ORDER_CREATED';
                return (
                  <Link
                    key={notif.id}
                    href={`/pedidos?search=${notif.orderId}`}
                    onClick={() => {
                      markAsRead(notif.id);
                      setIsOpen(false);
                    }}
                    className={`block p-3.5 hover:bg-[#fafafa] transition-colors relative cursor-pointer ${
                      !notif.read ? 'bg-[#fffbf8]' : ''
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {/* Icon */}
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          isCreated ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'
                        }`}
                      >
                        {isCreated ? (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-xs truncate ${
                              !notif.read ? 'font-bold text-[#1a1a1a]' : 'font-semibold text-[#374151]'
                            }`}
                          >
                            {notif.title}
                          </span>
                          <span className="text-[10px] text-gray-400 shrink-0">
                            {formatRelativeTime(notif.createdAt)}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#4b5563] mt-0.5 truncate">{notif.message}</p>

                        <div className="flex items-center justify-between gap-2 mt-1">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              isCreated
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {isCreated ? 'NOVO PEDIDO' : 'PRONTO'}
                          </span>

                          {notif.totalPrice && (
                            <span className="text-[11px] font-semibold text-[#f97316]">
                              {notif.totalPrice}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Unread indicator dot */}
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-[#f97316] shrink-0 self-center" />
                      )}
                    </div>
                  </Link>
                );
              })
            )}
          </div>

          {/* Footer note */}
          <div className="p-2.5 bg-[#f9fafb] border-t border-[#f3f4f6] flex items-center justify-between text-[10px] text-[#6b7280]">
            <span>Até as últimas 10 notificações de cada tipo</span>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="text-red-500 hover:text-red-700 font-medium cursor-pointer"
              >
                Limpar tudo
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
