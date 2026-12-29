'use client';

import { loadSupabaseBrowserClient } from './supabaseLazy';

export type FriendshipStatus = 'pending' | 'accepted';

export interface FriendProfileBrief {
  id: string;
  displayName: string;
  discordUsername: string | null;
  avatarUrl: string | null;
}

export interface FriendshipItem {
  id: number;
  requesterId: string;
  addresseeId: string;
  status: FriendshipStatus;
  createdAt: string;
  peer: FriendProfileBrief;
}

export async function fetchMyFriendships(
  myUserId: string,
): Promise<FriendshipItem[]> {
  const client = await loadSupabaseBrowserClient();
  if (!client || !myUserId) return [];

  const { data, error } = await client
    .from('friendships')
    .select('id, requester_id, addressee_id, status, created_at')
    .or(`requester_id.eq.${myUserId},addressee_id.eq.${myUserId}`)
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data) || data.length === 0) return [];

  const peerIds = Array.from(
    new Set(
      data.map((row) =>
        row.requester_id === myUserId ? String(row.addressee_id) : String(row.requester_id),
      ),
    ),
  );

  const profilesRes = await client
    .from('profiles')
    .select('id, display_name, discord_username, avatar_url')
    .in('id', peerIds);

  const profileMap = new Map<string, FriendProfileBrief>();
  if (!profilesRes.error && Array.isArray(profilesRes.data)) {
    for (const p of profilesRes.data) {
      profileMap.set(String(p.id), {
        id: String(p.id),
        displayName: typeof p.display_name === 'string' ? p.display_name : 'Гравець',
        discordUsername:
          typeof p.discord_username === 'string' ? p.discord_username : null,
        avatarUrl: typeof p.avatar_url === 'string' ? p.avatar_url : null,
      });
    }
  }

  return data.map((row) => {
    const requesterId = String(row.requester_id);
    const addresseeId = String(row.addressee_id);
    const peerId = requesterId === myUserId ? addresseeId : requesterId;
    return {
      id: Number(row.id),
      requesterId,
      addresseeId,
      status: row.status === 'accepted' ? 'accepted' : 'pending',
      createdAt: String(row.created_at ?? ''),
      peer: profileMap.get(peerId) ?? {
        id: peerId,
        displayName: 'Гравець',
        discordUsername: null,
        avatarUrl: null,
      },
    };
  });
}

export async function sendFriendRequestDb(
  myUserId: string,
  targetUserId: string,
): Promise<{ ok: boolean; errorUk?: string }> {
  const client = await loadSupabaseBrowserClient();
  if (!client) return { ok: false, errorUk: 'Supabase недоступний' };

  const { error } = await client.from('friendships').insert({
    requester_id: myUserId,
    addressee_id: targetUserId,
    status: 'pending',
  });

  if (error) {
    if (error.code === '23505') {
      return { ok: false, errorUk: 'Запит уже надіслано або ви вже друзі' };
    }
    return { ok: false, errorUk: 'Не вдалося надіслати запит у друзі' };
  }
  return { ok: true };
}

export async function acceptFriendRequestDb(
  friendshipId: number,
): Promise<{ ok: boolean; errorUk?: string }> {
  const client = await loadSupabaseBrowserClient();
  if (!client) return { ok: false, errorUk: 'Supabase недоступний' };

  const { error } = await client
    .from('friendships')
    .update({ status: 'accepted', updated_at: new Date().toISOString() })
    .eq('id', friendshipId);

  if (error) return { ok: false, errorUk: 'Не вдалося прийняти запит' };
  return { ok: true };
}

export async function removeFriendshipDb(
  friendshipId: number,
): Promise<{ ok: boolean; errorUk?: string }> {
  const client = await loadSupabaseBrowserClient();
  if (!client) return { ok: false, errorUk: 'Supabase недоступний' };

  const { error } = await client.from('friendships').delete().eq('id', friendshipId);
  if (error) return { ok: false, errorUk: 'Не вдалося видалити запис' };
  return { ok: true };
}
