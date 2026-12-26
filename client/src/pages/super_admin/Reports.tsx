import { useState, useEffect, useCallback } from 'react';
import { Send } from 'lucide-react';
import { supportService, type SupportTicketItem, type TicketStatus } from '../../services/support.service';
import { NotificationBell } from '../../components/common/NotificationBell';

export function SuperAdminReports() {
  const [activeTab, setActiveTab] = useState<'rezulter' | 'candidate'>('rezulter');
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await supportService.getAllTickets({ reporterRole: activeTab });
      if (res.success && Array.isArray(res.data)) {
        setTickets(res.data);
        setActiveTicketId((prev) => {
          if (prev && res.data.some((t: SupportTicketItem) => t._id === prev)) return prev;
          return res.data[0]?._id || null;
        });
      }
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const activeTicket = tickets.find((t) => t._id === activeTicketId) || null;

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!activeTicket) return;
    try {
      const res = await supportService.updateStatus(activeTicket._id, newStatus);
      if (res.success && res.data) {
        setTickets((prev) => prev.map((t) => (t._id === res.data._id ? res.data : t)));
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update ticket status');
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyText.trim()) return;
    try {
      setSending(true);
      const res = await supportService.addMessage(activeTicket._id, replyText.trim());
      if (res.success && res.data) {
        setTickets((prev) => prev.map((t) => (t._id === res.data._id ? res.data : t)));
        setReplyText('');
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  const getStatusPill = (status: TicketStatus) => {
    if (status === 'RESOLVED') return 'text-emerald-400 bg-emerald-400/10 border border-emerald-400/20';
    if (status === 'IN_PROGRESS') return 'text-blue-400 bg-blue-400/10 border border-blue-400/20';
    return 'text-amber-400 bg-amber-400/10 border border-amber-400/20';
  };

  return (
    <div className="flex flex-col w-full h-full p-4 sm:p-6 lg:p-8 overflow-y-auto lg:overflow-hidden">
      {/* Top Header */}
      <header className="flex items-center justify-between mb-6 lg:mb-8 shrink-0">
        <h1 className="text-[22px] sm:text-[26px] font-bold text-white tracking-wide">
          Reports
        </h1>
        <NotificationBell />
      </header>

      {/* Main Layout Container */}
      <div className="flex flex-col lg:flex-row flex-1 gap-6 min-h-0">
        {/* Left Pane - List */}
        <div className="w-full lg:w-[360px] xl:w-[380px] flex flex-col shrink-0 max-h-[42vh] lg:max-h-none">
          {/* Tabs */}
          <div className="flex items-center bg-[#161D27] p-1.5 rounded-xl border border-white/5 mb-6">
            <button
              onClick={() => setActiveTab('rezulter')}
              className={`flex-1 py-2 rounded-lg text-[13px] font-bold tracking-wider transition-colors ${
                activeTab === 'rezulter'
                  ? 'bg-[#1C3A5A] text-[#60A5FA]'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Rezulters
            </button>
            <button
              onClick={() => setActiveTab('candidate')}
              className={`flex-1 py-2 rounded-lg text-[13px] font-bold tracking-wider transition-colors ${
                activeTab === 'candidate'
                  ? 'bg-[#1C3A5A] text-[#60A5FA]'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              Candidates
            </button>
          </div>

          {/* Ticket List */}
          <div className="flex-1 overflow-y-auto hide-scrollbar space-y-3 pr-2">
            {loading ? (
              <div className="text-center text-gray-500 py-10 text-sm">Loading reports...</div>
            ) : tickets.length === 0 ? (
              <div className="text-center text-gray-500 py-10 text-sm">No reports from {activeTab}s yet.</div>
            ) : (
              tickets.map((ticket) => (
                <div
                  key={ticket._id}
                  onClick={() => setActiveTicketId(ticket._id)}
                  className={`p-5 rounded-2xl border cursor-pointer transition-all ${
                    ticket._id === activeTicketId
                      ? 'bg-[#121A25] border-l-4 border-l-[#3B82F6] border-y-white/10 border-r-white/10 shadow-lg'
                      : 'bg-[#111827] border-white/5 hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-white font-semibold text-[15px]">{ticket.reporterName}</h3>
                    <span className="text-[11px] font-medium text-gray-500">
                      {new Date(ticket.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-[13px] text-gray-400 mb-4 truncate">{ticket.title}</p>
                  <div className="flex flex-wrap gap-2">
                    {ticket.priority === 'HIGH' && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider text-red-400 bg-red-400/10 border border-red-400/20">
                        HIGH PRIORITY
                      </span>
                    )}
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${getStatusPill(ticket.status)}`}>
                      {ticket.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Pane - Thread Window */}
        <div className="flex-1 bg-[#121822] border border-white/5 rounded-2xl flex flex-col shadow-2xl min-w-0">
          {!activeTicket ? (
            <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
              Select a report on the left to inspect and respond.
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="p-6 border-b border-white/5 flex items-center justify-between shrink-0">
                <div>
                  <div className="flex items-center gap-4 mb-2">
                    <h2 className="text-2xl font-bold text-white tracking-tight">{activeTicket.reporterName}</h2>
                    {activeTicket.priority === 'HIGH' && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider text-red-400 bg-red-400/10 border border-red-400/20">
                        HIGH PRIORITY
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] font-medium text-gray-400">
                    Ticket #{activeTicket.ticketCode} <span className="mx-2">•</span> {activeTicket.title}
                  </p>
                </div>

                <select
                  value={activeTicket.status}
                  onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
                  className="px-4 py-2 bg-[#161D27] border border-white/10 rounded-lg text-gray-200 text-[13px] font-bold focus:outline-none"
                >
                  <option value="PENDING">Pending</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                </select>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-8 flex flex-col gap-6">
                {activeTicket.messages.map((msg, i) => {
                  const isAdmin = msg.senderRole === 'super_admin';
                  return (
                    <div key={i} className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}>
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`text-[12px] font-bold uppercase tracking-wider ${isAdmin ? 'text-[#60A5FA]' : 'text-gray-300'}`}>
                          {isAdmin ? 'You (Admin)' : msg.senderName}
                        </span>
                        <span className="text-[11px] font-medium text-gray-600">
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className={`text-[14px] leading-relaxed p-5 rounded-2xl max-w-[85%] border shadow-sm whitespace-pre-wrap ${
                        isAdmin
                          ? 'bg-[#122F4C] text-gray-200 rounded-tr-sm border-[#1C64F2]/20'
                          : 'bg-[#1A2332] text-gray-300 rounded-tl-sm border-white/5'
                      }`}>
                        {msg.text}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Input */}
              <form onSubmit={handleSendReply} className="p-6 shrink-0 mt-auto border-t border-white/5 bg-[#121822]">
                <div className="relative flex items-center bg-[#0B0F15] border border-white/10 rounded-xl overflow-hidden focus-within:border-[#1C64F2]/50 transition-colors shadow-inner">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type your response here..."
                    className="flex-1 bg-transparent py-4 px-5 text-sm text-white placeholder:text-gray-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="mr-3 ml-2 w-10 h-10 rounded-lg bg-[#00F2FE] hover:bg-[#00D4DF] disabled:opacity-40 text-[#0A0D10] flex items-center justify-center transition-colors shadow-[0_0_15px_rgba(0,242,254,0.3)]"
                  >
                    <Send className="w-4 h-4 ml-0.5" />
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
