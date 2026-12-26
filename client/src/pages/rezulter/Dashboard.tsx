import { useState, useMemo, useCallback, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, FileText,
  ClipboardList, Users, Zap, PlusCircle,
  ChevronRight, Link as LinkIcon, Copy, Check, Plus, HelpCircle, ExternalLink, MessageSquare, Menu, X
} from 'lucide-react';
import { NotificationBell } from '../../components/common/NotificationBell';
import { assessmentService } from '../../services/assessment.service';
import { useCachedQuery } from '../../utils/queryCache';

interface RezulterDashboardData {
  totalAssessments: number;
  activeCandidates: number;
  totalSubmissions: number;
  activeExaminations: Array<{
    _id: string;
    title: string;
    status: string;
    durationInMinutes: number;
    inviteToken: string;
    attendeesCount: number;
  }>;
  upcomingAssessments: Array<{
    _id: string;
    title: string;
    scheduledStartTime: string;
    durationInMinutes: number;
    inviteToken: string;
  }>;
  recentPerformance: Array<{
    label: string;
    avgScore: number;
    submissions: number;
  }>;
}

const EMPTY_DASHBOARD: RezulterDashboardData = {
  totalAssessments: 0,
  activeCandidates: 0,
  totalSubmissions: 0,
  activeExaminations: [],
  upcomingAssessments: [],
  recentPerformance: [],
};

