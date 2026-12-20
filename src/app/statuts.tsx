import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { PickFile, PublicMedia } from '@/components/filepick';
import { VoiceButton } from '@/components/media';
import { AppShell } from '@/components/shell';
import { Avatar, Btn, Card, H, s } from '@/components/ui';
import { useAuth } from '@/context/auth';
import { publicUrl, uploadPublic } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { C, timeAgo } from '@/lib/theme';

type St = {
  id: string;
  author_id: string;
  kind: 'text' | 'image' | 'video' | 'audio';
  content: string;
  bg: string;
  media_path: string | null;
  created_at: string;
  profiles: { username: string; avatar_url: string | null } | null;
};

const COLORS = ['#6558F5', '#2479E8', '#A34EDD', '#E27691', '#16A085', '#E0903A'];

export default function StatutsScreen() {
  const { session } = useAuth();
  const me = session?.user.id;
  const [all, setAll] = useState<St[]>([]);
  const [text, setText] = useState('');
  const [bg, setBg] = useState(COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [viewer, setViewer] = useState<{ author: string; index: number } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('statuses')
      .select('id, author_id, kind, content, bg, media_path, created_at, profiles(username, avatar_url)')
      .order('created_at', { ascending: true });
    setAll((data as unknown as St[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const groups = Object.values(
    all.reduce<Record<string, St[]>>((acc, st) => {
      (acc[st.author_id] ||= []).push(st);
      return acc;
    }, {})
  ).sort((a, b) => (a[0].author_id === me ? -1 : b[0].author_id === me ? 1 : 0));

  async function postText() {
    const content = text.trim();
    if (!content) return;
    setBusy(true);
    setError('');
    const { error: err } = await supabase.from('statuses').insert({ kind: 'text', content, bg });
    if (err) setError('Impossible de publier le statut.');
    else setText('');
    setBusy(false);
    load();
  }

  async function postMedia(blob: Blob, name: string, mime: string) {
    const kind = mime.startsWith('video/')
      ? 'video'
      : mime.startsWith('audio/')
        ? 'audio'
        : mime.startsWith('image/')
          ? 'image'
          : null;
    if (!kind) {
      setError('Choisissez une photo, une vidéo ou un fichier audio.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const media_path = await uploadPublic(blob, name, mime);
      const { error: err } = await supabase
        .from('statuses')
        .insert({ kind, media_path, content: '' });
      if (err) throw err;
    } catch {
      setError('Impossible de publier le statut.');
    }
    setBusy(false);
    load();
  }

  const current = viewer ? groups.find((g) => g[0].author_id === viewer.author) : undefined;
  const item = current && viewer ? current[viewer.index] : undefined;

  useEffect(() => {
    if (!viewer || !current) return;
    const kind = current[viewer.index]?.kind;
    if (kind === 'video' || kind === 'audio') return; // on laisse finir la lecture
    const t = setTimeout(() => {
      if (viewer.index + 1 < current.length) setViewer({ ...viewer, index: viewer.index + 1 });
      else setViewer(null);
    }, 5000);
    return () => clearTimeout(t);
  }, [viewer, current?.length]);

  async function removeCurrent() {
    if (!item) return;
    await supabase.from('statuses').delete().eq('id', item.id);
    setViewer(null);
    load();
  }

  return (
    <AppShell active="statuts" title="Statuts">
      <Card>
        <Text style={{ color: '#fff', fontWeight: '800' }}>Mon statut (24 h)</Text>
        <TextInput
          style={[s.input, { backgroundColor: bg, borderColor: bg, minHeight: 80, textAlignVertical: 'top' }]}
          value={text}
          onChangeText={setText}
          placeholder="Écrivez votre statut…"
          placeholderTextColor="#FFFFFFAA"
          multiline
          maxLength={500}
        />
        <View style={[s.row, { gap: 8 }]}>
          {COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setBg(c)}
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: c,
                borderWidth: bg === c ? 3 : 0,
                borderColor: '#fff',
              }}
            />
          ))}
        </View>
        <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
            <PickFile
              accept="image/*,video/*,audio/*"
              label="📎 Photo, vidéo ou audio"
              maxMB={50}
              onPick={postMedia}
            />
            <VoiceButton onRecorded={(blob, mime) => postMedia(blob, 'vocal', mime)} />
          </View>
          <Btn label={busy ? 'Envoi…' : 'Publier le texte'} onPress={postText} disabled={busy} />
        </View>
        {error !== '' && <Text style={s.err}>{error}</Text>}
      </Card>

      <H>Statuts récents</H>
      {groups.length === 0 ? (
        <Text style={s.muted}>Aucun statut actif. Publiez le premier !</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 16, paddingVertical: 6 }}>
            {groups.map((g) => {
              const p = g[0].profiles;
              const mine = g[0].author_id === me;
              return (
                <Pressable
                  key={g[0].author_id}
                  onPress={() => setViewer({ author: g[0].author_id, index: 0 })}
                  style={{ alignItems: 'center', gap: 6, width: 72 }}
                >
                  <View style={{ borderWidth: 3, borderColor: C.primary, borderRadius: 40, padding: 2 }}>
                    <Avatar name={p?.username ?? '?'} url={p?.avatar_url} size={58} />
                  </View>
                  <Text numberOfLines={1} style={{ color: C.body, fontSize: 11 }}>
                    {mine ? 'Moi' : p?.username}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}

      <Modal visible={!!item} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        {item && viewer && current && (
          <Pressable
            onPress={() =>
              viewer.index + 1 < current.length
                ? setViewer({ ...viewer, index: viewer.index + 1 })
                : setViewer(null)
            }
            style={{ flex: 1, backgroundColor: item.kind === 'text' ? item.bg : '#000', justifyContent: 'center', padding: 20 }}
          >
            <View style={[s.row, { position: 'absolute', top: 24, left: 20, right: 20 }]}>
              <Avatar name={item.profiles?.username ?? '?'} url={item.profiles?.avatar_url} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>{item.profiles?.username}</Text>
                <Text style={{ color: '#FFFFFFB0', fontSize: 11 }}>{timeAgo(item.created_at)}</Text>
              </View>
              {item.author_id === me && (
                <Pressable onPress={removeCurrent}>
                  <Text style={{ color: '#fff', fontSize: 12 }}>Supprimer</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setViewer(null)}>
                <Text style={{ color: '#fff', fontSize: 20, paddingLeft: 12 }}>✕</Text>
              </Pressable>
            </View>
            {item.kind === 'text' ? (
              <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', textAlign: 'center' }}>
                {item.content}
              </Text>
            ) : (
              publicUrl(item.media_path) && (
                <PublicMedia url={publicUrl(item.media_path)!} kind={item.kind} autoPlay />
              )
            )}
          </Pressable>
        )}
      </Modal>
    </AppShell>
  );
}
