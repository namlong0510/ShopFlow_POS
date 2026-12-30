import { API_BASE, apiRequest, AuthSession, AuthUser, getSession, UserRole } from './http';

/**
 * Danh sách tập trung toàn bộ đường dẫn REST API của Backend (relative tới `/api`).
 * Dev server Vite proxy `/api` -> `http://localhost:8080`.
 */
export const API_ENDPOINTS = {
  health: '/health',

  auth: {
    login: '/auth/login',
    register: '/auth/register',
    me: '/auth/me'
  },

  products: {
    list: (search = '', category = '') => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      const qs = params.toString();
      return qs ? `/products?${qs}` : '/products';
    },
    detail: (id: string) => `/products/${encodeURIComponent(id)}`,
    create: '/products',
    update: (id: string) => `/products/${encodeURIComponent(id)}`,
    remove: (id: string) => `/products/${encodeURIComponent(id)}`
  },

  categories: {
    list: '/categories',
    create: '/categories'
  },

  customers: {
    list: (search = '') =>
      search ? `/customers?search=${encodeURIComponent(search)}` : '/customers',
    detail: (id: string) => `/customers/${encodeURIComponent(id)}`,
    create: '/customers',
    update: (id: string) => `/customers/${encodeURIComponent(id)}`,
    remove: (id: string) => `/customers/${encodeURIComponent(id)}`
  },

  orders: {
    list: '/orders',
    create: '/orders',
    invoice: (id: string) => `/orders/${encodeURIComponent(id)}/invoice`
  },

  inventory: {
    lowStock: (threshold = 5) => `/inventory/low-stock?threshold=${encodeURIComponent(String(threshold))}`,
    adjust: (productId: string) => `/inventory/${encodeURIComponent(productId)}/adjust`
  },

  payments: {
    process: '/payments'
  },

  admin: {
    serverStatus: '/admin/server-status',
    users: '/admin/users',
    createUser: '/admin/users',
    updateUserRole: (id: string) => `/admin/users/${encodeURIComponent(id)}/role`,
    bulkImportProducts: '/admin/products/bulk-import'
  },

  shop: {
    catalog: (search = '', category = '') => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      const qs = params.toString();
      return qs ? `/shop/catalog?${qs}` : '/shop/catalog';
    },
    myOrders: '/shop/my-orders',
    myProfile: '/shop/my-profile',
    buy: '/shop/buy'
  },

  reports: {
    profit: '/reports/profit',
    inventoryMovements: '/reports/inventory-movements',
    ordersCsv: '/reports/orders-csv',
    productSales: '/reports/product-sales'
  }
} as const;

