import { supabase } from './supabaseClient';
import type {
  ChatBackend,
  BackendEvents,
  Profile,
  Message,
  Friendship,
} from './types';
import { normalizeUsername } from './utils';

interface ProfileRow {
  id: string;
  username: string;
  bio: string;
  last_seen_at: string;
  hide_last_seen: boolean;
  created_at: string;
}
interface MessageRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
  read_at: string | null;
  deleted_for_all: boolean;
  deleted_for: string[] | null;
  created_at: string;
}
interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: Friendship['status'];
  created_at: string;
}

const toProfile = (r: ProfileRow): Profile => ({
  id: r.id,
  username: r.username,
  bio: r.bio ?? '',
  lastSeenAt: r.last_seen_at,
  hideLastSeen: r.hide_last_seen,
  createdAt: r.created_at,
});
const toMessage = (r: MessageRow): Message => ({
  id: r.id,
  senderId: r.sender_id,
  receiverId: r.receiver_id,
  body: r.body,
  readAt: r.read_at,
  deletedForAll: r.deleted_for_all,
  deletedFor: r.deleted_for ?? [],
  createdAt: r.created_at,
});
const toFriendship = (r: FriendshipRow): Friendship => ({
  id: r.id,
  requesterId: r.requester_id,
  addresseeId: r.addressee_id,
  status: r.status,
  createdAt: r.created_at,
});

let typingThrottle = 0;

export class SupabaseBackend implements ChatBackend {
  kind = 'supabase' as const;
  private typingChannel: ReturnType<typeof supabase.channel> | null = null;
  private typingTarget: string | null = null;

  async currentUserId() {
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  }

