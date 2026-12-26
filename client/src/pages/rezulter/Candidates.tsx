import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Search, MoreVertical, ChevronLeft, ChevronRight,
  Check, MessageSquare, Mail, RotateCcw
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { candidateService } from '../../services/candidate.service';
import { assessmentService } from '../../services/assessment.service';
import { NotificationBell } from '../../components/common/NotificationBell';
import { useCachedQuery } from '../../utils/queryCache';

export function RezulterCandidates() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [sortOption, setSortOption] = useState<'createdAt_desc' | 'createdAt_asc' | 'name_asc' | 'name_desc'>('createdAt_desc');
  const [page, setPage] = useState(1);
  const [copiedInvite, setCopiedInvite] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<{ id: string; top: number; left: number; email: string } | null>(null);
  const limit = 10;

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const fetchCandidates = useCallback(async () => {
    const [sortField, sortOrder] = sortOption.split('_') as [string, 'asc' | 'desc'];
    const isActive = statusFilter === 'ALL' ? undefined : statusFilter === 'ACTIVE';
    const response = await candidateService.getRezulterCandidates({
      page,
      limit,
      search: debouncedSearch,
      isActive,
      sortField,
      sortOrder,
    });
    return {
      data: response?.data?.data || [],
      pagination: response?.data?.pagination || { totalPages: 1, totalItems: 0, currentPage: 1 },
    };
  }, [page, limit, debouncedSearch, statusFilter, sortOption]);

  const { data: result, loading: isLoading } = useCachedQuery<{
    data: any[];
    pagination: { totalPages: number; totalItems: number; currentPage: number };
  }>(
    `rezulter:candidates:${page}:${limit}:${debouncedSearch}:${statusFilter}:${sortOption}`,
    fetchCandidates
  );

  const candidates = result?.data || [];
  const pagination = result?.pagination || { totalPages: 1, totalItems: 0, currentPage: 1 };

  const handleCopyInviteCode = async () => {
    try {
      const res = await assessmentService.getAllAssessments({ page: 1, limit: 1, status: 'active' });
      const latest = res?.data?.data?.[0];
      if (!latest?.inviteToken) {
        navigate('/assessments/create');
        return;
      }
      await navigator.clipboard.writeText(latest.inviteToken);
      setCopiedInvite(latest.inviteToken);
      setTimeout(() => setCopiedInvite(null), 2200);
    } catch {
      navigate('/assessments');
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setSortOption('createdAt_desc');
    setPage(1);
  };

  const getStatusStyles = (status: string) => {
    switch (status) {
      case 'Active':
        return 'bg-[#E8F5E9] text-[#2E7D32]';
      case 'Pending':
        return 'bg-[#FFF8E1] text-[#F57F17]';
      case 'Inactive':
        return 'bg-[#F1F3F4] text-[#5F6368]';
      default:
        return 'bg-white/10 text-white';
    }
  };

  const getStatusDotColor = (status: string) => {
    switch (status) {
      case 'Active':
        return 'bg-[#2E7D32]';
      case 'Pending':
        return 'bg-[#F57F17]';
      case 'Inactive':
        return 'bg-[#5F6368]';
      default:
        return 'bg-white/50';
    }
  };

  return (
    <div
      className="flex flex-col gap-8 w-full max-w-[1400px] mx-auto h-full overflow-y-auto pr-2 custom-scrollbar pb-8"
      onClick={() => openMenu && setOpenMenu(null)}
    >
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-2">
        <div>
          <h1 className="text-[26px] font-bold text-white mb-1 tracking-wide">
            Candidates
          </h1>
          <p className="text-white/50 text-[14px] font-medium tracking-wide">
            View and manage candidates enrolled in your workspace.
          </p>
        </div>

        <div className="flex items-center gap-6">
          <NotificationBell />

          <button
            onClick={handleCopyInviteCode}
            className="bg-[#00EBD5] text-black px-6 py-2.5 rounded-[40px] font-bold text-[14px] flex items-center gap-2 hover:brightness-110 transition-all shadow-[0_0_15px_rgba(0,235,213,0.3)]"
          >
            {copiedInvite ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {copiedInvite ? `Copied: ${copiedInvite}` : 'Copy Active Exam Code'}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 flex flex-col min-h-[600px]">
        {/* Filters & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 mb-8">
          <div className="flex-1 relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-white/40" />
            </div>
            <input
              type="text"
              placeholder="Search Candidates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#1A2328] border border-white/5 text-white text-sm rounded-[14px] pl-10 pr-4 py-3 focus:outline-none focus:border-white/10 transition-colors placeholder:text-white/30 font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
                setPage(1);
              }}
              className="bg-[#1A2328] border border-white/5 text-white/80 text-sm rounded-[14px] px-4 py-3 font-medium focus:outline-none focus:border-[#00EBD5]/40"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>

            <select
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value as any);
                setPage(1);
              }}
              className="bg-[#1A2328] border border-white/5 text-white/80 text-sm rounded-[14px] px-4 py-3 font-medium focus:outline-none focus:border-[#00EBD5]/40"
            >
              <option value="createdAt_desc">Newest First</option>
              <option value="createdAt_asc">Oldest First</option>
              <option value="name_asc">Name (A-Z)</option>
              <option value="name_desc">Name (Z-A)</option>
            </select>

            {(searchQuery || statusFilter !== 'ALL' || sortOption !== 'createdAt_desc') && (
              <button
                onClick={resetFilters}
                title="Reset filters"
                className="bg-[#1A2328] hover:bg-white/10 border border-white/5 text-white/70 rounded-[14px] p-3 flex items-center justify-center transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="border-b border-white/5">
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Candidate Name</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Email Address</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Join Date</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase text-center">Completed Exams</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Status</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">Loading candidates...</td>
                </tr>
              ) : candidates.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-500">No candidates found.</td>
                </tr>
              ) : (
                candidates.map((candidate) => (
                  <tr key={candidate.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="py-5 px-4">
                      <div className="flex items-center gap-3.5">
                        {candidate.profileImage ? (
                          <img
                            src={candidate.profileImage}
                            alt={candidate.name}
                            className="w-10 h-10 rounded-full object-cover border border-[#00EBD5]/30 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#00EBD5]/20 to-[#0072FF]/20 border border-white/10 flex items-center justify-center text-xs font-bold text-[#00EBD5] shrink-0">
                            {(candidate.name || 'C').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="text-[14px] font-bold text-white group-hover:text-[#00EBD5] transition-colors truncate">
                            {candidate.name}
                          </span>
                          <span className="text-[12px] text-white/40 font-medium">
                            ID: {candidate.id.substring(0, 8)}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-5 px-4">
                      <span className="text-[14px] font-medium text-[#73A5C6] group-hover:text-[#8BBDE0] transition-colors">
                        {candidate.email}
                      </span>
                    </td>

                    <td className="py-5 px-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[14px] font-medium text-[#73A5C6] group-hover:text-[#8BBDE0] transition-colors">
                          {new Date(candidate.createdAt).toLocaleDateString()}
                        </span>
                        <span className="text-[12px] text-white/40 font-medium">
                          {new Date(candidate.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    </td>

                    <td className="py-5 px-4 text-center">
                      <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#E8F0FE] text-[#1A73E8] font-bold text-[13px]">
                        {candidate.completedAssessments ?? 0}
                      </div>
                    </td>

                    <td className="py-5 px-4">
                      <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[12px] font-bold ${getStatusStyles(candidate.isActive ? 'Active' : 'Inactive')}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${getStatusDotColor(candidate.isActive ? 'Active' : 'Inactive')}`}></span>
                        {candidate.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="py-5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (openMenu?.id === candidate.id) {
                            setOpenMenu(null);
                            return;
                          }
                          const rect = e.currentTarget.getBoundingClientRect();
                          const menuWidth = 192;
                          const spaceBelow = window.innerHeight - rect.bottom;
                          setOpenMenu({
                            id: candidate.id,
                            email: candidate.email,
                            top: spaceBelow < 110 ? rect.top - 96 : rect.bottom + 6,
                            left: Math.max(12, rect.right - menuWidth),
                          });
                        }}
                        className="text-white/40 hover:text-white transition-colors p-2 rounded-xl hover:bg-white/5"
                        title="Candidate actions"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-auto pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-white/5">
          <span className="text-[13px] text-white/40 font-medium">
            Showing {candidates.length > 0 ? (page - 1) * limit + 1 : 0} to {Math.min(page * limit, pagination.totalItems)} of {pagination.totalItems} results
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-white/5 text-white/40 hover:text-white hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#00EBD5] text-[#00EBD5] font-bold text-[13px]">
              {page}
            </span>
            <button
              onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-white/5 text-white/40 hover:text-white hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {openMenu && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ top: openMenu.top, left: openMenu.left }}
          className="fixed z-50 w-48 bg-[#1A2328] border border-white/10 rounded-xl shadow-2xl py-1.5 text-left"
        >
          <button
            onClick={() => {
              const targetId = openMenu.id;
              setOpenMenu(null);
              navigate(`/chat?peerId=${targetId}`);
            }}
            className="w-full px-4 py-2 text-xs font-semibold text-white/80 hover:bg-white/5 hover:text-[#00EBD5] flex items-center gap-2"
          >
            <MessageSquare className="w-3.5 h-3.5" /> Message Candidate
          </button>
          <button
            onClick={() => {
              navigator.clipboard.writeText(openMenu.email);
              setOpenMenu(null);
            }}
            className="w-full px-4 py-2 text-xs font-semibold text-white/80 hover:bg-white/5 hover:text-[#00EBD5] flex items-center gap-2"
          >
            <Mail className="w-3.5 h-3.5" /> Copy Email
          </button>
        </div>
      )}
    </div>
  );
}
