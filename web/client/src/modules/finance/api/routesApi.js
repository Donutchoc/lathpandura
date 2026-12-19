
import axios from 'axios';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

export const routesApi = {
  list: () => http.get('/routes').then((r) => r.data),

  createRoute: (routeName) =>
    http.post('/routes', { routeName }).then((r) => r.data),

  addArea: (routeId, areaName) =>
    http.post(`/routes/${routeId}/areas`, { areaName }).then((r) => r.data),

  salesReps: () =>
    http.get('/sales-reps').then((r) => r.data),

  salesRepOverview: () =>
    http.get('/routes/sales-reps/overview').then((r) => r.data),

  assign: (routeId, salesRepId, assignedFrom) =>
    http
      .post(`/routes/${routeId}/assign`, { salesRepId, assignedFrom })
      .then((r) => r.data),

  unassign: (routeId, assignedTo) =>
    http
      .post(`/routes/${routeId}/unassign`, { assignedTo })
      .then((r) => r.data),

  assignmentHistory: () =>
    http.get('/routes/assignments/history').then((r) => r.data),
};