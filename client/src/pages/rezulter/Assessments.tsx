import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Search, Sigma, ChevronLeft, ChevronRight, Check, RotateCcw, Link2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { assessmentService } from '../../services/assessment.service';
import { NotificationBell } from '../../components/common/NotificationBell';
import { useCachedQuery } from '../../utils/queryCache';

export function RezulterAssessments() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortOption, setSortOption] = useState<'createdAt_desc' | 'createdAt_asc' | 'scheduledStartTime_desc' | 'title_asc'>('createdAt_desc');
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const limit = 10;

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const fetchAssessments = useCallback(async () => {
    const [sortField, sortOrder] = sortOption.split('_') as [string, 'asc' | 'desc'];
    const response = await assessmentService.getAllAssessments({
      page,
      limit,
      search: debouncedSearch,
      status: statusFilter === 'ALL' ? undefined : statusFilter,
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
    `rezulter:assessments:${page}:${limit}:${debouncedSearch}:${statusFilter}:${sortOption}`,
    fetchAssessments
  );

  const assessments = result?.data || [];
  const pagination = result?.pagination || { totalPages: 1, totalItems: 0, currentPage: 1 };

  const handleCopyCode = (id: string, inviteToken: string) => {
    navigator.clipboard.writeText(inviteToken);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleCopyLink = (id: string, inviteToken: string) => {
    const shareUrl = `${window.location.origin}/join/${inviteToken}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLinkId(id);
    setTimeout(() => setCopiedLinkId((prev) => (prev === id ? null : prev)), 2200);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setStatusFilter('ALL');
    setSortOption('createdAt_desc');
    setPage(1);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-[#E8F5E9] text-[#2E7D32]';
      case 'scheduled':
        return 'bg-[#FFF8E1] text-[#F57F17]';
      case 'completed':
        return 'bg-blue-500/15 text-blue-300';
      default:
        return 'bg-white/10 text-white/70';
    }
  };

  return (
    <div className="flex flex-col gap-8 w-full max-w-[1400px] mx-auto h-full overflow-y-auto pr-2 custom-scrollbar pb-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-2">
        <div>
          <h1 className="text-[26px] font-bold text-white mb-1 tracking-wide">
            Assessments
          </h1>
          <p className="text-white/50 text-[14px] font-medium tracking-wide">
            Manage and organize your institution&apos;s examinations.
          </p>
        </div>

        <div className="flex items-center gap-6">
          <NotificationBell />

          <button
            onClick={() => navigate('/assessments/create')}
            className="bg-[#00EBD5] text-black px-6 py-2.5 rounded-[40px] font-bold text-[14px] flex items-center gap-2 hover:brightness-110 transition-all shadow-[0_0_15px_rgba(0,235,213,0.3)]"
          >
            <Plus className="w-4 h-4" />
            Create New Assessment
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
              placeholder="Search assessments by title or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#1A2328] border border-white/5 text-white text-sm rounded-[14px] pl-10 pr-4 py-3 focus:outline-none focus:border-white/10 transition-colors placeholder:text-white/30 font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="bg-[#1A2328] border border-white/5 text-white/80 text-sm rounded-[14px] px-4 py-3 font-medium focus:outline-none focus:border-[#00EBD5]/40"
            >
              <option value="ALL">All Statuses</option>
              <option value="active">Active</option>
              <option value="scheduled">Scheduled</option>
              <option value="draft">Draft</option>
              <option value="completed">Completed</option>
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
              <option value="scheduledStartTime_desc">Scheduled Date</option>
              <option value="title_asc">Title (A-Z)</option>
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
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead>
              <tr className="border-b border-white/5">
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Assessment Name</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Status</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Scheduled Date</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">No. of Attendees</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">Loading assessments...</td>
                </tr>
              ) : assessments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-500">No assessments found.</td>
                </tr>
              ) : (
                assessments.map((assessment) => (
                  <tr key={assessment._id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="py-5 px-4">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-[#E8F0FE] flex items-center justify-center shrink-0">
                          <Sigma className="w-5 h-5 text-[#1A73E8]" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[14px] font-bold text-white group-hover:text-[#00EBD5] transition-colors">
                            {assessment.title}
                          </span>
                          <span className="text-[12px] text-white/40 font-medium">
                            Code: {assessment.inviteToken} • {assessment.durationInMinutes} mins
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-5 px-4">
                      <span className={`inline-flex items-center px-4 py-1.5 rounded-full text-[12px] font-bold uppercase ${getStatusBadge(assessment.status)}`}>
                        {assessment.status}
                      </span>
                    </td>

                    <td className="py-5 px-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[14px] font-medium text-white/80">
                          {assessment.scheduledStartTime ? new Date(assessment.scheduledStartTime).toLocaleDateString() : 'TBD'}
                        </span>
                        <span className="text-[12px] text-white/40 font-medium">
                          {assessment.scheduledStartTime ? new Date(assessment.scheduledStartTime).toLocaleTimeString() : 'TBD'}
                        </span>
                      </div>
                    </td>

                    <td className="py-5 px-4">
                      <span className="text-[14px] font-medium text-white/80">
                        {assessment.attendeesCount ?? 0}
                      </span>
                    </td>

                    <td className="py-5 px-4">
                      <div className="flex items-center justify-end gap-2 opacity-100 lg:opacity-70 lg:group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => navigate(`/assessments/${assessment._id}`)}
                          className="bg-white/5 hover:bg-white/10 text-white text-[13px] font-bold px-4 py-2 rounded-xl transition-colors"
                        >
                          View
                        </button>

                        <button
                          onClick={() => handleCopyLink(assessment._id, assessment.inviteToken)}
                          className="bg-[#00EBD5]/10 hover:bg-[#00EBD5]/20 text-[#00EBD5] border border-[#00EBD5]/25 text-[13px] font-bold px-3.5 py-2 rounded-xl transition-colors flex items-center gap-1.5"
                          title="Copy shareable invite link"
                        >
                          {copiedLinkId === assessment._id ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Link Copied</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3.5 h-3.5" />
                              <span>Share Link</span>
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => handleCopyCode(assessment._id, assessment.inviteToken)}
                          className="bg-white/5 hover:bg-white/10 text-white text-[13px] font-bold px-4 py-2 rounded-xl transition-colors flex items-center gap-1.5"
                        >
                          {copiedId === assessment._id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#00EBD5]" />
                              <span className="text-[#00EBD5]">Copied</span>
                            </>
                          ) : (
                            'Copy Code'
                          )}
                        </button>
                      </div>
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
            Showing {assessments.length > 0 ? (page - 1) * limit + 1 : 0} to {Math.min(page * limit, pagination.totalItems)} of {pagination.totalItems} results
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
    </div>
  );
}
