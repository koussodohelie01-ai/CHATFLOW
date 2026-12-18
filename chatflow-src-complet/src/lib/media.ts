import { supabase } from '@/lib/supabase';

export const MAX_MEDIA_BYTES = 25 * 1024 * 1024;

export type MediaKind = 'image' | 'audio' | 'file';

/** Envoie un fichier dans le stockage de la conversation et renvoie son chemin. */
export async function uploadMedia(
  conversationId: string,
  blob: Blob,
  name: string,
  mime: string
): Promise<string> {
  const ext =
    (name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) ||
    'bin';
  const unique = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const path = `${conversationId}/${unique}.${ext}`;
  const { error } = await supabase.storage
    .from('chat-media')
    .upload(path, blob, { contentType: mime || 'application/octet-stream' });
  if (error) throw error;
  return path;
}

export function lastMessageLabel(m: {
  kind?: string | null;
  content?: string | null;
}) {
  if (m.kind === 'audio') return '🎤 Message vocal';
  if (m.kind === 'image') return '📷 Photo';
  if (m.kind === 'file') return '📎 Fichier';
  return m.content ?? '';
}
