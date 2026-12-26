import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Send, MessageSquare, User, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { chatService, type ChatContact, type ChatMessageItem } from '../../services/chat.service';
import { getSocket } from '../../services/socket';

export function Chat() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPeerId = searchParams.get('peerId');

  const [contacts, setContacts] = useState<ChatContact[]>([]);
  const [selectedContact, setSelectedContact] = useState<ChatContact | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(() => Boolean(initialPeerId));
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [text, setText] = useState('');
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadContacts = async () => {
      try {
        setLoadingContacts(true);
        const res = await chatService.getContacts();
        if (res.success && Array.isArray(res.data)) {
          setContacts(res.data);
          if (initialPeerId) {
            const match = res.data.find((c: ChatContact) => c.id === initialPeerId);
            if (match) setSelectedContact(match);
            else if (res.data[0]) setSelectedContact(res.data[0]);
          } else if (res.data[0]) {
            setSelectedContact(res.data[0]);
          }
        }
      } catch (err) {
        console.error('Failed to load chat contacts:', err);
      } finally {
        setLoadingContacts(false);
      }
    };
    loadContacts();
  }, [initialPeerId]);

  useEffect(() => {
    if (!selectedContact) return;
    const loadMessages = async () => {
      try {
        const res = await chatService.getMessages(selectedContact.id);
        if (res.success && Array.isArray(res.data)) {
          setMessages(res.data);
        }
      } catch (err) {
        console.error('Failed to load messages:', err);
      }
    };
    loadMessages();
  }, [selectedContact]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !selectedContact) return;

    const handleIncoming = (msg: ChatMessageItem) => {
      const isRelevant =
        (msg.fromId === selectedContact.id && msg.toId === user?.id) ||
        (msg.fromId === user?.id && msg.toId === selectedContact.id);
      if (isRelevant) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }
    };

    socket.on('chat:message', handleIncoming);
    return () => {
      socket.off('chat:message', handleIncoming);
    };
  }, [selectedContact, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContact || !text.trim() || sending) return;
    try {
      setSending(true);
      const res = await chatService.sendMessage(selectedContact.id, text.trim());
      if (res.success && res.data) {
        setMessages((prev) => (prev.some((m) => m._id === res.data._id) ? prev : [...prev, res.data]));
        setText('');
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col w-full max-w-[1400px] mx-auto h-full overflow-hidden pb-2 sm:pb-6 pr-0 sm:pr-4 lg:pr-6">
      <header className="mb-4 sm:mb-6 pt-1 sm:pt-2">
        <h1 className="text-[22px] sm:text-[26px] font-bold text-white tracking-wide">Messages</h1>
        <p className="text-white/50 text-xs sm:text-sm">Real-time communication between candidates and rezulters.</p>
      </header>

      <div className="flex flex-1 gap-4 lg:gap-6 min-h-0">
        {/* Contacts */}
        <div className={`${mobileShowChat ? 'hidden md:flex' : 'flex'} w-full md:w-72 lg:w-80 bg-[#12181C] border border-white/5 rounded-2xl sm:rounded-3xl p-4 flex-col shrink-0`}>
          <h2 className="text-xs font-bold uppercase tracking-widest text-white/40 px-3 mb-3">
            Contacts ({contacts.length})
          </h2>
          <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
            {loadingContacts ? (
              <p className="text-white/40 text-xs p-3">Loading contacts...</p>
            ) : contacts.length === 0 ? (
              <p className="text-white/40 text-xs p-3">
                No contacts yet. Join an assessment or add candidates to start chatting.
              </p>
            ) : (
              contacts.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedContact(c);
                    setMobileShowChat(true);
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl flex items-center gap-3 transition-colors ${
                    selectedContact?.id === c.id
                      ? 'bg-[#00EBD5]/10 border border-[#00EBD5]/30 text-white'
                      : 'hover:bg-white/5 text-white/70 border border-transparent'
                  }`}
                >
                  {c.profileImage ? (
                    <img
                      src={c.profileImage}
                      alt={c.name}
                      className="w-10 h-10 rounded-full object-cover border border-[#00EBD5]/30 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-[#00EBD5]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{c.name}</div>
                    <div className="text-[11px] text-white/40 truncate">{c.email}</div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Conversation */}
        <div className={`${mobileShowChat ? 'flex' : 'hidden md:flex'} flex-1 bg-[#12181C] border border-white/5 rounded-2xl sm:rounded-3xl flex-col min-w-0 overflow-hidden`}>
          {!selectedContact ? (
            <div className="flex-1 flex flex-col items-center justify-center text-white/40 gap-2 p-6 text-center">
              <MessageSquare className="w-10 h-10 opacity-30" />
              <p className="text-sm">Select a contact to start chatting</p>
            </div>
          ) : (
            <>
              <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  className="md:hidden w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/80 shrink-0"
                  aria-label="Back to contacts"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {selectedContact.profileImage ? (
                  <img
                    src={selectedContact.profileImage}
                    alt={selectedContact.name}
                    className="w-10 h-10 rounded-full object-cover border border-[#00EBD5]/30 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-[#00EBD5]" />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-white truncate">{selectedContact.name}</h3>
                  <p className="text-xs text-white/40 capitalize">{selectedContact.role}</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
                {messages.length === 0 ? (
                  <div className="text-center text-white/30 text-sm py-12">
                    No messages yet. Say hello!
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.fromId === user?.id;
                    return (
                      <div key={m._id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div className={`px-4 py-3 rounded-2xl max-w-[75%] text-sm whitespace-pre-wrap ${
                          isMine
                            ? 'bg-[#00EBD5] text-black font-medium rounded-tr-sm'
                            : 'bg-[#1A2328] text-white/90 border border-white/5 rounded-tl-sm'
                        }`}>
                          {m.message}
                        </div>
                        <span className="text-[10px] text-white/30 mt-1">
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-white/5 flex gap-3 bg-[#0E1317]">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={`Message ${selectedContact.name}...`}
                  className="flex-1 bg-[#1A2328] border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#00EBD5]/50"
                />
                <button
                  type="submit"
                  disabled={sending || !text.trim()}
                  className="px-5 py-3 rounded-xl bg-[#00EBD5] text-black font-bold text-xs flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Send className="w-4 h-4" /> Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
