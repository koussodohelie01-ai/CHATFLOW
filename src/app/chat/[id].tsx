import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCall } from '@/components/calls';
import { Avatar, Btn, s as ui } from '@/components/ui';
import { AttachButton, MediaContent, VoiceButton } from '@/components/media';
import { useAuth } from '@/context/auth';
import { MediaKind, uploadMedia } from '@/lib/media';
import { supabase } from '@/lib/supabase';

type Message = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
  kind: string;
  media_path: string | null;
  media_name: string | null;
  media_mime: string | null;
  duration_ms: number | null;
};

const COLUMNS =
  'id, sender_id, content, created_at, kind, media_path, media_name, media_mime, duration_ms';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, loading: authLoading } = useAuth();
  const { supported, startCall } = useCall();
  const me = session?.user.id;

  const [messages, setMessages] = useState<Message[]>([]);
  const [title, setTitle] = useState('');
  const [peer, setPeer] = useState<{ id: string; name: string } | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [isGroup, setIsGroup] = useState(false);
  const [creator, setCreator] = useState<string | null>(null);
  const [members, setMembers] = useState<{ id: string; name: string; avatar: string | null }[]>([]);
  const [showMembers, setShowMembers] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [addResults, setAddResults] = useState<{ id: string; username: string; avatar_url: string | null }[]>([]);

  useEffect(() => {
    if (!authLoading && !session) router.replace('/');
  }, [authLoading, session]);

  useEffect(() => {
    if (!id || !me) return;
    (async () => {
      const { data: conv } = await supabase
        .from('conversations')
        .select('is_group, name, created_by')
        .eq('id', id)
        .single();
      const group = !!conv?.is_group;
      setIsGroup(group);
      setCreator(conv?.created_by ?? null);

      const { data: members } = await supabase
        .from('conversation_members')
        .select('user_id, profiles(username, avatar_url)')
        .eq('conversation_id', id);
      const all = (members ?? []).map((m: any) => ({
        id: m.user_id as string,
        name: (m.profiles?.username as string) ?? 'Utilisateur',
        avatar: (m.profiles?.avatar_url as string | null) ?? null,
      }));
      setMembers(all);
      const others = all.filter((o) => o.id !== me);
      setTitle(group ? conv?.name || 'Groupe' : others.map((o) => o.name).join(', ') || 'Conversation');
      setPeer(!group && others.length === 1 ? others[0] : null);

      const { data } = await supabase
        .from('messages')
        .select(COLUMNS)
        .eq('conversation_id', id)
        .order('created_at', { ascending: false })
        .limit(100);
      setMessages((data as Message[]) ?? []);
    })();
  }, [id, me]);

  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`chat-${id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          const m = payload.new as Message;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [m, ...prev]));
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id]);

  useEffect(() => {
    const q = addQuery.trim().replace(/[%_]/g, '');
    if (q.length < 2 || !showMembers) {
      setAddResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .ilike('username', `%${q}%`)
        .limit(8);
      const inGroup = new Set(members.map((m) => m.id));
      setAddResults(((data as any[]) ?? []).filter((p) => !inGroup.has(p.id)));
    }, 250);
    return () => clearTimeout(t);
  }, [addQuery, showMembers, members]);

  async function addMember(p: { id: string; username: string; avatar_url: string | null }) {
    const { error: err } = await supabase.rpc('add_group_members', { conv: id, member_ids: [p.id] });
    if (err) return setError("Impossible d'ajouter cette personne.");
    setMembers((prev) => [...prev, { id: p.id, name: p.username, avatar: p.avatar_url }]);
    setAddQuery('');
  }

  async function leave() {
    const { error: err } = await supabase.rpc('leave_group', { conv: id });
    if (err) return setError('Impossible de quitter le groupe.');
    router.replace('/chats');
  }

  const nameOf = (uid: string) => members.find((m) => m.id === uid)?.name ?? 'Utilisateur';

  function addLocal(m: Message) {
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [m, ...prev]));
  }

  async function send() {
    const content = text.trim();
    if (!content || !id) return;
    setText('');
    setError('');
    const { data, error: err } = await supabase
      .from('messages')
      .insert({ conversation_id: id, content })
      .select(COLUMNS)
      .single();
    if (err || !data) {
      setText(content);
      setError("Le message n'a pas pu être envoyé.");
      return;
    }
    addLocal(data as Message);
  }

  async function sendMedia(
    blob: Blob,
    name: string,
    mime: string,
    kind: MediaKind,
    durationMs?: number
  ) {
    if (!id) return;
    setError('');
    setSending(true);
    try {
      const path = await uploadMedia(id, blob, name, mime);
      const { data, error: err } = await supabase
        .from('messages')
        .insert({
          conversation_id: id,
          kind,
          content: '',
          media_path: path,
          media_name: name,
          media_mime: mime,
          duration_ms: durationMs ?? null,
        })
        .select(COLUMNS)
        .single();
      if (err || !data) throw err;
      addLocal(data as Message);
    } catch {
      setError("L'envoi a échoué. Réessayez.");
    }
    setSending(false);
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={s.wrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.header}>
          <Pressable onPress={() => router.back()} style={s.side}>
            <Text style={s.back}>← Retour</Text>
          </Pressable>
          <Text style={s.title} numberOfLines={1}>
            {title}
          </Text>
          <View style={[s.side, s.callBtns]}>
            {isGroup && (
              <Pressable onPress={() => setShowMembers(!showMembers)}>
                <Text style={s.callIcon}>👥</Text>
              </Pressable>
            )}
            {supported && peer && (
              <>
                <Pressable onPress={() => startCall(peer, id!, false)}>
                  <Text style={s.callIcon}>📞</Text>
                </Pressable>
                <Pressable onPress={() => startCall(peer, id!, true)}>
                  <Text style={s.callIcon}>🎥</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>

        {showMembers && (
          <View style={{ padding: 14, gap: 10, borderBottomWidth: 1, borderBottomColor: '#202A40', backgroundColor: '#0D1324' }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>Membres ({members.length})</Text>
            {members.map((m) => (
              <View key={m.id} style={ui.row}>
                <Avatar name={m.name} url={m.avatar} size={30} />
                <Text style={{ color: '#fff', flex: 1, fontSize: 13 }}>
                  {m.name}
                  {m.id === creator ? '  · créateur' : ''}
                  {m.id === me ? '  (vous)' : ''}
                </Text>
              </View>
            ))}
            {creator === me && (
              <>
                <TextInput
                  style={s.input}
                  value={addQuery}
                  onChangeText={setAddQuery}
                  placeholder="Ajouter quelqu'un au groupe"
                  placeholderTextColor="#78849C"
                  autoCapitalize="none"
                />
                {addResults.map((p) => (
                  <Pressable key={p.id} onPress={() => addMember(p)} style={ui.row}>
                    <Avatar name={p.username} url={p.avatar_url} size={28} />
                    <Text style={{ color: '#fff', flex: 1 }}>{p.username}</Text>
                    <Text style={{ color: '#A99DFF', fontSize: 12, fontWeight: '800' }}>Ajouter</Text>
                  </Pressable>
                ))}
              </>
            )}
            <Btn label="Quitter le groupe" kind="danger" onPress={leave} />
          </View>
        )}

        <FlatList
          data={messages}
          inverted
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 8 }}
          ListEmptyComponent={
            <Text style={[s.empty, { transform: [{ scaleY: -1 }] }]}>
              Écrivez le premier message.
            </Text>
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === me;
            return (
              <View style={[s.bubble, mine ? s.mine : s.theirs]}>
                {isGroup && !mine && (
                  <Text style={{ color: '#A99DFF', fontSize: 11, fontWeight: '800' }}>
                    {nameOf(item.sender_id)}
                  </Text>
                )}
                {item.kind === 'text' ? (
                  <Text style={s.bubbleText}>{item.content}</Text>
                ) : (
                  <MediaContent message={item} />
                )}
                <Text style={s.bubbleTime}>
                  {new Date(item.created_at).toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            );
          }}
        />

        {error !== '' && <Text style={s.error}>{error}</Text>}
        {sending && <Text style={s.sending}>Envoi en cours…</Text>}

        <View style={s.composer}>
          <AttachButton
            onPicked={(blob, name, mime) =>
              sendMedia(blob, name, mime, mime.startsWith('image/') ? 'image' : 'file')
            }
          />
          <TextInput
            style={s.input}
            value={text}
            onChangeText={setText}
            placeholder="Votre message"
            placeholderTextColor="#78849C"
            multiline
            onSubmitEditing={send}
          />
          <VoiceButton
            onRecorded={(blob, mime, ms) => sendMedia(blob, 'vocal', mime, 'audio', ms)}
          />
          <Pressable style={s.send} onPress={send}>
            <Text style={s.sendText}>Envoyer</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#080B18' },
  wrap: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#202A40',
  },
  side: { width: 80 },
  callBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 14 },
  callIcon: { fontSize: 22 },
  back: { color: '#A99DFF', fontSize: 13 },
  title: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', flex: 1, textAlign: 'center' },
  empty: { color: '#8995AE', fontSize: 13, textAlign: 'center', marginTop: 30 },
  bubble: { maxWidth: '80%', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 9, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: '#6558F5', borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: '#1B2740', borderBottomLeftRadius: 4 },
  bubbleText: { color: '#FFFFFF', fontSize: 14, lineHeight: 20 },
  bubbleTime: { color: '#C9CEE8', fontSize: 9, alignSelf: 'flex-end', opacity: 0.8 },
  error: { color: '#FF8A9B', fontSize: 12, paddingHorizontal: 16, paddingBottom: 6 },
  sending: { color: '#B9ADFF', fontSize: 12, paddingHorizontal: 16, paddingBottom: 6 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#202A40',
  },
  input: {
    flex: 1,
    backgroundColor: '#1B2740',
    borderWidth: 1,
    borderColor: '#34415F',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontSize: 14,
    maxHeight: 120,
  },
  send: { backgroundColor: '#6558F5', borderRadius: 13, paddingHorizontal: 16, paddingVertical: 13 },
  sendText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
});
