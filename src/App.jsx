import { Suspense } from 'react'
import { ErrorBoundary, lazyWithReload as lazy } from './components/ErrorBoundary'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { useAuth, dashboardPath } from './context/AuthContext'
import { PageLoader, EmptyState } from './components/ui'
import { DemoBanner, OfflineBanner, UpdatePrompt } from './components/AppChrome'
import PublicLayout from './components/PublicLayout'
import Landing from './pages/public/Landing'

const FindRooms = lazy(() => import('./pages/public/FindRooms'))
const PropertyDetails = lazy(() => import('./pages/public/PropertyDetails'))
const About = lazy(() => import('./pages/public/About'))
const DashboardLayout = lazy(() => import('./components/DashboardLayout'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const auth = () => import('./pages/auth/AuthPages')
const Login = lazy(() => auth().then((m) => ({ default: m.Login })))
const Register = lazy(() => auth().then((m) => ({ default: m.Register })))
const ForgotPassword = lazy(() => auth().then((m) => ({ default: m.ForgotPassword })))
const ResetPassword = lazy(() => auth().then((m) => ({ default: m.ResetPassword })))
const pick = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })))
const T = () => import('./pages/tenant/TenantPages')
const L = () => import('./pages/landlord/LandlordPages')
const A = () => import('./pages/admin/AdminPages')
const [TenantOverview, MyReservations, MyRoom, TenantPayments, TenantMaintenance] = ['TenantOverview', 'MyReservations', 'MyRoom', 'TenantPayments', 'TenantMaintenance'].map((n) => pick(T, n))
const [LandlordOverview, LandlordProperties, LandlordRooms, LandlordReservations, LandlordTenants, LandlordPayments, LandlordMaintenance, LandlordMoveOuts] =
  ['LandlordOverview', 'LandlordProperties', 'LandlordRooms', 'LandlordReservations', 'LandlordTenants', 'LandlordPayments', 'LandlordMaintenance', 'LandlordMoveOuts'].map((n) => pick(L, n))
const [AdminOverview, AdminProperties, AdminUsers] = ['AdminOverview', 'AdminProperties', 'AdminUsers'].map((n) => pick(A, n))

/** Route guard: requires a session and the given role; other roles go to their own dashboard. */
function RequireRole({ role, children }) {
  const { loading, profile } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader />
  if (!profile) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (profile.role !== role) return <Navigate to={dashboardPath(profile.role)} replace />
  return children
}

function NotFound() {
  return (
    <div className="container-page py-16">
      <EmptyState icon={Compass} title="Page not found" message="The page you're looking for doesn't exist or has moved." action={<Link to="/" className="btn btn-primary">Go home</Link>} />
    </div>
  )
}

export default function App() {
  return (
    <>
      <OfflineBanner />
      <DemoBanner />
      <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<Landing />} />
            <Route path="find" element={<FindRooms />} />
            <Route path="properties/:id" element={<PropertyDetails />} />
            <Route path="about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />

          <Route path="tenant" element={<RequireRole role="tenant"><DashboardLayout role="tenant" /></RequireRole>}>
            <Route index element={<TenantOverview />} />
            <Route path="find" element={<FindRooms embedded />} />
            <Route path="properties/:id" element={<PropertyDetails embedded />} />
            <Route path="reservations" element={<MyReservations />} />
            <Route path="room" element={<MyRoom />} />
            <Route path="payments" element={<TenantPayments />} />
            <Route path="maintenance" element={<TenantMaintenance />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="landlord" element={<RequireRole role="landlord"><DashboardLayout role="landlord" /></RequireRole>}>
            <Route index element={<LandlordOverview />} />
            <Route path="properties" element={<LandlordProperties />} />
            <Route path="rooms" element={<LandlordRooms />} />
            <Route path="reservations" element={<LandlordReservations />} />
            <Route path="tenants" element={<LandlordTenants />} />
            <Route path="payments" element={<LandlordPayments />} />
            <Route path="maintenance" element={<LandlordMaintenance />} />
            <Route path="move-outs" element={<LandlordMoveOuts />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<ProfilePage title="Settings" />} />
          </Route>
          <Route path="admin" element={<RequireRole role="admin"><DashboardLayout role="admin" /></RequireRole>}>
            <Route index element={<AdminOverview />} />
            <Route path="properties" element={<AdminProperties />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="settings" element={<ProfilePage title="Settings" />} />
          </Route>
        </Routes>
      </Suspense>
      </ErrorBoundary>
      <UpdatePrompt />
    </>
  )
}