export function RezulterDashboard() {
  const navigate = useNavigate();
  const [copiedCode, setCopiedCode] = useState(false);

  const fetchDashboard = useCallback(async () => {
    const res = await assessmentService.getRezulterDashboard();
    return res.success && res.data ? (res.data as RezulterDashboardData) : EMPTY_DASHBOARD;
  }, []);

  const { data: dashboard = EMPTY_DASHBOARD, loading } = useCachedQuery<RezulterDashboardData>(
    'rezulter:dashboard',
    fetchDashboard
  );

  const handleCopyLatestCode = () => {
    const latest = dashboard.activeExaminations[0];
    if (!latest?.inviteToken) {
      navigate('/assessments/create');
      return;
    }
    const shareUrl = `${window.location.origin}/join/${latest.inviteToken}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const maxScore = useMemo(
    () => Math.max(1, ...dashboard.recentPerformance.map((p) => p.avgScore)),
    [dashboard.recentPerformance]
  );

  return (
    <div className="flex flex-col gap-6 lg:gap-8 w-full max-w-[1400px] mx-auto h-full overflow-y-auto pr-1 sm:pr-4 lg:pr-6 custom-scrollbar pb-8">

      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 pt-2">
        <div>
          <h1 className="text-[22px] sm:text-[26px] font-bold text-white mb-1 tracking-wide">
            Dashboard
          </h1>
          <p className="text-white/50 text-[13px] sm:text-[14px] font-medium tracking-wide">Welcome back, here's what's happening today.</p>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-4 sm:gap-6">
          <NotificationBell />

          <button onClick={() => navigate('/assessments/create')} className="bg-[#00EBD5] text-black px-4 sm:px-6 py-2.5 rounded-[40px] font-bold text-[13px] sm:text-[14px] flex items-center gap-2 hover:brightness-110 transition-all shadow-[0_0_15px_rgba(0,235,213,0.3)]">
            <Plus className="w-4 h-4" />
            Create New Assessment
          </button>
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_350px] gap-6">

        {/* Left Column */}
        <div className="flex flex-col gap-6">

          {/* Stats Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Card 1 */}
            <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 relative overflow-hidden">
              <div className="absolute top-6 right-6 text-white/5 pointer-events-none">
                <ClipboardList className="w-16 h-16" strokeWidth={1} />
              </div>
              <h3 className="text-white/50 text-sm font-medium mb-4">Total Assessments</h3>
              <div className="flex items-end gap-4">
                <span className="text-[42px] text-white font-bold leading-none">
                  {loading ? '...' : dashboard.totalAssessments}
                </span>
                <span className="text-xs text-[#00EBD5] font-bold mb-1">
                  {dashboard.activeExaminations.length} active
                </span>
              </div>
              <div className="mt-6 w-full h-1 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#00EBD5] to-[#0072FF] w-[70%] rounded-full shadow-[0_0_10px_rgba(0,235,213,0.5)]" />
              </div>
            </div>

            {/* Card 2 */}
            <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 relative overflow-hidden">
              <div className="absolute top-6 right-6 text-white/5 pointer-events-none">
                <Users className="w-16 h-16" strokeWidth={1} />
              </div>
              <h3 className="text-white/50 text-sm font-medium mb-4">Workspace Candidates</h3>
              <div className="flex items-end gap-4">
                <span className="text-[42px] text-white font-bold leading-none">
                  {loading ? '...' : dashboard.activeCandidates}
                </span>
                <span className="text-xs text-white/50 font-semibold mb-1">
                  {dashboard.totalSubmissions} submissions
                </span>
              </div>
              <div className="mt-6 w-full h-1 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#0072FF] to-[#00EBD5] w-[55%] rounded-full shadow-[0_0_10px_rgba(0,114,255,0.5)]" />
              </div>
            </div>
          </div>

          {/* Recent Performance Chart */}
          <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-[17px] font-bold text-white mb-1 tracking-wide">Recent Performance</h2>
                <p className="text-white/40 text-[13px] font-medium tracking-wide">Average candidate scores across your recent assessments</p>
              </div>
            </div>

            <div className="h-[200px] sm:h-[240px] w-full border border-white/5 rounded-[20px] relative flex items-end justify-around px-3 sm:px-6 pt-6 pb-8 overflow-hidden">
              <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.3) 1px, transparent 0)', backgroundSize: '32px 32px', backgroundPosition: 'center bottom' }}></div>

              {dashboard.recentPerformance.length === 0 ? (
                <div className="m-auto text-white/40 text-sm font-medium">
                  No assessment submissions yet.
                </div>
              ) : (
                dashboard.recentPerformance.map((item, i) => {
                  const pct = Math.max(8, Math.round((item.avgScore / maxScore) * 100));
                  return (
                    <div key={i} className="flex flex-col items-center justify-end h-full w-[11%] z-10 group">
                      <span className="text-[11px] font-bold text-[#00EBD5] mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {item.avgScore} pts
                      </span>
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-[#0072FF]/20 via-[#00EBD5]/40 to-[#00EBD5]/80 hover:brightness-125 transition-all cursor-pointer shadow-[0_0_15px_rgba(0,235,213,0.1)]"
                        style={{ height: `${pct}%` }}
                        title={`${item.label}: ${item.avgScore} avg pts (${item.submissions} submissions)`}
                      />
                      <span className="text-[10px] text-white/40 mt-2 truncate max-w-full">{item.label}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Examinations Table */}
          <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-[17px] font-bold text-white tracking-wide">Active Examinations</h2>
              <button onClick={() => navigate('/assessments')} className="text-[#00EBD5] text-[13px] font-bold hover:underline underline-offset-4 tracking-wide">
                View All
              </button>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[600px]">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="pb-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Assessment Name</th>
                    <th className="pb-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Status</th>
                    <th className="pb-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Submissions</th>
                    <th className="pb-4 text-[11px] font-bold text-white/40 tracking-widest uppercase text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {dashboard.activeExaminations.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-white/40 text-sm">
                        No active examinations right now.
                      </td>
                    </tr>
                  ) : (
                    dashboard.activeExaminations.map((exam) => (
                      <tr key={exam._id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="py-5">
                          <div className="text-[14px] font-bold text-white/90 group-hover:text-white transition-colors">{exam.title}</div>
                          <div className="text-[11px] text-white/40">Code: {exam.inviteToken} • {exam.durationInMinutes}m</div>
                        </td>
                        <td className="py-5">
                          <span className="inline-flex items-center px-4 py-1.5 rounded-full text-[11px] font-bold border tracking-wide uppercase bg-[#00FF87]/10 text-[#00FF87] border-[#00FF87]/20">
                            {exam.status}
                          </span>
                        </td>
                        <td className="py-5">
                          <div className="text-[14px] font-medium text-white/60">{exam.attendeesCount} candidates</div>
                        </td>
                        <td className="py-5 text-center">
                          <button
                            onClick={() => navigate(`/assessments/${exam._id}`)}
                            className="text-white/40 hover:text-[#00EBD5] transition-colors"
                            title="View details"
                          >
                            <ExternalLink className="w-4 h-4 inline-block" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-6">

          {/* Quick Actions */}
          <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 w-[200px] h-[200px] bg-[#00EBD5]/10 blur-[60px] rounded-full pointer-events-none z-0"></div>

            <div className="flex flex-col gap-6 relative z-10">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#00EBD5]/10 flex items-center justify-center shrink-0 border border-[#00EBD5]/20">
                  <Zap className="w-5 h-5 text-[#00EBD5]" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-white mb-0.5 tracking-wide">Quick Actions</h2>
                  <p className="text-[12px] text-white/50 font-medium tracking-wide">Manage exams efficiently</p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <button onClick={() => navigate('/assessments/create')} className="w-full bg-[#00EBD5] hover:bg-[#00EBD5]/90 transition-colors text-black rounded-2xl py-3.5 px-5 flex items-center justify-between font-bold text-[14px]">
                  <div className="flex items-center gap-3">
                    <PlusCircle className="w-5 h-5" />
                    Create Assessment
                  </div>
                  <ChevronRight className="w-5 h-5" />
                </button>

                <button
                  onClick={handleCopyLatestCode}
                  className="w-full bg-transparent hover:bg-white/5 border border-white/10 transition-colors text-white rounded-2xl py-3.5 px-5 flex items-center justify-between font-bold text-[14px] group"
                >
                  <div className="flex items-center gap-3 text-white/70 group-hover:text-white transition-colors">
                    <LinkIcon className="w-5 h-5" />
                    {copiedCode ? 'Share Link Copied!' : 'Copy Latest Share Link'}
                  </div>
                  {copiedCode ? <Check className="w-4 h-4 text-[#00EBD5]" /> : <Copy className="w-4 h-4 text-white/40 group-hover:text-white transition-colors" />}
                </button>
              </div>
            </div>
          </div>

          {/* Upcoming */}
          <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 flex-1">
            <h2 className="text-[17px] font-bold text-white mb-6 tracking-wide">Upcoming</h2>

            <div className="flex flex-col gap-5">
              {dashboard.upcomingAssessments.length === 0 ? (
                <p className="text-white/40 text-sm">No upcoming scheduled assessments.</p>
              ) : (
                dashboard.upcomingAssessments.map((item, idx) => {
                  const dateObj = new Date(item.scheduledStartTime);
                  const month = dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase();
                  const day = dateObj.getDate();
                  const time = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  return (
                    <div
                      key={item._id}
                      onClick={() => navigate(`/assessments/${item._id}`)}
                      className="flex gap-4 items-center group cursor-pointer"
                    >
                      <div className={`w-[56px] h-[56px] rounded-[16px] flex flex-col items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[#00EBD5] text-black shadow-[0_0_20px_rgba(0,235,213,0.2)]'
                          : 'bg-white/5 text-white/80 border border-white/10'
                      }`}>
                        <span className="text-[10px] font-bold leading-none mb-1 tracking-wider opacity-75">{month}</span>
                        <span className="text-[20px] font-extrabold leading-none">{day}</span>
                      </div>
                      <div className="flex flex-col justify-center">
                        <h4 className="text-[15px] font-bold text-white group-hover:text-[#00EBD5] transition-colors tracking-wide">
                          {item.title}
                        </h4>
                        <p className="text-[13px] text-white/40 font-medium tracking-wide mt-0.5">
                          {time} • {item.durationInMinutes}m
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export function RezulterLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const activePath = location.pathname;
  const isPathActive = (path: string) =>
    activePath === path || (path !== '/dashboard' && activePath.startsWith(`${path}/`));

  // Close the mobile drawer whenever the route changes
  useEffect(() => {
    setMobileNavOpen(false);
  }, [activePath]);

  // Close the drawer on Escape key
  useEffect(() => {
    if (!mobileNavOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileNavOpen]);

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Assessments', path: '/assessments', icon: FileText },
    { name: 'Candidates', path: '/candidates', icon: Users },
    { name: 'Messages', path: '/chat', icon: MessageSquare },
  ];

  return (
    <div className="h-[100dvh] w-full bg-[#0A0D14] overflow-hidden flex flex-col lg:flex-row">
        {/* Mobile / Tablet Top Bar */}
        <div className="lg:hidden flex items-center justify-between px-4 sm:px-6 h-16 bg-[#1C242A] border-b border-white/5 shrink-0 z-30">
          <div className="flex items-center gap-1.5">
            <img src="/rezult_logo.png" alt="Logo" className="w-7 h-7 object-contain" />
            <span className="text-white font-orbitron text-xl font-bold tracking-[0.2em] uppercase">ezult</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white/80 hover:text-[#00EBD5] hover:bg-white/5 transition-colors"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>

        {/* Mobile Drawer Backdrop */}
        <div
          onClick={() => setMobileNavOpen(false)}
          className={`lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
            mobileNavOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* Sidebar - Dark theme for Rezulter */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-[280px] max-w-[85vw] h-full flex flex-col bg-[#1C242A] border-r border-white/5 shrink-0 overflow-y-auto custom-scrollbar transition-transform duration-300 ease-out lg:static lg:z-20 lg:translate-x-0 ${
            mobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
          }`}
        >

          {/* Logo Area */}
          <div className="h-[80px] lg:h-[100px] flex items-center justify-between px-8 w-full mt-2 lg:mt-4 shrink-0">
            <div className="flex items-center gap-2">
              <img src="/rezult_logo.png" alt="Logo" className="w-8 h-8 object-contain" />
              <span className="text-white font-orbitron text-[26px] font-bold tracking-[0.2em] uppercase">ezult</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden w-9 h-9 -mr-3 rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex flex-col gap-2 mt-4 flex-1">
            {navItems.map((item) => (
              <NavLink
                key={item.name}
                to={item.path}
                className={() => {
                  const active = isPathActive(item.path);
                  return `flex items-center gap-4 py-3.5 px-8 transition-all duration-300 font-bold text-[15px] ${active
                    ? 'bg-[#00EBD5]/10 border-l-[3px] border-[#00EBD5] text-[#00EBD5]'
                    : 'text-white/50 hover:text-white border-l-[3px] border-transparent hover:bg-white/[0.02]'
                    }`;
                }}
              >
                {() => {
                  const active = isPathActive(item.path);
                  return (
                    <>
                      <item.icon className={`w-[22px] h-[22px] ${active ? 'text-[#00EBD5]' : 'text-white/40'}`} />
                      <span className="tracking-wide">{item.name}</span>
                    </>
                  );
                }}
              </NavLink>
            ))}
          </nav>

          {/* Bottom Area */}
          <div className="flex flex-col mt-auto pt-6 pb-8 px-6 gap-6">
            <NavLink
              to="/support"
              className={() => {
                const active = activePath === '/support';
                return `flex items-center gap-3 transition-colors font-bold text-[14px] px-4 py-3 rounded-2xl ${active ? 'bg-[#00EBD5]/10 text-[#00EBD5]' : 'text-white/50 hover:text-white hover:bg-white/[0.02]'
                  }`;
              }}
            >
              {() => {
                const active = activePath === '/support';
                return (
                  <>
                    <HelpCircle className={`w-5 h-5 ${active ? 'text-[#00EBD5]' : 'text-white/40'}`} />
                    Help & Support
                  </>
                );
              }}
            </NavLink>

            {/* Profile Tab Button */}
            <NavLink
              to="/profile"
              className={() => {
                const active = activePath === '/profile';
                return `bg-[#12181C] border rounded-2xl p-4 flex items-center justify-between group transition-all ${
                  active
                    ? 'border-[#00EBD5]/50 bg-[#00EBD5]/10'
                    : 'border-white/5 hover:border-white/10'
                }`;
              }}
            >
              {() => {
                const active = activePath === '/profile';
                return (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      {user?.profileImage ? (
                        <img
                          src={user.profileImage}
                          alt={user.name || 'Profile'}
                          className="w-10 h-10 rounded-full object-cover border border-[#00EBD5]/40 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#00EBD5] to-[#0072FF] flex items-center justify-center text-black font-bold text-lg shrink-0">
                          {user?.name?.charAt(0).toUpperCase() || 'R'}
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="text-white font-bold text-[14px] leading-tight truncate">{user?.name || 'Profile'}</span>
                        <span className={`text-[12px] font-medium ${active ? 'text-[#00EBD5]' : 'text-white/40'}`}>
                          Profile &amp; Settings
                        </span>
                      </div>
                    </div>
                    <ChevronRight className={`w-5 h-5 shrink-0 transition-colors ${active ? 'text-[#00EBD5]' : 'text-white/30 group-hover:text-[#00EBD5]'}`} />
                  </>
                );
              }}
            </NavLink>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-h-0 min-w-0 overflow-hidden bg-[#0A0D14] relative z-10 lg:z-30 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
  );
}
