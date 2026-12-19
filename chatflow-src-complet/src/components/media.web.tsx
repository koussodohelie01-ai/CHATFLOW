import { useEffect, useRef, useState } from 'react';

import { MAX_MEDIA_BYTES } from '@/lib/media';
import { supabase } from '@/lib/supabase';

const btn: React.CSSProperties = {
  background: '#1B2740',
  border: '1px solid #34415F',
  color: '#FFFFFF',
  borderRadius: 13,
  width: 46,
  height: 46,
  fontSize: 19,
  cursor: 'pointer',
  flex: 'none',
};

export function AttachButton({
  onPicked,
}: {
  onPicked: (blob: Blob, name: string, mime: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          if (f.size > MAX_MEDIA_BYTES) {
            window.alert('Fichier trop volumineux (25 Mo maximum).');
            return;
          }
          onPicked(f, f.name, f.type);
        }}
      />
      <button type="button" style={btn} title="Photo ou fichier" onClick={() => ref.current?.click()}>
        📎
      </button>
    </>
  );
}

export function VoiceButton({
  onRecorded,
}: {
  onRecorded: (blob: Blob, mime: string, durationMs: number) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const cancelled = useRef(false);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (tick.current) clearInterval(tick.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    []
  );

  async function begin() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunks.current = [];
      cancelled.current = false;
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (cancelled.current) return;
        const type = r.mimeType || 'audio/webm';
        onRecorded(new Blob(chunks.current, { type }), type, Date.now() - startedAt.current);
      };
      r.start();
      recorder.current = r;
      startedAt.current = Date.now();
      setSecs(0);
      tick.current = setInterval(() => setSecs(Math.floor((Date.now() - startedAt.current) / 1000)), 250);
      setRecording(true);
    } catch {
      window.alert("Impossible d'utiliser le micro. Autorisez-le dans le navigateur.");
    }
  }

  function stop(cancel: boolean) {
    cancelled.current = cancel;
    if (tick.current) clearInterval(tick.current);
    recorder.current?.stop();
    setRecording(false);
  }

  if (!recording)
    return (
      <button type="button" style={btn} title="Message vocal" onClick={begin}>
        🎤
      </button>
    );

  const mm = String(Math.floor(secs / 60)).padStart(1, '0');
  const ss = String(secs % 60).padStart(2, '0');
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
      <button type="button" style={btn} title="Annuler" onClick={() => stop(true)}>
        ✕
      </button>
      <span style={{ color: '#FF8A9B', fontSize: 14, fontWeight: 700, minWidth: 44 }}>
        ● {mm}:{ss}
      </span>
      <button
        type="button"
        style={{ ...btn, background: '#6558F5', border: '1px solid #6558F5' }}
        title="Envoyer le vocal"
        onClick={() => stop(false)}
      >
        ➤
      </button>
    </div>
  );
}

type Msg = {
  kind: string;
  media_path: string | null;
  media_name: string | null;
  media_mime: string | null;
};

export function MediaContent({ message }: { message: Msg }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!message.media_path) return;
    supabase.storage
      .from('chat-media')
      .createSignedUrl(message.media_path, 3600)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error || !data) setFailed(true);
        else setUrl(data.signedUrl);
      });
    return () => {
      alive = false;
    };
  }, [message.media_path]);

  if (failed) return <span style={{ color: '#FF8A9B', fontSize: 13 }}>Média indisponible</span>;
  if (!url) return <span style={{ color: '#C9CEE8', fontSize: 13 }}>Chargement…</span>;

  if (message.kind === 'image')
    return (
      <a href={url} target="_blank" rel="noreferrer">
        <img
          src={url}
          alt={message.media_name ?? 'photo'}
          style={{ maxWidth: 260, maxHeight: 320, borderRadius: 10, display: 'block' }}
        />
      </a>
    );
  if (message.kind === 'audio')
    return <audio controls src={url} style={{ maxWidth: 240, height: 40 }} />;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      download={message.media_name ?? 'fichier'}
      style={{ color: '#FFFFFF', fontSize: 14, textDecoration: 'underline' }}
    >
      📎 {message.media_name ?? 'Fichier'}
    </a>
  );
}
