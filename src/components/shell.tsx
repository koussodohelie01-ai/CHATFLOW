import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth';
import { C } from '@/lib/theme';

const ITEMS = [
  { key: 'home', href: '/home', icon: '🏠', label: 'Accueil' },
  { key: 'chats', href: '/chats', icon: '💬', label: 'Messages' },
  { key: 'invitations', href: '/invitations', icon: '👥', label: 'Invitations' },
  { key: 'videos', href: '/videos', icon: '🎬', label: 'Vidéos' },
  { key: 'marketplace', href: '/marketplace', icon: '🛍️', label: 'Marketplace' },
  { key: 'statuts', href: '/statuts', icon: '⭕', label: 'Statuts' },
  { key: 'parametres', href: '/parametres', icon: '⚙️', label: 'Paramètres' },
] as const;

export type TabKey = (typeof ITEMS)[number]['key'];

export function AppShell({
  active,
  title,
  children,
  scroll = true,
}: {
  active: TabKey;
  title: string;
  children: React.ReactNode;
  scroll?: boolean;
}) {
  const router = useRouter();
  const { session, loading } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  useEffect(() => {
    if (!loading && !session) router.replace('/');
  }, [loading, session]);

  const go = (href: string) => {
    if (href !== `/${active}`) router.replace(href as never);
  };

  const content = (
    <View style={s.contentWrap}>
      <Text style={s.title}>{title}</Text>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={s.safe}>
      <View style={[s.root, wide && { flexDirection: 'row' }]}>
        {wide && (
          <View style={s.sidebar}>
            <View style={s.brand}>
              <View style={s.logo}>
                <Text style={s.logoText}>C</Text>
              </View>
              <Text style={s.brandName}>CHATFLOW</Text>
            </View>
            {ITEMS.map((it) => (
              <Pressable
                key={it.key}
                onPress={() => go(it.href)}
                style={[s.sideItem, it.key === active && s.sideItemOn]}
              >
                <Text style={s.sideIcon}>{it.icon}</Text>
                <Text style={[s.sideLabel, it.key === active && { color: '#fff' }]}>{it.label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ flex: 1 }}>
          {scroll ? (
            <ScrollView
              contentContainerStyle={{ paddingBottom: 30 }}
              keyboardShouldPersistTaps="handled"
            >
              {content}
            </ScrollView>
          ) : (
            content
          )}
        </View>

        {!wide && (
          <View style={s.bottom}>
            {ITEMS.map((it) => (
              <Pressable key={it.key} onPress={() => go(it.href)} style={s.tab}>
                <Text style={[s.tabIcon, it.key !== active && { opacity: 0.55 }]}>{it.icon}</Text>
                <Text
                  numberOfLines={1}
                  style={[s.tabLabel, it.key === active && { color: '#fff' }]}
                >
                  {it.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  root: { flex: 1 },
  sidebar: {
    width: 230,
    borderRightWidth: 1,
    borderRightColor: C.line,
    padding: 16,
    gap: 4,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  logo: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#fff', fontSize: 22, fontWeight: '900' },
  brandName: { color: '#fff', fontSize: 18, fontWeight: '900', letterSpacing: 1.5 },
  sideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  sideItemOn: { backgroundColor: '#1E1F4A' },
  sideIcon: { fontSize: 18, width: 26 },
  sideLabel: { color: C.body, fontSize: 14, fontWeight: '700' },
  contentWrap: { width: '100%', maxWidth: 720, alignSelf: 'center', padding: 18, gap: 14 },
  title: { color: '#fff', fontSize: 28, fontWeight: '900' },
  bottom: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: C.line,
    backgroundColor: C.card,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 },
  tabIcon: { fontSize: 19 },
  tabLabel: { color: C.muted, fontSize: 8.5, fontWeight: '700' },
});
