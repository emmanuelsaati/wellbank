import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from '@/components/ProtectedRoute';
import Shell from '@/components/Shell';
import Onboarding from '@/pages/Onboarding';
import MemberHome from '@/pages/member/MemberHome';
import MemberPlans from '@/pages/member/Plans';
import MemberFamily from '@/pages/member/Family';
import CareStore from '@/pages/member/CareStore';
import Pharmacy from '@/pages/member/Pharmacy';
import MemberCredits from '@/pages/member/Credits';
import Healthcare from '@/pages/member/Healthcare';
import RequestCare from '@/pages/member/RequestCare';
import MemberTransactions from '@/pages/member/Transactions';
import TransactionDetail from '@/pages/member/TransactionDetail';
import WellbankId from '@/pages/member/WellbankId';
import MemberProfile from '@/pages/member/Profile';
import ProviderHome from '@/pages/provider/ProviderHome';
import VerifyMember from '@/pages/provider/VerifyMember';
import ProviderRequests from '@/pages/provider/ProviderRequests';
import PharmacyOrders from '@/pages/provider/PharmacyOrders';
import ProviderProfile from '@/pages/provider/ProviderProfile';
import ProviderStore from '@/pages/provider/Store';
import EmployerHome from '@/pages/employer/EmployerHome';
import EmployerMembers from '@/pages/employer/EmployerMembers';
import EmployerContributions from '@/pages/employer/EmployerContributions';
import EmployerReports from '@/pages/employer/EmployerReports';
import InstitutionHome from '@/pages/institution/InstitutionHome';
import AgentHome from '@/pages/agent/AgentHome';
import AgentPay from '@/pages/agent/AgentPay';
import AgentTransactions from '@/pages/agent/AgentTransactions';
import AgentRegisterMember from '@/pages/agent/RegisterMember';
import AdminHome from '@/pages/admin/AdminHome';
import AdminPlans from '@/pages/admin/AdminPlans';
import AdminProviderPlans from '@/pages/admin/AdminProviderPlans';
import AdminRateBenchmarks from '@/pages/admin/RateBenchmarks';
import AdminCareProducts from '@/pages/admin/AdminCareProducts';
import AdminNotifications from '@/pages/admin/AdminNotifications';
import AdminFamily from '@/pages/admin/AdminFamily';
import AdminCareOrders from '@/pages/admin/AdminCareOrders';
import AdminProviders from '@/pages/admin/AdminProviders';
import AdminMembers from '@/pages/admin/AdminMembers';
import AdminTransactions from '@/pages/admin/AdminTransactions';
import AdminAudit from '@/pages/admin/AdminAudit';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
// Add page imports here
import Landing from './pages/Landing';
import DeleteAccount from './pages/DeleteAccount';
import Unsubscribe from './pages/Unsubscribe';
import AgentLocator from './pages/AgentLocator';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/agents" element={<AgentLocator />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/delete-account" element={<DeleteAccount />} />
      <Route path="/unsubscribe" element={<Unsubscribe />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route element={<Shell />}>
          <Route path="/app" element={<MemberHome />} />
          <Route path="/app/credits" element={<MemberCredits />} />
          <Route path="/app/healthcare" element={<Healthcare />} />
          <Route path="/app/plans" element={<MemberPlans />} />
          <Route path="/app/family" element={<MemberFamily />} />
          <Route path="/app/care" element={<CareStore />} />
          <Route path="/app/pharmacy" element={<Pharmacy />} />
          <Route path="/app/request-care" element={<RequestCare />} />
          <Route path="/app/transactions" element={<MemberTransactions />} />
          <Route path="/app/transactions/:id" element={<TransactionDetail />} />
          <Route path="/app/id" element={<WellbankId />} />
          <Route path="/app/profile" element={<MemberProfile />} />

          <Route path="/provider" element={<ProviderHome />} />
          <Route path="/provider/verify" element={<VerifyMember />} />
          <Route path="/provider/requests" element={<ProviderRequests />} />
          <Route path="/provider/pharmacy" element={<PharmacyOrders />} />
          <Route path="/provider/store" element={<ProviderStore />} />
          <Route path="/provider/profile" element={<ProviderProfile />} />

          <Route path="/employer" element={<EmployerHome />} />
          <Route path="/employer/members" element={<EmployerMembers />} />
          <Route path="/employer/contributions" element={<EmployerContributions />} />
          <Route path="/employer/reports" element={<EmployerReports />} />

          <Route path="/institution" element={<InstitutionHome />} />
          <Route path="/institution/students" element={<EmployerMembers />} />
          <Route path="/institution/contributions" element={<EmployerContributions />} />
          <Route path="/institution/reports" element={<EmployerReports />} />

          <Route path="/agent" element={<AgentHome />} />
          <Route path="/agent/pay" element={<AgentPay />} />
          <Route path="/agent/register" element={<AgentRegisterMember />} />
          <Route path="/agent/transactions" element={<AgentTransactions />} />

          <Route path="/admin" element={<AdminHome />} />
          <Route path="/admin/plans" element={<AdminPlans />} />
          <Route path="/admin/provider-plans" element={<AdminProviderPlans />} />
          <Route path="/admin/rate-benchmarks" element={<AdminRateBenchmarks />} />
          <Route path="/admin/care-products" element={<AdminCareProducts />} />
          <Route path="/admin/notifications" element={<AdminNotifications />} />
          <Route path="/admin/family" element={<AdminFamily />} />
          <Route path="/admin/care-orders" element={<AdminCareOrders />} />
          <Route path="/admin/providers" element={<AdminProviders />} />
          <Route path="/admin/members" element={<AdminMembers />} />
          <Route path="/admin/transactions" element={<AdminTransactions />} />
          <Route path="/admin/audit" element={<AdminAudit />} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App