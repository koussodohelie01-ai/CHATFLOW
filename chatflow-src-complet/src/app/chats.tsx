import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth';
import { lastMessageLabel } from '@/lib/media';
import { supabase } from '@/lib/supabase';

type Row = {
  id: string;
  title: string;
  lastMessage: string;
  lastAt: string | null;
};
type Person = { id: string; username: string };

const COLORS = ['#2479E8', '#A34EDD', '#E27691', '#16A085', '#E0903A'];
const colorFor = (t: string) => COLORS[(t.charCodeAt(0) || 0) % COLORS.length];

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
  const { session, loading: authLoading } = useAuth();
  const me = session?.user.id;

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !session) router.replace('/');
  }, [authLoading, session]);

  const load = useCallback(async () => {
    if (!me) return;
    const { data, error: err } = await supabase
      .from('conversation_members')
      .select(
        'conversation_id, conversations(id, is_group, name, conversation_members(user_id, profiles(username)))'
      )
      .eq('user_id', me);
    if (err) {
      setError('Impossible de charger les conversations.');
      setLoading(false);
      return;
    }
    const convs: any[] = (data ?? [])
      .map((d: any) => d.conversations)
      .filter(Boolean);
    const ids = convs.map((c) => c.id);

    const last: Record<string, { content: string; kind: string; created_at: string }> = {};
    if (ids.length) {
      const { data: msgs } = await supabase
        .from('messages')
        .select('conversation_id, content, kind, created_at')
        .in('conversation_id', ids)
        .order('created_at', { ascending: false })
        .limit(300);
      for (const m of msgs ?? []) {
        if (!last[m.conversation_id]) last[m.conversation_id] = m;
      }
    }

    const built: Row[] = convs.map((c) => {
      const others = (c.conversation_members ?? [])
        .filter((m: any) => m.user_id !== me)
        .map((m: any) => m.profiles?.username)
        .filter(Boolean);
      return {
        id: c.id,
        title: c.name || others.join(', ') || 'Conversation',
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

  // Rafraîchit la liste quand un nouveau message arrive.
  useEffect(() => {
    if (!me) return;
    const channel = supabase
      .channel('chats-list')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me, load]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || !me) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, username')
        .ilike('username', `%${q}%`)
        .neq('id', me)
        .limit(8);
      setResults(data ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [query, me]);

  async function openWith(person: Person) {
    setError('');
    const { data, error: err } = await supabase.rpc('start_direct_chat', {
      other_user: person.id,
    });
    if (err || !data) {
      setError("Impossible d'ouvrir la conversation.");
      return;
    }
    setQuery('');
    setResults([]);
    router.push({ pathname: '/chat/[id]', params: { id: data as string } });
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/');
  }

  const searching = query.trim().length >= 2;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.wrap}>
        <View style={s.header}>
          <Text style={s.title}>Conversations</Text>
          <Pressable onPress={logout}>
            <Text style={s.logout}>Se déconnecter</Text>
          </Pressable>
        </View>

        <TextInput
          style={s.search}
          value={query}
          onChangeText={setQuery}
          placeholder="Trouver quelqu'un par son nom d'utilisateur"
          placeholderTextColor="#78849C"
          autoCapitalize="none"
        />

        {error !== '' && <Text style={s.error}>{error}</Text>}

        {searching ? (
          <FlatList
            data={results}
            keyExtractor={(p) => p.id}
            ListEmptyComponent={
              <Text style={s.empty}>Aucun utilisateur trouvé.</Text>
            }
            renderItem={({ item }) => (
              <Pressable style={s.row} onPress={() => openWith(item)}>
                <View style={[s.avatar, { backgroundColor: colorFor(item.username) }]}>
                  <Text style={s.avatarText}>
                    {item.username[0]?.toUpperCase()}
                  </Text>
                </View>
                <View style={s.info}>
                  <Text style={s.name}>{item.username}</Text>
                  <Text style={s.last}>Démarrer une conversation</Text>
                </View>
              </Pressable>
            )}
          />
        ) : loading ? (
          <ActivityIndicator color="#9588FF" style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r) => r.id}
            ListEmptyComponent={
              <Text style={s.empty}>
                Aucune conversation pour l'instant. Cherchez un nom
                d'utilisateur ci-dessus pour écrire à quelqu'un.
              </Text>
            }
            renderItem={({ item }) => (
              <Pressable
                style={s.row}
                onPress={() =>
                  router.push({ pathname: '/chat/[id]', params: { id: item.id } })
                }
              >
                <View style={[s.avatar, { backgroundColor: colorFor(item.title) }]}>
                  <Text style={s.avatarText}>
                    {item.title[0]?.toUpperCase()}
                  </Text>
                </View>
                <View style={s.info}>
                  <Text style={s.name}>{item.title}</Text>
                  <Text style={s.last} numberOfLines={1}>
                    {item.lastMessage}
                  </Text>
                </View>
                <Text style={s.time}>{formatTime(item.lastAt)}</Text>
              </Pressable>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#080B18' },
  wrap: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center', padding: 20 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '900' },
  logout: { color: '#A99DFF', fontSize: 13 },
  search: {
    backgroundColor: '#1B2740',
    borderWidth: 1,
    borderColor: '#34415F',
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 14,
  },
  error: { color: '#FF8A9B', fontSize: 12, marginBottom: 10 },
  empty: { color: '#8995AE', fontSize: 13, lineHeight: 20, marginTop: 30 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#202A40',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontWeight: '900', fontSize: 17 },
  info: { flex: 1, gap: 4 },
  name: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  last: { color: '#8995AE', fontSize: 12 },
  time: { color: '#78849D', fontSize: 10 },
});
