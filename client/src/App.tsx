import { lazy, Suspense } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { ForgotPassword } from './pages/ForgotPassword';
import { VerifyOTP } from './pages/VerifyOTP';
import { ResetPassword } from './pages/ResetPassword';
import { Docs } from './pages/Docs';

// Layouts (eagerly loaded)
import { CandidateDashboard, CandidateLayout } from './pages/candidate/Dashboard';
import { RezulterDashboard, RezulterLayout } from './pages/rezulter/Dashboard';
import { SuperAdminLayout } from './pages/super_admin/Layout';

// Lazy-loaded pages for code splitting
const CandidateAssessments = lazy(() => import('./pages/candidate/Assessments').then(m => ({ default: m.Assessments })));
const TakeAssessment = lazy(() => import('./pages/candidate/TakeAssessment').then(m => ({ default: m.TakeAssessment })));
const AssessmentResult = lazy(() => import('./pages/candidate/AssessmentResult').then(m => ({ default: m.AssessmentResult })));
const CandidateRezulters = lazy(() => import('./pages/candidate/Rezulters').then(m => ({ default: m.Rezulters })));
const CandidateCalendar = lazy(() => import('./pages/candidate/Calendar').then(m => ({ default: m.Calendar })));
const CandidateConcerns = lazy(() => import('./pages/candidate/Concerns').then(m => ({ default: m.Concerns })));
const CandidateProfile = lazy(() => import('./pages/candidate/Profile').then(m => ({ default: m.CandidateProfile })));

const RezulterAssessments = lazy(() => import('./pages/rezulter/Assessments').then(m => ({ default: m.RezulterAssessments })));
const RezulterAssessmentDetails = lazy(() => import('./pages/rezulter/AssessmentDetails').then(m => ({ default: m.RezulterAssessmentDetails })));
const RezulterSubmissionReview = lazy(() => import('./pages/rezulter/SubmissionReview').then(m => ({ default: m.RezulterSubmissionReview })));
const RezulterCreateAssessment = lazy(() => import('./pages/rezulter/CreateAssessment').then(m => ({ default: m.RezulterCreateAssessment })));
const RezulterCandidates = lazy(() => import('./pages/rezulter/Candidates').then(m => ({ default: m.RezulterCandidates })));
const RezulterHelpAndSupport = lazy(() => import('./pages/rezulter/HelpAndSupport').then(m => ({ default: m.RezulterHelpAndSupport })));
const RezulterProfile = lazy(() => import('./pages/rezulter/Profile').then(m => ({ default: m.RezulterProfile })));
const Chat = lazy(() => import('./pages/common/Chat').then(m => ({ default: m.Chat })));
const JoinAssessment = lazy(() => import('./pages/JoinAssessment').then(m => ({ default: m.JoinAssessment })));

const SuperAdminDashboard = lazy(() => import('./pages/super_admin/Dashboard').then(m => ({ default: m.SuperAdminDashboard })));
const SuperAdminRezulters = lazy(() => import('./pages/super_admin/Rezulters').then(m => ({ default: m.SuperAdminRezulters })));
const SuperAdminCandidates = lazy(() => import('./pages/super_admin/Candidates').then(m => ({ default: m.SuperAdminCandidates })));
const SuperAdminAssessments = lazy(() => import('./pages/super_admin/Assessments').then(m => ({ default: m.SuperAdminAssessments })));
const SuperAdminReports = lazy(() => import('./pages/super_admin/Reports').then(m => ({ default: m.SuperAdminReports })));
const SuperAdminProfile = lazy(() => import('./pages/super_admin/Profile').then(m => ({ default: m.SuperAdminProfile })));

import { useAuth } from './context/AuthContext';
import { AnimatePresence, motion } from 'framer-motion';
import './App.css';

function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full h-full"
    >
      {children}
    </motion.div>
  );
}

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }: { children: React.ReactNode, allowedRoles: string[] }) => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user && !allowedRoles.includes(user.role)) {
    // If a candidate/rezulter tries to access super-admin, or vice-versa
    if (user.role === 'super_admin') return <Navigate to="/super-admin/dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

// Guest Route Component (redirects to dashboard or pending invite link if already authenticated)
const GuestRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isAuthenticated } = useAuth();
  if (isAuthenticated) {
    const pendingJoin = sessionStorage.getItem('pending_join_redirect');
    if (user?.role === 'candidate' && pendingJoin && pendingJoin.startsWith('/join/')) {
      sessionStorage.removeItem('pending_join_redirect');
      return <Navigate to={pendingJoin} replace />;
    }
    if (user?.role === 'super_admin') return <Navigate to="/super-admin/dashboard" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

// Role-based Layout Wrapper (for candidate & rezulter)
const RoleBasedLayout = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterLayout />;
  // Default to candidate
  return <CandidateLayout />;
};

// Role-based Dashboard Wrapper
const RoleBasedDashboard = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterDashboard />;
  // Default to candidate
  return <CandidateDashboard />;
};

// Role-based Assessments Wrapper
const RoleBasedAssessments = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterAssessments />;
  // Default to candidate
  return <CandidateAssessments />;
};

// Role-based Create Assessment Wrapper
const RoleBasedCreateAssessment = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterCreateAssessment />;
  // Default to candidate - redirect since they shouldn't create assessments
  return <Navigate to="/assessments" replace />;
};

