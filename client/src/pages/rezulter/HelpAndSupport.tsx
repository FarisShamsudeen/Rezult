import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Eye, X, Send } from 'lucide-react';
import { supportService, type SupportTicketItem, type TicketPriority, type TicketStatus } from '../../services/support.service';

export function RezulterHelpAndSupport() {
  const [activeView, setActiveView] = useState<'my' | 'inbox'>('my');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create ticket modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Bug');
  const [priority, setPriority] = useState<TicketPriority>('MEDIUM');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  // View / Reply modal
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      const res = activeView === 'my'
        ? await supportService.getMyTickets({ status: statusFilter, search: searchQuery })
        : await supportService.getRezulterInbox({ status: statusFilter, search: searchQuery });
      if (res.success && Array.isArray(res.data)) {
        setTickets(res.data);
      }
    } catch (err) {
      console.error('Failed to load support tickets:', err);
    } finally {
      setLoading(false);
    }
  }, [activeView, statusFilter, searchQuery]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      await supportService.createTicket({
        title,
        description,
        category,
        priority,
        targetRole: 'super_admin',
      });
      setTitle('');
      setDescription('');
      setIsCreateOpen(false);
      setActiveView('my');
      await loadTickets();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to create issue');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (ticketId: string, newStatus: TicketStatus) => {
    try {
      const res = await supportService.updateStatus(ticketId, newStatus);
      if (res.success && res.data) {
        setSelectedTicket(res.data);
        await loadTickets();
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update status');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    try {
      setSendingReply(true);
      const res = await supportService.addMessage(selectedTicket._id, replyText.trim());
      if (res.success && res.data) {
        setSelectedTicket(res.data);
        setReplyText('');
        await loadTickets();
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send reply');
    } finally {
      setSendingReply(false);
    }
  };

  const getStatusStyles = (status: string) => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-[#00EBD5]/10 text-[#00EBD5] border border-[#00EBD5]/20';
      case 'IN_PROGRESS':
        return 'bg-[#73A5C6]/10 text-[#73A5C6] border border-[#73A5C6]/20';
      default:
        return 'bg-[#FF3B30]/10 text-[#FF3B30] border border-[#FF3B30]/20';
    }
  };

  const pendingCount = tickets.filter((t) => t.status === 'PENDING').length;
  const inProgressCount = tickets.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = tickets.filter((t) => t.status === 'RESOLVED').length;

  return (
    <div className="flex flex-col gap-8 w-full max-w-[1400px] mx-auto h-full overflow-y-auto pr-2 custom-scrollbar pb-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 pt-2">
        <div>
          <h1 className="text-[26px] font-bold text-white mb-1 tracking-wide">
            Help and Support
          </h1>
          <p className="text-white/50 text-[14px] font-medium tracking-wide">
            Report platform issues to Super Admin or respond to candidate concerns.
          </p>
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="bg-[#38bdf8] hover:bg-[#38bdf8]/90 text-black px-6 py-2.5 rounded-[40px] font-bold text-[14px] flex items-center gap-2 transition-all shadow-[0_0_15px_rgba(56,189,248,0.2)]"
        >
          <Plus className="w-4 h-4" />
          Report New Issue
        </button>
      </header>

      {/* Top Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-[#12181C] border border-white/5 rounded-2xl p-6">
          <h3 className="text-white/50 text-[12px] font-bold mb-3 tracking-widest uppercase">Total Tickets</h3>
          <div className="text-[28px] text-white font-bold leading-none">{tickets.length}</div>
        </div>
        <div className="bg-[#12181C] border border-white/5 rounded-2xl p-6">
          <h3 className="text-white/50 text-[12px] font-bold mb-3 tracking-widest uppercase">Pending</h3>
          <div className="text-[28px] text-[#FF453A] font-bold leading-none">{pendingCount}</div>
        </div>
        <div className="bg-[#12181C] border border-white/5 rounded-2xl p-6">
          <h3 className="text-white/50 text-[12px] font-bold mb-3 tracking-widest uppercase">In Progress</h3>
          <div className="text-[28px] text-[#8BBDE0] font-bold leading-none">{inProgressCount}</div>
        </div>
        <div className="bg-[#12181C] border border-white/5 rounded-2xl p-6">
          <h3 className="text-white/50 text-[12px] font-bold mb-3 tracking-widest uppercase">Resolved</h3>
          <div className="text-[28px] text-[#00EBD5] font-bold leading-none">{resolvedCount}</div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-[#12181C] border border-white/5 rounded-3xl p-6 flex flex-col min-h-[450px]">
        {/* View Switcher + Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-white/5 p-3 rounded-2xl mb-8">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveView('my')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeView === 'my' ? 'bg-[#00EBD5] text-black' : 'bg-[#1A2328] text-white/60 hover:text-white'
              }`}
            >
              My Reports to Admin
            </button>
            <button
              onClick={() => setActiveView('inbox')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                activeView === 'inbox' ? 'bg-[#00EBD5] text-black' : 'bg-[#1A2328] text-white/60 hover:text-white'
              }`}
            >
              Candidate Concerns Inbox
            </button>
          </div>

          <div className="flex flex-1 max-w-md relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-white/40" />
            </div>
            <input
              type="text"
              placeholder="Search issues..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#1A2328] border border-white/5 text-white text-[13px] rounded-xl pl-10 pr-4 py-2.5 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#1A2328] border border-white/10 text-white text-[12px] rounded-xl px-4 py-2.5 font-bold"
          >
            <option value="ALL">Status: All</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
          </select>
        </div>

        {/* Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[750px]">
            <thead>
              <tr className="border-b border-white/5">
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase w-[40%]">Issue Summary</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Date</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Category</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase">Status</th>
                <th className="pb-4 px-4 text-[11px] font-bold text-white/40 tracking-widest uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-white/50 text-sm">Loading tickets...</td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-white/40 text-sm">No tickets found.</td>
                </tr>
              ) : (
                tickets.map((issue) => (
                  <tr key={issue._id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="py-5 px-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[15px] font-bold text-white group-hover:text-[#00EBD5] transition-colors">
                          {issue.title}
                        </span>
                        <span className="text-[12px] text-white/40 font-mono">
                          #{issue.ticketCode} {activeView === 'inbox' ? `• From ${issue.reporterName}` : ''}
                        </span>
                      </div>
                    </td>
                    <td className="py-5 px-4">
                      <span className="text-[13px] font-medium text-white/70">
                        {new Date(issue.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-5 px-4">
                      <span className="text-[13px] font-medium text-white/70">{issue.category}</span>
                    </td>
                    <td className="py-5 px-4">
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase ${getStatusStyles(issue.status)}`}>
                        {issue.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-5 px-4 text-right">
                      <button
                        onClick={() => setSelectedTicket(issue)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white text-xs font-bold"
                      >
                        <Eye className="w-4 h-4" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Report New Issue Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12181C] border border-white/10 rounded-3xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-white">Report Issue to Super Admin</h2>
              <button onClick={() => setIsCreateOpen(false)} className="text-white/50 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Summary</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Brief summary of the issue"
                  className="w-full bg-[#1A2328] border border-white/10 rounded-xl px-4 py-3 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[#1A2328] border border-white/10 rounded-xl px-3 py-3 text-sm text-white"
                  >
                    <option value="Bug">Bug</option>
                    <option value="Feature Request">Feature Request</option>
                    <option value="Account">Account</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TicketPriority)}
                    className="w-full bg-[#1A2328] border border-white/10 rounded-xl px-3 py-3 text-sm text-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Description</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Provide details..."
                  className="w-full bg-[#1A2328] border border-white/10 rounded-xl p-4 text-sm text-white"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="px-5 py-2.5 rounded-xl bg-white/5 text-white/70 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="px-6 py-2.5 rounded-xl bg-[#38bdf8] text-black text-xs font-bold disabled:opacity-50">
                  {creating ? 'Submitting...' : 'Submit Issue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Detail & Reply Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#12181C] border border-white/10 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h2 className="text-lg font-bold text-white">{selectedTicket.title}</h2>
                <p className="text-xs text-white/50">#{selectedTicket.ticketCode} • {selectedTicket.reporterName}</p>
              </div>
              <div className="flex items-center gap-3">
                {activeView === 'inbox' && (
                  <select
                    value={selectedTicket.status}
                    onChange={(e) => handleStatusChange(selectedTicket._id, e.target.value as TicketStatus)}
                    className="bg-[#1A2328] border border-white/10 rounded-lg px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                )}
                <button onClick={() => setSelectedTicket(null)} className="text-white/50 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
              {selectedTicket.messages.map((m, i) => (
                <div key={i} className="bg-[#1A2328] border border-white/5 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#00EBD5]">{m.senderName} ({m.senderRole})</span>
                    <span className="text-[11px] text-white/40">{new Date(m.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-sm text-white/80 whitespace-pre-wrap">{m.text}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendReply} className="p-4 border-t border-white/10 flex gap-3 bg-[#0E1317]">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                className="flex-1 bg-[#1A2328] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#00EBD5] text-black text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
