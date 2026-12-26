'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getStoredUser, clearStoredUser, isPlatformAdmin } from '@/lib/auth';
import { GoogleUser, Store, StoreReport, StoreReportReason } from '@/types';
import SellerStoreEditor from '@/components/SellerStoreEditor';
import AiTokenUsagePanel from '@/components/AiTokenUsagePanel';
import AdminUsersPanel from '@/components/AdminUsersPanel';
import AdminAiLogsPanel from '@/components/AdminAiLogsPanel';
import {
  ShieldAlert,
  Trash2,
  Plus,
  ExternalLink,
  Search,
  Upload,
  Camera,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  LogOut,
  ArrowLeft,
  Eye,
  X,
  Edit3,
  Ban,
  Flag,
  RotateCcw
} from 'lucide-react';

interface AdminStats {
  totalStores: number;
  totalProducts: number;
  totalSellers: number;
  totalUsers: number;
  suspendedStores?: number;
  totalReports?: number;
  reportedStores?: number;
  hasBlobStorage: boolean;
}

const SUSPEND_REASON_PRESETS = [
  'Brand impersonation / Fake clone',
  'Scam or payment fraud',
  'Counterfeit items',
  'Policy violation'
];

const REPORT_REASON_LABELS: Record<StoreReportReason, string> = {
  impersonation: 'Fake clone / impersonation',
  scam_fraud: 'Scam or payment fraud',
  counterfeit: 'Counterfeit / prohibited items',
  inappropriate: 'Inappropriate content',
  other: 'Other issue'
};

