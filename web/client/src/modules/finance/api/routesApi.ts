import axios from 'axios';

const http = axios.create({ baseURL: import.meta.env.VITE_API_URL });

export const routesApi = {
  list: () => http.get('/routes').then((r) => r.data),

  createRoute: (routeName: string) =>
    http.post('/routes', { routeName }).then((r) => r.data),

  addArea: (routeId: number, areaName: string) =>
    http.post(`/routes/${routeId}/areas`, { areaName }).then((r) => r.data),

  salesReps: () => http.get('/sales-reps').then((r) => r.data),

  assign: (routeId: number, salesRepId: number, assignedFrom: string) =>
    http
      .post(`/routes/${routeId}/assign`, { salesRepId, assignedFrom })
      .then((r) => r.data),
};