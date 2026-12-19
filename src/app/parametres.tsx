import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PickFile } from '@/components/filepick';
import { AppShell } from '@/components/shell';
import { Avatar, Btn, Card, H, s } from '@/components/ui';
import { useAuth } from '@/context/auth';
import { setAvatar } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

export default function ParametresScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const me = session?.user.id;
  const [username, setUsername] = useState('');
  const [avatar, setAvatarUrl] = useState<string | null>(null);
  const [bio, setBio] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!me) return;
    supabase
      .from('profiles')
      .select('username, avatar_url, bio')
      .eq('id', me)
      .single()
      .then(({ data }) => {
        setUsername(data?.username ?? '');
        setAvatarUrl(data?.avatar_url ?? null);
        setBio(data?.bio ?? '');
      });
  }, [me]);

  async function changePhoto(blob: Blob, name: string, mime: string) {
    setMsg('Envoi de la photo…');
    try {
      setAvatarUrl(await setAvatar(blob, name, mime));
      setMsg('Photo de profil mise à jour.');
    } catch {
      setMsg("La photo n'a pas pu être envoyée.");
    }
  }

  async function saveBio() {
    const { error } = await supabase.from('profiles').update({ bio: bio.trim() || null }).eq('id', me!);
    setMsg(error ? "Impossible d'enregistrer." : 'Profil enregistré.');
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace('/');
  }

  return (
    <AppShell active="parametres" title="Paramètres">
      <Card>
        <View style={s.row}>
          <Avatar name={username || '?'} url={avatar} size={72} />
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={{ color: '#fff', fontWeight: '900', fontSize: 18 }}>{username}</Text>
            <PickFile accept="image/*" label="📷 Changer ma photo" maxMB={10} onPick={changePhoto} />
          </View>
        </View>
        <Text style={{ color: '#D8E0F0', fontSize: 12, fontWeight: '700' }}>À propos de moi</Text>
        <TextInput
          style={[s.input, { minHeight: 70, textAlignVertical: 'top' }]}
          value={bio}
          onChangeText={setBio}
          placeholder="Quelques mots sur vous"
          placeholderTextColor="#78849C"
          multiline
          maxLength={300}
        />
        <Btn label="Enregistrer" onPress={saveBio} />
        {msg !== '' && <Text style={{ color: C.soft, fontSize: 12 }}>{msg}</Text>}
      </Card>

      <H>Informations</H>
      <Card>
        <Pressable onPress={() => router.push('/confidentialite' as never)}>
          <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>🔒 Politique de confidentialité</Text>
        </Pressable>
        <Text style={s.muted}>CHATFLOW · version 1.0</Text>
      </Card>

      <Btn label="Se déconnecter" kind="danger" onPress={logout} />
    </AppShell>
  );
}
