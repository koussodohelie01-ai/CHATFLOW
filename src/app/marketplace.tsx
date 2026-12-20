import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { PickFile, PublicMedia } from '@/components/filepick';
import { AppShell } from '@/components/shell';
import { Avatar, Btn, Card, H, s } from '@/components/ui';
import { useAuth } from '@/context/auth';
import { publicUrl, uploadPublic } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { C, timeAgo } from '@/lib/theme';

type L = {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  price: number;
  media_path: string | null;
  media_kind: 'image' | 'video' | null;
  sold: boolean;
  created_at: string;
  profiles: { username: string; avatar_url: string | null } | null;
};

const fmt = (n: number) => `${Number(n).toLocaleString('fr-FR')} FCFA`;

export default function MarketplaceScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const me = session?.user.id;
  const [items, setItems] = useState<L[]>([]);
  const [search, setSearch] = useState('');
  const [selling, setSelling] = useState(false);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [desc, setDesc] = useState('');
  const [photo, setPhoto] = useState<{ blob: Blob; name: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('listings')
      .select('id, seller_id, title, description, price, media_path, media_kind, sold, created_at, profiles(username, avatar_url)')
      .order('created_at', { ascending: false })
      .limit(80);
    setItems((data as unknown as L[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function publish() {
    setError('');
    const amount = Number(price.replace(/\s/g, ''));
    if (title.trim().length < 2) return setError('Donnez un titre à votre annonce.');
    if (!Number.isFinite(amount) || amount < 0) return setError('Prix invalide.');
    if (!photo) return setError('Ajoutez une photo ou une vidéo de ce que vous vendez.');
    setBusy(true);
    try {
      const media_path = await uploadPublic(photo.blob, photo.name, photo.mime);
      const media_kind = photo.mime.startsWith('video/') ? 'video' : 'image';
      const { error: err } = await supabase
        .from('listings')
        .insert({ title: title.trim(), description: desc.trim(), price: Math.round(amount), media_path, media_kind });
      if (err) throw err;
      setTitle('');
      setPrice('');
      setDesc('');
      setPhoto(null);
      setSelling(false);
      await load();
    } catch {
      setError("La publication de l'annonce a échoué.");
    }
    setBusy(false);
  }

  async function contact(l: L) {
    const { data, error: err } = await supabase.rpc('start_direct_chat', { other_user: l.seller_id });
    if (err || !data) return setError("Impossible d'ouvrir la conversation.");
    router.push({ pathname: '/chat/[id]', params: { id: data as string } });
  }

  async function markSold(l: L) {
    await supabase.from('listings').update({ sold: !l.sold }).eq('id', l.id);
    load();
  }
  async function remove(l: L) {
    await supabase.from('listings').delete().eq('id', l.id);
    load();
  }

  const shown = items.filter((l) => l.title.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <AppShell active="marketplace" title="Marketplace">
      <View style={[s.row, { gap: 10 }]}>
        <TextInput
          style={[s.input, { flex: 1 }]}
          value={search}
          onChangeText={setSearch}
          placeholder="Rechercher une annonce"
          placeholderTextColor="#78849C"
        />
        <Btn label={selling ? 'Fermer' : '+ Vendre'} onPress={() => setSelling(!selling)} />
      </View>

      {selling && (
        <Card>
          <Text style={{ color: '#fff', fontWeight: '800' }}>Nouvelle annonce</Text>
          <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder="Titre (ex : Téléphone Samsung)" placeholderTextColor="#78849C" maxLength={100} />
          <TextInput style={s.input} value={price} onChangeText={setPrice} placeholder="Prix en FCFA" placeholderTextColor="#78849C" keyboardType="numeric" />
          <TextInput style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]} value={desc} onChangeText={setDesc} placeholder="Description" placeholderTextColor="#78849C" multiline maxLength={2000} />
          {photo && <Text style={s.muted}>📎 {photo.name}</Text>}
          <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
            <PickFile accept="image/*,video/*" label="📷 Photo ou vidéo (obligatoire)" maxMB={50} onPick={(blob, name, mime) => setPhoto({ blob, name, mime })} />
            <Btn label={busy ? 'Envoi…' : "Publier l'annonce"} onPress={publish} disabled={busy} />
          </View>
          {error !== '' && <Text style={s.err}>{error}</Text>}
        </Card>
      )}
      {!selling && error !== '' && <Text style={s.err}>{error}</Text>}

      <H>Annonces ({shown.length})</H>
      {shown.length === 0 && <Text style={s.muted}>Aucune annonce pour le moment.</Text>}
      {shown.map((l) => {
        const url = publicUrl(l.media_path);
        const mine = l.seller_id === me;
        return (
          <Card key={l.id}>
            {url && <PublicMedia url={url} kind={l.media_kind ?? 'image'} />}
            <View style={[s.row, { justifyContent: 'space-between', alignItems: 'flex-start' }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>{l.title}</Text>
                <Text style={{ color: C.soft, fontWeight: '800', fontSize: 15, marginTop: 2 }}>{fmt(l.price)}</Text>
              </View>
              {l.sold && (
                <Text style={{ color: '#fff', backgroundColor: '#E5484D', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11, fontWeight: '900' }}>
                  VENDU
                </Text>
              )}
            </View>
            {l.description !== '' && <Text style={{ color: C.body, fontSize: 13, lineHeight: 19 }}>{l.description}</Text>}
            <View style={s.row}>
              <Avatar name={l.profiles?.username ?? '?'} url={l.profiles?.avatar_url} size={26} />
              <Text style={{ color: C.muted, fontSize: 12, flex: 1 }}>
                {l.profiles?.username} · {timeAgo(l.created_at)}
              </Text>
            </View>
            <View style={[s.row, { flexWrap: 'wrap' }]}>
              {mine ? (
                <>
                  <Btn label={l.sold ? 'Remettre en vente' : 'Marquer vendu'} kind="ghost" onPress={() => markSold(l)} />
                  <Btn label="Supprimer" kind="danger" onPress={() => remove(l)} />
                </>
              ) : (
                !l.sold && <Btn label="💬 Contacter le vendeur" onPress={() => contact(l)} />
              )}
            </View>
          </Card>
        );
      })}
    </AppShell>
  );
}
