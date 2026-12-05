import type {
  ChatBackend,
  BackendEvents,
  Profile,
  Message,
  Friendship,
} from './types';
import { normalizeUsername, uid } from './utils';

/**
 * وضع التجربة الفوري: البيانات في localStorage + BroadcastChannel.
 * بيشتغل بين التابات على نفس الجهاز (جرّب تفتح تابين وتدخل بيوزرين مختلفين)
 * لكنه مش بيسينك بين أجهزة مختلفة — ده شغل الوضع الحقيقي (Supabase).
 */

const KEY = 'hams_demo_v2';

interface DB {
  profiles: Profile[];
  friendships: Friendship[];
  messages: Message[];
  /** Legacy field ignored; sessions are tab-local via sessionStorage. */
  sessionId?: string | null;
}

function minutesAgo(m: number): string {
  return new Date(Date.now() - m * 60000).toISOString();
}

function seed(): DB {
  const ids: Record<string, string> = {
    sara: uid(),
    omar: uid(),
    layla: uid(),
    nour: uid(),
    youssef: uid(),
  };
  const mk = (username: string, bio: string, lastSeenMin: number): Profile => ({
    id: ids[username.split('_')[0]],
    username,
    bio,
    lastSeenAt: minutesAgo(lastSeenMin),
    hideLastSeen: false,
    createdAt: minutesAgo(60 * 24 * 30),
  });
  const profiles: Profile[] = [
    mk('sara_ahmed', 'بحب الكلام الحلو ✨', 0),
    mk('omar_khaled', 'مجهول بس موجود', 4),
    mk('layla_m', '', 35),
    mk('nour99', 'أهلاً بيكم 👋', 60 * 5),
    mk('youssef_7', '', 60 * 26),
  ];
  // fix ids mapping explicitly
  profiles[0].id = ids.sara;
  profiles[1].id = ids.omar;
  profiles[2].id = ids.layla;
  profiles[3].id = ids.nour;
  profiles[4].id = ids.youssef;

  const fr = (
    a: string,
    b: string,
    status: Friendship['status'],
    mins: number,
  ): Friendship => ({
    id: uid(),
    requesterId: a,
    addresseeId: b,
    status,
    createdAt: minutesAgo(mins),
  });

  const msg = (
    s: string,
    r: string,
    body: string,
    minsAgo: number,
    read = true,
  ): Message => ({
    id: uid(),
    senderId: s,
    receiverId: r,
    body,
    readAt: read ? minutesAgo(minsAgo - 1) : null,
    deletedForAll: false,
    deletedFor: [],
    createdAt: minutesAgo(minsAgo),
  });

  const friendships: Friendship[] = [
    fr(ids.sara, ids.omar, 'accepted', 60 * 24 * 3),
    fr(ids.sara, ids.layla, 'accepted', 60 * 24 * 2),
    fr(ids.nour, ids.sara, 'pending', 60 * 3),
  ];

  const messages: Message[] = [
    msg(ids.sara, ids.omar, 'أهلاً يا عمر 👋 عامل إيه؟', 60 * 26),
    msg(ids.omar, ids.sara, 'أهلاً سارة! كله تمام، انتي عاملة إيه؟', 60 * 25),
    msg(ids.sara, ids.omar, 'الحمد لله 😊 جرّبت تطبيق همس؟ مجهول بالكامل من غير صور', 60 * 24),
    msg(ids.omar, ids.sara, 'أيوه! عجبني إنه باليوزرنيم بس، مفيش أسماء ولا صور', 60 * 20),
    msg(ids.sara, ids.omar, 'بالظبط، وكمان تقدر تحذف أي رسالة بعتها 🚀', 60 * 18),
    msg(ids.sara, ids.layla, 'ليلى! وحشتيني، فينِك من زمان؟', 60 * 5),
    msg(ids.layla, ids.sara, 'كنت مشغولة شوية، بس رجعت أهو 💜', 60 * 4),
    msg(ids.layla, ids.sara, 'بعتّلك طلب صداقة، اقبليه بقى 😄', 60 * 3, false),
  ];

  return { profiles, friendships, messages, sessionId: null };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DB;
      if (parsed && Array.isArray(parsed.profiles)) return parsed;
    }
  } catch {
    /* ignore */
  }
  const fresh = seed();
  save(fresh, false);
  return fresh;
}

