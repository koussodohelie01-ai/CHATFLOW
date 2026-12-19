// Version mobile (APK) : les médias seront ajoutés avec la version native.
import { Text } from 'react-native';

export function AttachButton(_props: {
  onPicked: (blob: Blob, name: string, mime: string) => void;
}) {
  return null;
}

export function VoiceButton(_props: {
  onRecorded: (blob: Blob, mime: string, durationMs: number) => void;
}) {
  return null;
}

export function MediaContent({ message }: { message: { kind: string } }) {
  return (
    <Text style={{ color: '#FFFFFF', fontSize: 14 }}>
      {message.kind === 'audio'
        ? '🎤 Message vocal'
        : message.kind === 'image'
          ? '📷 Photo'
          : '📎 Fichier'}{' '}
      (à ouvrir sur le site)
    </Text>
  );
}
