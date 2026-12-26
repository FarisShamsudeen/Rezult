import { useState, useMemo, useCallback } from 'react';
import { Search, RefreshCw, ArrowRight, Building2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { candidateService } from '../../services/candidate.service';
import { assessmentService } from '../../services/assessment.service';
import { useCachedQuery } from '../../utils/queryCache';

interface MyRezulterItem {
  id: string;
  name: string;
  email: string;
  profileImage?: string;
  status: string;
  upcomingExams: number;
  lastResult: string;
  joinedAt?: string;
}

export function Rezulters() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const fetchRezulters = useCallback(async () => {
    const res = await candidateService.getMyRezulters();
    return res.success && Array.isArray(res.data) ? res.data : [];
  }, []);

  const { data: rezulters = [], loading, refetch: loadRezulters } = useCachedQuery<MyRezulterItem[]>(
    'candidate:rezulters',
    fetchRezulters
  );

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    try {
      setJoinError(null);
      const res = await assessmentService.joinByToken(joinCode.trim());
      if (res.success && res.data?._id) {
        setJoinCode('');
        await loadRezulters();
        navigate(`/assessments/${res.data._id}/take`);
      }
    } catch (err: any) {
      setJoinError(err.response?.data?.error || 'Invalid or inactive invite code');
    }
  };

  const filtered = useMemo(
    () =>
      rezulters.filter((r) => {
        const matchesSearch =
          r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          r.email.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
        return matchesSearch && matchesStatus;
      }),
    [rezulters, searchQuery, statusFilter]
  );

  return (
    <div className="flex flex-col w-full max-w-6xl mx-auto h-full overflow-y-auto pr-1 sm:pr-2 custom-scrollbar pb-8">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-6 pt-2 lg:pt-4 mb-6 lg:mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mb-1 tracking-wide">
            My Rezulters
          </h1>
          <p className="text-white/50 text-xs sm:text-sm font-medium">Organizations and examiners whose assessments you have joined.</p>
        </div>

        <form onSubmit={handleJoinByCode} className="flex flex-col items-stretch sm:items-end gap-1 w-full lg:w-auto">
          <div className="flex items-center gap-2 bg-[#0A0D14] border border-white/5 rounded-[40px] pl-5 pr-2 py-1.5 w-full lg:w-auto">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Enter assessment invite code"
              className="bg-transparent text-sm text-white outline-none flex-1 min-w-0 sm:w-52 placeholder:text-white/30 font-medium"
            />
            <button type="submit" className="text-white text-sm font-medium hover:text-[#00F2FE] transition-colors px-4 py-2 rounded-full hover:bg-white/5">
              Join
            </button>
          </div>
          {joinError && <span className="text-xs text-red-400 pr-4">{joinError}</span>}
        </form>
      </header>

      {/* Search and Filters */}
      <div className="bg-[#0A0D14] border border-white/5 rounded-[32px] p-4 flex flex-col md:flex-row items-center gap-4 mb-8">
        <div className="flex-1 w-full relative">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your rezulters by name or email"
            className="w-full bg-[#13111C] border border-white/5 text-white placeholder:text-white/40 text-[15px] font-medium rounded-full py-4 pl-14 pr-6 outline-none focus:border-[#00F2FE]/50 transition-colors"
          />
        </div>

        <div className="flex items-center gap-4 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'SUSPENDED')}
            className="bg-[#13111C] border border-white/5 text-white text-sm font-medium rounded-full px-6 py-4 outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>

          <button
            onClick={loadRezulters}
            className="bg-[#13111C] border border-white/5 hover:bg-white/5 transition-colors text-white rounded-full p-4 flex items-center justify-center shrink-0"
            title="Refresh"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Rezulters Grid */}
      {loading ? (
        <div className="text-center text-white/50 py-16">Loading your rezulters...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#0A0D14] border border-white/5 rounded-[32px] p-12 text-center text-white/50">
          You haven't joined any Rezulter yet. Enter an assessment invite code above to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((inst) => (
            <div
              key={inst.id}
              className="bg-[#0A0D14] border border-white/5 rounded-[32px] p-6 flex flex-col justify-between hover:border-white/10 transition-colors"
            >
              <div>
                <div className="flex justify-between items-start mb-6">
                  {inst.profileImage ? (
                    <img
                      src={inst.profileImage}
                      alt={inst.name}
                      className="w-12 h-12 rounded-2xl object-cover border border-[#00EBD5]/30 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-[#13111C] border border-white/5 flex items-center justify-center shrink-0">
                      <Building2 className="w-6 h-6 text-[#00EBD5]" />
                    </div>
                  )}
                  <div className={`px-4 py-1.5 rounded-full border text-[10px] font-bold tracking-widest uppercase ${
                    inst.status === 'ACTIVE'
                      ? 'border-[#00EBD5]/30 text-[#00EBD5] bg-[#00EBD5]/10'
                      : 'border-red-500/30 text-red-400 bg-red-500/10'
                  }`}>
                    {inst.status}
                  </div>
                </div>

                <h2 className="text-[22px] font-bold text-white mb-1 tracking-wide">
                  {inst.name}
                </h2>
                <p className="text-white/40 text-xs font-medium mb-8 truncate">
                  {inst.email}
                </p>

                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-[#13111C] border border-white/5 rounded-2xl p-4 flex flex-col gap-2">
                    <span className="text-white/30 text-[11px] font-bold uppercase tracking-wider">
                      Available<br />Exams
                    </span>
                    <span className="text-[#00EBD5] text-[22px] font-bold">
                      {inst.upcomingExams} Exams
                    </span>
                  </div>
                  <div className="bg-[#13111C] border border-white/5 rounded-2xl p-4 flex flex-col gap-2">
                    <span className="text-white/30 text-[11px] font-bold uppercase tracking-wider">
                      Last Result
                    </span>
                    <span className="text-white text-[16px] font-bold mt-auto">
                      {inst.lastResult}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <button
                  onClick={() => navigate(`/assessments?rezulter=${encodeURIComponent(inst.name)}`)}
                  className="flex items-center gap-2 text-white/70 hover:text-white text-sm font-bold transition-colors group w-fit"
                >
                  View assessments
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
                <button
                  onClick={() => navigate(`/chat?peerId=${inst.id}`)}
                  className="text-[#00EBD5] hover:underline text-xs font-bold"
                >
                  Chat
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
