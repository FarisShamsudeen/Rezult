import { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Calculator, Check, AlertCircle, LayoutDashboard, FileText, Building2, Calendar, MessageSquareWarning, MessageSquare, User, LogOut, ArrowRight, Play } from 'lucide-react';
import { LogoutModal } from '../../components/modals/LogoutModal';
import { NotificationBell } from '../../components/common/NotificationBell';
import { assessmentService, type CandidateAssessmentItem } from '../../services/assessment.service';
import { useCachedQuery } from '../../utils/queryCache';

export function CandidateDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const fetchCandidateAssessments = useCallback(async () => {
    const res = await assessmentService.getCandidateAssessments();
    return res.data || [];
  }, []);

  const { data: assessments = [], loading } = useCachedQuery<CandidateAssessmentItem[]>(
    'candidate:assessments',
    fetchCandidateAssessments
  );

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;

    try {
      setJoinError(null);
      const res = await assessmentService.joinByToken(joinCode.trim());
      if (res.data?._id) {
        navigate(`/assessments/${res.data._id}/take`);
      }
    } catch (err: any) {
      setJoinError(err.response?.data?.error || err.response?.data?.message || 'Invalid assessment code');
    }
  };

  const upcomingAssessments = useMemo(() => assessments.filter(a => !a.hasAttempted), [assessments]);
  const attemptedAssessments = useMemo(() => assessments.filter(a => a.hasAttempted), [assessments]);

  return (
    <div className="flex flex-col gap-10 w-full max-w-[1400px] mx-auto h-full overflow-y-auto pb-8 pr-8 custom-scrollbar">

      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-[28px] font-bold text-white mb-1">
            Welcome back, <span className="text-[#00EBD5]">{user?.name || 'User'}</span>
          </h1>
          <p className="text-white/40 text-[13px] font-medium">Ready to attend your assessments today?</p>
        </div>

        <div className="flex items-center gap-6">
          <NotificationBell />

          <form onSubmit={handleJoin} className="flex flex-col items-end">
            <div className="flex items-center gap-3 bg-[#0A0D14] border border-white/5 rounded-full px-5 py-1.5 focus-within:border-[#00EBD5]/40 transition-all">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter exam code"
                className="bg-transparent text-[13px] text-white outline-none w-44 placeholder:text-white/30 font-medium uppercase"
              />
              <button
                type="submit"
                disabled={!joinCode.trim()}
                className="text-white text-[13px] font-medium hover:text-[#00EBD5] transition-colors disabled:opacity-30"
              >
                Join
              </button>
            </div>
            {joinError && <span className="text-[11px] text-red-400 mt-1">{joinError}</span>}
          </form>
        </div>
      </header>

      {/* Upcoming Assessments */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-[3px] h-5 bg-white/80 rounded-full"></div>
            <h2 className="text-[22px] font-bold text-white tracking-wide">Available Assessments</h2>
          </div>
          <button 
            onClick={() => navigate('/assessments')} 
            className="text-[#00EBD5] text-[13px] font-bold hover:underline underline-offset-4 tracking-wide flex items-center gap-1"
          >
            View All Exams &rarr;
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center items-center text-white/40">
            <div className="w-8 h-8 border-3 border-[#00EBD5] border-t-transparent rounded-full animate-spin mr-3" />
            Loading assessments...
          </div>
        ) : upcomingAssessments.length === 0 ? (
          <div className="bg-[#080B12] border border-white/5 rounded-[30.5px] p-8 text-center text-white/50">
            <p className="font-medium">No pending assessments right now. You're completely up to date!</p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {upcomingAssessments.slice(0, 3).map((assessment) => (
              <div
                key={assessment._id}
                className="rounded-[32px] p-[1.5px] bg-gradient-to-r from-[#00EBD5] to-[#0072FF] shadow-[0_0_25px_rgba(0,235,213,0.15)]"
              >
                <div className="bg-[#080B12] rounded-[30.5px] px-8 py-6 flex flex-col xl:flex-row xl:items-center justify-between gap-8">
                  {/* Left: Icon & Title */}
                  <div className="flex items-center gap-6">
                    <div className="w-[60px] h-[60px] rounded-full bg-gradient-to-br from-[#00EBD5] to-[#0072FF] flex items-center justify-center shrink-0">
                      <Calculator className="w-6 h-6 text-[#050505]" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-[22px] font-bold text-white tracking-wide">{assessment.title}</h3>
                      <div className="flex items-center gap-2 text-white/50 text-[15px] font-medium">
                        <span>Rezulter: {assessment.rezulter}</span>
                        <span className="text-white/20">•</span>
                        <span className="text-[#00EBD5] font-mono text-xs">Code: {assessment.inviteToken}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Status, Time, Button */}
                  <div className="flex flex-col md:flex-row md:items-center gap-8 xl:gap-16">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-[180px] py-1.5 rounded-full border border-[#00EBD5]/40 flex items-center justify-center text-[#00EBD5] text-[12px] font-bold tracking-widest uppercase">
                        ACTIVE
                      </div>
                      <div className="flex items-center gap-6 text-white/40 text-[13px] font-medium">
                        <span>{assessment.durationInMinutes} Minutes Duration</span>
                      </div>
                    </div>

                    <button
                      onClick={() => navigate(`/assessments/${assessment._id}/take`)}
                      className="px-8 py-3 rounded-[40px] bg-gradient-to-r from-[#00EBD5] to-[#0072FF] text-[#050505] font-bold text-[15px] hover:brightness-110 transition-all shadow-[0_0_20px_rgba(0,235,213,0.3)] shrink-0 flex items-center gap-2"
                    >
                      <Play className="w-4 h-4 fill-current" /> Start Exam
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Grids */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.5fr] gap-8 mt-2">
        {/* Exam History */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-[3px] h-5 bg-white/80 rounded-full"></div>
              <h2 className="text-[22px] font-bold text-white tracking-wide">Exam History</h2>
            </div>
            <button
              onClick={() => navigate('/assessments')}
              className="text-[#00EBD5] text-[13px] font-bold hover:underline underline-offset-4 tracking-wide"
            >
              View History &rarr;
            </button>
          </div>

          <div className="flex flex-col gap-4">
            {attemptedAssessments.length === 0 ? (
              <div className="bg-[#080B12] border border-white/5 rounded-2xl p-6 text-center text-white/40 text-sm">
                No exams completed yet. Take your first test!
              </div>
            ) : (
              attemptedAssessments.slice(0, 4).map((history) => (
                <div
                  key={history._id}
                  onClick={() => navigate(`/assessments/${history._id}/result`)}
                  className="bg-[#080B12] border border-white/5 rounded-2xl p-5 flex items-center justify-between hover:border-white/20 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-5">
                    <div className={`w-[46px] h-[46px] rounded-xl flex items-center justify-center border ${
                      history.resultStatus === 'PASSED'
                        ? 'bg-[#00FF87]/5 border-[#00FF87]/20 text-[#00FF87]'
                        : 'bg-[#FF9500]/5 border-[#FF9500]/20 text-[#FF9500]'
                    }`}>
                      {history.resultStatus === 'PASSED' ? <Check className="w-[22px] h-[22px]" /> : <AlertCircle className="w-[22px] h-[22px]" />}
                    </div>
                    <div className="flex flex-col gap-1">
                      <h4 className="text-white font-bold text-[15px]">{history.title}</h4>
                      <span className="text-white/30 text-[10px] font-bold tracking-widest uppercase">
                        {history.submittedAt ? new Date(history.submittedAt).toLocaleDateString() : 'COMPLETED'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-[17px] font-bold ${
                      history.resultStatus === 'PASSED' ? 'text-[#00FF87]' : 'text-[#FF9500]'
                    }`}>
                      {history.score} Marks
                    </span>
                    <ArrowRight className="w-4 h-4 text-white/30" />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Overall Accuracy / Stats */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-[3px] h-5 bg-white/80 rounded-full"></div>
              <h2 className="text-[22px] font-bold text-white tracking-wide">Performance Overview</h2>
            </div>
          </div>

          <div className="bg-[#080B12] border border-white/5 rounded-[32px] p-8 h-[280px] flex flex-col justify-around relative">
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-[#13111C] p-4 rounded-2xl border border-white/5 text-center">
                <span className="text-xs text-white/50 block mb-1">Total Exams</span>
                <span className="text-2xl font-bold text-white">{assessments.length}</span>
              </div>
              <div className="bg-[#13111C] p-4 rounded-2xl border border-white/5 text-center">
                <span className="text-xs text-white/50 block mb-1">Completed</span>
                <span className="text-2xl font-bold text-[#00EBD5]">{attemptedAssessments.length}</span>
              </div>
              <div className="bg-[#13111C] p-4 rounded-2xl border border-white/5 text-center">
                <span className="text-xs text-white/50 block mb-1">Passed</span>
                <span className="text-2xl font-bold text-[#00FF87]">
                  {attemptedAssessments.filter(a => a.resultStatus === 'PASSED').length}
                </span>
              </div>
            </div>

            <p className="text-xs text-white/40 text-center mt-4">
              Continuous assessment tracking enables detailed proficiency indexing across modules.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

export function CandidateLayout() {
  const { logout } = useAuth();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const location = useLocation();

  const handleLogout = async () => {
    setIsLogoutModalOpen(false);
    await logout();
  };

  const mainNavItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/assessments', label: 'My Exams', icon: FileText },
    { to: '/rezulters', label: 'Rezulters', icon: Building2 },
    { to: '/calendar', label: 'Calendar', icon: Calendar },
    { to: '/chat', label: 'Messages', icon: MessageSquare },
    { to: '/concerns', label: 'Concerns', icon: MessageSquareWarning },
  ];

  const renderNavLink = (item: { to: string; label: string; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }) => {
    const Icon = item.icon;
    const isActive =
      location.pathname === item.to ||
      (item.to !== '/dashboard' && location.pathname.startsWith(item.to));

    return (
      <NavLink
        key={item.to}
        to={item.to}
        className={`relative flex items-center gap-3.5 px-5 py-3.5 text-sm font-bold transition-colors duration-200 ${
          isActive
            ? 'text-white'
            : 'text-[#050505]/90 hover:text-[#050505] hover:bg-black/10 rounded-l-full mr-3'
        }`}
      >
        {isActive && (
          <motion.div
            layoutId="candidateActiveTabPill"
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="absolute inset-0 bg-[#050505] rounded-l-full pointer-events-none"
          >
            <span className="pointer-events-none absolute -top-5 right-0 w-5 h-5 rounded-br-[20px] shadow-[6px_6px_0_6px_#050505]" />
            <span className="pointer-events-none absolute -bottom-5 right-0 w-5 h-5 rounded-tr-[20px] shadow-[6px_-6px_0_6px_#050505]" />
          </motion.div>
        )}
        <Icon
          className={`relative z-10 w-5 h-5 shrink-0 transition-transform duration-200 ${isActive ? 'scale-105' : 'text-[#050505]'}`}
          style={isActive ? { stroke: 'url(#rezult-nav-gradient)', strokeWidth: 2.3 } : undefined}
        />
        <span className="relative z-10 truncate">{item.label}</span>
      </NavLink>
    );
  };

  return (
    <div className="h-screen w-screen bg-black p-2 sm:p-3 overflow-hidden">
      {/* Shared SVG gradient definition for active sidebar icons */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <linearGradient id="rezult-nav-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00FF87" />
            <stop offset="50%" stopColor="#00F2FE" />
            <stop offset="100%" stopColor="#0072FF" />
          </linearGradient>
        </defs>
      </svg>

      <div className="w-full h-full rounded-[32px] p-[2px] bg-gradient-to-r from-[#00FF87] via-[#00F2FE] to-[#0072FF] shadow-[0_0_40px_rgba(0,242,254,0.15)]">
        <div className="flex w-full h-full bg-[#050505] rounded-[30px] overflow-hidden text-white font-sans">
          {/* Sidebar: full cyan-blue gradient backdrop with black top-left & bottom-left cutouts */}
          <aside className="w-60 lg:w-64 flex flex-col shrink-0 z-20 bg-gradient-to-b from-[#00EBD5] via-[#00B4F5] to-[#0066FF] relative overflow-hidden">
            {/* Top Black Logo Header: curves up-right on the left (rounded-bl-[32px]) and scoops down on the right */}
            <div className="relative bg-[#050505] px-7 pt-6 pb-6 flex items-center shrink-0 rounded-bl-[32px]">
              <img src="/rezult_logo.png" alt="Rezult" className="w-7 h-7 object-contain" />
              <span className="text-xl font-bold font-orbitron tracking-[0.2em] uppercase text-white">ezult</span>
              {/* Top-right concave curve of the cyan panel */}
              <span className="pointer-events-none absolute -bottom-8 right-0 w-8 h-8 rounded-tr-[32px] shadow-[10px_-10px_0_10px_#050505]" />
            </div>

            {/* Middle Navigation Area */}
            <div className="flex-1 min-h-0 flex flex-col justify-between py-6 pl-4 pr-0">
              <nav className="flex flex-col gap-1.5">
                {mainNavItems.map(renderNavLink)}
              </nav>

              <div className="pt-4">
                {renderNavLink({ to: '/profile', label: 'Profile', icon: User })}
              </div>
            </div>

            {/* Bottom Black Logout Area: curves down-right on the left (rounded-tl-[32px]) and scoops up on the right */}
            <div className="relative bg-[#050505] px-6 py-5 shrink-0 rounded-tl-[32px]">
              {/* Bottom-right concave curve of the cyan panel */}
              <span className="pointer-events-none absolute -top-8 right-0 w-8 h-8 rounded-br-[32px] shadow-[10px_10px_0_10px_#050505]" />
              <button
                onClick={() => setIsLogoutModalOpen(true)}
                className="w-full flex items-center gap-3 px-4 py-2 rounded-2xl text-sm font-bold text-white/90 hover:text-[#00EBD5] hover:bg-white/5 transition-all"
              >
                <LogOut className="w-5 h-5" />
                Logout
              </button>
            </div>
          </aside>

          {/* Main Content */}
          <main className="flex-1 p-6 lg:p-8 overflow-hidden relative bg-[#050505]">
            <Outlet />
          </main>

          <LogoutModal
            isOpen={isLogoutModalOpen}
            onClose={() => setIsLogoutModalOpen(false)}
            onConfirm={handleLogout}
          />
        </div>
      </div>
    </div>
  );
}
