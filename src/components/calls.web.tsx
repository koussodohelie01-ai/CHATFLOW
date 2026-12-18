import type { RealtimeChannel } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/context/auth';
import { supabase } from '@/lib/supabase';

type Peer = { id: string; name: string };
type Status = 'calling' | 'incoming' | 'connecting' | 'active';
type Call = {
  id: string;
  peer: Peer;
  video: boolean;
  role: 'caller' | 'callee';
  status: Status;
} | null;

type Ctx = {
  supported: boolean;
  startCall: (peer: Peer, conversationId: string, video: boolean) => void;
};

const ICE_SERVERS = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];

const CallContext = createContext<Ctx>({ supported: false, startCall: () => {} });
export const useCall = () => useContext(CallContext);

const rid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

async function sendOnce(channelName: string, event: string, payload: object) {
  const ch = supabase.channel(channelName);
  await new Promise<void>((resolve) => {
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')
        resolve();
    });
  });
  await ch.send({ type: 'broadcast', event, payload });
  supabase.removeChannel(ch);
}

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const me = session?.user.id;

  const [call, setCall] = useState<Call>(null);
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [secs, setSecs] = useState(0);
  const [myName, setMyName] = useState('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const callRef = useRef<Call>(null);
  callRef.current = call;
  const pc = useRef<RTCPeerConnection | null>(null);
  const local = useRef<MediaStream | null>(null);
  const sig = useRef<RealtimeChannel | null>(null);
  const queued = useRef<RTCIceCandidateInit[]>([]);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);

  const supported =
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof RTCPeerConnection !== 'undefined';

  useEffect(() => {
    if (!me) return;
    supabase
      .from('profiles')
      .select('username')
      .eq('id', me)
      .single()
      .then(({ data }) => setMyName(data?.username ?? ''));
  }, [me]);

  function cleanup() {
    if (ringTimer.current) clearTimeout(ringTimer.current);
    pc.current?.close();
    pc.current = null;
    local.current?.getTracks().forEach((t) => t.stop());
    local.current = null;
    if (sig.current) {
      supabase.removeChannel(sig.current);
      sig.current = null;
    }
    queued.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setCall(null);
    setMuted(false);
    setCamOff(false);
    setSecs(0);
  }

  function makePc() {
    const p = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    local.current?.getTracks().forEach((t) => p.addTrack(t, local.current!));
    p.onicecandidate = (e) => {
      if (e.candidate)
        sig.current?.send({ type: 'broadcast', event: 'ice', payload: { c: e.candidate.toJSON() } });
    };
    p.ontrack = (e) => setRemoteStream(e.streams[0]);
    p.onconnectionstatechange = () => {
      if (p.connectionState === 'connected') {
        if (ringTimer.current) clearTimeout(ringTimer.current);
        setCall((c) => (c ? { ...c, status: 'active' } : c));
      }
      if (p.connectionState === 'failed') {
        setError('La connexion a échoué. Réessayez.');
        cleanup();
      }
    };
    pc.current = p;
    return p;
  }

  async function flushQueued(p: RTCPeerConnection) {
    for (const c of queued.current) {
      try {
        await p.addIceCandidate(c);
      } catch {}
    }
    queued.current = [];
  }

  function openSignal(callId: string, role: 'caller' | 'callee') {
    const ch = supabase.channel('call-' + callId, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'ready' }, async () => {
      if (role !== 'caller' || !local.current) return;
      const p = makePc();
      const offer = await p.createOffer();
      await p.setLocalDescription(offer);
      ch.send({ type: 'broadcast', event: 'offer', payload: { sdp: p.localDescription } });
      setCall((c) => (c ? { ...c, status: 'connecting' } : c));
    })
      .on('broadcast', { event: 'offer' }, async ({ payload }) => {
        if (role !== 'callee') return;
        const p = makePc();
        await p.setRemoteDescription(payload.sdp);
        await flushQueued(p);
        const answer = await p.createAnswer();
        await p.setLocalDescription(answer);
        ch.send({ type: 'broadcast', event: 'answer', payload: { sdp: p.localDescription } });
      })
      .on('broadcast', { event: 'answer' }, async ({ payload }) => {
        const p = pc.current;
        if (!p) return;
        await p.setRemoteDescription(payload.sdp);
        await flushQueued(p);
      })
      .on('broadcast', { event: 'ice' }, async ({ payload }) => {
        const p = pc.current;
        if (p && p.remoteDescription) {
          try {
            await p.addIceCandidate(payload.c);
          } catch {}
        } else queued.current.push(payload.c);
      })
      .on('broadcast', { event: 'hangup' }, () => cleanup());
    sig.current = ch;
    return new Promise<void>((resolve) => {
      ch.subscribe((s) => {
        if (s === 'SUBSCRIBED') resolve();
      });
    });
  }

  // Appels entrants : on écoute un canal personnel tant qu'on est connecté.
  useEffect(() => {
    if (!me || !supported) return;
    const ch = supabase
      .channel('user-' + me)
      .on('broadcast', { event: 'invite' }, ({ payload }) => {
        if (callRef.current) return;
        setCall({
          id: payload.callId,
          peer: { id: payload.from, name: payload.fromName || 'Contact' },
          video: !!payload.video,
          role: 'callee',
          status: 'incoming',
        });
      })
      .on('broadcast', { event: 'cancel' }, ({ payload }) => {
        const c = callRef.current;
        if (c && c.id === payload.callId && c.status === 'incoming') cleanup();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [me, supported]);

  async function startCall(peer: Peer, _conversationId: string, video: boolean) {
    if (callRef.current || !me) return;
    setError('');
    try {
      local.current = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    } catch {
      setError('Micro ou caméra refusé. Autorisez-les dans le navigateur.');
      return;
    }
    setLocalStream(local.current);
    const id = rid();
    setCall({ id, peer, video, role: 'caller', status: 'calling' });
    await openSignal(id, 'caller');
    await sendOnce('user-' + peer.id, 'invite', {
      callId: id,
      from: me,
      fromName: myName,
      video,
    });
    ringTimer.current = setTimeout(() => {
      setError("Pas de réponse.");
      hangup();
    }, 45000);
  }

  async function accept() {
    const c = callRef.current;
    if (!c || c.status !== 'incoming') return;
    try {
      local.current = await navigator.mediaDevices.getUserMedia({ audio: true, video: c.video });
    } catch {
      setError('Micro ou caméra refusé. Autorisez-les dans le navigateur.');
      await decline();
      return;
    }
    setLocalStream(local.current);
    setCall({ ...c, status: 'connecting' });
    await openSignal(c.id, 'callee');
    sig.current?.send({ type: 'broadcast', event: 'ready', payload: {} });
  }

  async function decline() {
    const c = callRef.current;
    if (!c) return;
    if (c.status === 'incoming') {
      await openSignal(c.id, 'callee');
      await sig.current?.send({ type: 'broadcast', event: 'hangup', payload: {} });
    }
    cleanup();
  }

  async function hangup() {
    const c = callRef.current;
    if (!c) return;
    if (c.status === 'incoming') return decline();
    await sig.current?.send({ type: 'broadcast', event: 'hangup', payload: {} });
    if (c.role === 'caller' && c.status === 'calling')
      sendOnce('user-' + c.peer.id, 'cancel', { callId: c.id });
    cleanup();
  }

  function toggleMute() {
    const next = !muted;
    local.current?.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
  }
  function toggleCam() {
    const next = !camOff;
    local.current?.getVideoTracks().forEach((t) => (t.enabled = !next));
    setCamOff(next);
  }

  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = localStream;
  }, [localStream, call?.status]);
  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = remoteStream;
  }, [remoteStream, call?.status]);

  useEffect(() => {
    if (call?.status !== 'active') return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [call?.status]);

  const label =
    call?.status === 'calling'
      ? 'Appel en cours…'
      : call?.status === 'incoming'
        ? call.video
          ? 'Appel vidéo entrant'
          : 'Appel audio entrant'
        : call?.status === 'connecting'
          ? 'Connexion…'
          : `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  const round: React.CSSProperties = {
    width: 62,
    height: 62,
    borderRadius: 31,
    border: 0,
    fontSize: 24,
    cursor: 'pointer',
    color: '#FFFFFF',
  };

  return (
    <CallContext.Provider value={{ supported, startCall }}>
      {children}

      {error !== '' && !call && (
        <div
          onClick={() => setError('')}
          style={{
            position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)',
            background: '#2A1B2B', color: '#FF8A9B', border: '1px solid #FF8A9B',
            borderRadius: 12, padding: '10px 16px', fontSize: 13, zIndex: 1000,
            cursor: 'pointer', maxWidth: '90%',
          }}
        >
          {error}
        </div>
      )}

      {call && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 999, background: '#080B18',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            justifyContent: 'center', gap: 18,
          }}
        >
          {call.video && (
            <video
              ref={remoteVideo}
              autoPlay
              playsInline
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', background: '#000' }}
            />
          )}
          {!call.video && <audio ref={remoteVideo as never} autoPlay />}

          {(!call.video || call.status !== 'active') && (
            <div style={{ position: 'relative', textAlign: 'center' }}>
              <div
                style={{
                  width: 110, height: 110, borderRadius: 55, margin: '0 auto 16px',
                  background: '#6558F5', display: 'grid', placeItems: 'center',
                  fontSize: 46, fontWeight: 900, color: '#FFFFFF',
                }}
              >
                {(call.peer.name[0] || '?').toUpperCase()}
              </div>
              <div style={{ color: '#FFFFFF', fontSize: 24, fontWeight: 800 }}>{call.peer.name}</div>
            </div>
          )}
          <div style={{ position: 'relative', color: '#DDE5F7', fontSize: 15, textShadow: '0 1px 4px #000' }}>
            {label}
          </div>

          {call.video && localStream && (
            <video
              ref={localVideo}
              autoPlay
              playsInline
              muted
              style={{
                position: 'absolute', right: 16, top: 16, width: 120, height: 160,
                objectFit: 'cover', borderRadius: 14, border: '2px solid #283451',
                background: '#000', transform: 'scaleX(-1)',
              }}
            />
          )}

          <div style={{ position: 'absolute', bottom: 40, display: 'flex', gap: 22 }}>
            {call.status === 'incoming' ? (
              <>
                <button style={{ ...round, background: '#E5484D' }} onClick={decline} title="Refuser">✕</button>
                <button style={{ ...round, background: '#30A46C' }} onClick={accept} title="Répondre">📞</button>
              </>
            ) : (
              <>
                <button
                  style={{ ...round, background: muted ? '#E5484D' : '#1B2740' }}
                  onClick={toggleMute}
                  title="Micro"
                >
                  {muted ? '🔇' : '🎤'}
                </button>
                {call.video && (
                  <button
                    style={{ ...round, background: camOff ? '#E5484D' : '#1B2740' }}
                    onClick={toggleCam}
                    title="Caméra"
                  >
                    🎥
                  </button>
                )}
                <button style={{ ...round, background: '#E5484D' }} onClick={hangup} title="Raccrocher">✕</button>
              </>
            )}
          </div>
        </div>
      )}
    </CallContext.Provider>
  );
}