export const api = {
  health: () => apiRequest<{ status: string; database?: string; message?: string }>(API_ENDPOINTS.health),

  auth: {
    login: (username: string, password: string) =>
      apiRequest<AuthSession>(API_ENDPOINTS.auth.login, {
        method: 'POST',
        body: JSON.stringify({ username, password })
      }),
    register: (payload: { fullName: string; phone: string; username: string; password: string }) =>
      apiRequest<AuthSession>(API_ENDPOINTS.auth.register, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    me: () => apiRequest<AuthUser>(API_ENDPOINTS.auth.me)
  },

  products: {
    list: (search = '', category = '') => apiRequest<any[]>(API_ENDPOINTS.products.list(search, category)),
    detail: (id: string) => apiRequest<any>(API_ENDPOINTS.products.detail(id)),
    create: (payload: Record<string, unknown>) =>
      apiRequest<any>(API_ENDPOINTS.products.create, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    update: (id: string, payload: Record<string, unknown>) =>
      apiRequest<any>(API_ENDPOINTS.products.update(id), {
        method: 'PUT',
        body: JSON.stringify(payload)
      }),
    remove: (id: string) => apiRequest<any>(API_ENDPOINTS.products.remove(id), { method: 'DELETE' })
  },

  categories: {
    list: () => apiRequest<any[]>(API_ENDPOINTS.categories.list),
    create: (name: string, description?: string) =>
      apiRequest<any>(API_ENDPOINTS.categories.create, {
        method: 'POST',
        body: JSON.stringify({ name, description })
      })
  },

  customers: {
    list: (search = '') => apiRequest<any[]>(API_ENDPOINTS.customers.list(search)),
    detail: (id: string) => apiRequest<any>(API_ENDPOINTS.customers.detail(id)),
    create: (payload: { name: string; phone: string; address?: string }) =>
      apiRequest<any>(API_ENDPOINTS.customers.create, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    update: (id: string, payload: { name: string; phone: string; address?: string }) =>
      apiRequest<any>(API_ENDPOINTS.customers.update(id), {
        method: 'PUT',
        body: JSON.stringify(payload)
      }),
    remove: (id: string) => apiRequest<any>(API_ENDPOINTS.customers.remove(id), { method: 'DELETE' })
  },

  orders: {
    list: () => apiRequest<any[]>(API_ENDPOINTS.orders.list),
    create: (payload: Record<string, unknown>) =>
      apiRequest<{ id: string }>(API_ENDPOINTS.orders.create, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    invoice: (id: string) => apiRequest<any>(API_ENDPOINTS.orders.invoice(id))
  },

  inventory: {
    lowStock: (threshold = 5) => apiRequest<any[]>(API_ENDPOINTS.inventory.lowStock(threshold)),
    adjust: (productId: string, delta: number) =>
      apiRequest<any>(API_ENDPOINTS.inventory.adjust(productId), {
        method: 'PATCH',
        body: JSON.stringify({ delta })
      })
  },

  payments: {
    process: (payload: { orderId: string; paymentMethod: string; amountPaid: number }) =>
      apiRequest<any>(API_ENDPOINTS.payments.process, {
        method: 'POST',
        body: JSON.stringify(payload)
      })
  },

  admin: {
    serverStatus: () => apiRequest<any>(API_ENDPOINTS.admin.serverStatus),
    users: () => apiRequest<any[]>(API_ENDPOINTS.admin.users),
    createUser: (payload: { fullName: string; username: string; password: string }) =>
      apiRequest<any>(API_ENDPOINTS.admin.createUser, {
        method: 'POST',
        body: JSON.stringify(payload)
      }),
    updateUserRole: (id: string, payload: { role: UserRole; isActive: boolean }) =>
      apiRequest<any>(API_ENDPOINTS.admin.updateUserRole(id), {
        method: 'PATCH',
        body: JSON.stringify(payload)
      }),
    bulkImportProducts: (items: Array<Record<string, unknown>>) =>
      apiRequest<{ importedCount: number; ids: string[] }>(API_ENDPOINTS.admin.bulkImportProducts, {
        method: 'POST',
        body: JSON.stringify({ items })
      })
  },

  shop: {
    catalog: (search = '', category = '') => apiRequest<any[]>(API_ENDPOINTS.shop.catalog(search, category)),
    myOrders: () => apiRequest<any[]>(API_ENDPOINTS.shop.myOrders),
    updateMyProfile: (payload: { name: string; phone: string; address?: string }) =>
      apiRequest<any>(API_ENDPOINTS.shop.myProfile, {
        method: 'PUT',
        body: JSON.stringify(payload)
      }),
    buy: (payload: { paymentMethod: string; items: Array<{ productId: string; qty: number }> }) =>
      apiRequest<{ orderId: string; subtotal: number; vatAmount: number; total: number }>(API_ENDPOINTS.shop.buy, {
        method: 'POST',
        body: JSON.stringify(payload)
      })
  },

  reports: {
    profit: () => apiRequest<any>(API_ENDPOINTS.reports.profit),
    inventoryMovements: () => apiRequest<any[]>(API_ENDPOINTS.reports.inventoryMovements),
    productSales: () => apiRequest<Array<{ id: string; name: string; sold: number; revenue: number }>>(API_ENDPOINTS.reports.productSales),
    downloadOrdersCsv: async () => {
      const token = getSession()?.token || '';
      const res = await fetch(`${API_BASE}${API_ENDPOINTS.reports.ordersCsv}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error(`Không có quyền xuất báo cáo (HTTP ${res.status})`);
      return res.blob();
    }
  }
};
