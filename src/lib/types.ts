export interface Profile {
  id: string;
  username: string;
  bio: string;
  lastSeenAt: string; // ISO
  hideLastSeen: boolean;
  createdAt: string;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  body: string;
  readAt: string | null;
  deletedForAll: boolean;
  deletedFor: string[];
  createdAt: string;
}

export type FriendshipStatus = 'pending' | 'accepted' | 'blocked';

export interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: string;
}

export interface BackendEvents {
  onChange: () => void;
  onTyping: (fromUserId: string) => void;
}

export interface ChatBackend {
  kind: 'supabase' | 'local';
  /** returns current auth user id (supabase) or demo profile id (local), null if signed out */
  currentUserId(): Promise<string | null>;
  signInWithGoogle(): Promise<void>;
  /** Create a disposable, browser-persisted account without asking for an email/password. */
  signInAsGuest(): Promise<void>;
  signInWithEmail(email: string, password: string): Promise<void>;
  signUpWithEmail(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  onAuthChange(cb: (userId: string | null) => void): () => void;
  getMyProfile(): Promise<Profile | null>;
  isUsernameAvailable(username: string, exceptId?: string): Promise<boolean>;
  createProfile(username: string, bio: string): Promise<Profile>;
  updateProfile(patch: Partial<Pick<Profile, 'bio' | 'hideLastSeen'>>): Promise<Profile>;
  listUsers(): Promise<Profile[]>;
  listFriendships(): Promise<Friendship[]>;
  sendFriendRequest(toId: string): Promise<void>;
  respondFriendRequest(friendshipId: string, accept: boolean): Promise<void>;
  removeFriendship(friendshipId: string): Promise<void>;
  listMyMessages(): Promise<Message[]>;
  sendMessage(toId: string, body: string): Promise<Message>;
  markRead(otherId: string): Promise<void>;
  deleteForMe(messageId: string): Promise<void>;
  deleteForEveryone(messageId: string): Promise<void>;
  touchPresence(): Promise<void>;
  sendTyping(toId: string): void;
  subscribe(events: BackendEvents): () => void;
}
