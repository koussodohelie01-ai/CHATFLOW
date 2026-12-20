import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';

import { PickFile, PublicMedia } from '@/components/filepick';
import { Avatar, Btn, Card, s } from '@/components/ui';
import { useAuth } from '@/context/auth';
import { publicUrl, uploadPublic } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { C, timeAgo } from '@/lib/theme';

type Post = {
  id: string;
  author_id: string;
  content: string;
  media_path: string | null;
  media_kind: 'image' | 'video' | null;
  created_at: string;
  profiles: { username: string; avatar_url: string | null } | null;
  post_likes: { user_id: string }[];
  post_comments: { id: string }[];
};

type Comment = {
  id: string;
  author_id: string;
  content: string;
  created_at: string;
  profiles: { username: string; avatar_url: string | null } | null;
};

const SELECT =
  'id, author_id, content, media_path, media_kind, created_at, profiles!posts_author_id_fkey(username, avatar_url), post_likes(user_id), post_comments(id)';

export function Feed({ videosOnly = false }: { videosOnly?: boolean }) {
  const { session } = useAuth();
  const me = session?.user.id;
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ blob: Blob; name: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    let q = supabase.from('posts').select(SELECT).order('created_at', { ascending: false }).limit(50);
    if (videosOnly) q = q.eq('media_kind', 'video');
    const { data, error: err } = await q;
    if (err) setError('Impossible de charger les publications.');
    setPosts((data as unknown as Post[]) ?? []);
    setLoading(false);
  }, [videosOnly]);

  useEffect(() => {
    load();
  }, [load]);

  async function publish() {
    const content = text.trim();
    if (!content && !file) return;
    if (videosOnly && !file) {
      setError('Choisissez une vidéo à publier.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      let media_path: string | null = null;
      let media_kind: 'image' | 'video' | null = null;
      if (file) {
        media_path = await uploadPublic(file.blob, file.name, file.mime);
        media_kind = file.mime.startsWith('video/') ? 'video' : 'image';
      }
      const { error: err } = await supabase
        .from('posts')
        .insert({ content, media_path, media_kind });
      if (err) throw err;
      setText('');
      setFile(null);
      await load();
    } catch {
      setError("La publication a échoué. Réessayez.");
    }
    setBusy(false);
  }

  async function toggleLike(p: Post) {
    if (!me) return;
    const liked = p.post_likes.some((l) => l.user_id === me);
    setPosts((prev) =>
      prev.map((x) =>
        x.id === p.id
          ? {
              ...x,
              post_likes: liked
                ? x.post_likes.filter((l) => l.user_id !== me)
                : [...x.post_likes, { user_id: me }],
            }
          : x
      )
    );
    if (liked) await supabase.from('post_likes').delete().eq('post_id', p.id).eq('user_id', me);
    else await supabase.from('post_likes').insert({ post_id: p.id });
  }

  async function remove(p: Post) {
    setPosts((prev) => prev.filter((x) => x.id !== p.id));
    await supabase.from('posts').delete().eq('id', p.id);
  }

  return (
    <View style={{ gap: 14 }}>
      <Card>
        <TextInput
          style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]}
          value={text}
          onChangeText={setText}
          placeholder={videosOnly ? 'Décrivez votre vidéo (facultatif)' : "Quoi de neuf ?"}
          placeholderTextColor="#78849C"
          multiline
        />
        {file && <Text style={s.muted}>📎 {file.name}</Text>}
        <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
          <PickFile
            accept={videosOnly ? 'video/*' : 'image/*,video/*'}
            label={videosOnly ? '🎬 Choisir une vidéo' : '📷 Photo ou vidéo'}
            maxMB={50}
            onPick={(blob, name, mime) => setFile({ blob, name, mime })}
          />
          <Btn label={busy ? 'Envoi…' : 'Publier'} onPress={publish} disabled={busy} />
        </View>
        {error !== '' && <Text style={s.err}>{error}</Text>}
      </Card>

      {loading ? (
        <ActivityIndicator color={C.soft} style={{ marginTop: 20 }} />
      ) : posts.length === 0 ? (
        <Text style={s.muted}>
          {videosOnly ? 'Aucune vidéo pour le moment. Publiez la première !' : 'Aucune publication pour le moment. Soyez le premier à publier !'}
        </Text>
      ) : (
        posts.map((p) => (
          <PostCard key={p.id} post={p} me={me} onLike={() => toggleLike(p)} onDelete={() => remove(p)} />
        ))
      )}
    </View>
  );
}