// Role-based Submission Review Wrapper
const RoleBasedSubmissionReview = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterSubmissionReview />;
  return <Navigate to="/assessments" replace />;
};

// Role-based Candidates Wrapper
const RoleBasedCandidates = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterCandidates />;
  // Default to candidate
  return <div className="text-white p-10 font-bold">Candidates List Placeholder</div>;
};

// Role-based Support Wrapper
const RoleBasedSupport = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterHelpAndSupport />;
  return <CandidateConcerns />;
};

// Role-based Profile Wrapper
const RoleBasedProfile = () => {
  const { user } = useAuth();
  if (user?.role === 'rezulter') return <RezulterProfile />;
  return <CandidateProfile />;
};

function App() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();

  return (
    <Suspense fallback={<div className="w-full h-full flex items-center justify-center text-white/40 text-sm">Loading...</div>}>
      <AnimatePresence mode="wait">
        <Routes location={location}>
        {isAuthenticated ? (
          <>
            <Route path="/super-admin" element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <SuperAdminLayout />
              </ProtectedRoute>
            }>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<PageTransition><SuperAdminDashboard /></PageTransition>} />
              <Route path="rezulters" element={<PageTransition><SuperAdminRezulters /></PageTransition>} />
              <Route path="candidates" element={<PageTransition><SuperAdminCandidates /></PageTransition>} />
              <Route path="assessments" element={<PageTransition><SuperAdminAssessments /></PageTransition>} />
              <Route path="reports" element={<PageTransition><SuperAdminReports /></PageTransition>} />
              <Route path="profile" element={<PageTransition><SuperAdminProfile /></PageTransition>} />
            </Route>

            <Route element={
              <ProtectedRoute allowedRoles={['candidate', 'rezulter']}>
                <RoleBasedLayout />
              </ProtectedRoute>
            }>
              <Route path="/dashboard" element={<PageTransition><RoleBasedDashboard /></PageTransition>} />
              {/* Note: We currently load Candidate-specific subpages into the router for all roles as a fallback. 
                  In the future, we will separate these completely. */}
              <Route path="/assessments" element={<PageTransition><RoleBasedAssessments /></PageTransition>} />
              <Route path="/assessments/create" element={<PageTransition><RoleBasedCreateAssessment /></PageTransition>} />
              <Route path="/assessments/:id/edit" element={<PageTransition><RoleBasedCreateAssessment /></PageTransition>} />
              <Route path="/assessments/:id" element={<PageTransition><RezulterAssessmentDetails /></PageTransition>} />
              <Route path="/assessments/:id/submissions/:candidateId" element={<PageTransition><RoleBasedSubmissionReview /></PageTransition>} />
              <Route path="/assessments/:id/take" element={<PageTransition><TakeAssessment /></PageTransition>} />
              <Route path="/assessments/:id/result" element={<PageTransition><AssessmentResult /></PageTransition>} />
              <Route path="/rezulters" element={<PageTransition><CandidateRezulters /></PageTransition>} />
              <Route path="/calendar" element={<PageTransition><CandidateCalendar /></PageTransition>} />
              <Route path="/concerns" element={<PageTransition><CandidateConcerns /></PageTransition>} />
              <Route path="/candidates" element={<PageTransition><RoleBasedCandidates /></PageTransition>} />
              <Route path="/support" element={<PageTransition><RoleBasedSupport /></PageTransition>} />
              <Route path="/profile" element={<PageTransition><RoleBasedProfile /></PageTransition>} />
              <Route path="/chat" element={<PageTransition><Chat /></PageTransition>} />
            </Route>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
          </>
        ) : (
          <Route path="/" element={<PageTransition><Home /></PageTransition>} />
        )}
        <Route path="/join/:token" element={<PageTransition><JoinAssessment /></PageTransition>} />
        <Route path="/login" element={<GuestRoute><PageTransition><Login /></PageTransition></GuestRoute>} />
        <Route path="/signup" element={<GuestRoute><PageTransition><Signup /></PageTransition></GuestRoute>} />
        <Route path="/docs" element={<PageTransition><Docs /></PageTransition>} />
        <Route path="/candidate/forgot-password" element={<GuestRoute><PageTransition><ForgotPassword role="candidate" /></PageTransition></GuestRoute>} />
        <Route path="/rezulter/forgot-password" element={<GuestRoute><PageTransition><ForgotPassword role="rezulter" /></PageTransition></GuestRoute>} />
        <Route path="/candidate/verify-otp" element={<GuestRoute><PageTransition><VerifyOTP role="candidate" /></PageTransition></GuestRoute>} />
        <Route path="/rezulter/verify-otp" element={<GuestRoute><PageTransition><VerifyOTP role="rezulter" /></PageTransition></GuestRoute>} />
        <Route path="/candidate/reset-password" element={<GuestRoute><PageTransition><ResetPassword role="candidate" /></PageTransition></GuestRoute>} />
        <Route path="/rezulter/reset-password" element={<GuestRoute><PageTransition><ResetPassword role="rezulter" /></PageTransition></GuestRoute>} />
        <Route path="*" element={<PageTransition><Home /></PageTransition>} />
      </Routes>
      </AnimatePresence>
    </Suspense>
  );
}

export default App;
