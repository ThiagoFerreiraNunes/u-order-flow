'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  getBillById,
  updateBill,
  closeBill,
  payBill,
  getOrderById,
  updateOrder,
  cancelOrder,
  getProducts,
  getUsers,
  getRestaurantTables,
} from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { BillDetailsResponse } from '@/types/bill';
import type { OrderDetailsResponse, OrderItemCreateRequest } from '@/types/order';
import type { ProductSummaryResponse } from '@/types/product';
import type { UserResponse } from '@/types/user';
import type { RestaurantTableResponse } from '@/types/table';
import { ErrorMessage } from '@/components/ErrorMessage';
import { getErrorMessage, USER_ROLE_LABELS } from '@/lib/formatters';

const STATUS_LABEL: Record<string, string> = {
  OPEN: 'Aberta',
  CLOSED: 'Fechada',
  PAID: 'Paga',
  CANCELLED: 'Cancelada',
};

const STATUS_COLOR: Record<string, string> = {
  OPEN: 'bg-green-100 text-green-700',
  CLOSED: 'bg-orange-100 text-orange-700',
  PAID: 'bg-blue-100 text-blue-700',
  CANCELLED: 'bg-gray-100 text-gray-500',
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  'Awaiting preparation': 'Aguardando preparo',
  Preparing: 'Preparando',
  'Ready for delivery': 'Pronto',
  READY: 'Pronto',
  Delivered: 'Entregue',
  Cancelled: 'Cancelado',
  WAITING: 'Aguardando preparo',
  PREPARING: 'Preparando',
  DELIVERED: 'Entregue',
  CANCELLED: 'Cancelado',
};

const ORDER_STATUS_COLOR: Record<string, string> = {
  'Awaiting preparation': 'bg-yellow-100 text-yellow-700',
  Preparing: 'bg-yellow-100 text-yellow-800',
  'Ready for delivery': 'bg-indigo-100 text-indigo-700',
  READY: 'bg-indigo-100 text-indigo-700',
  Delivered: 'bg-green-100 text-green-700',
  Cancelled: 'bg-gray-100 text-gray-500',
  WAITING: 'bg-yellow-100 text-yellow-700',
  PREPARING: 'bg-yellow-100 text-yellow-800',
  DELIVERED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-gray-100 text-gray-500',
};

function isOrderWaiting(status: string): boolean {
  return status === 'Awaiting preparation' || status === 'WAITING';
}

function isOrderCancellable(status: string): boolean {
  return isOrderWaiting(status) || status === 'Preparing' || status === 'PREPARING';
}

// ─── Modal Editar Pedido ───────────────────────────────────────────────────────
interface EditOrderModalProps {
  orderId: number;
  onClose: () => void;
  onSaved: () => void;
}