function PostCard({
  post,
  me,
  onLike,
  onDelete,
}: {
  post: Post;
  me?: string;
  onLike: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [count, setCount] = useState(post.post_comments.length);
  const [text, setText] = useState('');
  const liked = post.post_likes.some((l) => l.user_id === me);
  const name = post.profiles?.username ?? 'Utilisateur';
  const url = publicUrl(post.media_path);

  async function loadComments() {
    const { data } = await supabase
      .from('post_comments')
      .select('id, author_id, content, created_at, profiles!post_comments_author_id_fkey(username, avatar_url)')
      .eq('post_id', post.id)
      .order('created_at', { ascending: true });
    setComments((data as unknown as Comment[]) ?? []);
  }

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) await loadComments();
  }

  async function comment() {
    const content = text.trim();
    if (!content) return;
    setText('');
    const { error } = await supabase.from('post_comments').insert({ post_id: post.id, content });
    if (!error) {
      setCount((c) => c + 1);
      await loadComments();
    }
  }

  async function delComment(id: string) {
    setComments((prev) => prev.filter((c) => c.id !== id));
    setCount((c) => Math.max(0, c - 1));
    await supabase.from('post_comments').delete().eq('id', id);
  }

  return (
    <Card>
      <View style={s.row}>
        <Avatar name={name} url={post.profiles?.avatar_url} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>{name}</Text>
          <Text style={{ color: C.muted, fontSize: 11 }}>{timeAgo(post.created_at)}</Text>
        </View>
        {post.author_id === me && (
          <Pressable onPress={onDelete}>
            <Text style={{ color: C.err, fontSize: 12 }}>Supprimer</Text>
          </Pressable>
        )}
      </View>
      {post.content !== '' && (
        <Text style={{ color: '#fff', fontSize: 14, lineHeight: 21 }}>{post.content}</Text>
      )}
      {url && post.media_kind && <PublicMedia url={url} kind={post.media_kind} />}
      <View style={[s.row, { gap: 22, paddingTop: 4 }]}>
        <Pressable onPress={onLike}>
          <Text style={{ color: liked ? '#FF6B8A' : C.body, fontWeight: '700', fontSize: 14 }}>
            {liked ? '❤️' : '🤍'} {post.post_likes.length}
          </Text>
        </Pressable>
        <Pressable onPress={toggle}>
          <Text style={{ color: C.body, fontWeight: '700', fontSize: 14 }}>💬 {count}</Text>
        </Pressable>
      </View>
      {open && (
        <View style={{ gap: 10, paddingTop: 4 }}>
          {comments.map((c) => (
            <View key={c.id} style={[s.row, { alignItems: 'flex-start', gap: 8 }]}>
              <Avatar name={c.profiles?.username ?? '?'} url={c.profiles?.avatar_url} size={28} />
              <View style={{ flex: 1, backgroundColor: C.card2, borderRadius: 12, padding: 9 }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                  {c.profiles?.username ?? 'Utilisateur'}
                </Text>
                <Text style={{ color: '#fff', fontSize: 13, lineHeight: 18 }}>{c.content}</Text>
              </View>
              {c.author_id === me && (
                <Pressable onPress={() => delComment(c.id)}>
                  <Text style={{ color: C.err, fontSize: 11 }}>✕</Text>
                </Pressable>
              )}
            </View>
          ))}
          <View style={s.row}>
            <TextInput
              style={[s.input, { flex: 1 }]}
              value={text}
              onChangeText={setText}
              placeholder="Écrire un commentaire…"
              placeholderTextColor="#78849C"
              onSubmitEditing={comment}
            />
            <Btn label="Envoyer" onPress={comment} />
          </View>
        </View>
      )}
    </Card>
  );
}