  onAuthChange(cb: (id: string | null) => void) {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      cb(session?.user?.id ?? null);
    });
    return () => data.subscription.unsubscribe();
  }

  async signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname,
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    });
    if (error) throw error;
  }

  async signInAsGuest() {
    // The project has email auto-confirm enabled. Use a random, non-routable-in-practice
    // alias and strong random password so guests get a real authenticated Supabase session
    // without entering personal information. Supabase persists the session in this browser.
    const nonce = crypto.randomUUID();
    const email = `guest-${nonce}@example.com`;
    const password = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (!data.session) {
      throw new Error('الدخول السريع محتاج تأكيد تلقائي للإيميل في إعدادات الموقع. جرّب الإيميل أو الوضع التجريبي مؤقتاً.');
    }
  }

  async signInWithEmail(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
  }

  async signUpWithEmail(email: string, password: string) {
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) throw error;
  }

  async signOut() {
    await supabase.auth.signOut();
  }

  async getMyProfile() {
    const uid = await this.currentUserId();
    if (!uid) return null;
    const { data, error } = await supabase
      .from('hams_profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    if (error) throw error;
    return data ? toProfile(data as ProfileRow) : null;
  }

  async isUsernameAvailable(username: string, exceptId?: string) {
    const name = normalizeUsername(username);
    const { data, error } = await supabase
      .from('hams_profiles')
      .select('id')
      .eq('username', name)
      .maybeSingle();
    if (error) throw error;
    if (!data) return true;
    return !!exceptId && data.id === exceptId;
  }

  async createProfile(username: string, bio: string) {
    const uid = await this.currentUserId();
    if (!uid) throw new Error('لازم تسجل دخول الأول');
    const row = {
      id: uid,
      username: normalizeUsername(username),
      bio: (bio ?? '').slice(0, 120),
      last_seen_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('hams_profiles')
      .insert(row)
      .select()
      .single();
    if (error) {
      if ((error as { code?: string }).code === '23505')
        throw new Error('اليوزرنيم ده متاخد خلاص، اختار واحد تاني');
      throw error;
    }
    return toProfile(data as ProfileRow);
  }

  async updateProfile(patch: Partial<Pick<Profile, 'bio' | 'hideLastSeen'>>) {
    const uid = await this.currentUserId();
    if (!uid) throw new Error('لازم تسجل دخول الأول');
    const row: Record<string, unknown> = {};
    if (patch.bio !== undefined) row.bio = patch.bio.slice(0, 120);
    if (patch.hideLastSeen !== undefined) row.hide_last_seen = patch.hideLastSeen;
    const { data, error } = await supabase
      .from('hams_profiles')
      .update(row)
      .eq('id', uid)
      .select()
      .single();
    if (error) throw error;
    return toProfile(data as ProfileRow);
  }

  async listUsers() {
    const me = await this.currentUserId();
    const { data, error } = await supabase
      .from('hams_profiles')
      .select('*')
      .order('username', { ascending: true })
      .limit(500);
    if (error) throw error;
    return (data ?? [])
      .map((r) => toProfile(r as ProfileRow))
      .filter((p) => p.id !== me);
  }

  async listFriendships() {
    const me = await this.currentUserId();
    if (!me) return [];
    const { data, error } = await supabase
      .from('hams_friendships')
      .select('*')
      .or(`requester_id.eq.${me},addressee_id.eq.${me}`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => toFriendship(r as FriendshipRow));
  }

  async sendFriendRequest(toId: string) {
    const me = await this.currentUserId();
    if (!me) throw new Error('لازم تسجل دخول الأول');
    const { error } = await supabase
      .from('hams_friendships')
      .insert({ requester_id: me, addressee_id: toId, status: 'pending' });
    if (error) {
      if ((error as { code?: string }).code === '23505')
        throw new Error('في طلب صداقة بينكم خلاص');
      throw error;
    }
  }

  async respondFriendRequest(friendshipId: string, accept: boolean) {
    if (accept) {
      const { error } = await supabase
        .from('hams_friendships')
        .update({ status: 'accepted' })
        .eq('id', friendshipId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from('hams_friendships')
        .delete()
        .eq('id', friendshipId);
      if (error) throw error;
    }
  }

  async removeFriendship(friendshipId: string) {
    const { error } = await supabase
      .from('hams_friendships')
      .delete()
      .eq('id', friendshipId);
    if (error) throw error;
  }

  async listMyMessages() {
    const me = await this.currentUserId();
    if (!me) return [];
    const { data, error } = await supabase
      .from('hams_messages')
      .select('*')
      .or(`sender_id.eq.${me},receiver_id.eq.${me}`)
      .order('created_at', { ascending: true })
      .limit(2000);
    if (error) throw error;
    return (data ?? [])
      .map((r) => toMessage(r as MessageRow))
      .filter((m) => !m.deletedFor.includes(me));
  }

  async sendMessage(toId: string, body: string) {
    const me = await this.currentUserId();
    if (!me) throw new Error('لازم تسجل دخول الأول');
    const { data, error } = await supabase
      .from('hams_messages')
      .insert({
        sender_id: me,
        receiver_id: toId,
        body: body.trim().slice(0, 4000),
      })
      .select()
      .single();
    if (error) throw error;
    return toMessage(data as MessageRow);
  }

  async markRead(otherId: string) {
    const me = await this.currentUserId();
    if (!me) return;
    await supabase
      .from('hams_messages')
      .update({ read_at: new Date().toISOString() })
      .eq('sender_id', otherId)
      .eq('receiver_id', me)
      .is('read_at', null);
  }

  async deleteForMe(messageId: string) {
    const me = await this.currentUserId();
    if (!me) return;
    const { data } = await supabase
      .from('hams_messages')
      .select('deleted_for')
      .eq('id', messageId)
      .single();
    const current: string[] = (data?.deleted_for as string[]) ?? [];
    if (!current.includes(me)) current.push(me);
    await supabase
      .from('hams_messages')
      .update({ deleted_for: current })
      .eq('id', messageId);
  }

  async deleteForEveryone(messageId: string) {
    await supabase
      .from('hams_messages')
      .update({ deleted_for_all: true, body: '' })
      .eq('id', messageId);
  }

  async touchPresence() {
    const me = await this.currentUserId();
    if (!me) return;
    await supabase
      .from('hams_profiles')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('id', me);
  }

  private pairChannel() {
    return 'hams-typing-global';
  }

  sendTyping(toId: string) {
    const now = Date.now();
    if (now - typingThrottle < 1500) return;
    typingThrottle = now;
    void (async () => {
      const me = await this.currentUserId();
      if (!me) return;
      if (!this.typingChannel) {
        this.typingTarget = toId;
        this.typingChannel = supabase.channel(this.pairChannel());
        await this.typingChannel.subscribe();
      }
      await this.typingChannel.send({
        type: 'broadcast',
        event: 'typing',
        payload: { from: me, to: toId },
      });
    })();
  }

  subscribe(events: BackendEvents) {
    let cancelled = false;
    const channel = supabase
      .channel('hams-realtime-' + Math.random().toString(36).slice(2))
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hams_messages' },
        () => events.onChange(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hams_friendships' },
        () => events.onChange(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hams_profiles' },
        () => events.onChange(),
      )
      .on('broadcast', { event: 'typing' }, (payload) => {
        const from = (payload.payload as { from?: string })?.from;
        if (from) events.onTyping(from);
      })
      .subscribe();

    const typingCh = supabase
      .channel('hams-typing-global')
      .on('broadcast', { event: 'typing' }, (payload) => {
        const p = payload.payload as { from?: string; to?: string };
        if (p?.from) events.onTyping(p.from);
      })
      .subscribe();
    void cancelled;

    // Polling fallback every 20s keeps things fresh even if realtime drops
    const poll = window.setInterval(() => events.onChange(), 20000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
      void supabase.removeChannel(typingCh);
    };
  }
}