function save(db: DB, broadcast = true) {
  localStorage.setItem(KEY, JSON.stringify(db));
  if (broadcast) {
    try {
      const ch = new BroadcastChannel('hams-demo-v2');
      ch.postMessage({ type: 'db-changed' });
      ch.close();
    } catch {
      /* ignore */
    }
  }
}

let typingThrottle = 0;

export class LocalBackend implements ChatBackend {
  kind = 'local' as const;
  private events: BackendEvents | null = null;
  private bc: BroadcastChannel | null = null;
  private storageHandler: ((e: StorageEvent) => void) | null = null;
  private authCbs = new Set<(id: string | null) => void>();

  constructor() {
    try {
      this.bc = new BroadcastChannel('hams-demo-v2');
      this.bc.onmessage = (e) => {
        if (e.data?.type === 'db-changed') this.events?.onChange();
        if (e.data?.type === 'typing') this.events?.onTyping(e.data.from);
      };
    } catch {
      /* ignore */
    }
    this.storageHandler = (e) => {
      if (e.key === KEY) this.events?.onChange();
    };
    window.addEventListener('storage', this.storageHandler);
  }

  private db(): DB {
    return load();
  }
  private get sessionId(): string | null {
    return sessionStorage.getItem('hams_demo_session_v2');
  }
  private set sessionId(id: string | null) {
    if (id) sessionStorage.setItem('hams_demo_session_v2', id);
    else sessionStorage.removeItem('hams_demo_session_v2');
  }
  private write(db: DB) {
    save(db);
  }

  async currentUserId() {
    return this.sessionId;
  }

  onAuthChange(cb: (id: string | null) => void) {
    this.authCbs.add(cb);
    cb(this.sessionId);
    return () => {
      this.authCbs.delete(cb);
    };
  }

  private emitAuth() {
    const id = this.sessionId;
    this.authCbs.forEach((cb) => cb(id));
  }

  /** دخول تجريبي: اختار شخصية موجودة */
  async demoLoginAs(profileId: string) {
    const db = this.db();
    const p = db.profiles.find((x) => x.id === profileId);
    if (!p) throw new Error('المستخدم التجريبي مش موجود');
    p.lastSeenAt = new Date().toISOString();
    this.sessionId = profileId;
    this.write(db);
    this.emitAuth();
  }

  /** دخول تجريبي: يوزر جديد */
  async demoLoginNew(username: string) {
    const name = normalizeUsername(username);
    const db = this.db();
    if (db.profiles.some((p) => p.username === name))
      throw new Error('اليوزرنيم ده متاخد خلاص، اختار واحد تاني');
    const profile: Profile = {
      id: uid(),
      username: name,
      bio: '',
      lastSeenAt: new Date().toISOString(),
      hideLastSeen: false,
      createdAt: new Date().toISOString(),
    };
    db.profiles.push(profile);
    this.sessionId = profile.id;
    this.write(db);
    this.emitAuth();
  }

  demoUsers(): Profile[] {
    return this.db().profiles;
  }

  async signInAsGuest(): Promise<void> {
    const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
    await this.demoLoginNew(`guest_${suffix}`);
  }

  async signInWithGoogle(): Promise<void> {
    throw new Error(
      'جوجل شغال في الوضع الحقيقي بس. فعّل وضع التجربة وادخل بيوزر تجريبي، أو فعّل Google في Supabase وادخل من الوضع الحقيقي.',
    );
  }
  async signInWithEmail(): Promise<void> {
    throw new Error('الإيميل شغال في الوضع الحقيقي. هنا اختار يوزر تجريبي من تحت.');
  }
  async signUpWithEmail(): Promise<void> {
    throw new Error('التسجيل بالإيميل شغال في الوضع الحقيقي.');
  }

  async signOut() {
    const db = this.db();
    this.sessionId = null;
    this.write(db);
    this.emitAuth();
  }

  async getMyProfile() {
    const db = this.db();
    return db.profiles.find((p) => p.id === this.sessionId) ?? null;
  }

  async isUsernameAvailable(username: string, exceptId?: string) {
    const name = normalizeUsername(username);
    return !this.db().profiles.some(
      (p) => p.username === name && p.id !== exceptId,
    );
  }

  async createProfile(username: string, bio: string) {
    return this.demoLoginNew(username).then(async () => {
      const db = this.db();
      const p = db.profiles.find((x) => x.id === this.sessionId)!;
      p.bio = bio;
      this.write(db);
      return p;
    });
  }

