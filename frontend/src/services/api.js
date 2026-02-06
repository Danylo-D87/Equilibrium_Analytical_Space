import axios from 'axios';

const API_URL = 'http://127.0.0.1:8000/api';

const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    paramsSerializer: {
        indexes: null // Serializes arrays as type=a&type=b instead of type[]=a
    }
});

export const tradeService = {
    getAll: (filters) => api.get('/trades', { params: filters }),
    getOne: (id) => api.get(`/trades/${id}`),
    create: (data) => api.post('/trades', data),
    update: (id, data) => api.put(`/trades/${id}`, data),
    delete: (id) => api.delete(`/trades/${id}`),
    uploadImage: (id, file) => {
        const formData = new FormData();
        formData.append('file', file);
        return api.post(`/trades/${id}/image`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    deleteImage: (id, filename = null) => {
        const params = filename ? { filename } : {};
        return api.delete(`/trades/${id}/image`, { params });
    },
    getMetrics: (filters) => api.get('/metrics', { params: filters }),
    getEquityCurve: (filters) => api.get('/equity-curve', { params: filters }),
    getAssetsExposure: (filters) => api.get('/assets-exposure', { params: filters }),
    // Chart endpoints
    getAlphaCurve: (filters) => api.get('/charts/alpha-curve', { params: filters }),
    getDrawdownChart: (filters) => api.get('/charts/drawdown', { params: filters }),
    getRollingMetrics: (filters) => api.get('/charts/rolling-metrics', { params: filters }),
    getDailyReturns: (filters) => api.get('/charts/daily-returns', { params: filters }),
    getRollingWinRate: (filters) => api.get('/charts/rolling-win-rate', { params: filters }),
    getRMultipleDistribution: (filters) => api.get('/charts/r-multiple-distribution', { params: filters }),
    getRiskAdjustedComparison: (filters) => api.get('/charts/risk-adjusted-comparison', { params: filters }),
    getNAVHistory: (filters) => api.get('/charts/nav-history', { params: filters }),
    getRollingInformationRatio: (filters) => api.get('/charts/rolling-information-ratio', { params: filters }),
    getExpectedVsActualReturn: (filters) => api.get('/charts/expected-vs-actual-return', { params: filters }),
    getComparativeDrawdown: (filters) => api.get('/charts/comparative-drawdown', { params: filters }),
    getNAVvsHighWatermark: (filters) => api.get('/charts/nav-vs-high-watermark', { params: filters }),
    getRollingTrackingError: (filters) => api.get('/charts/rolling-tracking-error', { params: filters }),
    getEnums: {
        types: () => api.get('/enums/types'),
        styles: () => api.get('/enums/styles'),
        directions: () => api.get('/enums/directions'),
        statuses: () => api.get('/enums/statuses'),
    },
    getPairs: () => api.get('/trades').then(res => {
        const pairs = [...new Set(res.data.map(trade => trade.pair))].filter(Boolean);
        return { data: pairs.sort() };
    }),
    getSettings: () => api.get('/settings'),
    updateSettings: (data) => api.put('/settings', data),
    exportTrades: async (filters = {}, userConfig = {}) => {
        const params = { ...filters };
        if (userConfig.nickname) params.nickname = userConfig.nickname;
        if (userConfig.language) params.language = userConfig.language;

        const response = await api.get('/export-trades', {
            params,
            responseType: 'blob'
        });

        // Create download link
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;

        // Get filename from headers or use default
        const contentDisposition = response.headers['content-disposition'];
        let filename = 'trades_export.zip';
        if (contentDisposition) {
            const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
            if (filenameMatch) {
                filename = filenameMatch[1];
            }
        }

        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);

        return response;
    },
    importTrades: async (file, overwrite_existing = false) => {
        const formData = new FormData();
        formData.append('file', file);

        return api.post('/import-trades', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            params: { overwrite_existing }
        });
    },
    clearDatabase: () => api.delete('/clear-database'),
    // Orphan trades (trades without active portfolio)
    getOrphanTrades: () => api.get('/trades/orphan'),
    getOrphanTradesSummary: () => api.get('/trades/orphan/summary'),
};

// Portfolio Service
export const portfolioService = {
    getAll: () => api.get('/portfolios'),
    getOne: (id) => api.get(`/portfolios/${id}`),
    create: (data) => api.post('/portfolios', data),
    update: (id, data) => api.put(`/portfolios/${id}`, data),
    delete: (id) => api.delete(`/portfolios/${id}`),
};

