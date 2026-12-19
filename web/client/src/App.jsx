import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import FinanceLayout from './modules/finance/layouts/FinanceLayout';
import RoutesPage from './modules/finance/pages/RoutesPage';
import AssignmentHistoryPage from './modules/finance/pages/AssignmentHistoryPage';
import SalesRepsPage from './modules/finance/pages/SalesRepsPage';


export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/finance" element={<FinanceLayout />}>
          <Route index element={<Navigate to="routes" replace />} />
          <Route path="routes" element={<RoutesPage />} />
          <Route path="sales-reps" element={<SalesRepsPage />} />
          <Route path='assignments' element={<AssignmentHistoryPage/>}/>
          
        </Route>

        <Route path="*" element={<Navigate to="/finance/routes" replace />} />
      </Routes>
    </BrowserRouter>
  );
}