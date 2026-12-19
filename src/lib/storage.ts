import { supabase } from '@/lib/supabase';

export const publicUrl = (path?: string | null) =>
  path ? supabase.storage.from('public-media').getPublicUrl(path).data.publicUrl : null;

/** Envoie un fichier dans le stockage public, dans le dossier de l'utilisateur. */
export async function uploadPublic(blob: Blob, name: string, mime: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('non connecté');
  const ext =
    (name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin';
  const unique = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const path = `${user.id}/${unique}.${ext}`;
  const { error } = await supabase.storage
    .from('public-media')
    .upload(path, blob, { contentType: mime || 'application/octet-stream' });
  if (error) throw error;
  return path;
}

export async function setAvatar(blob: Blob, name: string, mime: string) {
  const path = await uploadPublic(blob, name, mime);
  const url = publicUrl(path);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('non connecté');
  const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
  if (error) throw error;
  return url;
}
