import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { assessmentService } from '../services/assessment.service';

export const PENDING_JOIN_KEY = 'pending_join_redirect';

export function JoinAssessment() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Invalid assessment invite link.');
      return;
    }

    const redirectPath = `/join/${token}`;

    // Wait briefly if token exists in localStorage while AuthContext hydrates on first render
    const storedToken = localStorage.getItem('token');
    if (!isAuthenticated && storedToken) {
      return;
    }

    if (!isAuthenticated) {
      sessionStorage.setItem(PENDING_JOIN_KEY, redirectPath);
      navigate(`/signup?redirect=${encodeURIComponent(redirectPath)}`, { replace: true });
      return;
    }

    // Authenticated user is not a candidate
    if (user && user.role !== 'candidate') {
      sessionStorage.removeItem(PENDING_JOIN_KEY);
      return;
    }

    // Authenticated candidate -> join exam immediately
    let cancelled = false;
    sessionStorage.removeItem(PENDING_JOIN_KEY);

    const joinExam = async () => {
      try {
        const res = await assessmentService.joinByToken(token.trim());
        if (!cancelled && res.data?._id) {
          navigate(`/assessments/${res.data._id}/take`, { replace: true });
        } else if (!cancelled) {
          setError('Could not open this assessment.');
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(
            err.response?.data?.error ||
              err.response?.data?.message ||
              'This assessment invite link is invalid, inactive, or has expired.'
          );
        }
      }
    };

    joinExam();
    return () => {
      cancelled = true;
    };
  }, [token, isAuthenticated, user, navigate]);

  if (isAuthenticated && user && user.role !== 'candidate') {
    const dashboardPath = user.role === 'super_admin' ? '/super-admin/dashboard' : '/dashboard';
    return (
      <div className="min-h-[100dvh] bg-[#050505] flex items-center justify-center p-4 text-white">
        <div className="w-full max-w-md bg-[#0A0D14] border border-white/10 rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-14 h-14 mx-auto mb-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-amber-400" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">Candidate Account Required</h1>
          <p className="text-sm text-white/60 leading-relaxed mb-6">
            This assessment invite link can only be opened by a Candidate. You are currently signed in as a{' '}
            <span className="text-white font-semibold capitalize">{user.role.replace('_', ' ')}</span>.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => navigate(dashboardPath, { replace: true })}
              className="flex-1 py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Dashboard
            </button>
            <button
              onClick={() => {
                const redirectPath = token ? `/join/${token}` : '/assessments';
                logout();
                sessionStorage.setItem(PENDING_JOIN_KEY, redirectPath);
                navigate(`/signup?redirect=${encodeURIComponent(redirectPath)}`, { replace: true });
              }}
              className="flex-1 py-3 px-4 rounded-xl bg-[#00EBD5] hover:brightness-110 text-black text-sm font-bold flex items-center justify-center gap-2 transition-all"
            >
              <LogOut className="w-4 h-4" /> Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[100dvh] bg-[#050505] flex items-center justify-center p-4 text-white">
        <div className="w-full max-w-md bg-[#0A0D14] border border-white/10 rounded-3xl p-8 text-center shadow-2xl">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h1 className="text-xl font-bold mb-2">Unable to Join Assessment</h1>
          <p className="text-sm text-white/60 mb-6">{error}</p>
          <button
            onClick={() => navigate('/assessments', { replace: true })}
            className="px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Go to My Exams
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#050505] flex flex-col items-center justify-center text-white p-4">
      <div className="w-12 h-12 border-4 border-[#00EBD5] border-t-transparent rounded-full animate-spin mb-4" />
      <p className="text-sm text-white/60 font-medium">Opening your assessment...</p>
    </div>
  );
}
