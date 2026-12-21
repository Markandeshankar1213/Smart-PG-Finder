import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  Flag,
  Lock,
  MessageSquare,
  Send,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuthStore } from '../store/useAuthStore.js';
import {
  decryptMessageRecord,
  encryptMessageForPeer,
  ensureUserKeyPair,
} from '../services/e2eeCrypto.js';
import { connectSocket } from '../services/socket.js';
import { formatCurrency, handleImageError, resolveImageUrl } from '../constants/options.js';

export default function MessagesPage() {
  const { user } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('c') || '';

  const [conversations, setConversations] = useState([]);
  const [activeConvo, setActiveConvo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [peerTyping, setPeerTyping] = useState(false);

  const messageListRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimerRef = useRef(null);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  const myUserId = user?.id || user?._id;

  const getCounterparty = (convo) => {
    if (!convo || !myUserId) return null;
    return convo.tenantId?._id === myUserId ? convo.ownerId : convo.tenantId;
  };

  const loadConversations = useCallback(async () => {
    try {
      setLoadingConvos(true);
      const { data } = await api.get('/chat/conversations');
      const list = data.conversations || [];
      setConversations(list);
      if (
        !selectedIdRef.current &&
        list.length > 0 &&
        typeof window !== 'undefined' &&
        window.innerWidth >= 768
      ) {
        setSearchParams({ c: list[0]._id }, { replace: true });
      }
    } finally {
      setLoadingConvos(false);
    }
  }, [setSearchParams]);

  const decryptAll = useCallback(
    async (rawMessages) => {
      return Promise.all(
        rawMessages.map(async (m) => {
          const decoded = await decryptMessageRecord(myUserId, m);
          return { ...m, decryptedText: decoded.text, decryptFailed: decoded.failed };
        })
      );
    },
    [myUserId]
  );

  const loadMessages = useCallback(
    async (convoId) => {
      if (!convoId || !myUserId) return;
      try {
        setLoadingMessages(true);
        setError('');
        if (user) {
          await ensureUserKeyPair(user).catch(() => {});
        }
        const { data } = await api.get(`/chat/conversations/${convoId}/messages`);
        setActiveConvo(data.conversation);
        const decrypted = await decryptAll(data.messages || []);
        setMessages(decrypted);
        setConversations((prev) =>
          prev.map((c) => (c._id === convoId ? { ...c, unreadCount: 0 } : c))
        );
        window.dispatchEvent(
          new CustomEvent('smartpg:unread-refresh', {
            detail: { unreadCount: data.unreadCount },
          })
        );
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load conversation.');
      } finally {
        setLoadingMessages(false);
      }
    },
    [decryptAll, myUserId, user]
  );

  useEffect(() => {
    if (user) {
      ensureUserKeyPair(user).catch(() => {});
    }
    loadConversations();
  }, [user, loadConversations]);

  useEffect(() => {
    if (selectedId) {
      loadMessages(selectedId);
    } else {
      setActiveConvo(null);
      setMessages([]);
    }
  }, [selectedId, loadMessages]);

  useEffect(() => {
    const el = messageListRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, peerTyping]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    if (!selectedId || !myUserId) return;
    const sock = connectSocket();
    if (!sock) return;

    sock.emit('chat:join', selectedId);

    const handleIncoming = async (msg) => {
      if (msg.conversationId !== selectedId) return;
      const decoded = await decryptMessageRecord(myUserId, msg);
      setMessages((prev) => {
        if (prev.some((existing) => existing._id === msg._id)) return prev;
        return [
          ...prev,
          { ...msg, decryptedText: decoded.text, decryptFailed: decoded.failed },
        ];
      });

      const senderId = msg.senderId?._id || msg.senderId;
      if (senderId !== myUserId) {
        try {
          const { data } = await api.post(`/chat/conversations/${selectedId}/read`);
          setConversations((prev) =>
            prev.map((c) => (c._id === selectedId ? { ...c, unreadCount: 0 } : c))
          );
          window.dispatchEvent(
            new CustomEvent('smartpg:unread-refresh', {
              detail: { unreadCount: data.unreadCount },
            })
          );
        } catch {
          // ignore read-sync transient error
        }
      }
    };

    const handleNotification = ({ conversationId }) => {
      if (!conversationId || conversationId === selectedId) return;
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === conversationId);
        if (!exists) {
          loadConversations();
          return prev;
        }
        return prev.map((c) =>
          c._id === conversationId
            ? { ...c, unreadCount: (c.unreadCount || 0) + 1 }
            : c
        );
      });
    };

    const handleTyping = ({ conversationId, userId, isTyping }) => {
      if (conversationId === selectedId && userId !== myUserId) {
        setPeerTyping(isTyping);
      }
    };

    const handleKeyReady = ({ userId, publicKey }) => {
      setActiveConvo((prev) => {
        if (!prev) return prev;
        const next = { ...prev };
        if (prev.tenantId?._id === userId) {
          next.tenantId = { ...prev.tenantId, publicKey };
        }
        if (prev.ownerId?._id === userId) {
          next.ownerId = { ...prev.ownerId, publicKey };
        }
        return next;
      });
      setError('');
    };

    sock.on('chat:message', handleIncoming);
    sock.on('chat:notification', handleNotification);
    sock.on('chat:typing', handleTyping);
    sock.on('chat:key-ready', handleKeyReady);

    return () => {
      sock.emit('chat:leave', selectedId);
      sock.off('chat:message', handleIncoming);
      sock.off('chat:notification', handleNotification);
      sock.off('chat:typing', handleTyping);
      sock.off('chat:key-ready', handleKeyReady);
    };
  }, [selectedId, myUserId, loadConversations]);

  const handleDraftChange = (val) => {
    setDraft(val);
    const sock = connectSocket();
    if (!sock || !selectedId) return;
    sock.emit('chat:typing', { conversationId: selectedId, isTyping: true });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      sock.emit('chat:typing', { conversationId: selectedId, isTyping: false });
    }, 1000);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeConvo) return;

    const peer = getCounterparty(activeConvo);
    if (!peer?.publicKey) {
      setError(
        `${peer?.name || 'The recipient'} has not initialized their encryption key yet. They just need to sign in once to receive encrypted messages.`
      );
      return;
    }

    try {
      setSending(true);
      setError('');
      await ensureUserKeyPair(user);
      const encryptedPayload = await encryptMessageForPeer(
        myUserId,
        peer.publicKey,
        text
      );

      const { data } = await api.post(
        `/chat/conversations/${activeConvo._id}/messages`,
        encryptedPayload
      );

      setMessages((prev) => {
        if (prev.some((m) => m._id === data.message._id)) return prev;
        return [
          ...prev,
          { ...data.message, decryptedText: text, decryptFailed: false },
        ];
      });
      setDraft('');
      const sock = connectSocket();
      sock?.emit('chat:typing', { conversationId: activeConvo._id, isTyping: false });
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to send encrypted message.'
      );
    } finally {
      setSending(false);
    }
  };

  const activePeer = getCounterparty(activeConvo);
  const isTenant = activeConvo?.tenantId?._id === myUserId;
  const isRoommateChat = activeConvo?.contextType === 'roommate' || !activeConvo?.propertyId;
  const propertyTitle = activeConvo?.propertyId?.title || 'this property';
  const quickSuggestions = activeConvo
    ? isRoommateChat
      ? [
          'Hey! Saw your roommate profile — are you still looking?',
          'Which locality and move-in date are you targeting?',
          'Would you be open to visiting a PG or shared flat together this week?',
          'What monthly rent split works best for you?',
        ]
      : isTenant
      ? [
          `Hi! Is a bed still available at ${propertyTitle}?`,
          'What is included in the monthly rent (food, Wi-Fi, electricity)?',
          'Can I schedule a property visit this week?',
          'What are the security deposit and notice period terms?',
        ]
      : [
          `Hi! Thanks for your interest in ${propertyTitle}. How can I help?`,
          'Yes, beds are currently available. When would you like to visit?',
          'Could you share your expected move-in date and room preference?',
        ]
    : [];

  const handleUseSuggestion = (text) => {
    handleDraftChange(text);
    inputRef.current?.focus();
  };

  const [safetyNotice, setSafetyNotice] = useState('');

  const handleReportPeer = async () => {
    if (!activePeer?._id) return;
    const reason = prompt('Reason for reporting this user (e.g., spam, fake listing, harassment):');
    if (!reason?.trim()) return;
    try {
      const { data } = await api.post('/trust/report', {
        targetType: 'user',
        targetId: activePeer._id,
        reason: reason.trim(),
      });
      setSafetyNotice(data.message || 'Report submitted.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit report.');
    }
  };

  const handleBlockPeer = async () => {
    if (!activePeer?._id) return;
    if (!confirm(`Block ${activePeer.name}? Neither of you will be able to send messages here.`)) {
      return;
    }
    try {
      const { data } = await api.post(`/trust/block/${activePeer._id}`);
      setSafetyNotice(data.message || 'User updated.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update block status.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-3 py-3 sm:px-6 sm:py-6">
      <h1
        className={`mb-3 items-center gap-2 font-display text-xl font-extrabold text-slate-900 sm:mb-4 sm:text-2xl ${
          selectedId ? 'hidden md:flex' : 'flex'
        }`}
      >
        <MessageSquare className="h-5 w-5 text-indigo-600" />
        Messages
      </h1>

      <div className="grid h-[calc(100dvh-7.5rem)] min-h-[460px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:h-[calc(100vh-13rem)] md:grid-cols-12">
        {/* Conversation List */}
        <aside
          className={`min-h-0 flex-col overflow-hidden border-slate-200 md:col-span-4 md:flex md:border-r ${
            selectedId ? 'hidden' : 'flex'
          }`}
        >
          <div className="shrink-0 border-b border-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
            Chats
          </div>

          <div className="flex-1 overflow-y-auto">
          {loadingConvos ? (
            <div className="p-4 text-xs text-slate-500">Loading chats...</div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center">
              <MessageSquare className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">No messages yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Open any verified property and click “Message Owner” to start an encrypted chat.
              </p>
              <Link
                to="/discover"
                className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Browse Stays
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {conversations.map((convo) => {
                const peer = getCounterparty(convo);
                const isActive = convo._id === selectedId;
                return (
                  <button
                    key={convo._id}
                    type="button"
                    onClick={() => setSearchParams({ c: convo._id })}
                    className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
                      isActive ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    {convo.contextType === 'roommate' || !convo.propertyId ? (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                        <Users className="h-5 w-5" />
                      </div>
                    ) : (
                      <img
                        src={resolveImageUrl(convo.propertyId?.images?.[0]?.url)}
                        alt=""
                        onError={handleImageError}
                        className="h-11 w-11 shrink-0 rounded-xl object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {peer?.name || 'User'}
                        </p>
                        {convo.unreadCount > 0 && (
                          <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            {convo.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {convo.contextType === 'roommate'
                          ? convo.propertyId?.title
                            ? `Roommate Match • ${convo.propertyId.title}`
                            : 'Roommate Match'
                          : convo.propertyId?.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          </div>
        </aside>

        {/* Active Chat Thread */}
        <section
          className={`min-h-0 flex-col overflow-hidden md:col-span-8 md:flex ${
            selectedId ? 'flex' : 'hidden'
          }`}
        >
          {!activeConvo ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-slate-400">
              <MessageSquare className="h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-600">
                Select a chat to start messaging
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <div className="flex items-center justify-between border-b border-slate-100 px-3 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setSearchParams({})}
                    aria-label="Back to chats"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {activePeer?.name}{' '}
                      <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {activePeer?.role}
                      </span>
                    </p>
                    {activeConvo.propertyId?._id ? (
                      <Link
                        to={`/properties/${activeConvo.propertyId?._id}`}
                        className="block truncate text-xs font-medium text-indigo-600 hover:underline"
                      >
                        {activeConvo.contextType === 'roommate' ? 'Roommate Match • ' : ''}
                        {activeConvo.propertyId?.title} •{' '}
                        {formatCurrency(activeConvo.propertyId?.rentMonthly)}/mo
                      </Link>
                    ) : (
                      <p className="truncate text-xs font-medium text-indigo-600">
                        Roommate Match • E2EE Private Chat
                      </p>
                    )}
                  </div>
                </div>

                {activePeer?._id && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleReportPeer}
                      title="Report user"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-amber-600"
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleBlockPeer}
                      title="Block / Unblock user"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Ban className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {safetyNotice && (
                <div className="border-b border-amber-100 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-800">
                  {safetyNotice}
                </div>
              )}

              {/* Message List */}
              <div
                ref={messageListRef}
                className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4"
              >
                <div className="mx-auto flex w-fit max-w-md items-center justify-center gap-1.5 rounded-xl bg-amber-50/90 px-3.5 py-2 text-center text-[11px] font-medium text-amber-900 shadow-sm ring-1 ring-amber-200/80">
                  <Lock className="h-3 w-3 shrink-0 text-amber-700" />
                  <span>
                    Messages are end-to-end encrypted.
                  </span>
                </div>

                {!loadingMessages && messages.length === 0 && quickSuggestions.length > 0 && (
                  <div className="mx-auto mt-4 max-w-lg rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
                      <Sparkles className="h-3.5 w-3.5" />
                      Quick starters for your first message
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Tap a suggestion below to fill the message box, or type your own.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {quickSuggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => handleUseSuggestion(suggestion)}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activePeer && !activePeer.publicKey && (
                  <div className="mx-auto flex max-w-lg items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
                    <span>
                      <strong>{activePeer.name}</strong> needs to refresh or sign in once to activate their E2EE key.
                    </span>
                    <button
                      type="button"
                      onClick={() => loadMessages(activeConvo._id)}
                      className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
                    >
                      Check Again
                    </button>
                  </div>
                )}

                {messages.map((m) => {
                  const isMine = m.senderId === myUserId || m.senderId?._id === myUserId;
                  return (
                    <div
                      key={m._id}
                      className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          isMine
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-800'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {m.decryptedText}
                        </p>
                        <p
                          className={`mt-1 text-[10px] ${
                            isMine ? 'text-indigo-200' : 'text-slate-400'
                          }`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })}

                {peerTyping && (
                  <p className="text-xs italic text-slate-400">
                    {activePeer?.name} is typing...
                  </p>
                )}
              </div>

              {error && (
                <div className="border-t border-rose-100 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              {/* Message Input */}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>{sending ? 'Encrypting...' : 'Send'}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