  async updateProfile(patch: Partial<Pick<Profile, 'bio' | 'hideLastSeen'>>) {
    const db = this.db();
    const p = db.profiles.find((x) => x.id === this.sessionId);
    if (!p) throw new Error('لازم تسجل دخول الأول');
    Object.assign(p, patch);
    this.write(db);
    return p;
  }

  async listUsers() {
    const db = this.db();
    return db.profiles.filter((p) => p.id !== this.sessionId);
  }

  async listFriendships() {
    const db = this.db();
    return db.friendships.filter(
      (f) => f.requesterId === this.sessionId || f.addresseeId === this.sessionId,
    );
  }

  async sendFriendRequest(toId: string) {
    const db = this.db();
    const me = this.sessionId!;
    const exists = db.friendships.some(
      (f) =>
        (f.requesterId === me && f.addresseeId === toId) ||
        (f.requesterId === toId && f.addresseeId === me),
    );
    if (exists) throw new Error('في طلب صداقة بينكم خلاص');
    db.friendships.push({
      id: uid(),
      requesterId: me,
      addresseeId: toId,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    this.write(db);
  }

  async respondFriendRequest(friendshipId: string, accept: boolean) {
    const db = this.db();
    const idx = db.friendships.findIndex((f) => f.id === friendshipId);
    if (idx < 0) return;
    if (accept) db.friendships[idx].status = 'accepted';
    else db.friendships.splice(idx, 1);
    this.write(db);
  }

  async removeFriendship(friendshipId: string) {
    const db = this.db();
    db.friendships = db.friendships.filter((f) => f.id !== friendshipId);
    this.write(db);
  }

  async listMyMessages() {
    const db = this.db();
    const me = this.sessionId;
    if (!me) return [];
    return db.messages
      .filter(
        (m) =>
          (m.senderId === me || m.receiverId === me) &&
          !m.deletedFor.includes(me),
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async sendMessage(toId: string, body: string) {
    const db = this.db();
    const me = this.sessionId!;
    const message: Message = {
      id: uid(),
      senderId: me,
      receiverId: toId,
      body: body.trim().slice(0, 4000),
      readAt: null,
      deletedForAll: false,
      deletedFor: [],
      createdAt: new Date().toISOString(),
    };
    db.messages.push(message);
    this.write(db);
    return message;
  }

  async markRead(otherId: string) {
    const db = this.db();
    const me = this.sessionId;
    let changed = false;
    db.messages.forEach((m) => {
      if (m.senderId === otherId && m.receiverId === me && !m.readAt) {
        m.readAt = new Date().toISOString();
        changed = true;
      }
    });
    if (changed) this.write(db);
  }

  async deleteForMe(messageId: string) {
    const db = this.db();
    const me = this.sessionId!;
    const m = db.messages.find((x) => x.id === messageId);
    if (!m) return;
    if (!m.deletedFor.includes(me)) m.deletedFor.push(me);
    this.write(db);
  }

  async deleteForEveryone(messageId: string) {
    const db = this.db();
    const m = db.messages.find((x) => x.id === messageId);
    if (!m) return;
    m.deletedForAll = true;
    m.body = '';
    this.write(db);
  }

  async touchPresence() {
    const db = this.db();
    const p = db.profiles.find((x) => x.id === this.sessionId);
    if (!p) return;
    p.lastSeenAt = new Date().toISOString();
    // presence: save silently without noisy broadcast loops (still broadcast rarely)
    localStorage.setItem(KEY, JSON.stringify(db));
  }

  sendTyping(_toId: string) {
    const now = Date.now();
    if (now - typingThrottle < 1500) return;
    typingThrottle = now;
    const db = this.db();
    try {
      const ch = new BroadcastChannel('hams-demo-v2');
      ch.postMessage({ type: 'typing', from: this.sessionId, to: _toId });
      ch.close();
    } catch {
      /* ignore */
    }
  }

  subscribe(events: BackendEvents) {
    this.events = events;
    // refresh my presence on subscribe
    this.touchPresence();
    return () => {
      this.events = null;
      try {
        this.bc?.close();
      } catch {
        /* ignore */
      }
      if (this.storageHandler)
        window.removeEventListener('storage', this.storageHandler);
    };
  }
}
