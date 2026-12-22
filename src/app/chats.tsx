import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { NewGroup } from '@/components/newgroup';
import { AppShell } from '@/components/shell';
import { Avatar, Btn, s } from '@/components/ui';
import { useAuth } from '@/context/auth';
import { lastMessageLabel } from '@/lib/media';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

type Row = {
  id: string;
  title: string;
  avatar: string | null;
  lastMessage: string;
  lastAt: string | null;
};
type Person = { id: string; username: string; avatar_url: string | null };

function formatTime(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

export default function ChatsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const me = session?.user.id;

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (!me) return;
    const { data, error: err } = await supabase
      .from('conversation_members')
      .select(
        'conversation_id, conversations(id, is_group, name, conversation_members(user_id, profiles(username, avatar_url)))'
      )
      .eq('user_id', me);
    if (err) {
      setError('Impossible de charger les conversations.');
      setLoading(false);
      return;
    }
    const convs: any[] = (data ?? []).map((d: any) => d.conversations).filter(Boolean);
    const ids = convs.map((c) => c.id);

    const last: Record<string, { content: string; kind: string; created_at: string }> = {};
    if (ids.length) {
      const { data: msgs } = await supabase
        .from('messages')
        .select('conversation_id, content, kind, created_at')
        .in('conversation_id', ids)
        .order('created_at', { ascending: false })
        .limit(300);
      for (const m of msgs ?? []) if (!last[m.conversation_id]) last[m.conversation_id] = m;
    }

    const built: Row[] = convs.map((c) => {
      const others = (c.conversation_members ?? []).filter((m: any) => m.user_id !== me);
      const names = others.map((m: any) => m.profiles?.username).filter(Boolean);
      return {
        id: c.id,
        title: c.name || names.join(', ') || 'Conversation',
        avatar: others.length === 1 ? others[0].profiles?.avatar_url ?? null : null,
        lastMessage: last[c.id] ? lastMessageLabel(last[c.id]) : 'Aucun message',
        lastAt: last[c.id]?.created_at ?? null,
      };
    });
    built.sort((a, b) => (b.lastAt ?? '').localeCompare(a.lastAt ?? ''));
    setRows(built);
    setLoading(false);
  }, [me]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel('chats-list')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me, load]);

  useEffect(() => {
    const q = query.trim().replace(/[%_]/g, '');
    if (q.length < 2 || !me) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .ilike('username', `%${q}%`)
        .neq('id', me)
        .limit(8);
      setResults((data as Person[]) ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [query, me]);

  async function openWith(person: Person) {
    setError('');
    const { data, error: err } = await supabase.rpc('start_direct_chat', { other_user: person.id });
    if (err || !data) {
      setError("Impossible d'ouvrir la conversation.");
      return;
    }
    setQuery('');
    setResults([]);
    router.push({ pathname: '/chat/[id]', params: { id: data as string } });
  }

  const searching = query.trim().length >= 2;

  return (
    <AppShell active="chats" title="Messages">
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TextInput
          style={[s.input, { flex: 1 }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Trouver quelqu'un par son nom d'utilisateur"
          placeholderTextColor="#78849C"
          autoCapitalize="none"
        />
        <Btn label={creating ? 'Fermer' : '👥 Groupe'} onPress={() => setCreating(!creating)} />
      </View>
      {creating && me && (
        <NewGroup
          me={me}
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            router.push({ pathname: '/chat/[id]', params: { id } });
          }}
        />
      )}
      {error !== '' && <Text style={s.err}>{error}</Text>}

      {searching ? (
        results.length === 0 ? (
          <Text style={s.muted}>Aucun utilisateur trouvé.</Text>
        ) : (
          results.map((p) => (
            <Pressable key={p.id} style={rowStyle} onPress={() => openWith(p)}>
              <Avatar name={p.username} url={p.avatar_url} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{p.username}</Text>
                <Text style={{ color: C.muted, fontSize: 12 }}>Démarrer une conversation</Text>
              </View>
            </Pressable>
          ))
        )
      ) : loading ? (
        <ActivityIndicator color={C.soft} style={{ marginTop: 30 }} />
      ) : rows.length === 0 ? (
        <Text style={s.muted}>
          Aucune conversation pour l'instant. Cherchez un nom d'utilisateur ci-dessus pour écrire à
          quelqu'un.
        </Text>
      ) : (
        rows.map((r) => (
          <Pressable
            key={r.id}
            style={rowStyle}
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: r.id } })}
          >
            <Avatar name={r.title} url={r.avatar} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{r.title}</Text>
              <Text numberOfLines={1} style={{ color: C.muted, fontSize: 12 }}>
                {r.lastMessage}
              </Text>
            </View>
            <Text style={{ color: '#78849D', fontSize: 10 }}>{formatTime(r.lastAt)}</Text>
          </Pressable>
        ))
      )}
    </AppShell>
  );
}

const rowStyle = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 12,
  paddingVertical: 12,
  borderBottomWidth: 1,
  borderBottomColor: '#202A40',
};
