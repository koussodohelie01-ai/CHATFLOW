export const C = {
  bg: '#080B18',
  card: '#11182B',
  card2: '#1B2740',
  line: '#283451',
  line2: '#34415F',
  primary: '#6558F5',
  soft: '#A99DFF',
  text: '#FFFFFF',
  muted: '#8995AE',
  body: '#A4AEC4',
  err: '#FF8A9B',
  ok: '#36D69A',
};

const PALETTE = ['#2479E8', '#A34EDD', '#E27691', '#16A085', '#E0903A'];
export const colorFor = (t: string) => PALETTE[(t.charCodeAt(0) || 0) % PALETTE.length];

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "à l'instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `il y a ${d} j`;
  return new Date(iso).toLocaleDateString('fr-FR');
}
