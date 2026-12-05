import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChatBackend, Profile, Message, Friendship } from './lib/types';
import { SupabaseBackend } from './lib/supabaseBackend';
import { LocalBackend } from './lib/localBackend';
import {
  avatarGradient,
  dateLabel,
  formatLastSeen,
  formatListTime,
  formatTime,
  isOnline,
  normalizeUsername,
  suggestUsernames,
  timeAgoShort,
  validateUsername,
} from './lib/utils';

/* ---------------- icons ---------------- */
const Icon = {
  send: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4Z" /></svg>
  ),
  search: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
  ),
  gear: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
  ),
  logout: (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>
  ),
  back: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></svg>
  ),
  smile: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><path d="M9 9h.01M15 9h.01" strokeWidth="3" /></svg>
  ),
  chatLogo: (
    <svg width="44" height="44" viewBox="0 0 24 24" fill="white"><path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.5 8.5 0 0 1-3.8-.9L3 21l1.9-5.7a8.5 8.5 0 1 1 16.1-3.8Z" /></svg>
  ),
  googleG: (
    <svg width="21" height="21" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.2-2.1 3.7-5.1 3.7-8.8Z" /><path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.8-5L1.3 17.3C3.3 21.3 7.3 24 12 24Z" /><path fill="#FBBC05" d="M5.2 14.4a7.2 7.2 0 0 1 0-4.8L1.3 6.7a12 12 0 0 0 0 10.6l3.9-2.9Z" /><path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.7l3.9 2.9c.9-2.8 3.6-4.9 6.8-4.9Z" /></svg>
  ),
};

function Ticks({ read }: { read: boolean }) {
  return (
    <span className={`ticks ${read ? 'read' : ''}`} aria-label={read ? 'تمت القراءة' : 'تم الإرسال'}>
      <svg width="17" height="12" viewBox="0 0 18 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="m1 6.5 3 3L10 2" />
        {read && <path d="m7.5 9.5 1.2 1.2L15 4" />}
      </svg>
    </span>
  );
}