const PRESET_PRODUCT_IMAGES = [
  { name: 'Pickle', url: 'https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=600&auto=format&fit=crop&q=80' },
  { name: 'Fish Pickle', url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80' },
  { name: 'Banana Chips', url: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&auto=format&fit=crop&q=80' },
  { name: 'Honey', url: 'https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&auto=format&fit=crop&q=80' },
  { name: 'Chocolate Cake', url: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=600&auto=format&fit=crop&q=80' },
  { name: 'Brownies', url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80' },
  { name: 'Kerala Saree', url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&auto=format&fit=crop&q=80' },
  { name: 'Spices', url: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&auto=format&fit=crop&q=80' }
];

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [authError, setAuthError] = useState('');

  // Data
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [users, setUsers] = useState<Array<{ id: string; email: string; name: string }>>([]);
  const [reportCountsByStoreId, setReportCountsByStoreId] = useState<Record<string, number>>({});
  const [reportsByStoreId, setReportsByStoreId] = useState<Record<string, StoreReport[]>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'reported' | 'suspended'>('all');

  // Edit Store (Seller-style workspace inside Admin)
  const [editingStore, setEditingStore] = useState<Store | null>(null);
  const [isSavingStore, setIsSavingStore] = useState(false);
  const [editSaveSuccess, setEditSaveSuccess] = useState(false);
  const [editError, setEditError] = useState('');

  // Suspend / Unsuspend Store Modal
  const [suspendingStore, setSuspendingStore] = useState<Store | null>(null);
  const [suspendReason, setSuspendReason] = useState(SUSPEND_REASON_PRESETS[0]);
  const [isSuspending, setIsSuspending] = useState(false);

  // Store Reports Inspector Modal
  const [viewingReportsStore, setViewingReportsStore] = useState<Store | null>(null);

  // Delete Store Modal
  const [deletingStore, setDeletingStore] = useState<Store | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Add Product Modal
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: 150,
    unit: '500 gm',
    category: 'General',
    imageUrl: PRESET_PRODUCT_IMAGES[0].url,
    inStock: true
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const [actionSuccessMessage, setActionSuccessMessage] = useState('');

  // Fetch admin data via authenticated session cookie
  const fetchAdminData = async () => {
    setLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin/stores', {
        credentials: 'include'
      });

      if (!res.ok) {
        if (res.status === 403) {
          setIsAuthorized(false);
          setLoading(false);
          return;
        }
        throw new Error('Failed to load admin data');
      }

      const data = await res.json();
      setStats(data.stats);
      setStores(data.stores);
      setUsers(data.users || []);
      setReportCountsByStoreId(data.reportCountsByStoreId || {});
      setReportsByStoreId(data.reportsByStoreId || {});
      setIsAuthorized(true);
    } catch (err: any) {
      console.error(err);
      setAuthError('Unauthorized access or connection error.');
      setIsAuthorized(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    async function init() {
      let currentUser = getStoredUser();
      if (!currentUser) {
        try {
          const profile = await fetch('/api/auth/session', { credentials: 'include' }).then((r) => r.json());
          currentUser = profile.user || null;
        } catch {
          currentUser = null;
        }
      }
      setUser(currentUser);

      if (isPlatformAdmin(currentUser)) {
        await fetchAdminData();
      } else {
        setIsAuthorized(false);
        setLoading(false);
      }
    }
    void init();
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('kadalink-active-store', { detail: { slug: editingStore?.slug } })
    );
  }, [editingStore?.slug]);

  useEffect(() => {
    const onStoresChanged = () => {
      if (isAuthorized) void fetchAdminData();
    };
    window.addEventListener('kadalink-stores-changed', onStoresChanged);
    return () => window.removeEventListener('kadalink-stores-changed', onStoresChanged);
  }, [isAuthorized]);

  const openEditStore = (store: Store) => {
    setEditingStore({
      ...store,
      products: (store.products || []).map((p) => ({ ...p }))
    });
    setEditSaveSuccess(false);
    setEditError('');
  };

  const handleSaveEditedStore = async (targetStore?: Store) => {
    const target = targetStore || editingStore;
    if (!target) return;
    setIsSavingStore(true);
    setEditError('');
    setEditSaveSuccess(false);

    try {
      const res = await fetch('/api/admin/stores', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: target.id,
          updates: target
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || 'Failed to save store changes');
        return;
      }

      const nextStores = stores.map((s) => (s.id === data.store.id ? data.store : s));
      setStores(nextStores);
      setEditingStore(data.store);
      if (stats) {
        const totalProducts = nextStores.reduce((sum, s) => sum + (s.products?.length || 0), 0);
        const uniqueOwners = new Set(nextStores.map((s) => s.ownerEmail.toLowerCase())).size;
        setStats({ ...stats, totalProducts, totalSellers: uniqueOwners });
      }
      setEditSaveSuccess(true);
      setTimeout(() => setEditSaveSuccess(false), 4000);
    } catch (err) {
      console.error(err);
      setEditError('Network error saving store');
    } finally {
      setIsSavingStore(false);
    }
  };

  const handleLogout = () => {
    clearStoredUser();
    setIsAuthorized(false);
    router.push('/');
  };

  const handleConfirmSuspend = async () => {
    if (!suspendingStore) return;
    setIsSuspending(true);
    try {
      const res = await fetch('/api/admin/stores', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: suspendingStore.id,
          action: 'suspend',
          reason: suspendReason.trim() || SUSPEND_REASON_PRESETS[0]
        })
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to suspend store');
        return;
      }
      setActionSuccessMessage(`Suspended store: ${suspendingStore.name}`);
      setTimeout(() => setActionSuccessMessage(''), 4000);
      setSuspendingStore(null);
      if (viewingReportsStore?.id === data.store.id) {
        setViewingReportsStore(data.store);
      }
      await fetchAdminData();
    } catch (err) {
      console.error(err);
      alert('Network error suspending store');
    } finally {
      setIsSuspending(false);
    }
  };

  const handleUnsuspendStore = async (store: Store) => {
    setIsSuspending(true);
    try {
      const res = await fetch('/api/admin/stores', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: store.id,
          action: 'unsuspend'
        })
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Failed to restore store');
        return;
      }
      setActionSuccessMessage(`Restored store: ${store.name}`);
      setTimeout(() => setActionSuccessMessage(''), 4000);
      if (viewingReportsStore?.id === data.store.id) {
        setViewingReportsStore(data.store);
      }
      await fetchAdminData();
    } catch (err) {
      console.error(err);
      alert('Network error restoring store');
    } finally {
      setIsSuspending(false);
    }
  };

  // Delete store handler
  const handleConfirmDelete = async () => {
    if (!deletingStore) return;
    setIsDeleting(true);

    try {
      const res = await fetch(`/api/admin/stores?id=${encodeURIComponent(deletingStore.id)}`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error || 'Failed to delete store');
        return;
      }

      setStores((prev) => prev.filter((s) => s.id !== deletingStore.id));
      if (stats) {
        setStats({
          ...stats,
          totalStores: stats.totalStores - 1,
          totalProducts: stats.totalProducts - (deletingStore.products?.length || 0)
        });
      }
      setActionSuccessMessage(`Successfully deleted store: ${deletingStore.name}`);
      setTimeout(() => setActionSuccessMessage(''), 4000);
      setDeletingStore(null);
    } catch (err) {
      console.error(err);
      alert('Network error deleting store');
    } finally {
      setIsDeleting(false);
    }
  };

  // Image file upload handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        throw new Error('Image upload failed');
      }

      const data = await res.json();
      setProductForm((prev) => ({ ...prev, imageUrl: data.url }));
    } catch (err) {
      console.error(err);
      alert('Could not upload image file. Please use a preset or direct URL.');
    } finally {
      setUploadingImage(false);
    }
  };

  // Add Product submit handler
  const handleAddProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStoreId || !productForm.name || !productForm.price) {
      alert('Please select a target store, and provide product name and price.');
      return;
    }

    setAddingProduct(true);

    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          storeId: selectedStoreId,
          product: productForm
        })
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error || 'Failed to add product');
        return;
      }

      const data = await res.json();
      setStores((prev) =>
        prev.map((s) => (s.id === data.store.id ? data.store : s))
      );
      if (stats) {
        setStats({ ...stats, totalProducts: stats.totalProducts + 1 });
      }

      setActionSuccessMessage(`Product "${productForm.name}" added successfully to store!`);
      setTimeout(() => setActionSuccessMessage(''), 4000);
      setIsAddProductOpen(false);
      setProductForm({
        name: '',
        description: '',
        price: 150,
        unit: '500 gm',
        category: 'General',
        imageUrl: PRESET_PRODUCT_IMAGES[0].url,
        inStock: true
      });
    } catch (err) {
      console.error(err);
      alert('Network error adding product.');
    } finally {
      setAddingProduct(false);
    }
  };

  const reportedStoresCount = stores.filter((s) => (reportCountsByStoreId[s.id] || 0) > 0).length;
  const suspendedStoresCount = stores.filter((s) => Boolean(s.suspended)).length;

  const filteredStores = stores.filter((s) => {
    if (statusFilter === 'reported' && (reportCountsByStoreId[s.id] || 0) === 0) return false;
    if (statusFilter === 'suspended' && !s.suspended) return false;
    const q = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      s.ownerEmail.toLowerCase().includes(q) ||
      s.ownerName.toLowerCase().includes(q)
    );
  });

  // -------------------------------------------------------------
  // UNAUTHORIZED / GOOGLE AUTH ONLY SCREEN
  // -------------------------------------------------------------
  if (isAuthorized === false) {
    const isDifferentUser = Boolean(user && user.email && !isPlatformAdmin(user));

    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-slate-100 font-sans">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight">KadaLink SuperAdmin</h1>
            <p className="text-xs text-slate-400">
              Restricted portal. Only platform administrators (<strong>ckmuhammedsinan@gmail.com</strong> / <strong>hashimck7@gmail.com</strong>) are permitted to access administrative controls.
            </p>
          </div>

          {isDifferentUser && (
            <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-2xl space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Unauthorized Account</span>
              </div>
              <p className="text-[11px] text-slate-400">
                You are currently signed in as <strong>{user?.email}</strong>. This account does not have administrator privileges.
              </p>
            </div>
          )}

          {authError && !isDifferentUser && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {/* Google OAuth Authentication */}
          <div className="space-y-3 pt-2">
            <a
              href="/api/auth/google"
              data-ai-target="link-admin-google-signin"
              data-ai-action="Sign in with Google administrator account"
              className="w-full py-4 px-4 bg-white hover:bg-slate-100 text-slate-900 rounded-2xl font-black text-xs flex items-center justify-center gap-2.5 shadow-lg shadow-white/5 transition-all cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Use an approved Google account</span>
            </a>

            <p className="text-[11px] text-center text-slate-500">
              Sign in with your verified Google administrator account to manage all stores.
            </p>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <Link href="/" data-ai-target="nav-admin-login-home" data-ai-action="Go to KadaLink Home page" className="hover:text-slate-300 transition-colors">
              ← KadaLink Home
            </Link>
            <Link href="/dashboard" data-ai-target="nav-admin-login-dashboard" data-ai-action="Open Seller Dashboard" className="hover:text-slate-300 transition-colors">
              Seller Dashboard →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // LOADING SCREEN
  // -------------------------------------------------------------
  if (loading && !stats) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono text-slate-400">Verifying administrator credentials...</p>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // SELLER-STYLE STORE EDITOR INSIDE ADMIN DASHBOARD
  // -------------------------------------------------------------
  if (editingStore) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              data-ai-target="btn-admin-back-all-stores"
              data-ai-action="Return from store editor back to Admin All Stores console"
              onClick={() => setEditingStore(null)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Stores (Admin)</span>
            </button>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-500/15 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded-full hidden sm:inline-block shrink-0">
              SuperAdmin Edit
            </span>
            <span className="text-xs font-semibold text-slate-300 truncate hidden md:inline">
              {editingStore.name} ({editingStore.ownerEmail})
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/store/${editingStore.slug}`}
              data-ai-target="link-admin-editor-live-store"
              data-ai-action={`Open live customer storefront for ${editingStore.name} in new tab`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors whitespace-nowrap"
            >
              <span>Live Store</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              data-ai-target="btn-admin-editor-logout"
              data-ai-action="Sign out from Admin console"
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1">
          <SellerStoreEditor
            store={editingStore}
            onChangeStore={setEditingStore}
            onSaveStore={handleSaveEditedStore}
            saving={isSavingStore}
            saveSuccess={editSaveSuccess}
            saveError={editError}
            isAdminMode
            adminUsers={users}
          />
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // AUTHORIZED ADMIN CONSOLE
  // -------------------------------------------------------------
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-green-500 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 font-black text-sm">
            KL
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-white text-base tracking-tight">KadaLink</span>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded-full">
                SuperAdmin
              </span>
            </div>
            <p className="text-[10px] text-slate-400">
              Authenticated as: <span className="text-emerald-400 font-mono">{user?.email}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            data-ai-target="btn-admin-upload-product"
            data-ai-action="Open Direct Product Upload modal in Admin"
            onClick={() => {
              setSelectedStoreId(stores[0]?.id || '');
              setIsAddProductOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Upload Product</span>
            <span className="sm:hidden">Product</span>
          </button>

          <Link
            href="/dashboard"
            data-ai-target="nav-admin-seller-view"
            data-ai-action="Switch from Admin console to Seller Dashboard"
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-all"
          >
            Seller View
          </Link>

          <button
            type="button"
            data-ai-target="btn-admin-logout"
            data-ai-action="Sign out from Admin console"
            onClick={handleLogout}
            title="Sign Out"
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-8">
        {/* Success toast */}
        {actionSuccessMessage && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs rounded-2xl flex items-center justify-between shadow-lg animate-fadeIn">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="font-medium">{actionSuccessMessage}</span>
            </div>
            <button type="button" data-ai-target="btn-admin-dismiss-toast" data-ai-action="Dismiss Admin action success message" onClick={() => setActionSuccessMessage('')} className="text-emerald-400 hover:text-emerald-200">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Platform Overview Metrics */}
        <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Stores</span>
            <div className="text-3xl font-black text-white">{stats?.totalStores || 0}</div>
            <div className="text-[11px] text-emerald-400 font-medium">All registered seller storefronts</div>
          </div>

          <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Products</span>
            <div className="text-3xl font-black text-white">{stats?.totalProducts || 0}</div>
            <div className="text-[11px] text-emerald-400 font-medium">Live items across all catalogs</div>
          </div>

          <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Unique Sellers</span>
            <div className="text-3xl font-black text-white">{stats?.totalSellers || 0}</div>
            <div className="text-[11px] text-slate-400 font-medium">Active merchant accounts</div>
          </div>

          <button
            type="button"
            data-ai-target="btn-admin-kpi-reports"
            data-ai-action="Filter stores table to reported webpages"
            onClick={() => setStatusFilter(statusFilter === 'reported' ? 'all' : 'reported')}
            className={`text-left p-5 bg-slate-900 border rounded-2xl space-y-1 transition-colors cursor-pointer ${
              (stats?.totalReports || 0) > 0
                ? 'border-rose-500/40 hover:border-rose-400'
                : 'border-slate-800 hover:border-slate-700'
            }`}
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-rose-400" />
              <span>Store Reports</span>
            </span>
            <div className={`text-3xl font-black ${(stats?.totalReports || 0) > 0 ? 'text-rose-400' : 'text-white'}`}>
              {stats?.totalReports || 0}
            </div>
            <div className="text-[11px] text-slate-400 font-medium">
              {stats?.reportedStores || 0} reported · {suspendedStoresCount} suspended
            </div>
          </button>

          <div className="p-5 bg-slate-900 border border-slate-800 rounded-2xl space-y-1 col-span-2 lg:col-span-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Cloud Storage</span>
            <div className="flex items-center gap-2 pt-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xl font-bold text-white">Vercel Blob</span>
            </div>
            <div className="text-[11px] text-slate-400">Persistent auto-synchronized storage</div>
          </div>
        </section>

        {/* Platform AI Token Usage Analysis */}
        <AiTokenUsagePanel
          defaultScope="all"
          allowScopeToggle={true}
          theme="dark"
          title="Platform AI Token & Cost Analysis"
          subtitle="Live tokens, AI image generation & INR cost breakdown across all sellers"
        />

        {/* AI Voice & Chat Audit + Error Logs */}
        <AdminAiLogsPanel />

        {/* Stores Table Header & Filter */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-white tracking-tight">Customer Stores & Safety</h2>
              <p className="text-xs text-slate-400">
                Manage stores, review webpage reports, suspend scam clones, or delete permanently.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-3">
                <button
                  type="button"
                  data-ai-target="btn-admin-filter-all"
                  data-ai-action="Show all stores in Admin table"
                  onClick={() => setStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                    statusFilter === 'all'
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  All ({stores.length})
                </button>
                <button
                  type="button"
                  data-ai-target="btn-admin-filter-reported"
                  data-ai-action="Filter Admin table to stores with user reports"
                  onClick={() => setStatusFilter('reported')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    statusFilter === 'reported'
                      ? 'bg-rose-500 text-white border-rose-500'
                      : 'bg-slate-900 text-rose-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <Flag className="w-3 h-3" />
                  <span>Reported ({reportedStoresCount})</span>
                </button>
                <button
                  type="button"
                  data-ai-target="btn-admin-filter-suspended"
                  data-ai-action="Filter Admin table to suspended stores"
                  onClick={() => setStatusFilter('suspended')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    statusFilter === 'suspended'
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-slate-900 text-amber-300 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <Ban className="w-3 h-3" />
                  <span>Suspended ({suspendedStoresCount})</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-72">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by store, slug, owner..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="button"
                data-ai-target="btn-admin-refresh-stores"
                data-ai-action="Refresh Admin customer stores table"
                onClick={() => fetchAdminData()}
                title="Refresh stores"
                className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950/70 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3.5 px-4">Store & Link</th>
                    <th className="py-3.5 px-4">Owner</th>
                    <th className="py-3.5 px-4">WhatsApp</th>
                    <th className="py-3.5 px-4">Status & Reports</th>
                    <th className="py-3.5 px-4">Products</th>
                    <th className="py-3.5 px-4">Theme</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredStores.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No stores found matching your query.
                      </td>
                    </tr>
                  ) : (
                    filteredStores.map((store) => {
                      const reportCount = reportCountsByStoreId[store.id] || 0;
                      return (
                      <tr key={store.id} className={`hover:bg-slate-850/50 transition-colors ${store.suspended ? 'bg-rose-950/15' : ''}`}>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            {store.logoUrl ? (
                              <img
                                src={store.logoUrl}
                                alt={store.name}
                                className="w-10 h-10 rounded-xl object-cover border border-slate-700 flex-shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center font-bold text-slate-400">
                                🏬
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-white text-sm">{store.name}</div>
                              <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono">
                                <span>/store/{store.slug}</span>
                                <Link
                                  href={`/store/${store.slug}`}
                                  data-ai-target={`link-admin-slug-${store.slug}`}
                                  data-ai-action={`Open live storefront for ${store.name} in new tab`}
                                  target="_blank"
                                  className="text-slate-500 hover:text-emerald-400 transition-colors"
                                  title="Open live storefront"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-200">{store.ownerName}</div>
                          <div className="text-[11px] text-slate-500">{store.ownerEmail}</div>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-slate-400">
                          +{store.whatsappNumber}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="flex flex-col items-start gap-1.5">
                            {store.suspended ? (
                              <span
                                title={store.suspendedReason || 'Suspended by admin'}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30"
                              >
                                <Ban className="w-3 h-3" />
                                <span>Suspended</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                <span>Active</span>
                              </span>
                            )}
                            <button
                              type="button"
                              data-ai-target={`btn-admin-view-reports-${store.slug}`}
                              data-ai-action={`Inspect webpage reports for ${store.name}`}
                              onClick={() => setViewingReportsStore(store)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                                reportCount > 0
                                  ? 'bg-rose-500/20 text-rose-200 border-rose-500/40 hover:bg-rose-500/30'
                                  : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
                              }`}
                            >
                              <Flag className="w-3 h-3" />
                              <span>{reportCount} {reportCount === 1 ? 'report' : 'reports'}</span>
                            </button>
                            {store.suspended && store.suspendedReason && (
                              <span className="text-[10px] text-rose-300/80 max-w-[170px] truncate" title={store.suspendedReason}>
                                {store.suspendedReason}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 bg-slate-800 text-slate-200 rounded-lg font-bold">
                            {store.products?.length || 0} items
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="text-[11px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md">
                            {store.templateId}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              data-ai-target={`btn-admin-edit-store-${store.slug}`}
                              data-ai-action={`Open Admin store editor for ${store.name}`}
                              onClick={() => openEditStore(store)}
                              className="px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
                              title="Edit store details, owner & products"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit Store</span>
                            </button>

                            <button
                              type="button"
                              data-ai-target={`btn-admin-add-item-${store.slug}`}
                              data-ai-action={`Upload a product directly into ${store.name}`}
                              onClick={() => {
                                setSelectedStoreId(store.id);
                                setIsAddProductOpen(true);
                              }}
                              className="px-2.5 py-1.5 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
                              title="Upload product to this store"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add Item</span>
                            </button>

                            <Link
                              href={`/store/${store.slug}`}
                              data-ai-target={`link-admin-preview-${store.slug}`}
                              data-ai-action={`Preview live storefront for ${store.name}`}
                              target="_blank"
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors"
                              title="Preview Store"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>

                            {store.suspended ? (
                              <button
                                type="button"
                                data-ai-target={`btn-admin-unsuspend-store-${store.slug}`}
                                data-ai-action={`Restore suspended store ${store.name}`}
                                disabled={isSuspending}
                                onClick={() => void handleUnsuspendStore(store)}
                                className="px-2.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
                                title="Restore Store"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Restore</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                data-ai-target={`btn-admin-suspend-store-${store.slug}`}
                                data-ai-action={`Open modal to suspend store ${store.name}`}
                                onClick={() => {
                                  setSuspendReason(SUSPEND_REASON_PRESETS[0]);
                                  setSuspendingStore(store);
                                }}
                                className="px-2.5 py-1.5 bg-orange-500/10 hover:bg-orange-500/20 text-orange-300 border border-orange-500/30 rounded-lg font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap"
                                title="Suspend Store"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Suspend</span>
                              </button>
                            )}

                            <button
                              type="button"
                              data-ai-target={`btn-admin-delete-store-${store.slug}`}
                              data-ai-action={`Open confirmation modal to permanently delete ${store.name}`}
                              data-ai-confirm="true"
                              onClick={() => setDeletingStore(store)}
                              className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-lg transition-colors cursor-pointer"
                              title="Delete Store Permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
          </div>
        </section>

        {/* Registered & Login Users Directory */}
        <AdminUsersPanel
          theme="dark"
          onUsersChanged={(remainingCount, deletedStoresCount) => {
            if (deletedStoresCount > 0) {
              void fetchAdminData();
            } else {
              setStats((prev) => (prev ? { ...prev, totalUsers: remainingCount } : prev));
            }
          }}
        />
      </main>

      {/* SUSPEND STORE MODAL */}
      {suspendingStore && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="max-w-md w-full bg-slate-900 border border-orange-500/30 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center gap-3 text-orange-300">
              <div className="w-10 h-10 rounded-2xl bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Suspend Customer Store?</h3>
                <p className="text-xs text-slate-400">Hides storefront immediately and blocks seller edits &amp; orders. You can restore it anytime.</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 text-xs space-y-1">
              <div><strong>Store:</strong> {suspendingStore.name}</div>
              <div><strong>Link:</strong> <span className="text-emerald-400 font-mono">/store/{suspendingStore.slug}</span></div>
              <div><strong>Owner:</strong> {suspendingStore.ownerEmail}</div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Suspension Reason</span>
              <div className="flex flex-wrap gap-1.5">
                {SUSPEND_REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    data-ai-target={`btn-admin-suspend-preset-${preset.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    data-ai-action={`Set suspension reason to: ${preset}`}
                    onClick={() => setSuspendReason(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      suspendReason === preset
                        ? 'bg-orange-500 text-slate-950 border-orange-500'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                maxLength={300}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Enter reason for suspension..."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-orange-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                data-ai-target="btn-admin-suspend-cancel"
                data-ai-action="Cancel store suspension and close modal"
                onClick={() => setSuspendingStore(null)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-ai-target="btn-admin-suspend-confirm"
                data-ai-action="Confirm suspending selected store"
                disabled={isSuspending}
                onClick={() => void handleConfirmSuspend()}
                className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-slate-950 rounded-xl text-xs font-black shadow-lg shadow-orange-500/20 transition-all cursor-pointer disabled:opacity-60"
              >
                {isSuspending ? 'Suspending...' : 'Suspend Store'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STORE REPORTS INSPECTOR MODAL */}
      {viewingReportsStore && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="max-w-lg w-full max-h-[85vh] overflow-y-auto bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center flex-shrink-0">
                  <Flag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Reports for {viewingReportsStore.name}</h3>
                  <p className="text-xs text-slate-400 font-mono">
                    /store/{viewingReportsStore.slug} · {(reportsByStoreId[viewingReportsStore.id] || []).length} total
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-ai-target="btn-admin-reports-close"
                data-ai-action="Close store reports modal"
                onClick={() => setViewingReportsStore(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(reportsByStoreId[viewingReportsStore.id] || []).length === 0 ? (
              <p className="text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-2xl p-5 text-center">
                No reports submitted for this webpage yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {(reportsByStoreId[viewingReportsStore.id] || []).map((rep) => (
                  <div key={rep.id} className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold text-[10px]">
                        {REPORT_REASON_LABELS[rep.reason] || rep.reason}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {new Date(rep.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {rep.details && <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">{rep.details}</p>}
                    {rep.reporterContact && (
                      <p className="text-[11px] text-emerald-400">Contact: {rep.reporterContact}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              {viewingReportsStore.suspended ? (
                <button
                  type="button"
                  data-ai-target="btn-admin-reports-unsuspend"
                  data-ai-action={`Restore suspended store ${viewingReportsStore.name} from reports modal`}
                  disabled={isSuspending}
                  onClick={() => void handleUnsuspendStore(viewingReportsStore)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Store</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-ai-target="btn-admin-reports-suspend"
                  data-ai-action={`Open suspend modal for ${viewingReportsStore.name} from reports modal`}
                  onClick={() => {
                    setSuspendReason(SUSPEND_REASON_PRESETS[0]);
                    setSuspendingStore(viewingReportsStore);
                  }}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-slate-950 rounded-xl text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Suspend Store</span>
                </button>
              )}

              <button
                type="button"
                data-ai-target="btn-admin-reports-done"
                data-ai-action="Close reports inspector"
                onClick={() => setViewingReportsStore(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE STORE SAFETY MODAL */}
      {deletingStore && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="max-w-md w-full bg-slate-900 border border-rose-500/30 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Delete Customer Store?</h3>
                <p className="text-xs text-rose-400">This action is permanent and cannot be undone.</p>
              </div>
            </div>

            <div className="p-3.5 bg-slate-950 rounded-2xl border border-slate-800 text-xs space-y-1.5">
              <div><strong>Store:</strong> {deletingStore.name}</div>
              <div><strong>Link:</strong> <span className="text-emerald-400 font-mono">/store/{deletingStore.slug}</span></div>
              <div><strong>Owner:</strong> {deletingStore.ownerEmail}</div>
              <div><strong>Products:</strong> {deletingStore.products?.length || 0} items will be permanently erased</div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                data-ai-target="btn-admin-delete-store-cancel"
                data-ai-action="Cancel store deletion and close confirmation modal"
                onClick={() => setDeletingStore(null)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                data-ai-target="btn-admin-delete-store-confirm"
                data-ai-action="Confirm permanent deletion of selected customer store"
                data-ai-confirm="true"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-rose-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Yes, Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DIRECT PRODUCT UPLOAD MODAL */}
      {isAddProductOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
          <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Direct Product Upload (Admin)</h3>
                  <p className="text-xs text-slate-400">Add an item to any customer store with instant photo upload</p>
                </div>
              </div>
              <button
                type="button"
                data-ai-target="btn-admin-add-product-close"
                data-ai-action="Close Direct Product Upload Admin modal"
                onClick={() => setIsAddProductOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddProductSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Target Store</label>
                <select
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  required
                >
                  <option value="">-- Choose a store --</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (/store/{s.slug}) • {s.ownerEmail}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Product Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Grandma Fish Pickle"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="180"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Unit / Packaging</label>
                  <input
                    type="text"
                    placeholder="e.g. 500 gm, 1 Kg, Piece"
                    value={productForm.unit}
                    onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Category</label>
                  <input
                    type="text"
                    placeholder="e.g. Pickles, Cakes, Snacks"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Short description of taste, ingredients, or specialty..."
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-300">
                  Product Image (Camera, File Upload, or Presets)
                </label>

                <div className="flex items-center gap-3">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className={`flex items-center justify-center gap-2 border border-emerald-500/40 bg-emerald-950/30 hover:bg-emerald-950/50 rounded-xl p-2.5 text-center cursor-pointer transition-colors ${uploadingImage ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFileUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                      <Camera className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-xs font-medium text-emerald-300">
                        {uploadingImage ? 'Uploading...' : 'Take with Camera'}
                      </span>
                    </label>

                    <label className={`flex items-center justify-center gap-2 border border-slate-700 bg-slate-850 hover:border-slate-600 rounded-xl p-2.5 text-center cursor-pointer transition-colors ${uploadingImage ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                      <Upload className="w-4 h-4 text-slate-300 shrink-0" />
                      <span className="text-xs font-medium text-slate-300">
                        {uploadingImage ? 'Uploading...' : 'Choose from Files'}
                      </span>
                    </label>
                  </div>

                  {productForm.imageUrl && (
                    <img
                      src={productForm.imageUrl}
                      alt="Preview"
                      className="w-14 h-14 rounded-xl object-cover border border-slate-700 flex-shrink-0"
                    />
                  )}
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Or pick a catalog preset:</span>
                  <div className="grid grid-cols-4 gap-2 pt-1.5">
                    {PRESET_PRODUCT_IMAGES.map((img) => (
                      <button
                        key={img.name}
                        type="button"
                        data-ai-target={`btn-admin-preset-${img.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                        data-ai-action={`Select Admin preset image: ${img.name}`}
                        onClick={() => setProductForm({ ...productForm, imageUrl: img.url })}
                        className={`p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                          productForm.imageUrl === img.url
                            ? 'border-emerald-500 bg-emerald-500/10'
                            : 'border-slate-800 bg-slate-800/50 hover:border-slate-700'
                        }`}
                      >
                        <img src={img.url} alt={img.name} className="w-full h-10 object-cover rounded-lg mb-1" />
                        <span className="text-[10px] text-slate-300 truncate block">{img.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="adminInStock"
                  checked={productForm.inStock}
                  onChange={(e) => setProductForm({ ...productForm, inStock: e.target.checked })}
                  className="rounded text-emerald-500 focus:ring-emerald-500"
                />
                <label htmlFor="adminInStock" className="text-xs text-slate-300 font-medium">
                  Item is In Stock & Available for Order
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  data-ai-target="btn-admin-add-product-cancel"
                  data-ai-action="Cancel and close Admin Direct Product Upload modal"
                  onClick={() => setIsAddProductOpen(false)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-ai-target="btn-admin-add-product-submit"
                  data-ai-action="Submit and add uploaded product to selected customer store"
                  disabled={addingProduct || uploadingImage || !selectedStoreId}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{addingProduct ? 'Adding Item...' : 'Upload & Add to Store'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
