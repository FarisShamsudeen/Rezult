import { useState, useEffect, useCallback } from 'react';
import { Search, Download, Copy, Check, Trash2, FileText } from 'lucide-react';
import { superAdminService, type SuperAdminAssessmentItem } from '../../services/superAdmin.service';
import { NotificationBell } from '../../components/common/NotificationBell';
import { ConfirmModal } from '../../components/modals/ConfirmModal';

export function SuperAdminAssessments() {
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [assessments, setAssessments] = useState<SuperAdminAssessmentItem[]>([]);
  const [pagination, setPagination] = useState({ totalItems: 0, totalPages: 1, currentPage: 1, pageSize: 10 });
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [assessmentToDelete, setAssessmentToDelete] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tabs = [
    { key: 'ALL', label: 'ALL EXAMS' },
    { key: 'active', label: 'ACTIVE' },
    { key: 'scheduled', label: 'SCHEDULED' },
    { key: 'draft', label: 'DRAFT' },
    { key: 'completed', label: 'COMPLETED' },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchAssessments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await superAdminService.getAllAssessments({
        page,
        limit: 10,
        search: debouncedSearch,
        status: activeTab === 'ALL' ? undefined : activeTab,
      });
      if (res.success && res.data) {
        setAssessments(res.data.data || []);
        setPagination(res.data.pagination || { totalItems: 0, totalPages: 1, currentPage: 1, pageSize: 10 });
      }
    } catch (error) {
      console.error('Failed to load super admin assessments:', error);
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, activeTab]);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  const handleCopyCode = (id: string, token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDelete = (id: string, title: string) => {
    setAssessmentToDelete({ id, title });
  };

  const confirmDelete = async () => {
    if (!assessmentToDelete) return;
    try {
      setDeleting(true);
      await superAdminService.deleteAssessment(assessmentToDelete.id);
      setAssessmentToDelete(null);
      await fetchAssessments();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete assessment');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadCSV = () => {
    if (assessments.length === 0) return;
    const headers = ['Title', 'Invite Code', 'Rezulter', 'Status', 'Duration (min)', 'Participants', 'Created At'];
    const rows = assessments.map((a) => [
      `"${a.title.replace(/"/g, '""')}"`,
      a.inviteToken,
      `"${a.rezulterName.replace(/"/g, '""')}"`,
      a.status.toUpperCase(),
      a.durationInMinutes,
      a.candidatesCount,
      new Date(a.createdAt).toISOString(),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rezult-assessments-page-${page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col w-full h-full p-4 sm:p-6 lg:p-8 overflow-y-auto">
      {/* Top Header */}
      <header className="flex items-center justify-between mb-6 lg:mb-10">
        <h1 className="text-[22px] font-bold text-white tracking-wide">
          Assessments
        </h1>
        <NotificationBell />
      </header>

      {/* Main Title Section */}
      <div className="flex flex-col md:flex-row md:items-start justify-between mb-8 gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">Assessment Management</h2>
          <p className="text-gray-400 text-[15px] max-w-2xl leading-relaxed">
            Monitor and manage all technical evaluations across every Rezulter workspace.
          </p>
        </div>
        <button
          onClick={handleDownloadCSV}
          disabled={assessments.length === 0}
          className="bg-[#00F2FE]/10 hover:bg-[#00F2FE]/20 disabled:opacity-40 text-[#00F2FE] border border-[#00F2FE]/30 px-5 py-2.5 rounded-lg font-medium text-[14px] flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(0,242,254,0.15)] whitespace-nowrap mt-2 md:mt-0"
        >
          <Download className="w-4 h-4" />
          Download Report
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between p-6 border-b border-white/5 gap-6 bg-gradient-to-r from-transparent via-white/[0.02] to-transparent">
        <div className="relative w-full sm:w-[320px] group">
          <div className="relative flex items-center bg-[#161D27] border border-white/5 rounded-xl px-4 py-2.5 transition-all">
            <Search className="w-4 h-4 text-gray-500 group-focus-within:text-[#1C64F2] transition-colors" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or invite code..."
              className="w-full bg-transparent border-none pl-3 text-sm text-white placeholder:text-gray-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center p-1 bg-[#161D27] border border-white/5 rounded-xl w-full sm:w-auto overflow-x-auto hide-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key);
                setPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-[12px] font-bold tracking-wide transition-all whitespace-nowrap ${
                activeTab === tab.key
                  ? 'bg-gradient-to-r from-[#1C64F2] to-[#0055D4] text-white shadow-[0_0_15px_rgba(28,100,242,0.4)]'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Table Container */}
      <div className="bg-[#161D27] border border-white/5 rounded-2xl flex flex-col shadow-2xl overflow-hidden flex-1">
        <div className="w-full overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-[#1C2331]/30">
                <th className="py-5 px-6 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Assessment</th>
                <th className="py-5 px-6 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="py-5 px-6 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Submissions</th>
                <th className="py-5 px-6 text-[11px] font-bold text-gray-500 uppercase tracking-wider">Rezulter & Date</th>
                <th className="py-5 px-6 text-[11px] font-bold text-gray-500 uppercase tracking-wider text-right pr-10">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400 text-sm">
                    Loading assessments...
                  </td>
                </tr>
              ) : assessments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-500 text-sm">
                    No assessments found.
                  </td>
                </tr>
              ) : (
                assessments.map((assessment) => (
                  <tr key={assessment.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="py-5 px-6">
                      <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 mt-1 bg-blue-500/10">
                          <FileText className="w-5 h-5 text-blue-400" />
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-[15px] font-semibold text-gray-200 group-hover:text-white transition-colors leading-tight">
                            {assessment.title}
                          </span>
                          <span className="text-[12px] font-medium text-gray-500">
                            Code: {assessment.inviteToken} • {assessment.durationInMinutes} mins • Pass {assessment.passingThreshold}%
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-5 px-6">
                      <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase ${
                        assessment.status === 'active'
                          ? 'text-[#00FF87] bg-[#00FF87]/10'
                          : assessment.status === 'scheduled'
                            ? 'text-amber-400 bg-amber-500/10'
                            : 'text-gray-400 bg-gray-500/10'
                      }`}>
                        {assessment.status}
                      </span>
                    </td>
                    <td className="py-5 px-6">
                      <div className="flex flex-col">
                        <span className="text-[15px] font-bold text-gray-200">{assessment.candidatesCount}</span>
                        <span className="text-[10px] font-bold text-gray-500 tracking-wider">PARTICIPANTS</span>
                      </div>
                    </td>
                    <td className="py-5 px-6">
                      <div className="flex flex-col gap-1">
                        <span className="text-[14px] font-medium text-gray-300">
                          {new Date(assessment.createdAt).toLocaleDateString()}
                        </span>
                        <span className="text-[10px] font-bold text-gray-500 tracking-wider uppercase">
                          BY {assessment.rezulterName}
                        </span>
                      </div>
                    </td>
                    <td className="py-5 px-6 text-right pr-10">
                      <div className="flex items-center justify-end gap-3">
                        <button
                          onClick={() => handleCopyCode(assessment.id, assessment.inviteToken)}
                          title="Copy invite code"
                          className="text-gray-500 hover:text-gray-300 transition-colors p-1.5 rounded-lg hover:bg-white/5"
                        >
                          {copiedId === assessment.id ? <Check className="w-4 h-4 text-[#00FF87]" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleDelete(assessment.id, assessment.title)}
                          title="Delete assessment"
                          className="text-[#FF3B30]/70 hover:text-[#FF3B30] transition-colors p-1.5 rounded-lg hover:bg-[#FF3B30]/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer / Pagination */}
        <div className="p-4 px-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#1C2331]/30">
          <span className="text-gray-500 text-xs font-semibold tracking-wide">
            Page {pagination.currentPage} of {pagination.totalPages} ({pagination.totalItems} total assessments)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="w-7 h-7 flex items-center justify-center rounded bg-white/5 text-gray-400 hover:text-white disabled:opacity-30 transition-colors text-xs font-bold"
            >
              &lt;
            </button>
            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className="w-7 h-7 flex items-center justify-center rounded bg-[#00F2FE] text-[#0A0D10] disabled:opacity-30 font-bold text-xs"
            >
              &gt;
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(assessmentToDelete)}
        onClose={() => setAssessmentToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete Assessment?"
        message={
          assessmentToDelete
            ? `Permanently delete "${assessmentToDelete.title}" and all its submissions? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