function Avatar({ user, size = 46, showOnline = true }: { user: Profile; size?: number; showOnline?: boolean }) {
  const [a, b] = avatarGradient(user.username);
  const online = isOnline(user);
  return (
    <div
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, ${a}, ${b})` }}
      title={`@${user.username}`}
    >
      {user.username.replace(/^[0-9_.]+/, '').charAt(0).toUpperCase() || user.username.charAt(0).toUpperCase()}
      {showOnline && <span className={`online-dot ${online ? '' : 'off'}`} />}
    </div>
  );
}

/* ---------------- sounds (no files) ---------------- */
function pop(freq = 660) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    o.type = 'sine';
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.2);
  } catch {
    /* ignore */
  }
}

const EMOJIS = ['😀', '😂', '😍', '😎', '👍', '❤️', '🔥', '🎉', '👋', '🙏', '😢', '😴', '🤔', '👏', '💯', '✨', '🚀', '💜', '☕', '🌙'];
const STARTERS = ['أهلاً 👋 عامل إيه؟', 'أنا جديد هنا، منوّرين ✨', 'بحب التطبيق ده أوي 😍', 'يلا نتكلّم شوية 💬'];

/* ---------------- main app ---------------- */
type Screen = 'loading' | 'login' | 'onboarding' | 'app';
type Tab = 'chats' | 'discover' | 'requests';

export default function App() {
  const initialKind = useMemo<'supabase' | 'local'>(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get('preview') === '1' || p.get('mode') === 'demo') return 'local';
    if (p.get('mode') === 'real') return 'supabase';
    if (localStorage.getItem('hams_mode') === 'local') return 'local';
    return 'supabase';
  }, []);

  const [kind, setKind] = useState<'supabase' | 'local'>(initialKind);
  const backend: ChatBackend = useMemo(
    () => (kind === 'local' ? new LocalBackend() : new SupabaseBackend()),
    [kind],
  );

  const [screen, setScreen] = useState<Screen>('loading');
  const [me, setMe] = useState<Profile | null>(null);
  const [users, setUsers] = useState<Profile[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('chats');
  const [search, setSearch] = useState('');
  const [composer, setComposer] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [typingFrom, setTypingFrom] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Array<{ id: number; text: string; kind: 'ok' | 'err' | '' }>>([]);
  const [confirmDelete, setConfirmDelete] = useState<{ msg: Message; mode: 'me' | 'all' } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileView, setProfileView] = useState<Profile | null>(null);
  const [showActionsFor, setShowActionsFor] = useState<string | null>(null);
  const [bioDraft, setBioDraft] = useState('');

  const activeChatRef = useRef<string | null>(null);
  activeChatRef.current = activeChatId;
  const meRef = useRef<Profile | null>(null);
  meRef.current = me;
  const typingTimeout = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevMsgCount = useRef(0);

  const toast = useCallback((text: string, k: 'ok' | 'err' | '' = '') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, kind: k }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);

  const changeKind = (k: 'supabase' | 'local') => {
    localStorage.setItem('hams_mode', k);
    setKind(k);
    setMe(null);
    setUsers([]);
    setFriendships([]);
    setMessages([]);
    setActiveChatId(null);
    setScreen('loading');
  };

  /* auth bootstrap */
  useEffect(() => {
    let alive = true;
    const unsub = backend.onAuthChange(async (uid) => {
      if (!alive) return;
      if (!uid) {
        setMe(null);
        setScreen('login');
        return;
      }
      try {
        const p = await backend.getMyProfile();
        if (!alive) return;
        if (p) {
          setMe(p);
          setBioDraft(p.bio);
          setScreen('app');
        } else {
          setScreen('onboarding');
        }
      } catch {
        if (alive) setScreen('login');
      }
    });
    if (
      backend instanceof LocalBackend &&
      new URLSearchParams(window.location.search).get('preview') === '1'
    ) {
      const previewUser = backend.demoUsers().find((user) => user.username === 'sara_ahmed');
      if (previewUser) void backend.demoLoginAs(previewUser.id);
    }
    return () => {
      alive = false;
      unsub();
    };
  }, [backend]);

  const refresh = useCallback(async () => {
    try {
      const [u, f, m, my] = await Promise.all([
        backend.listUsers(),
        backend.listFriendships(),
        backend.listMyMessages(),
        backend.getMyProfile(),
      ]);
      setUsers(u);
      setFriendships(f);
      setMessages(m);
      if (my) setMe(my);
    } catch {
      /* realtime will retry */
    }
  }, [backend]);

  /* realtime + presence */
  useEffect(() => {
    if (screen !== 'app' || !me) return;
    let timer: number;
    const debounced = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), 250);
    };
    const unsub = backend.subscribe({
      onChange: debounced,
      onTyping: (from) => {
        if (from === meRef.current?.id) return;
        setTypingFrom(from);
        if (typingTimeout.current) window.clearTimeout(typingTimeout.current);
        typingTimeout.current = window.setTimeout(() => setTypingFrom(null), 2800);
      },
    });
    void backend.touchPresence();
    const heartbeat = window.setInterval(() => {
      void backend.touchPresence();
    }, 20000);
    const onVisible = () => {
      if (!document.hidden) void backend.touchPresence();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('beforeunload', onVisible);
    return () => {
      unsub();
      window.clearInterval(heartbeat);
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('beforeunload', onVisible);
    };
  }, [screen, backend, me?.id, refresh]);

  /* initial load when entering app */
  useEffect(() => {
    if (screen === 'app') void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, me?.id]);

  /* mark read + sound on new incoming */
  useEffect(() => {
    if (messages.length > prevMsgCount.current && prevMsgCount.current > 0) {
      const newest = messages[messages.length - 1];
      if (newest && newest.senderId !== me?.id) pop(880);
    }
    prevMsgCount.current = messages.length;
    if (activeChatId && me) {
      const hasUnread = messages.some(
        (m) => m.senderId === activeChatId && m.receiverId === me.id && !m.readAt && !m.deletedForAll,
      );
      if (hasUnread) void backend.markRead(activeChatId).then(() => refresh());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, activeChatId]);

  /* autoscroll */
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, activeChatId, typingFrom]);

  /* derived data */
  const userById = useMemo(() => {
    const map = new Map<string, Profile>();
    users.forEach((u) => map.set(u.id, u));
    if (me) map.set(me.id, me);
    return map;
  }, [users, me]);

  const friendshipWith = useCallback(
    (otherId: string) =>
      friendships.find(
        (f) => f.requesterId === otherId || f.addresseeId === otherId,
      ) ?? null,
    [friendships],
  );

  const msgsWith = useCallback(
    (otherId: string) =>
      messages.filter(
        (m) =>
          (m.senderId === otherId && m.receiverId === me?.id) ||
          (m.senderId === me?.id && m.receiverId === otherId),
      ),
    [messages, me?.id],
  );

  const unreadWith = useCallback(
    (otherId: string) =>
      messages.filter(
        (m) => m.senderId === otherId && m.receiverId === me?.id && !m.readAt && !m.deletedForAll,
      ).length,
    [messages, me?.id],
  );

  const totalUnread = useMemo(
    () =>
      messages.filter(
        (m) => m.receiverId === me?.id && m.senderId !== me?.id && !m.readAt && !m.deletedForAll,
      ).length,
    [messages, me?.id],
  );

  const incomingRequests = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === 'pending' && f.addresseeId === me?.id,
      ),
    [friendships, me?.id],
  );

  const activeUser = activeChatId ? userById.get(activeChatId) ?? null : null;
  const activeFriendship = activeChatId ? friendshipWith(activeChatId) : null;
  const canChat =
    !!activeFriendship && activeFriendship.status === 'accepted';

  const sendMessage = async (textOverride?: string) => {
    const body = (textOverride ?? composer).trim();
    if (!body || !activeChatId) return;
    try {
      const msg = await backend.sendMessage(activeChatId, body);
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
      );
      setComposer('');
      setShowEmoji(false);
      pop(520);
      void refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'حصلت مشكلة في إرسال الرسالة', 'err');
    }
  };

  const handleAddFriend = async (u: Profile) => {
    try {
      await backend.sendFriendRequest(u.id);
      toast(`اتبعّت طلب صداقة لـ @${u.username} 🎉`, 'ok');
      void refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'حصلت مشكلة', 'err');
    }
  };

  const handleRespond = async (f: Friendship, accept: boolean) => {
    try {
      await backend.respondFriendRequest(f.id, accept);
      toast(accept ? 'بقيتوا أصدقاء دلوقتي 💜' : 'اترفض الطلب', accept ? 'ok' : '');
      void refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'حصلت مشكلة', 'err');
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.mode === 'all')
        await backend.deleteForEveryone(confirmDelete.msg.id);
      else await backend.deleteForMe(confirmDelete.msg.id);
      toast(
        confirmDelete.mode === 'all' ? 'اتحذفت عند الكل 🗑️' : 'اتحذفت من عندك بس',
        'ok',
      );
    } catch (e) {
      toast(e instanceof Error ? e.message : 'حصلت مشكلة', 'err');
    }
    setConfirmDelete(null);
    void refresh();
  };

  const openChat = (u: Profile) => {
    setActiveChatId(u.id);
    setShowEmoji(false);
  };

  /* ---------- screens ---------- */
  if (screen === 'loading') {
    return (
      <div className="center-screen">
        <div className="logo-badge">{Icon.chatLogo}</div>
        <div className="spinner" style={{ width: 34, height: 34 }} />
        <p style={{ color: 'var(--muted)', fontWeight: 800 }}>بنفتح همس…</p>
      </div>
    );
  }

  if (screen === 'login') {
    return (
      <>
        <LoginScreen
          kind={kind}
          onKindChange={changeKind}
          backend={backend}
          toast={toast}
        />
        <Toasts toasts={toasts} />
      </>
    );
  }

  if (screen === 'onboarding') {
    return (
      <>
        <Onboarding backend={backend} toast={toast} onDone={async () => {
          const p = await backend.getMyProfile();
          if (p) {
            setMe(p);
            setBioDraft(p.bio);
            setScreen('app');
          }
        }} />
        <Toasts toasts={toasts} />
      </>
    );
  }

  /* ---------- main app ---------- */
  const q = normalizeUsername(search);

  const chatUsers = useMemo(() => {
    const withMsgs = users
      .map((u) => {
        const ms = msgsWith(u.id);
        const last = ms[ms.length - 1];
        return { u, last, unread: unreadWith(u.id) };
      })
      .filter((x) => x.last)
      .sort(
        (a, b) =>
          new Date(b.last!.createdAt).getTime() -
          new Date(a.last!.createdAt).getTime(),
      );
    const friendsNoMsg = users.filter(
      (u) => {
        const f = friendshipWith(u.id);
        return f?.status === 'accepted' && msgsWith(u.id).length === 0;
      },
    );
    return { withMsgs, friendsNoMsg };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [users, messages, friendships, me?.id]);

  const filteredDiscover = users.filter(
    (u) => !q || u.username.includes(q),
  );
  const discoverFriends = filteredDiscover.filter(
    (u) => friendshipWith(u.id)?.status === 'accepted',
  );
  const discoverOtherUsers = filteredDiscover.filter(
    (u) => friendshipWith(u.id)?.status !== 'accepted',
  );

  const renderFriendAction = (u: Profile) => {
    if (!me) return null;
    const f = friendshipWith(u.id);
    if (!f)
      return (
        <button className="friend-btn" onClick={(e) => { e.stopPropagation(); void handleAddFriend(u); }}>
          ➕ أضيف صديق
        </button>
      );
    if (f.status === 'accepted')
      return <button className="friend-btn done" onClick={(e) => { e.stopPropagation(); openChat(u); }}>💬 افتح الشات</button>;
    if (f.requesterId === me.id)
      return <button className="friend-btn done" onClick={(e) => e.stopPropagation()}>⏳ الطلب اتبعت</button>;
    return (
      <button
        className="friend-btn"
        onClick={(e) => { e.stopPropagation(); void handleRespond(f, true); }}
      >
        ✅ اقبل الطلب
      </button>
    );
  };

  const renderDiscoverRow = (u: Profile) => (
    <div key={u.id} className="user-row" onClick={() => openChat(u)} style={{ cursor: 'pointer' }}>
      <Avatar user={u} />
      <div className="u-main">
        <div className="u-name">
          <span className="handle">@{u.username}</span>
          {isOnline(u) && <span style={{ color: 'var(--green)', fontSize: 11 }}>● متصل</span>}
        </div>
        <div className="u-prev">
          {u.hideLastSeen ? 'آخر ظهور مخفي 🔒' : formatLastSeen(u, me?.id ?? '')}
          {u.bio ? ` • ${u.bio}` : ''}
        </div>
      </div>
      {renderFriendAction(u)}
    </div>
  );

  const renderUserRow = (u: Profile, showPreview: boolean) => {
    const ms = msgsWith(u.id);
    const last = ms[ms.length - 1];
    const unread = unreadWith(u.id);
    const preview = !last
      ? u.bio || 'لسه مفيش رسايل… ابدأ الكلام 👋'
      : last.deletedForAll
        ? '🗑️ تم حذف هذه الرسالة'
        : `${last.senderId === me?.id ? 'انت: ' : ''}${last.body}`;
    return (
      <button
        key={u.id}
        className={`user-row ${activeChatId === u.id ? 'active' : ''}`}
        onClick={() => openChat(u)}
      >
        <Avatar user={u} />
        <div className="u-main">
          <div className="u-name">
            <span className="handle">@{u.username}</span>
            {isOnline(u) && <span style={{ color: 'var(--green)', fontSize: 11 }}>● متصل</span>}
          </div>
          <div className={`u-prev ${unread > 0 ? 'unread' : ''}`}>
            {typingFrom === u.id ? 'يكتب الآن…' : showPreview ? preview : u.bio || 'مجهول بالكامل 🕶️'}
          </div>
        </div>
        <div className="u-side">
          {last && <span className={`u-time ${unread > 0 ? 'fresh' : ''}`}>{formatListTime(last.createdAt)}</span>}
          {unread > 0 && <span className="unread-count">{unread}</span>}
        </div>
      </button>
    );
  };

  const groupedMessages = useMemo(() => {
    if (!activeChatId) return [];
    const ms = msgsWith(activeChatId);
    const out: Array<{ type: 'date'; label: string; key: string } | { type: 'msg'; msg: Message }> = [];
    let lastDate = '';
    for (const m of ms) {
      const label = dateLabel(m.createdAt);
      if (label !== lastDate) {
        out.push({ type: 'date', label, key: 'd-' + m.createdAt });
        lastDate = label;
      }
      out.push({ type: 'msg', msg: m });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChatId, messages, me?.id]);

  return (
    <div className="app-shell">
      {kind === 'local' && new URLSearchParams(window.location.search).get('preview') === '1' && (
        <div className="preview-banner" role="status">
          👀 معاينة بدون تسجيل — الحسابات والرسايل هنا تجريبية على جهازك
        </div>
      )}
      {/* ---------- sidebar ---------- */}
      <aside className="sidebar">
        <div className="side-header">
          <div className="me-row">
            {me && <Avatar user={me} size={44} showOnline={false} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="my-uname">@{me?.username}</div>
              <div className="my-bio">{me?.bio || (kind === 'local' ? 'وضع التجربة 🧪' : 'مجهول بالكامل 🕶️')}</div>
            </div>
            <button className="icon-btn" title="الإعدادات" onClick={() => { setBioDraft(me?.bio ?? ''); setSettingsOpen(true); }}>
              {Icon.gear}
            </button>
          </div>
          <div className="search-box">
            <span className="s-icon">{Icon.search}</span>
            <input
              className="field"
              placeholder="دوّر باليوزرنيم… @sara"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              dir="auto"
            />
            {search && (
              <button className="clear-btn" onClick={() => setSearch('')}>✕</button>
            )}
          </div>
        </div>

        <div className="side-tabs">
          <button className={tab === 'chats' ? 'active' : ''} onClick={() => setTab('chats')}>
            💬 المحادثات{totalUnread > 0 && <span className="badge">{totalUnread}</span>}
          </button>
          <button className={tab === 'discover' ? 'active' : ''} onClick={() => setTab('discover')}>
            🔭 اكتشف الناس
          </button>
          <button className={tab === 'requests' ? 'active' : ''} onClick={() => setTab('requests')}>
            👥 الطلبات{incomingRequests.length > 0 && <span className="badge red">{incomingRequests.length}</span>}
          </button>
        </div>

        <div className="user-list">
          {tab === 'chats' && (
            <>
              {chatUsers.withMsgs
                .filter((x) => !q || x.u.username.includes(q))
                .map((x) => renderUserRow(x.u, true))}
              {chatUsers.friendsNoMsg.filter((u) => !q || u.username.includes(q)).length > 0 && (
                <div className="section-title">👥 أصدقاؤك — لسه مكلمتهمش</div>
              )}
              {chatUsers.friendsNoMsg
                .filter((u) => !q || u.username.includes(q))
                .map((u) => renderUserRow(u, true))}
              {chatUsers.withMsgs.length === 0 && chatUsers.friendsNoMsg.length === 0 && (
                <div className="empty-state">
                  <span className="big">💬</span>
                  لسه مفيش محادثات…<br />
                  روح تبويب «اكتشف الناس» وضيف أول صديق 🎉
                </div>
              )}
            </>
          )}

          {tab === 'discover' && (
            <>
              <div className="section-title">🌍 الناس على همس ({filteredDiscover.length})</div>

              <div className="section-title">💜 أصدقاؤك ({discoverFriends.length})</div>
              {discoverFriends.map(renderDiscoverRow)}
              {discoverFriends.length === 0 && (
                <div className="empty-hint">
                  لسه مفيش أصدقاء هنا — دور على حد باليوزرنيم واضغط «أضيف صديق» ✨
                </div>
              )}

              <div className="section-title">🔭 باقي المستخدمين ({discoverOtherUsers.length})</div>
              {discoverOtherUsers.map(renderDiscoverRow)}
              {filteredDiscover.length === 0 && (
                <div className="empty-state">
                  <span className="big">🔍</span>
                  {q ? `مفيش حد باليوزرنيم ده… جرّب @${q}` : 'لسه مفيش ناس تانية على الموقع. شارك التطبيق مع صحابك يظهروا هنا فوراً 🎉'}
                </div>
              )}
            </>
          )}

          {tab === 'requests' && (
            <>
              <div className="section-title">📥 طلبات جاية ({incomingRequests.length})</div>
              {incomingRequests.map((f) => {
                const u = userById.get(f.requesterId);
                if (!u) return null;
                return (
                  <div className="request-card" key={f.id}>
                    <Avatar user={u} size={42} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, direction: 'ltr', textAlign: 'start' }}>@{u.username}</div>
                      <div style={{ color: 'var(--muted)', fontSize: 12, fontWeight: 700 }}>عايز يبقى صديقك • {timeAgoShort(f.createdAt)}</div>
                    </div>
                    <div className="r-actions">
                      <button className="btn btn-primary btn-sm" onClick={() => void handleRespond(f, true)}>قبول ✅</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => void handleRespond(f, false)}>رفض</button>
                    </div>
                  </div>
                );
              })}
              {incomingRequests.length === 0 && (
                <div className="empty-state"><span className="big">📭</span>مفيش طلبات جديدة</div>
              )}
              <div className="section-title">📤 طلبات بعتها</div>
              {friendships
                .filter((f) => f.status === 'pending' && f.requesterId === me?.id)
                .map((f) => {
                  const u = userById.get(f.addresseeId);
                  if (!u) return null;
                  return (
                    <div className="request-card" key={f.id}>
                      <Avatar user={u} size={42} />
                      <div>
                        <div style={{ fontWeight: 800, direction: 'ltr', textAlign: 'start' }}>@{u.username}</div>
                        <div style={{ color: 'var(--muted)', fontSize: 12, fontWeight: 700 }}>مستني القبول ⏳</div>
                      </div>
                      <div className="r-actions">
                        <button className="btn btn-ghost btn-sm" onClick={() => void handleRespond(f, false)}>إلغاء</button>
                      </div>
                    </div>
                  );
                })}
              <div className="section-title">💜 أصدقاؤك ({friendships.filter((f) => f.status === 'accepted').length})</div>
              {friendships
                .filter((f) => f.status === 'accepted')
                .map((f) => {
                  const otherId = f.requesterId === me?.id ? f.addresseeId : f.requesterId;
                  const u = userById.get(otherId);
                  if (!u) return null;
                  return (
                    <div className="request-card" key={f.id}>
                      <Avatar user={u} size={42} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 800, direction: 'ltr', textAlign: 'start' }}>@{u.username}</div>
                        <div style={{ color: 'var(--muted)', fontSize: 12, fontWeight: 700 }}>{formatLastSeen(u, me?.id ?? '')}</div>
                      </div>
                      <div className="r-actions">
                        <button className="btn btn-primary btn-sm" onClick={() => openChat(u)}>شات 💬</button>
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={async () => { await backend.removeFriendship(f.id); toast('اتحذف من الأصدقاء'); void refresh(); }}
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  );
                })}
            </>
          )}
        </div>
      </aside>

      {/* ---------- chat pane ---------- */}
      <main className={`chat-pane ${activeChatId ? 'open' : ''}`}>
        <div className="chat-pattern" />
        {activeUser ? (
          <>
            <div className="chat-header">
              <button className="icon-btn back-btn" onClick={() => setActiveChatId(null)}>{Icon.back}</button>
              <button
                style={{ display: 'contents' }}
                onClick={() => setProfileView(activeUser)}
                title="عرض البروفايل"
              >
                <Avatar user={activeUser} size={42} />
              </button>
              <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => setProfileView(activeUser)}>
                <div className="h-name">@{activeUser.username}</div>
                <div className={`h-sub ${typingFrom === activeUser.id ? 'typing' : isOnline(activeUser) ? 'online' : ''}`}>
                  {typingFrom === activeUser.id
                    ? 'يكتب الآن… ✍️'
                    : formatLastSeen(activeUser, me?.id ?? '')}
                </div>
              </div>
              {activeFriendship?.status === 'accepted' ? (
                <span className="chip" style={{ fontSize: 12 }}>💜 أصدقاء</span>
              ) : activeFriendship?.requesterId === me?.id ? (
                <span className="chip" style={{ fontSize: 12 }}>⏳ طلبك اتبعت</span>
              ) : activeFriendship ? (
                <button className="btn btn-primary btn-sm" onClick={() => void handleRespond(activeFriendship, true)}>
                  قبول الصداقة ✅
                </button>
              ) : (
                <button className="btn btn-primary btn-sm" onClick={() => void handleAddFriend(activeUser)}>
                  ➕ أضيف صديق
                </button>
              )}
            </div>

            <div className="messages-scroll" ref={scrollRef}>
              <div className="messages-inner">
                {groupedMessages.length === 0 && (
                  <div className="no-chat" style={{ paddingTop: 60 }}>
                    <Avatar user={activeUser} size={84} />
                    <h2 style={{ direction: 'ltr' }}>@{activeUser.username}</h2>
                    <p>
                      {canChat
                        ? 'دي بداية كلامكم… قول أهلاً 👋'
                        : 'لازم تبقوا أصدقاء الأول عشان تتكلموا. ابعت طلب صداقة من فوق 👆'}
                    </p>
                    {canChat && (
                      <div className="suggest-chips">
                        {STARTERS.map((s) => (
                          <button key={s} onClick={() => void sendMessage(s)}>{s}</button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {groupedMessages.map((item) => {
                  if (item.type === 'date')
                    return <div className="date-sep" key={item.key}>{item.label}</div>;
                  const m = item.msg;
                  const mine = m.senderId === me?.id;
                  const deleted = m.deletedForAll;
                  return (
                    <div key={m.id} className={`msg-row ${mine ? 'mine' : 'theirs'}`}>
                      <div
                        className="bubble-wrap"
                        onClick={() => setShowActionsFor(showActionsFor === m.id ? null : m.id)}
                      >
                        <div className={`msg-actions ${(showActionsFor === m.id) ? 'force-show' : ''}`} style={showActionsFor === m.id ? { display: 'flex' } : undefined}>
                          {!deleted && (
                            <button onClick={(e) => { e.stopPropagation(); void navigator.clipboard?.writeText(m.body).then(() => toast('اتنسخت الرسالة 📋', 'ok')); }}>
                              نسخ 📋
                            </button>
                          )}
                          <button
                            className="danger"
                            onClick={(e) => { e.stopPropagation(); setConfirmDelete({ msg: m, mode: 'me' }); }}
                          >
                            حذف عندي 🗑️
                          </button>
                          {mine && !deleted && (
                            <button
                              className="danger"
                              onClick={(e) => { e.stopPropagation(); setConfirmDelete({ msg: m, mode: 'all' }); }}
                            >
                              حذف عند الكل 💥
                            </button>
                          )}
                        </div>
                        <div className={`bubble ${mine ? 'mine' : 'theirs'} ${deleted ? 'deleted' : ''}`}>
                          {deleted ? '🗑️ تم حذف هذه الرسالة' : m.body}
                          <div className="bubble-meta">
                            <span>{formatTime(m.createdAt)}</span>
                            {mine && !deleted && <Ticks read={!!m.readAt} />}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {typingFrom === activeUser.id && (
                  <div className="msg-row theirs">
                    <div className="bubble-wrap">
                      <div className="bubble theirs typing-bubble"><span /><span /><span /></div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            <div className="composer-wrap">
              {showEmoji && canChat && (
                <div className="emoji-bar">
                  {EMOJIS.map((e) => (
                    <button key={e} onClick={() => setComposer((c) => c + e)}>{e}</button>
                  ))}
                </div>
              )}
              {canChat ? (
                <div className="composer-inner">
                  <button className="icon-btn" title="إيموجي" onClick={() => setShowEmoji((v) => !v)}>{Icon.smile}</button>
                  <textarea
                    rows={1}
                    placeholder={`اكتب رسالة لـ @${activeUser.username}…`}
                    value={composer}
                    onChange={(e) => {
                      setComposer(e.target.value);
                      if (activeChatId) backend.sendTyping(activeChatId);
                      const t = e.target;
                      t.style.height = 'auto';
                      t.style.height = Math.min(t.scrollHeight, 120) + 'px';
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                  />
                  <button
                    className="send-btn"
                    disabled={!composer.trim()}
                    onClick={() => void sendMessage()}
                    title="إرسال"
                  >
                    {Icon.send}
                  </button>
                </div>
              ) : (
                <div className="composer-inner" style={{ justifyContent: 'center', padding: 16 }}>
                  <span style={{ color: 'var(--muted)', fontWeight: 800, fontSize: 14 }}>
                    {activeFriendship?.requesterId === me?.id
                      ? '⏳ مستني @' + activeUser.username + ' يقبل طلب الصداقة…'
                      : '👥 ضيف @' + activeUser.username + ' صديق الأول عشان تتكلموا'}
                  </span>
                  {!activeFriendship && (
                    <button className="btn btn-primary btn-sm" onClick={() => void handleAddFriend(activeUser)}>➕ أضيف صديق</button>
                  )}
                  {activeFriendship && activeFriendship.addresseeId === me?.id && (
                    <button className="btn btn-primary btn-sm" onClick={() => void handleRespond(activeFriendship, true)}>قبول ✅</button>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="no-chat">
            <div className="logo-badge" style={{ width: 96, height: 96, borderRadius: 30 }}>{Icon.chatLogo}</div>
            <h2>أهلاً بيك في همس 💜</h2>
            <p>
              كلام مجهول بالرسايل بس — من غير صور ولا أسماء حقيقية، باليوزرنيم بس 🕶️<br />
              اختار حد من القايمة على اليمين وابدأوا كلام، أو دوّر عليه باليوزرنيم 🔍
            </p>
            <div className="suggest-chips">
              <button onClick={() => setTab('discover')}>🔭 اكتشف الناس</button>
              <button onClick={() => setTab('requests')}>👥 طلبات الصداقة</button>
              <button onClick={() => { setSettingsOpen(true); setBioDraft(me?.bio ?? ''); }}>⚙️ عدّل بروفايلك</button>
            </div>
          </div>
        )}
      </main>

      {/* ---------- profile view modal ---------- */}
      {profileView && (
        <div className="modal-bg" onClick={() => setProfileView(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              <Avatar user={profileView} size={92} />
            </div>
            <h3 style={{ direction: 'ltr' }}>@{profileView.username}</h3>
            <p style={{ marginBottom: 4 }}>
              {profileView.bio || 'مجهول بالكامل 🕶️ من غير صور ولا اسم حقيقي'}
            </p>
            <div style={{ color: isOnline(profileView) ? 'var(--green)' : 'var(--muted)', fontWeight: 800, fontSize: 14 }}>
              {formatLastSeen(profileView, me?.id ?? '')}
            </div>
            <div className="modal-actions">
              <div className="row">
                <button className="btn btn-primary" onClick={() => { openChat(profileView); setProfileView(null); }}>💬 ابعت رسالة</button>
                <button className="btn btn-ghost" onClick={() => setProfileView(null)}>قفل</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- settings modal ---------- */}
      {settingsOpen && me && (
        <div className="modal-bg" onClick={() => setSettingsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>⚙️ بروفايلك</h3>
            <p>انت مجهول هنا: لا صورة ولا اسم حقيقي — اليوزرنيم بس هو هويتك.</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <Avatar user={me} size={56} showOnline={false} />
              <div>
                <div style={{ fontWeight: 900, fontSize: 18, direction: 'ltr', textAlign: 'start' }}>@{me.username}</div>
                <div style={{ color: 'var(--muted)', fontSize: 12.5, fontWeight: 700 }}>
                  {kind === 'local' ? '🧪 وضع التجربة (نفس الجهاز بس)' : '🌍 وضع حقيقي (كل الأجهزة)'}
                </div>
              </div>
            </div>
            <label className="lbl">نبذة قصيرة (اختياري — من غير صور)</label>
            <input
              className="field"
              placeholder="اكتب حاجة تعرّف بيها نفسك…"
              maxLength={120}
              value={bioDraft}
              onChange={(e) => setBioDraft(e.target.value)}
            />
            <div className="switch-row">
              <div>
                <div className="t">إخفاء آخر ظهور 🔒</div>
                <div className="d">الناس هتشوف «آخر ظهور مخفي» بدل وقتك</div>
              </div>
              <button
                className={`toggle ${me.hideLastSeen ? 'on' : ''}`}
                onClick={async () => {
                  try {
                    const p = await backend.updateProfile({ hideLastSeen: !me.hideLastSeen });
                    setMe(p);
                    toast(p.hideLastSeen ? 'آخر ظهورك بقى مخفي 🔒' : 'آخر ظهورك بقى ظاهر', 'ok');
                  } catch (e) {
                    toast(e instanceof Error ? e.message : 'حصلت مشكلة', 'err');
                  }
                }}
              />
            </div>
            <div className="modal-actions">
              <button
                className="btn btn-primary"
                onClick={async () => {
                  try {
                    const p = await backend.updateProfile({ bio: bioDraft });
                    setMe(p);
                    toast('اتحفظ البروفايل ✅', 'ok');
                    setSettingsOpen(false);
                  } catch (e) {
                    toast(e instanceof Error ? e.message : 'حصلت مشكلة', 'err');
                  }
                }}
              >
                حفظ التعديلات
              </button>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  await backend.signOut();
                  setSettingsOpen(false);
                }}
              >
                {Icon.logout} تسجيل الخروج
              </button>
              <button className="btn btn-ghost" onClick={() => setSettingsOpen(false)}>قفل</button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- delete confirm ---------- */}
      {confirmDelete && (
        <div className="modal-bg" onClick={() => setConfirmDelete(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>{confirmDelete.mode === 'all' ? '💥 حذف عند الكل؟' : '🗑️ حذف الرسالة؟'}</h3>
            <p>
              {confirmDelete.mode === 'all'
                ? 'الرسالة هتتمسح من عندك وعند الطرف التاني نهائي، وهتظهر مكانها «تم حذف هذه الرسالة».'
                : 'الرسالة هتتمسح من عندك انت بس، وهتفضل موجودة عند الطرف التاني.'}
            </p>
            <div className="modal-actions">
              <div className="row">
                <button className="btn btn-danger" onClick={() => void doDelete()}>أيوه، احذف</button>
                <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>لأ، سيبها</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Toasts toasts={toasts} />
    </div>
  );
}

function Toasts({ toasts }: { toasts: Array<{ id: number; text: string; kind: 'ok' | 'err' | '' }> }) {
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>
      ))}
    </div>
  );
}

/* ---------------- login screen ---------------- */
function LoginScreen({
  kind,
  onKindChange,
  backend,
  toast,
}: {
  kind: 'supabase' | 'local';
  onKindChange: (k: 'supabase' | 'local') => void;
  backend: ChatBackend;
  toast: (t: string, k?: 'ok' | 'err' | '') => void;
}) {
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [demoUsers, setDemoUsers] = useState<Profile[]>([]);
  const [newUsername, setNewUsername] = useState('');
  const [newUsernameErr, setNewUsernameErr] = useState<string | null>(null);

  useEffect(() => {
    if (kind === 'local' && backend instanceof LocalBackend) {
      setDemoUsers(backend.demoUsers());
    }
  }, [kind, backend]);

  const friendly = (e: unknown): string => {
    const msg = e instanceof Error ? e.message : String(e);
    if (/provider is not enabled|google.*not.*enabled|Unsupported provider/i.test(msg))
      return 'جوجل لسه مش مفعّل في Supabase. فعّله من الداشبورد (Authentication ← Providers ← Google) — الخطوات في README — أو ادخل بالإيميل تحت وهو شغال على طول 🌍';
    if (/Invalid login credentials/i.test(msg)) return 'الإيميل أو كلمة السر غلط. لو جديد اعمل حساب من تبويب «حساب جديد».';
    if (/already registered|already exists/i.test(msg)) return 'الإيميل ده مسجل خلاص، جرّب تسجيل الدخول.';
    if (/Email rate limit|rate limit/i.test(msg)) return 'استنى دقيقة وجرّب تاني (حد الإيميلات في Supabase).';
    return msg;
  };

  const doGuest = async () => {
    setError(null); setNotice(null); setLoading(true);
    try {
      await backend.signInAsGuest();
      setNotice('دخلت كزائر مجهول ✅ اختار يوزرنيمك وابدأ فوراً.');
    } catch (e) {
      setError(friendly(e));
    } finally {
      setLoading(false);
    }
  };

  const doGoogle = async () => {
    setError(null); setNotice(null); setLoading(true);
    try {
      await backend.signInWithGoogle();
      setNotice('بنحوّلك لجوجل… بعد ما تختار حسابك هترجع هنا تلقائياً 🔄');
    } catch (e) {
      setError(friendly(e));
    } finally {
      setLoading(false);
    }
  };

  const doEmail = async () => {
    setError(null); setNotice(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('اكتب إيميل صحيح زي name@gmail.com');
    if (password.length < 6) return setError('كلمة السر لازم تكون 6 حروف على الأقل');
    setLoading(true);
    try {
      if (authTab === 'signup') {
        await backend.signUpWithEmail(email, password);
        setNotice('اتعمل الحساب! لو طلب تأكيد إيميل دوس لينك التأكيد وبعدين ارجع… ولو دخلت على طول اختار يوزرنيمك 🎉');
      } else {
        await backend.signInWithEmail(email, password);
      }
    } catch (e) {
      setError(friendly(e));
    } finally {
      setLoading(false);
    }
  };

  const demoPick = async (id: string) => {
    setError(null); setLoading(true);
    try {
      await (backend as LocalBackend).demoLoginAs(id);
    } catch (e) {
      setError(friendly(e));
    } finally {
      setLoading(false);
    }
  };

  const demoNew = async () => {
    const v = validateUsername(newUsername);
    if (v) return setNewUsernameErr(v);
    setNewUsernameErr(null); setError(null); setLoading(true);
    try {
      await (backend as LocalBackend).demoLoginNew(newUsername);
    } catch (e) {
      setNewUsernameErr(friendly(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <div className="float-bubble" style={{ top: '12%', insetInlineStart: '6%' }}>أهلاً 👋</div>
      <div className="float-bubble" style={{ top: '22%', insetInlineEnd: '8%', animationDelay: '1s' }}>من غير صور 🕶️</div>
      <div className="float-bubble" style={{ bottom: '16%', insetInlineStart: '10%', animationDelay: '2s' }}>رسايل بس 💬</div>
      <div className="float-bubble" style={{ bottom: '10%', insetInlineEnd: '6%', animationDelay: '.5s' }}>آخر ظهور 👀</div>

      <div className="login-inner">
        <div className="logo-badge">{Icon.chatLogo}</div>
        <h1 className="app-title">همس</h1>
        <p className="app-sub">كلام مجهول بالرسايل بس — زي واتساب، بس باليوزرنيم 👀</p>

        <div className="feature-chips">
          <span className="chip">🕶️ مجهول بالكامل</span>
          <span className="chip">🚫 من غير صور</span>
          <span className="chip">@ يوزرنيم فريد</span>
          <span className="chip">👀 آخر ظهور</span>
          <span className="chip">🗑️ حذف رسايل</span>
          <span className="chip">👥 أصدقاء وطلبات</span>
        </div>

        <div className="login-card">
          <div className="mode-tabs">
            <button className={kind === 'supabase' ? 'active' : ''} onClick={() => onKindChange('supabase')}>
              🌍 حقيقي — كل الأجهزة
            </button>
            <button className={kind === 'local' ? 'active' : ''} onClick={() => onKindChange('local')}>
              🧪 تجريبي فوري
            </button>
          </div>

          {error && <div className="err-box" style={{ marginBottom: 12 }}>{error}</div>}
          {notice && <div className="ok-box" style={{ marginBottom: 12 }}>{notice}</div>}

          {kind === 'supabase' ? (
            <div className="stack">
              <button className="btn btn-primary" onClick={() => void doGuest()} disabled={loading} style={{ width: '100%' }}>
                {loading ? <span className="spinner" /> : '🕶️'}
                ادخل فوراً كزائر مجهول
              </button>
              <p className="hint" style={{ textAlign: 'center', margin: 0 }}>
                من غير جوجل ولا إيميل ولا كلمة سر — اختار يوزرنيم وابدأ. حساب الزائر محفوظ على المتصفح ده؛ لو بدّلت جهاز أو مسحت بيانات المتصفح مش هتقدر تسترجعه.
              </p>
              <div className="divider">أو سجّل دخول بحساب دائم</div>
              <button className="btn btn-google" onClick={() => void doGoogle()} disabled={loading}>
                {loading ? <span className="spinner" /> : Icon.googleG}
                الدخول بجوجل (Gmail)
              </button>
              <div className="divider">أو بالإيميل</div>
              <div className="auth-tabs">
                <button className={authTab === 'signin' ? 'active' : ''} onClick={() => setAuthTab('signin')}>تسجيل دخول</button>
                <button className={authTab === 'signup' ? 'active' : ''} onClick={() => setAuthTab('signup')}>حساب جديد</button>
              </div>
              <input
                className="field"
                type="email"
                dir="ltr"
                placeholder="name@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void doEmail()}
              />
              <input
                className="field"
                type="password"
                dir="ltr"
                placeholder="كلمة السر (6+ حروف)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void doEmail()}
              />
              <button className="btn btn-primary" onClick={() => void doEmail()} disabled={loading} style={{ width: '100%' }}>
                {loading ? <span className="spinner" /> : authTab === 'signup' ? 'اعمل حساب وادخل 🎉' : 'ادخل 🚀'}
              </button>
              <p className="hint">
                💡 الإيميل شغال على كل الأجهزة من دلوقتي. جوجل محتاج تفعيل مرة واحدة في Supabase + Google Cloud — الخطوات بالعربي في ملف README.
              </p>
            </div>
          ) : (
            <div className="stack">
              <p className="hint" style={{ margin: 0 }}>
                🧪 وضع التجربة: اختار يوزر تجريبي وادخل على طول. افتح التطبيق في تاب تاني وادخل بيوزر تاني — هتشوف الرسايل لحظة بلحظة بين التابين!
              </p>
              <div className="demo-grid">
                {demoUsers.map((u) => (
                  <button key={u.id} className="demo-user" onClick={() => void demoPick(u.id)} disabled={loading}>
                    <Avatar user={u} size={42} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="uname">@{u.username}</div>
                      <div className="ubio">{u.bio || 'يوزر تجريبي'}</div>
                    </div>
                    <span style={{ color: 'var(--muted)', fontWeight: 800 }}>ادخل ←</span>
                  </button>
                ))}
              </div>
              <div className="divider">أو اعمل يوزر تجريبي جديد</div>
              <input
                className="field"
                dir="ltr"
                placeholder="username جديد… (a-z, 0-9, _, .)"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void demoNew()}
              />
              {newUsernameErr && <div className="err-box">{newUsernameErr}</div>}
              <button className="btn btn-primary" onClick={() => void demoNew()} disabled={loading} style={{ width: '100%' }}>
                {loading ? <span className="spinner" /> : 'ادخل باليوزر الجديد 🎉'}
              </button>
              <p className="hint">التجريبي بيتحفظ على الجهاز ده بس (localStorage). عشان تكلم من موبايل تاني استخدم الوضع الحقيقي فوق 🌍</p>
            </div>
          )}
        </div>

        <p className="hint" style={{ textAlign: 'center', marginTop: 16 }}>
          🔒 مجهول بالكامل: مفيش صور بروفايل ولا أسماء حقيقية بتظهر لأي حد — اليوزرنيم بس.
        </p>
      </div>
    </div>
  );
}

/* ---------------- onboarding (choose username) ---------------- */
function Onboarding({
  backend,
  onDone,
}: {
  backend: ChatBackend;
  toast: (t: string, k?: 'ok' | 'err' | '') => void;
  onDone: () => Promise<void>;
}) {
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>('idle');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => {
    const name = normalizeUsername(username);
    if (!name) { setStatus('idle'); setSuggestions([]); return; }
    const v = validateUsername(name);
    if (v) { setStatus('invalid'); setErrMsg(v); setSuggestions([]); return; }
    setStatus('checking');
    const t = window.setTimeout(async () => {
      try {
        const ok = await backend.isUsernameAvailable(name);
        if (ok) {
          setStatus('ok'); setErrMsg(null); setSuggestions([]);
        } else {
          setStatus('taken');
          setErrMsg('اليوزرنيم ده متاخد خلاص — مفيش اتنين بنفس اليوزرنيم!');
          setSuggestions(suggestUsernames(name, () => false));
        }
      } catch {
        setStatus('idle');
      }
    }, 450);
    return () => window.clearTimeout(t);
  }, [username, backend]);

  const create = async () => {
    setErrMsg(null); setLoading(true);
    try {
      await backend.createProfile(normalizeUsername(username), bio);
      await onDone();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'حصلت مشكلة';
      setErrMsg(msg);
      if (/متاخد/.test(msg)) setStatus('taken');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <div className="login-inner">
        <div className="logo-badge" style={{ width: 68, height: 68, borderRadius: 20 }}>{Icon.chatLogo}</div>
        <h1 className="app-title" style={{ fontSize: 38 }}>اختار يوزرنيمك 🎉</h1>
        <p className="app-sub">دي هويتك الوحيدة هنا — مجهول بالكامل، من غير صورة ولا اسم حقيقي</p>
        <div className="login-card">
          <label className="lbl">اليوزرنيم (فريد — مفيش اتنين زيه)</label>
          <input
            className="field"
            dir="ltr"
            placeholder="sara_ahmed"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && status === 'ok' && void create()}
            autoFocus
          />
          {status === 'checking' && <div className="username-status wait">بنفحص اليوزرنيم… 🔍</div>}
          {status === 'ok' && <div className="username-status ok">✅ اليوزرنيم ده فاضي ومتاح ليك!</div>}
          {(status === 'taken' || status === 'invalid') && errMsg && (
            <div className="username-status bad">⚠️ {errMsg}</div>
          )}
          {suggestions.length > 0 && (
            <div>
              <div className="hint" style={{ marginTop: 8 }}>جرّب دول بدل:</div>
              <div className="suggest-btns">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => setUsername(s)}>@{s}</button>
                ))}
              </div>
            </div>
          )}
          <label className="lbl" style={{ marginTop: 16 }}>نبذة قصيرة (اختياري)</label>
          <input
            className="field"
            placeholder="اكتب حاجة خفيفة عنك…"
            maxLength={120}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
          <button
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 18 }}
            disabled={status !== 'ok' || loading}
            onClick={() => void create()}
          >
            {loading ? <span className="spinner" /> : 'يلا نبدأ الكلام 🚀'}
          </button>
          <p className="hint" style={{ marginTop: 12, textAlign: 'center' }}>
            حروف إنجليزية وأرقام و _ و . بس — من 3 لـ 20 حرف.
          </p>
        </div>
      </div>
    </div>
  );
}
