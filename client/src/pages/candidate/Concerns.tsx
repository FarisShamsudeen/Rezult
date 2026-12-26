import { useState, useEffect, useCallback } from 'react';
import { X, Send, Plus } from 'lucide-react';
import { supportService, type SupportTicketItem, type TicketPriority } from '../../services/support.service';
import { candidateService } from '../../services/candidate.service';

export function Concerns() {
  const tabs = [
    { key: 'ALL', label: 'All' },
    { key: 'PENDING', label: 'Pending' },
    { key: 'IN_PROGRESS', label: 'In Progress' },
    { key: 'RESOLVED', label: 'Resolved' },
  ];

  const [activeTab, setActiveTab] = useState('ALL');
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [myRezulters, setMyRezulters] = useState<Array<{ id: string; name: string }>>([]);

  // New Report modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Grading');
  const [priority, setPriority] = useState<TicketPriority>('MEDIUM');
  const [targetRezulterId, setTargetRezulterId] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  // Thread modal
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await supportService.getMyTickets({ status: activeTab });
      if (res.success && Array.isArray(res.data)) {
        setTickets(res.data);
      }
    } catch (err) {
      console.error('Failed to load concerns:', err);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    candidateService.getMyRezulters().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setMyRezulters(res.data);
      }
    }).catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreating(true);
      await supportService.createTicket({
        title,
        description,
        category,
        priority,
        targetRole: targetRezulterId ? 'rezulter' : 'super_admin',
        targetRezulterId: targetRezulterId || undefined,
      });
      setTitle('');
      setDescription('');
      setTargetRezulterId('');
      setIsCreateOpen(false);
      await loadTickets();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to submit concern');
    } finally {
      setCreating(false);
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

  const getStatusStyle = (status: string) => {
    if (status === 'RESOLVED') return 'text-[#00FF87] border-[#00FF87]/30 bg-[#00FF87]/10';
    if (status === 'IN_PROGRESS') return 'text-[#5E81AC] border-[#5E81AC]/30 bg-[#5E81AC]/10';
    return 'text-[#FF7676] border-[#FF7676]/30 bg-[#FF7676]/10';
  };

  return (
    <div className="flex flex-col w-full max-w-6xl mx-auto h-full overflow-y-auto pr-1 sm:pr-4 lg:pr-8 custom-scrollbar pb-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-6 py-2.5 rounded-full text-sm font-bold tracking-wide transition-colors ${
                activeTab === tab.key
                  ? 'bg-[#1E2538] text-white/90 border border-white/10'
                  : 'bg-[#131722] text-white/50 hover:text-white/80 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => setIsCreateOpen(true)}
          className="bg-[#82C3FE] hover:bg-[#6EB5F6] text-[#050505] font-bold text-sm px-6 py-3 rounded-[14px] transition-colors flex items-center justify-center gap-2 tracking-wide"
        >
          <Plus className="w-4 h-4" /> Send a New Report
        </button>
      </header>

      {/* Cards Grid */}
      {loading ? (
        <div className="text-center text-white/50 py-16">Loading concerns...</div>
      ) : tickets.length === 0 ? (
        <div className="bg-[#111522] border border-[#1C2333] rounded-[24px] p-12 text-center text-white/50">
          No reports found in this view.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {tickets.map((concern) => (
            <div
              key={concern._id}
              className="bg-[#111522] border border-[#1C2333] rounded-[24px] p-8 flex flex-col hover:border-white/10 transition-colors"
            >
              <div className="flex items-center justify-between mb-6">
                <div className={`px-4 py-1.5 rounded-full border text-[10px] font-bold tracking-widest uppercase ${getStatusStyle(concern.status)}`}>
                  {concern.status.replace('_', ' ')}
                </div>
                <span className="text-white/40 text-[11px] font-bold tracking-widest">
                  #{concern.ticketCode}
                </span>
              </div>

              <h2 className="text-[#82C3FE] text-lg font-bold mb-2 tracking-wide">
                {concern.title}
              </h2>
              <p className="text-white/50 text-sm font-medium leading-relaxed mb-8 line-clamp-3">
                {concern.description}
              </p>

              <div className="flex items-center justify-between mt-auto pt-4 border-t border-white/5">
                <span className="text-white/40 text-xs font-bold tracking-wider">
                  {new Date(concern.createdAt).toLocaleDateString()}
                </span>
                <button
                  onClick={() => setSelectedTicket(concern)}
                  className="text-[#82C3FE] hover:text-white text-xs font-bold transition-colors"
                >
                  View Details ({concern.messages?.length || 0})
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Report Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111522] border border-white/10 rounded-3xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-white">Send a New Report</h2>
              <button onClick={() => setIsCreateOpen(false)} className="text-white/50 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Incorrect grade or exam portal issue"
                  className="w-full bg-[#0A0D14] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#82C3FE]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[#0A0D14] border border-white/10 rounded-xl px-3 py-3 text-sm text-white"
                  >
                    <option value="Grading">Grading</option>
                    <option value="Exam Access">Exam Access</option>
                    <option value="Bug">Bug</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TicketPriority)}
                    className="w-full bg-[#0A0D14] border border-white/10 rounded-xl px-3 py-3 text-sm text-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Send To</label>
                <select
                  value={targetRezulterId}
                  onChange={(e) => setTargetRezulterId(e.target.value)}
                  className="w-full bg-[#0A0D14] border border-white/10 rounded-xl px-3 py-3 text-sm text-white"
                >
                  <option value="">Super Admin (Platform Support)</option>
                  {myRezulters.map((r) => (
                    <option key={r.id} value={r.id}>Rezulter: {r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-white/50 uppercase mb-1.5">Description</label>
                <textarea
                  rows={4}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your concern in detail..."
                  className="w-full bg-[#0A0D14] border border-white/10 rounded-xl p-4 text-sm text-white focus:outline-none focus:border-[#82C3FE]"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsCreateOpen(false)} className="px-5 py-2.5 rounded-xl bg-white/5 text-white/70 text-xs font-bold">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="px-6 py-2.5 rounded-xl bg-[#82C3FE] text-[#050505] text-xs font-bold disabled:opacity-50">
                  {creating ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Thread Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111522] border border-white/10 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div>
                <h2 className="text-lg font-bold text-white">{selectedTicket.title}</h2>
                <p className="text-xs text-white/50">#{selectedTicket.ticketCode} • {selectedTicket.category} • {selectedTicket.status}</p>
              </div>
              <button onClick={() => setSelectedTicket(null)} className="text-white/50 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
              {selectedTicket.messages.map((m, i) => (
                <div key={i} className="bg-[#0A0D14] border border-white/5 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#82C3FE]">{m.senderName} ({m.senderRole})</span>
                    <span className="text-[11px] text-white/40">{new Date(m.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-sm text-white/80 whitespace-pre-wrap">{m.text}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendReply} className="p-4 border-t border-white/10 flex gap-3 bg-[#0A0D14]">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a follow-up message..."
                className="flex-1 bg-[#131722] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#82C3FE] text-black text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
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
