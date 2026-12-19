import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import { AppShell } from '@/components/shell';
import { Avatar, Btn, Card, H, s } from '@/components/ui';
import { useAuth } from '@/context/auth';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

type P = { id: string; username: string; avatar_url: string | null };
type F = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
  requester: P | null;
  addressee: P | null;
};

export default function InvitationsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const me = session?.user.id;
  const [list, setList] = useState<F[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<P[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('friendships')
      .select(
        'id, requester_id, addressee_id, status, requester:profiles!friendships_requester_id_fkey(id, username, avatar_url), addressee:profiles!friendships_addressee_id_fkey(id, username, avatar_url)'
      )
      .order('created_at', { ascending: false });
    setList((data as unknown as F[]) ?? []);
  }, []);

  useEffect(() => {
    if (me) load();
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
      setResults((data as P[]) ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [query, me]);

  const other = (f: F) => (f.requester_id === me ? f.addressee : f.requester);
  const related = new Map(list.map((f) => [other(f)?.id, f]));
  const received = list.filter((f) => f.status === 'pending' && f.addressee_id === me);
  const sent = list.filter((f) => f.status === 'pending' && f.requester_id === me);
  const friends = list.filter((f) => f.status === 'accepted');

  async function invite(p: P) {
    setError('');
    const { error: err } = await supabase.from('friendships').insert({ addressee_id: p.id });
    if (err) setError("Impossible d'envoyer l'invitation.");
    await load();
  }
  async function accept(f: F) {
    await supabase.from('friendships').update({ status: 'accepted' }).eq('id', f.id);
    await load();
  }
  async function remove(f: F) {
    await supabase.from('friendships').delete().eq('id', f.id);
    await load();
  }
  async function message(p: P) {
    const { data, error: err } = await supabase.rpc('start_direct_chat', { other_user: p.id });
    if (err || !data) return setError("Impossible d'ouvrir la conversation.");
    router.push({ pathname: '/chat/[id]', params: { id: data as string } });
  }

  const Row = ({ p, children }: { p: P | null; children: React.ReactNode }) => (
    <View style={s.row}>
      <Avatar name={p?.username ?? '?'} url={p?.avatar_url} size={42} />
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14, flex: 1 }}>
        {p?.username ?? 'Utilisateur'}
      </Text>
      {children}
    </View>
  );

  return (
    <AppShell active="invitations" title="Invitations">
      <Card>
        <TextInput
          style={s.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Chercher quelqu'un à inviter"
          placeholderTextColor="#78849C"
          autoCapitalize="none"
        />
        {error !== '' && <Text style={s.err}>{error}</Text>}
        {query.trim().length >= 2 && results.length === 0 && (
          <Text style={s.muted}>Aucun utilisateur trouvé.</Text>
        )}
        {results.map((p) => {
          const rel = related.get(p.id);
          return (
            <Row key={p.id} p={p}>
              {rel ? (
                <Text style={{ color: C.muted, fontSize: 12 }}>
                  {rel.status === 'accepted' ? 'Ami' : 'Invitation en cours'}
                </Text>
              ) : (
                <Btn label="Inviter" onPress={() => invite(p)} />
              )}
            </Row>
          );
        })}
      </Card>

      <H>Invitations reçues ({received.length})</H>
      <Card>
        {received.length === 0 && <Text style={s.muted}>Aucune invitation reçue.</Text>}
        {received.map((f) => (
          <Row key={f.id} p={f.requester}>
            <Btn label="Accepter" onPress={() => accept(f)} />
            <Btn label="Refuser" kind="ghost" onPress={() => remove(f)} />
          </Row>
        ))}
      </Card>

      <H>Invitations envoyées ({sent.length})</H>
      <Card>
        {sent.length === 0 && <Text style={s.muted}>Aucune invitation en attente.</Text>}
        {sent.map((f) => (
          <Row key={f.id} p={f.addressee}>
            <Btn label="Annuler" kind="ghost" onPress={() => remove(f)} />
          </Row>
        ))}
      </Card>

      <H>Mes amis ({friends.length})</H>
      <Card>
        {friends.length === 0 && (
          <Text style={s.muted}>Vos amis apparaîtront ici dès qu'une invitation est acceptée.</Text>
        )}
        {friends.map((f) => (
          <Row key={f.id} p={other(f)}>
            <Btn label="Message" onPress={() => other(f) && message(other(f)!)} />
            <Btn label="Retirer" kind="ghost" onPress={() => remove(f)} />
          </Row>
        ))}
      </Card>
    </AppShell>
  );
}
