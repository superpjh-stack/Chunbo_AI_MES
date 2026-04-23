import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Spin } from 'antd'
import MainLayout from '../shared/components/layout/MainLayout'
import LoginPage from '../features/auth'

const DashboardPage = lazy(() => import('../features/dashboard'))
const IncomingPage  = lazy(() => import('../features/incoming'))
const InventoryPage = lazy(() => import('../features/inventory'))
const ShipmentPage  = lazy(() => import('../features/shipment'))
const AiAgentPage   = lazy(() => import('../features/ai-agent'))

const PageLoader = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
    <Spin size="large" />
  </div>
)

/** Redirect unauthenticated users to /login */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem('accessToken')
  if (!token) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="incoming"  element={<IncomingPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="shipment"  element={<ShipmentPage />} />
            <Route path="ai-agent"  element={<AiAgentPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
