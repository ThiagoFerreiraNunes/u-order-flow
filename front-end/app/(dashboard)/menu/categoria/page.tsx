'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  getProductCategories,
  createProductCategory,
  updateProductCategory,
  deleteProductCategory,
  getProducts,
} from '@/lib/api';
import { useSession } from '@/lib/use-session';
import type { ProductCategoryResponse } from '@/types/product';
import { getErrorMessage } from '@/lib/formatters';

// Paleta de cores predefinidas para categorias
const PRESET_COLORS = [
  { name: 'Laranja', hex: '#ea580c', bg: '#fff7ed', border: '#ffedd5' },
  { name: 'Vermelho / Rosa', hex: '#ef4444', bg: '#fef2f2', border: '#fee2e2' },
  { name: 'Amarelo / Âmbar', hex: '#ca8a04', bg: '#fefce8', border: '#fef9c3' },
  { name: 'Roxo / Violeta', hex: '#7c3aed', bg: '#f5f3ff', border: '#ede9fe' },
  { name: 'Verde', hex: '#16a34a', bg: '#f0fdf4', border: '#dcfce7' },
  { name: 'Azul', hex: '#2563eb', bg: '#eff6ff', border: '#dbeafe' },
  { name: 'Rosa / Pink', hex: '#db2777', bg: '#fdf2f8', border: '#fce7f3' },
  { name: 'Ciano / Turquesa', hex: '#0891b2', bg: '#ecfeff', border: '#cffafe' },
];

