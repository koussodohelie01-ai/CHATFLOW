// Version mobile (APK) : le choix de fichiers arrivera avec la version native.
import { Image, Text } from 'react-native';

export function PickFile(_props: {
  accept: string;
  label: string;
  maxMB?: number;
  onPick: (file: Blob, name: string, mime: string) => void;
}) {
  return null;
}

export function PublicMedia({
  url,
  kind,
}: {
  url: string;
  kind: 'image' | 'video' | 'audio';
  autoPlay?: boolean;
}) {
  if (kind === 'video') return <Text style={{ color: '#A99DFF' }}>🎬 Vidéo (à voir sur le site)</Text>;
  if (kind === 'audio') return <Text style={{ color: '#A99DFF' }}>🎤 Audio (à écouter sur le site)</Text>;
  return <Image source={{ uri: url }} style={{ width: '100%', height: 260, borderRadius: 12 }} />;
}
