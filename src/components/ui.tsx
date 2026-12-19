import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, colorFor } from '@/lib/theme';

export function Avatar({
  name,
  url,
  size = 46,
}: {
  name: string;
  url?: string | null;
  size?: number;
}) {
  if (url)
    return (
      <Image
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.card2 }}
      />
    );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colorFor(name || '?'),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.4 }}>
        {(name[0] || '?').toUpperCase()}
      </Text>
    </View>
  );
}

export function Btn({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        s.btn,
        kind === 'ghost' && s.btnGhost,
        kind === 'danger' && s.btnDanger,
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text style={[s.btnText, kind === 'ghost' && { color: C.soft }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={s.card}>{children}</View>;
}

export function H({ children }: { children: React.ReactNode }) {
  return <Text style={s.h}>{children}</Text>;
}

export const s = StyleSheet.create({
  btn: {
    backgroundColor: C.primary,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGhost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.line2 },
  btnDanger: { backgroundColor: '#E5484D' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  h: { color: C.text, fontSize: 20, fontWeight: '900', marginTop: 6 },
  input: {
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.line2,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: '#fff',
    fontSize: 14,
  },
  muted: { color: C.muted, fontSize: 13, lineHeight: 19 },
  err: { color: C.err, fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