export default function CategoriasPage() {
  const router = useRouter();
  const session = useSession();
  const isAdmin = session.role === 'ADMIN';

  const [categories, setCategories] = useState<ProductCategoryResponse[]>([]);
  const [productCounts, setProductCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal de Criação / Edição
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProductCategoryResponse | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [selectedColor, setSelectedColor] = useState<{
    name: string;
    hex: string;
    bg: string;
    border: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Modal de Exclusão
  const [deleteModal, setDeleteModal] = useState<ProductCategoryResponse | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Carregar Categorias e contagem de produtos
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const [categoriesData, productsPage] = await Promise.all([
        getProductCategories(),
        getProducts({ page: 0, size: 500 }).catch(() => ({ content: [] })),
      ]);

      setCategories(categoriesData);

      // Mapear quantos produtos pertencem a cada categoria
      const counts: Record<string, number> = {};
      if (productsPage && Array.isArray(productsPage.content)) {
        for (const prod of productsPage.content) {
          const catName = prod.productCategory;
          if (catName) {
            counts[catName.toLowerCase()] = (counts[catName.toLowerCase()] || 0) + 1;
          }
        }
      }
      setProductCounts(counts);
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao carregar categorias.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Cores salvas no LocalStorage
  const getCategoryColor = (catName: string) => {
    try {
      const stored = localStorage.getItem('uorder_category_colors');
      if (stored) {
        const map = JSON.parse(stored);
        const norm = (catName || '').toLowerCase().trim();
        if (map[norm]) return map[norm];
      }
    } catch {
      // fallback
    }
    return null;
  };

  const saveCategoryColor = (catName: string, color: typeof selectedColor) => {
    if (!color) return;
    try {
      const stored = localStorage.getItem('uorder_category_colors');
      const map = stored ? JSON.parse(stored) : {};
      map[catName.toLowerCase().trim()] = {
        color: color.hex,
        backgroundColor: color.bg,
        borderColor: color.border,
      };
      localStorage.setItem('uorder_category_colors', JSON.stringify(map));
    } catch {
      // ignore
    }
  };

  // Abrir modal de criação
  const handleOpenCreate = () => {
    setEditingCategory(null);
    setCategoryName('');
    setSelectedColor(PRESET_COLORS[0]);
    setFieldErrors({});
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  // Abrir modal de edição
  const handleOpenEdit = (category: ProductCategoryResponse) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    const existingColor = getCategoryColor(category.name);
    if (existingColor) {
      const match = PRESET_COLORS.find((c) => c.hex === existingColor.color);
      setSelectedColor(
        match || {
          name: 'Personalizado',
          hex: existingColor.color,
          bg: existingColor.backgroundColor,
          border: existingColor.borderColor,
        }
      );
    } else {
      setSelectedColor(PRESET_COLORS[0]);
    }
    setFieldErrors({});
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  // Salvar (Criar ou Atualizar)
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) {
      setFieldErrors({ name: 'Informe o nome da categoria.' });
      return;
    }

    setSaving(true);
    setFieldErrors({});
    setError('');

    try {
      if (editingCategory) {
        // Atualizar
        await updateProductCategory(editingCategory.id, { name: categoryName.trim() });
        saveCategoryColor(categoryName.trim(), selectedColor);
        setSuccess(`Categoria "${categoryName.trim()}" atualizada com sucesso!`);
      } else {
        // Criar
        await createProductCategory({ name: categoryName.trim() });
        saveCategoryColor(categoryName.trim(), selectedColor);
        setSuccess(`Categoria "${categoryName.trim()}" criada com sucesso!`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Erro ao salvar categoria.'));
    } finally {
      setSaving(false);
    }
  };

  // Excluir
  const handleDelete = async () => {
    if (!deleteModal) return;
    setDeleting(true);
    setError('');

    try {
      await deleteProductCategory(deleteModal.id);
      setSuccess(`Categoria "${deleteModal.name}" excluída com sucesso!`);
      setDeleteModal(null);
      await loadData();
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Não é possível excluir esta categoria pois podem existir produtos vinculados a ela.'
        )
      );
      setDeleteModal(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredCategories = categories.filter((cat) =>
    cat.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/menu"
            className="p-2 text-zinc-500 hover:text-zinc-800 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-xl transition-colors shadow-xs"
            title="Voltar para o Menu"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-[#1a1a1a]">Categorias de Produtos</h1>
            <p className="text-sm text-zinc-500 mt-0.5">
              Gerencie, organize e personalize as categorias do seu cardápio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/menu"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-200 bg-white text-zinc-700 text-sm font-medium hover:bg-zinc-50 transition-colors shadow-xs"
          >
            Ver Menu
          </Link>

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center justify-center gap-1.5 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold px-5 py-2.5 rounded-xl text-sm transition-colors shadow-sm cursor-pointer"
            >
              <span className="text-base font-bold leading-none">+</span>
              <span>Nova Categoria</span>
            </button>
          )}
        </div>
      </div>

      {/* Alertas */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError('')} className="text-red-500 hover:text-red-700 font-bold ml-3">
            ✕
          </button>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-green-50 border border-green-200 text-green-700 text-sm flex items-center justify-between">
          <span>{success}</span>
          <button onClick={() => setSuccess('')} className="text-green-500 hover:text-green-700 font-bold ml-3">
            ✕
          </button>
        </div>
      )}

      {/* ── Main Card ── */}
      <div className="bg-white rounded-2xl shadow-sm border border-[#e5e7eb] overflow-hidden">
        {/* Barra de Pesquisa */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f3f4f6]">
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
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar categoria..."
              className="w-full pl-9 pr-3 py-2 text-sm text-[#1a1a1a] placeholder:text-[#6b7280] border border-[#e2e8f0] rounded-md focus:outline-none focus:ring-1 focus:ring-[#f97316] focus:border-[#f97316] bg-white transition-colors"
            />
          </div>
          <span className="text-xs text-zinc-500">
            Total: <strong>{filteredCategories.length}</strong> categoria{filteredCategories.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Tabela de Categorias */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#f4f5f7] border-b border-[#e5e7eb]">
                <th className="px-6 py-4 text-sm font-semibold text-[#374151] text-left w-20">
                  ID
                </th>
                <th className="px-6 py-4 text-sm font-semibold text-[#374151] text-left">
                  Nome da Categoria
                </th>
                <th className="px-6 py-4 text-sm font-semibold text-[#374151] text-center w-40">
                  Badge / Identificador
                </th>
                <th className="px-6 py-4 text-sm font-semibold text-[#374151] text-center w-36">
                  Itens no Menu
                </th>
                <th className="px-6 py-4 text-sm font-semibold text-[#374151] text-right w-32">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f3f4f6]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center text-[#6b7280]">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-6 h-6 border-2 border-[#f97316] border-t-transparent rounded-full animate-spin mb-2" />
                      Carregando categorias...
                    </div>
                  </td>
                </tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center text-[#6b7280]">
                    {search ? 'Nenhuma categoria encontrada para a busca.' : 'Nenhuma categoria cadastrada.'}
                  </td>
                </tr>
              ) : (
                filteredCategories.map((cat) => {
                  const custom = getCategoryColor(cat.name);
                  const count = productCounts[cat.name.toLowerCase()] || 0;

                  return (
                    <tr key={cat.id} className="hover:bg-[#fafafa] transition-colors">
                      <td className="px-6 py-4 text-zinc-500 font-mono text-xs">
                        #{cat.id}
                      </td>

                      <td className="px-6 py-4">
                        <span className="font-semibold text-zinc-900 text-sm">
                          {cat.name}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span
                          className="inline-block px-3 py-1 rounded-full text-xs font-semibold"
                          style={{
                            color: custom?.color || '#ea580c',
                            backgroundColor: custom?.backgroundColor || '#fff7ed',
                            border: `1px solid ${custom?.borderColor || '#ffedd5'}`,
                          }}
                        >
                          {cat.name}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-700">
                          {count} item{count !== 1 ? 's' : ''}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(cat)}
                            className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
                            title="Editar categoria"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                            </svg>
                          </button>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteModal(cat)}
                              className="p-1.5 text-zinc-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Excluir categoria"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal de Criação / Edição ── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-[#1a1a1a]">
                {editingCategory ? 'Editar Categoria' : 'Nova Categoria'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#6b7280] hover:text-[#1a1a1a] transition-colors p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5 uppercase tracking-wider">
                  Nome da Categoria <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={categoryName}
                  onChange={(e) => {
                    setCategoryName(e.target.value);
                    if (fieldErrors.name) setFieldErrors({});
                  }}
                  placeholder="Ex: Lanches, Bebidas, Sobremesas..."
                  className={`w-full px-3.5 py-2.5 text-sm rounded-xl border ${
                    fieldErrors.name ? 'border-red-400 bg-red-50' : 'border-zinc-300'
                  } focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500`}
                />
                {fieldErrors.name && (
                  <p className="text-xs text-red-500 mt-1">{fieldErrors.name}</p>
                )}
              </div>

              {/* Seletor de Paleta de Cores */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-2 uppercase tracking-wider">
                  Cor de Identificação
                </label>
                <div className="grid grid-cols-4 gap-2.5">
                  {PRESET_COLORS.map((color) => {
                    const isSelected = selectedColor?.hex === color.hex;
                    return (
                      <button
                        key={color.name}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`p-2 rounded-xl flex flex-col items-center gap-1 border transition-all ${
                          isSelected
                            ? 'ring-2 ring-orange-500 border-transparent shadow-xs'
                            : 'border-zinc-200 hover:border-zinc-300'
                        }`}
                        style={{ backgroundColor: color.bg }}
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span
                          className="text-[10px] font-semibold truncate max-w-[65px]"
                          style={{ color: color.hex }}
                        >
                          {color.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pré-visualização do Badge */}
              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200 text-center">
                <p className="text-xs text-zinc-500 mb-1.5">Prévia visual do Badge:</p>
                <span
                  className="inline-block px-3 py-1 rounded-full text-xs font-semibold"
                  style={{
                    color: selectedColor?.hex || '#ea580c',
                    backgroundColor: selectedColor?.bg || '#fff7ed',
                    border: `1px solid ${selectedColor?.border || '#ffedd5'}`,
                  }}
                >
                  {categoryName.trim() || 'Nome da Categoria'}
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-zinc-700 font-medium hover:bg-zinc-100 rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm bg-[#f97316] hover:bg-[#ea580c] text-white font-bold rounded-xl transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Salvando...' : editingCategory ? 'Salvar Alterações' : 'Criar Categoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal de Exclusão ── */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <h3 className="text-lg font-bold text-zinc-900 mb-2">Excluir Categoria</h3>
            <p className="text-sm text-zinc-600 mb-4">
              Tem certeza que deseja excluir a categoria <strong>{deleteModal.name}</strong>?
            </p>
            {productCounts[deleteModal.name.toLowerCase()] > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs mb-4">
                ⚠️ Esta categoria possui <strong>{productCounts[deleteModal.name.toLowerCase()]}</strong> produto(s)
                vinculado(s). O backend não permitirá a exclusão enquanto houver itens vinculados.
              </div>
            )}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteModal(null)}
                className="px-4 py-2 text-sm text-zinc-700 font-medium hover:bg-zinc-100 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl transition-colors shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Excluindo...' : 'Confirmar Exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
