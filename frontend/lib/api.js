import axios from 'axios';

/**
 * API Configuration
 * Backend API base URL - must be set via NEXT_PUBLIC_API_URL environment variable
 */
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://apis.toshacity.co.ke/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - Add auth token to requests
api.interceptors.request.use(
  (config) => {
    const token = typeof window !== 'undefined' 
      ? localStorage.getItem('toshacity-token') || sessionStorage.getItem('toshacity-token')
      : null;
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Unauthorized - clear token and redirect to login
      if (typeof window !== 'undefined') {
        localStorage.removeItem('toshacity-token');
        sessionStorage.removeItem('toshacity-token');
        sessionStorage.removeItem('toshacity-user');
        window.location.href = '/auth/login';
      }
    }
    return Promise.reject(error);
  }
);

// API endpoints
export const apiClient = {
  // Auth
  auth: {
    login: (credentials) => {
      // Backend expects { username, password } but accepts email as username
      const payload = credentials.username 
        ? credentials 
        : { username: credentials.email || credentials.username, password: credentials.password };
      return api.post('/auth/login', payload);
    },
    logout: () => {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('toshacity-token');
        sessionStorage.removeItem('toshacity-token');
        sessionStorage.removeItem('toshacity-user');
      }
    },
  },

  // Products
  products: {
    getAll: () => api.get('/products'),
    getActive: () => api.get('/products/active'),
    getProductionItems: () => api.get('/products/production-items'),
    getById: (id) => api.get(`/products/${id}`),
    create: (data) => api.post('/products', data),
    update: (id, data) => api.patch(`/products/${id}`, data),
    delete: (id) => api.delete(`/products/${id}`),
  },

  recipes: {
    getAll: (params) => api.get('/recipes', { params }),
    getById: (id) => api.get(`/recipes/${id}`),
    create: (data) => api.post('/recipes', data),
    update: (id, data) => api.patch(`/recipes/${id}`, data),
    delete: (id) => api.delete(`/recipes/${id}`),
  },

  production: {
    getAll: (params) => api.get('/production', { params }),
    getById: (id) => api.get(`/production/${id}`),
    create: (data) => api.post('/production', data),
  },

  // Stock Sessions
  stockSessions: {
    getAll: (params) => api.get('/stock-sessions', { params }),
    getCurrent: (params) => api.get('/stock-sessions/current', { params }),
    getById: (id) => api.get(`/stock-sessions/${id}`),
    open: (data) => api.post('/stock-sessions/open', data),
    close: (id) => api.post(`/stock-sessions/${id}/close`),
    update: (id, data) => api.patch(`/stock-sessions/${id}`, data),
    delete: (id) => api.delete(`/stock-sessions/${id}`),
  },

  // Stock Entries
  stockEntries: {
    getAll: (params) => api.get('/stock-entries', { params }),
    getById: (id) => api.get(`/stock-entries/${id}`),
    create: (data) => api.post('/stock-entries', data),
    update: (id, data) => api.patch(`/stock-entries/${id}`, data),
    delete: (id) => api.delete(`/stock-entries/${id}`),
  },

  // Sales
  sales: {
    getAll: (params) => api.get('/sales', { params }),
    getProductAvailability: (params) => api.get('/sales/product-availability', { params }),
    getById: (id) => api.get(`/sales/${id}`),
    getPayment: (id) => api.get(`/sales/${id}/payment`),
    getReceipt: (id) => api.get(`/sales/${id}/receipt`, { responseType: 'text' }),
    create: (data) => api.post('/sales', data),
    update: (id, data) => api.patch(`/sales/${id}`, data),
    delete: (id) => api.delete(`/sales/${id}`),
  },

  // Payments
  payments: {
    getAll: (params) => api.get('/payments', { params }),
    getById: (id) => api.get(`/payments/${id}`),
    getBySaleId: (saleId) => api.get(`/payments/sale/${saleId}`),
    create: (data) => api.post('/payments', data),
    createSplit: (data) => api.post('/payments/split', data),
  },

  // Users
  users: {
    getAll: (params) => api.get('/users', { params }),
    getById: (id) => api.get(`/users/${id}`),
    create: (data) => api.post('/users', data),
    update: (id, data) => api.put(`/users/${id}`, data),
    delete: (id) => api.delete(`/users/${id}`),
  },

  branches: {
    getAll: (params) => api.get('/branches', { params }),
    getById: (id) => api.get(`/branches/${id}`),
    create: (data) => api.post('/branches', data),
    update: (id, data) => api.patch(`/branches/${id}`, data),
    delete: (id) => api.delete(`/branches/${id}`),
  },

  // Uploads
  uploads: {
    upload: (file) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post('/uploads', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
    },
    getFile: (filename) => {
      // If it's already a full URL (Cloudinary), return it directly
      if (filename && (filename.startsWith('http://') || filename.startsWith('https://'))) {
        return filename;
      }
      // Otherwise, construct the API URL for local files
      return `${API_BASE_URL}/uploads/${filename}`;
    },
  },

  // Restaurant / kitchen (pork branch)
  restaurantOrders: {
    create: (data) => api.post('/restaurant-orders', data),
    getAll: (params) => api.get('/restaurant-orders', { params }),
    getById: (id) => api.get(`/restaurant-orders/${id}`),
    update: (id, data) => api.patch(`/restaurant-orders/${id}`, data),
    addLines: (id, data) => api.post(`/restaurant-orders/${id}/lines`, data),
    updateLine: (lineId, data) => api.patch(`/restaurant-orders/lines/${lineId}`, data),
    deleteLine: (lineId) => api.delete(`/restaurant-orders/lines/${lineId}`),
    updateLineStatus: (lineId, data) =>
      api.patch(`/restaurant-orders/lines/${lineId}/status`, data),
    bill: (id, data) => api.post(`/restaurant-orders/${id}/bill`, data),
    recordPayment: (id, data) => api.post(`/restaurant-orders/${id}/record-payment`, data),
    void: (id) => api.post(`/restaurant-orders/${id}/void`),
    getKitchenSummary: (sessionId) =>
      api.get('/restaurant-orders/kitchen-summary', { params: { sessionId } }),
    getStaffOptions: (params) => api.get('/restaurant-orders/staff-options', { params }),
  },

  // Reports
  reports: {
    getSalesReport: (params) => api.get('/reports/sales', { params }),
    getStockReport: (params) => api.get('/reports/stock', { params }),
    getWastageReport: (params) => api.get('/reports/wastage', { params }),
    getReconciliation: (sessionId) =>
      api.get('/reports/reconciliation', { params: sessionId ? { sessionId } : {} }),
    getStockShareReport: (params) => api.get('/reports/stock-share', { params }),
    getProductionReport: (params) => api.get('/reports/production', { params }),
    getWeeklyComparison: () => api.get('/reports/weekly-comparison'),
    getDailySummary: (date) => api.get('/reports/daily-summary', { params: date ? { date } : {} }),
    getKitchenReport: (sessionId) => api.get('/reports/kitchen', { params: { sessionId } }),
  },

  // Suppliers
  suppliers: {
    getAll: (params) => api.get('/suppliers', { params }),
    getById: (id) => api.get(`/suppliers/${id}`),
    create: (data) => api.post('/suppliers', data),
    update: (id, data) => api.patch(`/suppliers/${id}`, data),
    delete: (id) => api.delete(`/suppliers/${id}`),
  },

  // Customers
  customers: {
    getAll: (params) => api.get('/customers', { params }),
    getById: (id) => api.get(`/customers/${id}`),
    getCreditWithBalances: () => api.get('/customers/credit/balances'),
    getBalance: (id) => api.get(`/customers/${id}/balance`),
    create: (data) => api.post('/customers', data),
    update: (id, data) => api.patch(`/customers/${id}`, data),
    delete: (id) => api.delete(`/customers/${id}`),
    getPrices: (id) => api.get(`/customers/${id}/prices`),
    setPrice: (id, productId, price) => api.put(`/customers/${id}/prices/${productId}`, { price }),
    removePrice: (id, productId) => api.delete(`/customers/${id}/prices/${productId}`),
  },

  // Settings / Profile
  profile: {
    get: () => api.get('/users/me'),
    update: (data) => api.put('/users/me', data),
    changePassword: (data) => api.post('/auth/change-password', data),
  },

  // Roles (admin only - for user management)
  roles: {
    getAll: () => api.get('/roles'),
    getById: (id) => api.get(`/roles/${id}`),
  },

  // Activity log (admin only)
  activityLog: {
    getAll: (params) => api.get('/activity-log', { params }),
  },

  partners: {
    getAll: (params) => api.get('/partners', { params }),
    getById: (id) => api.get(`/partners/${id}`),
    create: (data) => api.post('/partners', data),
    update: (id, data) => api.patch(`/partners/${id}`, data),
    delete: (id) => api.delete(`/partners/${id}`),
  },

  stockShare: {
    getAll: (params) => api.get('/stock-share', { params }), // params: partnerId, paid, sessionId, direction (OUTGOING|INCOMING)
    getById: (id) => api.get(`/stock-share/${id}`),
    create: (data) => api.post('/stock-share', data),
    update: (id, data) => api.patch(`/stock-share/${id}`, data),
    markPaid: (id) => api.post(`/stock-share/${id}/mark-paid`),
  },

  expenses: {
    getAll: (params) => api.get('/expenses', { params }), // params: sessionId, startDate, endDate, category
    getById: (id) => api.get(`/expenses/${id}`),
    create: (data) => api.post('/expenses', data),
    update: (id, data) => api.patch(`/expenses/${id}`, data),
    delete: (id) => api.delete(`/expenses/${id}`),
  },

  recipes: {
    getAll: (params) => api.get('/recipes', { params }),
    getById: (id) => api.get(`/recipes/${id}`),
    create: (data) => api.post('/recipes', data),
    update: (id, data) => api.patch(`/recipes/${id}`, data),
    delete: (id) => api.delete(`/recipes/${id}`),
  },

  production: {
    create: (data) => api.post('/production', data),
    getAll: (params) => api.get('/production', { params }),
    getById: (id) => api.get(`/production/${id}`),
    getAvailability: (params) => api.get('/production/availability', { params }),
    getIngredientStock: (params) => api.get('/production/ingredient-stock', { params }),
  },
};

export default apiClient;