function EditOrderModal({ orderId, onClose, onSaved }: EditOrderModalProps) {
  const [order, setOrder] = useState<OrderDetailsResponse | null>(null);
  const [products, setProducts] = useState<ProductSummaryResponse[]>([]);
  const [employees, setEmployees] = useState<UserResponse[]>([]);
  const [employeeId, setEmployeeId] = useState<number | ''>('');
  const [items, setItems] = useState<OrderItemCreateRequest[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    Promise.all([
      getOrderById(orderId),
      getProducts({ size: 100 }),
      getUsers({ excludeRole: 'COOK', size: 100 }),
    ])
      .then(([orderData, productsPage, usersPage]) => {
        if (ignore) return;
        setOrder(orderData);
        const available = productsPage.content.filter((p) => p.isAvailable);
        setProducts(available);
        setEmployees(usersPage.content);
        setEmployeeId(orderData.employee.id);
        setItems(
          orderData.items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
            note: item.note ?? '',
          }))
        );
      })
      .catch(() => {
        if (!ignore) setError('Não foi possível carregar os dados do pedido.');
      })
      .finally(() => {
        if (!ignore) setLoadingData(false);
      });
    return () => { ignore = true; };
  }, [orderId]);

  function addItem() {
    if (products.length === 0) return;
    setItems((prev) => [...prev, { productId: products[0].id, quantity: 1, note: '' }]);
  }

  function updateItem(index: number, patch: Partial<OrderItemCreateRequest>) {
    setItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!employeeId) { setError('Selecione o atendente.'); return; }
    if (items.length === 0) { setError('Adicione pelo menos 1 item.'); return; }
    setSaving(true);
    setError('');
    try {
      await updateOrder(orderId, {
        employeeId: Number(employeeId),
        items: items.map((i) => ({
          productId: Number(i.productId),
          quantity: Math.max(1, Number(i.quantity)),
          note: i.note?.trim() || undefined,
        })),
      });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao atualizar pedido.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#1a1a1a]">Editar Pedido #{orderId}</h2>
            {order && (
              <p className="text-xs text-[#6b7280] mt-0.5">{order.customer}</p>
            )}
          </div>
          <button onClick={onClose} className="text-[#6b7280] hover:text-[#1a1a1a] transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <ErrorMessage message={error} className="mb-4" />

        {loadingData ? (
          <div className="flex justify-center py-10">
            <div className="w-7 h-7 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#374151] mb-1">Atendente (Quem fez o pedido) *</label>
              <select
                className="w-full border border-[#d1d5db] rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316] bg-white text-[#1a1a1a]"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value ? Number(e.target.value) : '')}
              >
                <option value="">Selecione</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({USER_ROLE_LABELS[emp.role] ?? emp.role})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-[#374151]">Itens do Pedido *</label>
                <button
                  type="button"
                  onClick={addItem}
                  className="text-xs text-[#f97316] font-medium hover:underline cursor-pointer"
                >
                  + Adicionar item
                </button>
              </div>
              {products.length === 0 ? (
                <p className="text-xs text-[#9ca3af] py-4 text-center">Nenhum produto disponível no menu.</p>
              ) : (
                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div key={idx} className="p-3 bg-[#f9fafb] rounded-lg border border-[#e5e7eb] space-y-2">
                      <div className="flex gap-2">
                        <select
                          className="flex-1 border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-sm bg-white"
                          value={item.productId}
                          onChange={(e) => updateItem(idx, { productId: Number(e.target.value) })}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.price}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={1}
                          className="w-16 border border-[#d1d5db] rounded-lg px-2 py-1.5 text-sm bg-white text-center"
                          value={item.quantity}
                          onChange={(e) => updateItem(idx, { quantity: Number(e.target.value) || 1 })}
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          disabled={items.length <= 1}
                          className="px-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 cursor-pointer"
                          title="Remover item"
                        >
                          ✕
                        </button>
                      </div>
                      <input
                        className="w-full border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs bg-white text-[#1a1a1a]"
                        placeholder="Observação / Descrição do item (opcional)"
                        value={item.note ?? ''}
                        onChange={(e) => updateItem(idx, { note: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm border border-[#d1d5db] text-[#374151] rounded-lg hover:bg-[#f9fafb] transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || products.length === 0}
                className="px-4 py-2 text-sm bg-[#f97316] hover:bg-[#ea580c] text-white rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// ─── Modal de Confirmação de Cancelamento ──────────────────────────────────────
interface CancelConfirmModalProps {
  orderId: number;
  onClose: () => void;
  onConfirmed: () => void;
}

function CancelConfirmModal({ orderId, onClose, onConfirmed }: CancelConfirmModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleCancel() {
    setLoading(true);
    setError('');
    try {
      await cancelOrder(orderId);
      onConfirmed();
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao cancelar pedido.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
        <div className="flex items-start gap-4 mb-5">
          <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
            <svg className="w-5 h-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1a1a1a]">Cancelar Pedido #{orderId}</h2>
            <p className="text-sm text-[#6b7280] mt-1">
              Tem certeza que deseja cancelar este pedido? Esta ação não pode ser desfeita.
            </p>
          </div>
        </div>

        <ErrorMessage message={error} className="mb-4" />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm border border-[#d1d5db] text-[#374151] rounded-lg hover:bg-[#f9fafb] transition-colors cursor-pointer"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={loading}
            className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Cancelando...' : 'Sim, cancelar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function EditarComandaPage() {
  const params = useParams();
  const router = useRouter();
  const billId = Number(params.id);
  const { role } = useSession();
  const canManage = role === 'ADMIN' || role === 'CASHIER' || role === 'WAITER';

  const [bill, setBill] = useState<BillDetailsResponse | null>(null);
  const [orders, setOrders] = useState<OrderDetailsResponse[]>([]);
  const [tables, setTables] = useState<RestaurantTableResponse[]>([]);
  const [customer, setCustomer] = useState('');
  const [tableId, setTableId] = useState<number | ''>('');

  const [loading, setLoading] = useState(true);
  const [savingBill, setSavingBill] = useState(false);
  const [billSuccess, setBillSuccess] = useState(false);
  const [error, setError] = useState('');

  const [editOrderId, setEditOrderId] = useState<number | null>(null);
  const [cancelOrderId, setCancelOrderId] = useState<number | null>(null);

  const reload = useCallback(() => {
    setError('');
    Promise.all([
      getBillById(billId),
      getRestaurantTables(),
    ])
      .then(async ([billData, tablesList]) => {
        setBill(billData);
        setCustomer(billData.customer);
        setTableId(billData.restaurantTable ?? '');
        setTables(tablesList);

        if (billData.orders.length > 0) {
          const detailedOrders = await Promise.all(
            billData.orders.map((o) => getOrderById(o.id))
          );
          setOrders(detailedOrders);
        } else {
          setOrders([]);
        }
      })
      .catch(() => setError('Não foi possível carregar os dados da comanda.'))
      .finally(() => setLoading(false));
  }, [billId]);

  useEffect(() => {
    if (isNaN(billId)) {
      router.push('/comandas');
      return;
    }
    reload();
  }, [billId, reload, router]);

  async function handleSaveBill(e: React.FormEvent) {
    e.preventDefault();
    if (!customer.trim()) {
      setError('Informe o nome do cliente.');
      return;
    }
    setSavingBill(true);
    setError('');
    setBillSuccess(false);
    try {
      await updateBill(billId, {
        customer: customer.trim(),
        restaurantTableId: tableId !== '' ? Number(tableId) : null,
      });
      setBillSuccess(true);
      setTimeout(() => setBillSuccess(false), 3000);
      reload();
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao atualizar a comanda.'));
    } finally {
      setSavingBill(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto py-4">
      {editOrderId !== null && (
        <EditOrderModal
          orderId={editOrderId}
          onClose={() => setEditOrderId(null)}
          onSaved={() => { setEditOrderId(null); reload(); }}
        />
      )}
      {cancelOrderId !== null && (
        <CancelConfirmModal
          orderId={cancelOrderId}
          onClose={() => setCancelOrderId(null)}
          onConfirmed={() => { setCancelOrderId(null); reload(); }}
        />
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Link
            href={`/comandas/${billId}`}
            className="text-[#1a1a1a] hover:text-[#f97316] transition-colors p-1 cursor-pointer"
            aria-label="Voltar para a comanda"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <line x1="19" y1="12" x2="5" y2="12" strokeLinecap="round" />
              <polyline points="12 19 5 12 12 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1a1a1a]">
            Editar Comanda #{String(billId).padStart(3, '0')}
          </h1>
        </div>

        {bill && (
          <span className={`text-xs px-3 py-1 rounded-full font-semibold ${STATUS_COLOR[bill.status]}`}>
            {STATUS_LABEL[bill.status] ?? bill.status}
          </span>
        )}
      </div>

      <ErrorMessage message={error} className="mb-5" />

      {billSuccess && (
        <div className="mb-5 p-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl">
          Comanda atualizada com sucesso!
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl shadow-sm border border-[#e5e7eb] p-16 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[#6b7280]">Carregando dados da comanda...</p>
        </div>
      ) : bill ? (
        <div className="space-y-6">
          {/* Card: Dados da Comanda (Cliente e Mesa) */}
          <div className="bg-white rounded-2xl shadow-sm border border-[#e5e7eb] p-6">
            <h2 className="text-lg font-bold text-[#1a1a1a] mb-4">Dados da Comanda</h2>

            <form onSubmit={handleSaveBill} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    disabled={bill.status !== 'OPEN' || !canManage}
                    value={customer}
                    onChange={(e) => setCustomer(e.target.value)}
                    placeholder="Nome do cliente"
                    className="w-full border border-[#d1d5db] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316] bg-white text-[#1a1a1a] disabled:bg-gray-100 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    Mesa
                  </label>
                  <select
                    disabled={bill.status !== 'OPEN' || !canManage}
                    value={tableId}
                    onChange={(e) => setTableId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full border border-[#d1d5db] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#f97316] bg-white text-[#1a1a1a] disabled:bg-gray-100 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <option value="">Sem mesa</option>
                    {tables.map((t) => (
                      <option key={t.id} value={t.id}>
                        Mesa {t.number}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {canManage && bill.status === 'OPEN' && (
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingBill}
                    className="px-5 py-2.5 text-sm font-semibold bg-[#f97316] hover:bg-[#ea580c] text-white rounded-xl transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
                  >
                    {savingBill ? 'Salvando...' : 'Salvar Alterações da Comanda'}
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Card: Pedidos da Comanda */}
          <div className="bg-white rounded-2xl shadow-sm border border-[#e5e7eb] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#f3f4f6] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#1a1a1a]">Pedidos da Comanda</h2>
                <p className="text-xs text-[#6b7280]">
                  Gerencie ou adicione itens aos pedidos vinculados a esta comanda.
                </p>
              </div>

              {canManage && bill.status === 'OPEN' && (
                <Link
                  href={`/pedidos/novo?billId=${bill.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#f97316] hover:bg-[#ea580c] text-white rounded-xl transition-colors shadow-sm cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                  </svg>
                  Adicionar Pedido
                </Link>
              )}
            </div>

            <div className="divide-y divide-[#f3f4f6]">
              {orders.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#6b7280]">
                  Nenhum pedido lançado nesta comanda.
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order.id} className="p-6 space-y-3 hover:bg-[#fafafa] transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-sm text-[#1a1a1a]">
                          Pedido #{String(order.id).padStart(4, '0')}
                        </span>
                        <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${ORDER_STATUS_COLOR[order.status] ?? 'bg-gray-100 text-gray-600'}`}>
                          {ORDER_STATUS_LABEL[order.status] ?? order.status}
                        </span>
                        <span className="text-xs text-[#6b7280]">
                          Atendente: <strong className="text-[#1a1a1a]">{order.employee?.name}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {canManage && isOrderWaiting(order.status) && (
                          <button
                            type="button"
                            onClick={() => setEditOrderId(order.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#d1d5db] text-[#374151] hover:bg-white rounded-lg transition-colors cursor-pointer"
                            title="Editar pedido"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                            </svg>
                            Editar Pedido
                          </button>
                        )}
                        {canManage && isOrderCancellable(order.status) && (
                          <button
                            type="button"
                            onClick={() => setCancelOrderId(order.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-red-200 text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Cancelar pedido"
                          >
                            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                            </svg>
                            Cancelar
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Itens do Pedido */}
                    <div className="bg-[#f9fafb] rounded-xl p-3 border border-[#e5e7eb] space-y-2">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex flex-wrap items-center justify-between text-xs gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#1a1a1a]">
                              {item.quantity}x {item.product.name}
                            </span>
                            {item.note && (
                              <span className="text-[#6b7280] italic">
                                ({item.note})
                              </span>
                            )}
                          </div>
                          <span className="font-medium text-[#374151]">
                            {item.totalPrice}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
