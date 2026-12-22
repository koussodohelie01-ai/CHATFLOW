import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Avatar, Btn, Card, s } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

type Person = { id: string; username: string; avatar_url: string | null };

export function NewGroup({
  me,
  onCreated,
  onClose,
}: {
  me: string;
  onCreated: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Person[]>([]);
  const [picked, setPicked] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = query.trim().replace(/[%_]/g, '');
    if (q.length < 2) {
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

  const toggle = (p: Person) =>
    setPicked((prev) => (prev.some((x) => x.id === p.id) ? prev.filter((x) => x.id !== p.id) : [...prev, p]));

  async function create() {
    setError('');
    if (name.trim().length < 2) return setError('Donnez un nom au groupe (2 caractères minimum).');
    if (picked.length === 0) return setError('Ajoutez au moins une personne.');
    setBusy(true);
    const { data, error: err } = await supabase.rpc('create_group', {
      group_name: name.trim(),
      member_ids: picked.map((p) => p.id),
    });
    setBusy(false);
    if (err || !data) return setError('Impossible de créer le groupe.');
    onCreated(data as string);
  }

  return (
    <Card>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Nouveau groupe</Text>
        <Pressable onPress={onClose}>
          <Text style={{ color: C.soft, fontSize: 13 }}>Fermer</Text>
        </Pressable>
      </View>
      <TextInput
        style={s.input}
        value={name}
        onChangeText={setName}
        placeholder="Nom du groupe"
        placeholderTextColor="#78849C"
        maxLength={60}
      />
      {picked.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {picked.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => toggle(p)}
              style={{ backgroundColor: '#1E1F4A', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6 }}
            >
              <Text style={{ color: '#fff', fontSize: 12 }}>{p.username} ✕</Text>
            </Pressable>
          ))}
        </View>
      )}
      <TextInput
        style={s.input}
        value={query}
        onChangeText={setQuery}
        placeholder="Chercher des personnes à ajouter"
        placeholderTextColor="#78849C"
        autoCapitalize="none"
      />
      {results.map((p) => {
        const on = picked.some((x) => x.id === p.id);
        return (
          <Pressable key={p.id} onPress={() => toggle(p)} style={[s.row, { paddingVertical: 4 }]}>
            <Avatar name={p.username} url={p.avatar_url} size={34} />
            <Text style={{ color: '#fff', flex: 1, fontWeight: '700' }}>{p.username}</Text>
            <Text style={{ color: on ? C.ok : C.soft, fontSize: 12, fontWeight: '800' }}>
              {on ? 'Ajouté ✓' : 'Ajouter'}
            </Text>
          </Pressable>
        );
      })}
      {error !== '' && <Text style={s.err}>{error}</Text>}
      <Btn label={busy ? 'Création…' : 'Créer le groupe'} onPress={create} disabled={busy} />
    </Card>
  );
}
