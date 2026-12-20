import { useRef } from 'react';

export function PickFile({
  accept,
  label,
  maxMB = 25,
  onPick,
}: {
  accept: string;
  label: string;
  maxMB?: number;
  onPick: (file: Blob, name: string, mime: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={accept}
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          if (f.size > maxMB * 1024 * 1024) {
            window.alert(`Fichier trop volumineux (${maxMB} Mo maximum).`);
            return;
          }
          onPick(f, f.name, f.type);
        }}
      />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        style={{
          background: 'transparent',
          border: '1px solid #34415F',
          color: '#A99DFF',
          borderRadius: 11,
          padding: '10px 14px',
          fontSize: 13,
          fontWeight: 800,
          cursor: 'pointer',
          alignSelf: 'flex-start',
        }}
      >
        {label}
      </button>
    </>
  );
}

export function PublicMedia({
  url,
  kind,
  autoPlay = false,
}: {
  url: string;
  kind: 'image' | 'video' | 'audio';
  autoPlay?: boolean;
}) {
  if (kind === 'audio')
    return <audio src={url} controls autoPlay={autoPlay} style={{ width: '100%' }} />;
  if (kind === 'video')
    return (
      <video
        src={url}
        controls
        autoPlay={autoPlay}
        playsInline
        preload="metadata"
        style={{ width: '100%', maxHeight: 440, borderRadius: 12, background: '#000' }}
      />
    );
  return (
    <img
      src={url}
      alt=""
      style={{ width: '100%', maxHeight: 480, objectFit: 'cover', borderRadius: 12, display: 'block' }}
    />
  );
}
