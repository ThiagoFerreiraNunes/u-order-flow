'use client';

import { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { getBills, getBillById, getUsers, getProducts, createBillOrder } from '@/lib/api';
import { useSession } from '@/lib/use-session';
import { useNotifications } from '@/lib/notifications';
import type { BillSummaryResponse } from '@/types/bill';
import type { UserResponse } from '@/types/user';
import type { ProductSummaryResponse } from '@/types/product';
import { getErrorMessage } from '@/lib/formatters';
import { ErrorMessage } from '@/components/ErrorMessage';

const PAGE_SIZE = 10;

interface CartItem {
  product: ProductSummaryResponse;
  quantity: number;
  note: string;
}

// Category badge colors — cycle through a palette
const CATEGORY_COLORS: string[] = [
  'bg-orange-100 text-orange-700',
  'bg-pink-100 text-pink-700',
  'bg-yellow-100 text-yellow-700',
  'bg-blue-100 text-blue-700',
  'bg-green-100 text-green-700',
  'bg-purple-100 text-purple-700',
  'bg-red-100 text-red-700',
  'bg-indigo-100 text-indigo-700',
];

function categoryColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return CATEGORY_COLORS[Math.abs(hash) % CATEGORY_COLORS.length];
}

type SortOption = 'DEFAULT' | 'PRICE_ASC' | 'PRICE_DESC' | 'NAME_ASC' | 'NAME_DESC';

function parsePrice(priceStr?: string | null): number {
  if (!priceStr) return 0;
  const clean = priceStr.replace(/[^\d.,]/g, '').replace(',', '.');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
}

function NovoPedidoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const billIdParam = searchParams.get('billId');
  const { id: sessionUserId } = useSession();
  const { notifyOrderCreatedManually } = useNotifications();

  // ─── Form Data ───────────────────────────────────────────────────────────────
  const [bills, setBills] = useState<BillSummaryResponse[]>([]);
  const [employees, setEmployees] = useState<UserResponse[]>([]);
  const [products, setProducts] = useState<ProductSummaryResponse[]>([]);

  const [selectedBillId, setSelectedBillId] = useState<number | ''>('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | ''>('');
  const [cart, setCart] = useState<CartItem[]>([]);
  // globalNote removed — each item in cart now carries its own note

  // ─── UI State ────────────────────────────────────────────────────────────────
  const [loadingData, setLoadingData] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('DEFAULT');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const [page, setPage] = useState(0);
  const filterMenuRef = useRef<HTMLDivElement>(null);

  // ─── Load initial data ───────────────────────────────────────────────────────
  useEffect(() => {
    let ignore = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingData(true);
    const billIdNumber = billIdParam ? Number(billIdParam) : null;

    Promise.all([
      getBills({ size: 100 }),
      getUsers({ excludeRole: 'COOK', size: 100 }),
      getProducts({ size: 200 }),
      billIdNumber ? getBillById(billIdNumber).catch(() => null) : Promise.resolve(null),
    ])
      .then(([billsData, usersData, productsData, targetBill]) => {
        if (ignore) return;
        let openBills = billsData.content.filter((b) => b.status === 'OPEN');

        if (targetBill) {
          if (targetBill.status !== 'OPEN') {
            setError(`A comanda #${targetBill.id} não está aberta para novos pedidos (status: ${targetBill.status}).`);
          } else {
            const alreadyInList = openBills.some((b) => b.id === targetBill.id);
            if (!alreadyInList) {
              const summaryBill: BillSummaryResponse = {
                id: targetBill.id,
                customer: targetBill.customer,
                restaurantTable: targetBill.restaurantTable,
                status: targetBill.status,
                totalPrice: targetBill.totalPrice,
                createdAt: targetBill.createdAt,
              };
              openBills = [summaryBill, ...openBills];
            }
          }
        }

        setBills(openBills);

        if (billIdNumber && openBills.some((b) => b.id === billIdNumber)) {
          setSelectedBillId(billIdNumber);
        } else if (openBills.length > 0) {
          setSelectedBillId(openBills[0].id);
        }

        setEmployees(usersData.content);
        if (usersData.content.length > 0) {
          const foundEmp = sessionUserId
            ? usersData.content.find((u) => u.id === sessionUserId)
            : undefined;
          const defaultEmp = foundEmp ?? usersData.content[0];
          setSelectedEmployeeId(defaultEmp.id);
        }
        setProducts(productsData.content.filter((p) => p.isAvailable));
      })
      .catch(() => {
        if (!ignore) setError('Não foi possível carregar os dados. Tente novamente.');
      })
      .finally(() => {
        if (!ignore) setLoadingData(false);
      });
    return () => { ignore = true; };
  }, [billIdParam, sessionUserId]);

  // Close filter popover on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ─── Derived state ───────────────────────────────────────────────────────────
  const selectedBill = bills.find((b) => b.id === selectedBillId) ?? null;

  const categoriesWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      const cat = p.productCategory || 'Sem categoria';
      map.set(cat, (map.get(cat) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q) ||
          (p.productCategory ?? '').toLowerCase().includes(q),
      );
    }

    if (selectedCategory) {
      list = list.filter((p) => (p.productCategory || 'Sem categoria') === selectedCategory);
    }

    if (sortBy === 'PRICE_ASC') {
      list.sort((a, b) => parsePrice(a.price) - parsePrice(b.price));
    } else if (sortBy === 'PRICE_DESC') {
      list.sort((a, b) => parsePrice(b.price) - parsePrice(a.price));
    } else if (sortBy === 'NAME_ASC') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    } else if (sortBy === 'NAME_DESC') {
      list.sort((a, b) => b.name.localeCompare(a.name, 'pt-BR'));
    }

    return list;
  }, [products, search, selectedCategory, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const paginatedProducts = filteredProducts.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  const rangeStart = filteredProducts.length === 0 ? 0 : currentPage * PAGE_SIZE + 1;
  const rangeEnd = Math.min((currentPage + 1) * PAGE_SIZE, filteredProducts.length);

  // Cart helpers
  function cartQuantity(productId: number): number {
    return cart.find((c) => c.product.id === productId)?.quantity ?? 0;
  }

  function incrementItem(product: ProductSummaryResponse) {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [...prev, { product, quantity: 1, note: '' }];
    });
  }

  function decrementItem(productId: number) {
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === productId);
      if (!existing) return prev;
      if (existing.quantity <= 1) return prev.filter((c) => c.product.id !== productId);
      return prev.map((c) =>
        c.product.id === productId ? { ...c, quantity: c.quantity - 1 } : c,
      );
    });
  }

  function removeFromCart(productId: number) {
    setCart((prev) => prev.filter((c) => c.product.id !== productId));
  }

  function updateCartItemNote(productId: number, note: string) {
    setCart((prev) =>
      prev.map((c) => (c.product.id === productId ? { ...c, note } : c)),
    );
  }

  // Parse price string to number for calculations (e.g. "R$ 26,90" → 26.90)
  function parsePrice(priceStr: string): number {
    const cleaned = priceStr.replace(/[R$\s.]/g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
  }

  const orderTotal = cart.reduce(
    (sum, item) => sum + parsePrice(item.product.price) * item.quantity,
    0,
  );

  function formatBRL(value: number): string {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  // ─── Submit ──────────────────────────────────────────────────────────────────
  async function handleSubmit() {
    if (!selectedBillId) {
      setError('Selecione uma comanda.');
      return;
    }
    if (!selectedEmployeeId) {
      setError('Selecione o funcionário responsável.');
      return;
    }
    if (cart.length === 0) {
      setError('Adicione ao menos um item ao pedido.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const createdOrder = await createBillOrder(Number(selectedBillId), {
        employeeId: Number(selectedEmployeeId),
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          note: item.note.trim() || undefined,
        })),
      });
      if (createdOrder) {
        notifyOrderCreatedManually({
          id: createdOrder.id,
          status: createdOrder.status,
          createdAt: createdOrder.createdAt,
          customer: createdOrder.customer,
          employee: createdOrder.employee?.name ?? '',
          restaurantTable: createdOrder.restaurantTable?.number,
          totalPrice: createdOrder.totalPrice,
        });
      }
      if (billIdParam) {
        router.push(`/comandas/${billIdParam}`);
      } else {
        router.push('/pedidos');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao criar o pedido. Tente novamente.'));
      setSaving(false);
    }
  }

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Page header */}
      <div className="flex items-center gap-3 mb-6">
        <button
          type="button"
          onClick={() => {
            if (billIdParam) {
              router.push(`/comandas/${billIdParam}`);
            } else {
              router.push('/pedidos');
            }
          }}
          className="text-[#1a1a1a] hover:text-[#f97316] transition-colors cursor-pointer"
          aria-label={billIdParam ? 'Voltar para Comanda' : 'Voltar para Pedidos'}
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1a1a1a]">
          Novo Pedido{selectedBill && billIdParam ? ` · Comanda #${selectedBill.id}` : ''}
        </h1>
      </div>

      {/* Error banner */}
      <ErrorMessage message={error} className="mb-5" />

      {loadingData ? (
        <div className="flex flex-col items-center justify-center py-24 text-[#6b7280]">
          <div className="w-8 h-8 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm">Carregando dados...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          {/* ═══════════════════════════ LEFT COLUMN ═══════════════════════════ */}
          <div className="xl:col-span-2 space-y-5">

            {/* ── Informações Card ── */}
            <div className="bg-white rounded-2xl border border-[#e5e7eb] shadow-sm p-6">
              <h2 className="text-xl font-bold text-[#1a1a1a] mb-5">Informações</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Comanda Select */}
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Comanda
                  </label>
                  <div className="relative">
                    <select
                      disabled={Boolean(billIdParam)}
                      className={`w-full appearance-none border border-[#d1d5db] rounded-xl px-4 py-3 pr-10 text-sm text-[#1a1a1a] focus:outline-none focus:ring-2 focus:ring-[#f97316] focus:border-[#f97316] transition-colors ${
                        billIdParam ? 'bg-gray-100 cursor-not-allowed opacity-90' : 'bg-white cursor-pointer'
                      }`}
                      value={selectedBillId}
                      onChange={(e) => setSelectedBillId(e.target.value ? Number(e.target.value) : '')}
                    >
                      <option value="">Selecione a comanda</option>
                      {bills.map((bill) => (
                        <option key={bill.id} value={bill.id}>
                          #{bill.id} — {bill.customer}
                          {bill.restaurantTable ? ` (Mesa ${bill.restaurantTable})` : ''}
                        </option>
                      ))}
                    </select>
                    {!billIdParam && (
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9ca3af]">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </span>
                    )}
                  </div>
                  {billIdParam ? (
                    <p className="text-xs text-[#6b7280] mt-1">
                      Pedido vinculado à comanda #{billIdParam}.
                    </p>
                  ) : bills.length === 0 ? (
                    <p className="text-xs text-amber-600 mt-1">
                      Nenhuma comanda aberta. Crie uma em Comandas.
                    </p>
                  ) : null}
                </div>

                {/* Funcionário Select */}
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Funcionário
                  </label>
                  <div className="relative">
                    <select
                      className="w-full appearance-none border border-[#d1d5db] rounded-xl px-4 py-3 pr-10 text-sm text-[#1a1a1a] bg-white focus:outline-none focus:ring-2 focus:ring-[#f97316] focus:border-[#f97316] transition-colors cursor-pointer"
                      value={selectedEmployeeId}
                      onChange={(e) => setSelectedEmployeeId(e.target.value ? Number(e.target.value) : '')}
                    >
                      <option value="">Selecione o funcionário</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#9ca3af]">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Product Search & Table Card ── */}
            <div className="bg-white rounded-2xl border border-[#e5e7eb] shadow-sm relative">
              {/* Search bar */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#f3f4f6] gap-3 flex-wrap rounded-t-2xl">
                <div className="flex items-center gap-3 flex-wrap flex-1 min-w-[240px]">
                  <div className="relative w-full max-w-xs sm:w-80">
                    <svg
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#4b5563]"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.2}
                    >
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" strokeLinecap="round" />
                    </svg>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                      placeholder="Pesquisar"
                      className="w-full pl-9 pr-3 py-2 text-sm text-[#1a1a1a] placeholder:text-[#6b7280] border border-[#e2e8f0] rounded-md focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] bg-white transition-colors"
                    />
                  </div>

                  {/* Active Category Badge */}
                  {selectedCategory && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#fff1e8] border border-[#fde0cf] text-[#ea580c] text-xs rounded-lg font-semibold shadow-xs">
                      <span>Categoria: {selectedCategory}</span>
                      <button
                        type="button"
                        onClick={() => { setSelectedCategory(''); setPage(0); }}
                        className="hover:text-red-700 transition-colors cursor-pointer ml-0.5"
                        title="Remover filtro de categoria"
                      >
                        ✕
                      </button>
                    </span>
                  )}
                </div>

                {/* Filter Funnel Button & Popover */}
                <div className="relative" ref={filterMenuRef}>
                  <button
                    type="button"
                    onClick={() => setFilterMenuOpen((v) => !v)}
                    className={`p-2 transition-colors cursor-pointer rounded-lg relative ${
                      selectedCategory || sortBy !== 'DEFAULT'
                        ? 'text-[#f97316] bg-[#fff1e8]'
                        : 'text-[#374151] hover:text-[#1a1a1a] hover:bg-gray-100'
                    }`}
                    aria-label="Filtrar itens"
                    title="Filtrar por categoria e ordenação"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z" />
                    </svg>
                    {(selectedCategory || sortBy !== 'DEFAULT') && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#f97316]" />
                    )}
                  </button>

                  {filterMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-[#e5e7eb] p-3 z-50 text-xs">
                      {/* Popover Header */}
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#f3f4f6]">
                        <span className="font-bold text-[#1a1a1a]">Filtros</span>
                        {(selectedCategory || sortBy !== 'DEFAULT') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('');
                              setSortBy('DEFAULT');
                              setPage(0);
                            }}
                            className="text-[11px] font-semibold text-[#f97316] hover:underline cursor-pointer"
                          >
                            Limpar filtros
                          </button>
                        )}
                      </div>

                      {/* Section: Ordenação */}
                      <div className="mb-3">
                        <label className="block text-[11px] font-semibold text-[#6b7280] mb-1.5">
                          Ordenar por
                        </label>
                        <select
                          value={sortBy}
                          onChange={(e) => {
                            setSortBy(e.target.value as SortOption);
                            setPage(0);
                          }}
                          className="w-full border border-[#d1d5db] rounded-lg px-2.5 py-1.5 text-xs text-[#1a1a1a] focus:outline-none focus:ring-1 focus:ring-[#f97316] bg-white cursor-pointer"
                        >
                          <option value="DEFAULT">Padrão</option>
                          <option value="PRICE_ASC">Menor Preço</option>
                          <option value="PRICE_DESC">Maior Preço</option>
                          <option value="NAME_ASC">Nome (A - Z)</option>
                          <option value="NAME_DESC">Nome (Z - A)</option>
                        </select>
                      </div>

                      {/* Section: Categorias */}
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6b7280] mb-1.5">
                          Filtrar por Categoria
                        </label>
                        <div className="space-y-0.5 max-h-48 overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('');
                              setFilterMenuOpen(false);
                              setPage(0);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium transition-colors cursor-pointer flex items-center justify-between ${
                              selectedCategory === ''
                                ? 'bg-[#fff1e8] text-[#f97316]'
                                : 'text-[#374151] hover:bg-[#f9fafb]'
                            }`}
                          >
                            <span>Todas as categorias</span>
                            <span className="text-[10px] text-gray-400">
                              {products.length}
                            </span>
                          </button>

                          {categoriesWithCounts.map(({ name, count }) => (
                            <button
                              key={name}
                              type="button"
                              onClick={() => {
                                setSelectedCategory(name);
                                setFilterMenuOpen(false);
                                setPage(0);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg font-medium flex items-center justify-between transition-colors cursor-pointer ${
                                selectedCategory === name
                                  ? 'bg-[#fff1e8] text-[#f97316]'
                                  : 'text-[#374151] hover:bg-[#f9fafb]'
                              }`}
                            >
                              <span className="truncate pr-2">{name}</span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 text-[#4b5563]">
                                {count}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#f4f5f7] border-b border-[#e5e7eb]">
                      <th className="px-5 py-3.5 text-sm font-semibold text-[#374151] text-left w-12" />
                      <th className="px-5 py-3.5 text-sm font-semibold text-[#374151] text-left">Item</th>
                      <th className="px-5 py-3.5 text-sm font-semibold text-[#374151] text-center">Categoria</th>
                      <th className="px-5 py-3.5 text-sm font-semibold text-[#374151] text-center">Preço</th>
                      <th className="px-5 py-3.5 text-sm font-semibold text-[#374151] text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f3f4f6]">
                    {paginatedProducts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-sm text-[#6b7280]">
                          Nenhum item encontrado.
                        </td>
                      </tr>
                    ) : (
                      paginatedProducts.map((product) => {
                        const qty = cartQuantity(product.id);
                        return (
                          <tr key={product.id} className="hover:bg-[#fafafa] transition-colors">
                            {/* Image */}
                            <td className="px-5 py-4">
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#f3f4f6] flex-shrink-0">
                                {product.image ? (
                                  <Image
                                    src={product.image}
                                    alt={product.name}
                                    width={40}
                                    height={40}
                                    className="w-full h-full object-cover"
                                    unoptimized
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#9ca3af]">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                                    </svg>
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Name */}
                            <td className="px-5 py-4 font-semibold text-[#1a1a1a] text-left">
                              {product.name}
                            </td>

                            {/* Category */}
                            <td className="px-5 py-4 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${categoryColor(product.productCategory || '')}`}
                              >
                                {product.productCategory || 'Sem categoria'}
                              </span>
                            </td>

                            {/* Price */}
                            <td className="px-5 py-4 text-center font-semibold text-[#1a1a1a]">
                              {product.price}
                            </td>

                            {/* Actions: + and − */}
                            <td className="px-5 py-4 text-center">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => incrementItem(product)}
                                  className="w-7 h-7 flex items-center justify-center rounded-full bg-[#f97316] text-white hover:bg-[#ea580c] transition-colors cursor-pointer font-bold text-base leading-none"
                                  aria-label={`Adicionar ${product.name}`}
                                >
                                  +
                                </button>
                                {qty > 0 && (
                                  <span className="text-xs font-bold text-[#1a1a1a] min-w-[16px] text-center">
                                    {qty}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => decrementItem(product.id)}
                                  disabled={qty === 0}
                                  className="w-7 h-7 flex items-center justify-center rounded-full border border-[#d1d5db] text-[#374151] hover:border-[#f97316] hover:text-[#f97316] transition-colors cursor-pointer disabled:opacity-30 font-bold text-base leading-none"
                                  aria-label={`Remover ${product.name}`}
                                >
                                  −
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination footer */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-4 border-t border-[#f3f4f6] rounded-b-2xl">
                <div className="flex-1 text-center text-xs text-[#6b7280]">
                  {filteredProducts.length === 0
                    ? 'Nenhum registro'
                    : `Mostrando ${rangeStart} a ${rangeEnd} de ${filteredProducts.length} registros`}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={currentPage === 0}
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#e5e7eb] text-[#6b7280] hover:text-[#1a1a1a] hover:border-gray-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer bg-white"
                    aria-label="Página anterior"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>

                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i).map((i) => (
                    <button
                      key={i}
                      onClick={() => setPage(i)}
                      className={`w-7 h-7 flex items-center justify-center rounded text-xs font-medium transition-colors border cursor-pointer ${
                        currentPage === i
                          ? 'bg-[#fff1e8] text-[#f97316] border-[#fde0cf]'
                          : 'bg-white text-[#4b5563] border-[#e5e7eb] hover:border-gray-400'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}

                  <button
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    disabled={currentPage >= totalPages - 1}
                    className="w-7 h-7 flex items-center justify-center rounded border border-[#e5e7eb] text-[#6b7280] hover:text-[#1a1a1a] hover:border-gray-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer bg-white"
                    aria-label="Próxima página"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════ RIGHT COLUMN — Resumo ═══════════════════════════ */}
          <div className="xl:col-span-1">
            <div className="bg-white rounded-2xl border border-[#e5e7eb] shadow-sm p-6 xl:sticky xl:top-6">
              <h2 className="text-xl font-bold text-[#1a1a1a] mb-5">Resumo Pedido</h2>

              {/* Mesa & Cliente */}
              {selectedBill ? (
                <div className="flex items-start justify-between gap-4 mb-5">
                  {selectedBill.restaurantTable && (
                    <div className="text-center">
                      <p className="text-xs text-[#9ca3af]">Mesa</p>
                      <p className="text-lg font-bold text-[#1a1a1a]">
                        {String(selectedBill.restaurantTable).padStart(2, '0')}
                      </p>
                    </div>
                  )}
                  <div className={selectedBill.restaurantTable ? 'text-center' : 'text-left'}>
                    <p className="text-xs text-[#9ca3af]">Cliente</p>
                    <p className="font-bold text-[#1a1a1a]">{selectedBill.customer}</p>
                  </div>
                </div>
              ) : (
                <div className="mb-5 text-sm text-[#9ca3af] italic">Selecione uma comanda</div>
              )}

              {/* Items do Pedido */}
              <div className="mb-5">
                <p className="text-sm font-bold text-[#1a1a1a] mb-2">Itens do Pedido</p>
                <div className="border border-[#e5e7eb] rounded-xl min-h-[80px] overflow-hidden">
                  {cart.length === 0 ? (
                    <div className="flex items-center justify-center py-6 px-4">
                      <p className="text-xs text-center text-[#9ca3af]">
                        Nenhum item foi adicionado ainda.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#f3f4f6] max-h-72 overflow-y-auto">
                      {cart.map((item) => (
                        <div key={item.product.id} className="px-3 py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-[#1a1a1a] truncate">
                                {item.quantity}x {item.product.name}
                              </p>
                              <p className="text-[11px] text-[#9ca3af]">
                                {formatBRL(parsePrice(item.product.price) * item.quantity)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => decrementItem(item.product.id)}
                                className="w-5 h-5 flex items-center justify-center rounded-full border border-[#d1d5db] text-[#374151] hover:border-[#f97316] hover:text-[#f97316] transition-colors cursor-pointer text-xs font-bold leading-none"
                              >
                                −
                              </button>
                              <span className="text-xs font-bold text-[#1a1a1a] min-w-[16px] text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => incrementItem(item.product)}
                                className="w-5 h-5 flex items-center justify-center rounded-full bg-[#f97316] text-white hover:bg-[#ea580c] transition-colors cursor-pointer text-xs font-bold leading-none"
                              >
                                +
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.product.id)}
                                className="ml-1 text-[#9ca3af] hover:text-red-500 transition-colors cursor-pointer"
                                aria-label={`Remover ${item.product.name} do carrinho`}
                              >
                                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                                </svg>
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            value={item.note}
                            onChange={(e) => updateCartItemNote(item.product.id, e.target.value)}
                            placeholder="Observação (opcional)"
                            className="w-full border border-[#e5e7eb] rounded-lg px-2.5 py-1 text-[11px] text-[#1a1a1a] placeholder:text-[#9ca3af] focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] transition-colors bg-white"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Total do Pedido */}
              <div className="flex items-center justify-between mb-5 pt-3 border-t border-[#f3f4f6]">
                <span className="text-sm font-bold text-[#1a1a1a]">Total do Pedido</span>
                <span className="text-lg font-bold text-[#f97316]">{formatBRL(orderTotal)}</span>
              </div>

              {/* Criar pedido button */}
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving || cart.length === 0 || !selectedBillId || !selectedEmployeeId}
                className="w-full py-3.5 text-sm font-bold text-white bg-[#f97316] hover:bg-[#ea580c] rounded-xl transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {saving ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Criando pedido...
                  </span>
                ) : (
                  'Criar pedido'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NovoPedidoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center py-24 text-[#6b7280]">
          <div className="w-8 h-8 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm">Carregando...</p>
        </div>
      }
    >
      <NovoPedidoContent />
    </Suspense>
  );
}
