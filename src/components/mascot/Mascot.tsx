// Foundy, FoundyFit's original mascot: a round, cheerful blob in a sweatband.
// Drawn entirely in SVG so every accessory is a swappable layer. Foundy never
// looks sad or unwell: moods are idle, celebrate, exercise and sleep only.
import { memo, useId, useMemo } from 'react';
import type { Mascot as MascotRecord } from '@/domain/types';
import { mascotColor } from '@/domain/catalog/shop';

export type MascotMood = 'idle' | 'celebrate' | 'exercise' | 'sleep' | 'wave' | 'silly';

interface Props {
  mascot?: Pick<MascotRecord, 'color' | 'equipped'>;
  mood?: MascotMood;
  size?: number | string;
  background?: boolean;
  className?: string;
  title?: string;
}

const INK = '#1a1a1a';

export const Mascot = memo(function Mascot({ mascot, mood = 'idle', size = 160, background = true, className, title = 'Foundy the mascot' }: Props) {
  const uid = useId().replace(/:/g, '');
  const col = mascotColor(mascot?.color);
  const eq = mascot?.equipped ?? {};
  const bodyAnim = mood === 'celebrate' ? 'ff-jump' : mood === 'sleep' ? 'ff-breathe' : mood === 'exercise' ? '' : 'ff-bob';

  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label={title}>
      <defs>
        <clipPath id={`${uid}-body`}><ellipse cx="100" cy="118" rx="56" ry="52" /></clipPath>
        <clipPath id={`${uid}-frame`}><rect width="200" height="200" rx="28" /></clipPath>
      </defs>
      <g clipPath={`url(#${uid}-frame)`}>
        {background && <Background id={eq.background} uid={uid} />}
        {mood === 'celebrate' && <Celebration id={eq.celebration ?? 'cel-confetti'} />}
        <ellipse cx="100" cy="182" rx="44" ry="7" fill="#000" opacity="0.14" />
        <g className={bodyAnim}>
          {eq.body === 'body-cape' && <path d="M52 104 Q100 92 148 104 L162 176 Q100 186 38 176 Z" fill="#DC2626" />}
          <Legs shoe={eq.feet} shade={col.shade} />
          <Arms mood={mood} shade={col.shade} />
          <ellipse cx="100" cy="118" rx="56" ry="52" fill={col.body} />
          <ellipse cx="100" cy="136" rx="34" ry="26" fill="#fff" opacity="0.16" />
          <g clipPath={`url(#${uid}-body)`}>
            <Outfit id={eq.body} />
            {eq.head === 'head-sweatband' && <rect x="40" y="76" width="120" height="11" fill="#6366F1" />}
          </g>
          {eq.head === 'head-sweatband' && (
            <g fill="#6366F1">
              <rect x="152" y="74" width="16" height="6" rx="3" transform="rotate(-12 152 74)" />
              <rect x="152" y="83" width="14" height="6" rx="3" transform="rotate(10 152 83)" />
            </g>
          )}
          <Face mood={mood} />
          <Eyewear id={eq.eyes} />
          <Headwear id={eq.head} />
          <Ears id={eq.ears} />
          {mood === 'exercise' && <Dumbbell />}
          {mood === 'sleep' && (
            <g fill={INK} fontFamily="ui-sans-serif, system-ui" fontWeight="800">
              <text x="140" y="70" fontSize="18" className="ff-zzz">z</text>
              <text x="152" y="54" fontSize="13" className="ff-zzz" style={{ animationDelay: '0.9s' }}>z</text>
            </g>
          )}
          {mood === 'exercise' && <path d="M150 92 q5 8 0 12 q-5 -4 0 -12z" fill="#7DD3FC" className="ff-twinkle" />}
        </g>
      </g>
    </svg>
  );
});

// ---------------------------------------------------------------- parts
function Legs({ shoe, shade }: { shoe?: string; shade: string }) {
  const shoes: Record<string, { fill: string; accent: string; tall?: boolean; flipper?: boolean }> = {
    'feet-sneakers': { fill: '#fff', accent: '#F97316' },
    'feet-hightops': { fill: '#EF4444', accent: '#fff', tall: true },
    'feet-flippers': { fill: '#22C55E', accent: '#15803D', flipper: true },
    'feet-gold': { fill: '#FACC15', accent: '#CA8A04' },
  };
  const s = shoe ? shoes[shoe] : undefined;
  return (
    <g>
      <rect x="78" y="156" width="14" height="22" rx="7" fill={shade} />
      <rect x="108" y="156" width="14" height="22" rx="7" fill={shade} />
      {s?.flipper ? (
        <g fill={s.fill} stroke={s.accent} strokeWidth="2">
          <path d="M86 174 L62 186 L90 186 Z" />
          <path d="M114 174 L110 186 L138 186 Z" />
        </g>
      ) : s ? (
        <g>
          {[84, 116].map((x) => (
            <g key={x}>
              {s.tall && <rect x={x - 9} y="166" width="18" height="12" rx="4" fill={s.fill} stroke={INK} strokeWidth="1.5" />}
              <path d={`M${x - 12} 184 q0 -10 12 -10 q12 0 14 10 z`} fill={s.fill} stroke={INK} strokeWidth="1.5" />
              <path d={`M${x - 6} 180 l10 0`} stroke={s.accent} strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
        </g>
      ) : (
        <g fill={shade}>
          <ellipse cx="84" cy="180" rx="11" ry="6" />
          <ellipse cx="116" cy="180" rx="11" ry="6" />
        </g>
      )}
    </g>
  );
}

function Arms({ mood, shade }: { mood: MascotMood; shade: string }) {
  const arm = { stroke: shade, strokeWidth: 13, strokeLinecap: 'round' as const, fill: 'none' };
  if (mood === 'celebrate') return <g {...arm}><path d="M52 112 Q38 96 30 76" /><path d="M148 112 Q162 96 170 76" /></g>;
  if (mood === 'exercise') return <g {...arm} className="ff-lift"><path d="M54 110 Q52 88 60 70" /><path d="M146 110 Q148 88 140 70" /></g>;
  if (mood === 'sleep') return <g {...arm}><path d="M50 126 Q50 142 62 150" /><path d="M150 126 Q150 142 138 150" /></g>;
  if (mood === 'wave') return <g {...arm}><path d="M50 122 Q38 134 34 146" /><path d="M150 116 Q166 104 172 86" className="ff-wave" style={{ transformOrigin: '150px 116px' }} /></g>;
  return <g {...arm}><path d="M50 122 Q38 134 34 146" /><path d="M150 122 Q162 134 166 146" /></g>;
}

function Dumbbell() {
  return (
    <g className="ff-lift">
      <rect x="46" y="64" width="108" height="6" rx="3" fill="#475569" />
      <rect x="40" y="54" width="12" height="26" rx="4" fill="#1F2937" />
      <rect x="148" y="54" width="12" height="26" rx="4" fill="#1F2937" />
      <rect x="32" y="58" width="9" height="18" rx="3" fill="#374151" />
      <rect x="159" y="58" width="9" height="18" rx="3" fill="#374151" />
    </g>
  );
}

function Face({ mood }: { mood: MascotMood }) {
  const cheeks = <g fill="#FB7185" opacity="0.38"><ellipse cx="66" cy="126" rx="9" ry="6" /><ellipse cx="134" cy="126" rx="9" ry="6" /></g>;
  if (mood === 'sleep') {
    return (
      <g>
        {cheeks}
        <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M70 108 q10 8 20 0" /><path d="M110 108 q10 8 20 0" />
        </g>
        <ellipse cx="100" cy="136" rx="6" ry="5" fill={INK} />
      </g>
    );
  }
  if (mood === 'celebrate') {
    return (
      <g>
        {cheeks}
        <g stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="none">
          <path d="M70 110 q10 -12 20 0" /><path d="M110 110 q10 -12 20 0" />
        </g>
        <path d="M78 124 Q100 156 122 124 Z" fill={INK} />
        <path d="M88 138 Q100 150 112 138 Q100 132 88 138 Z" fill="#FB7185" />
      </g>
    );
  }
  const brows = mood === 'exercise'
    ? <g stroke={INK} strokeWidth="4" strokeLinecap="round"><path d="M68 88 L88 95" /><path d="M132 88 L112 95" /></g>
    : <g stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none"><path d="M70 90 q9 -5 18 0" /><path d="M112 90 q9 -5 18 0" /></g>;
  const mouth = mood === 'exercise'
    ? <g><rect x="84" y="126" width="32" height="13" rx="6" fill="#fff" stroke={INK} strokeWidth="3" /><path d="M92 127 v11 M100 127 v11 M108 127 v11" stroke={INK} strokeWidth="2" /></g>
    : mood === 'silly'
      ? <g><path d="M84 128 Q100 140 116 128" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M96 133 q4 14 10 0 z" fill="#FB7185" stroke={INK} strokeWidth="2" /></g>
      : <g><path d="M82 126 Q100 148 118 126 Z" fill={INK} /><path d="M90 136 Q100 145 110 136 Q100 131 90 136 Z" fill="#FB7185" /></g>;
  return (
    <g>
      {cheeks}
      {brows}
      <g className="ff-blink">
        <ellipse cx="80" cy="107" rx="11" ry="13" fill="#fff" />
        <ellipse cx="120" cy="107" rx="11" ry="13" fill="#fff" />
        {mood === 'silly' ? (
          <g fill={INK}><circle cx="84" cy="104" r="5.5" /><circle cx="116" cy="112" r="5.5" /></g>
        ) : (
          <g fill={INK}><circle cx="82" cy="109" r="5.5" /><circle cx="122" cy="109" r="5.5" /></g>
        )}
        <g fill="#fff"><circle cx="84" cy="106" r="1.8" /><circle cx="124" cy="106" r="1.8" /></g>
      </g>
      {mouth}
    </g>
  );
}

function Outfit({ id }: { id?: string }) {
  switch (id) {
    case 'body-tank':
      return <g><rect x="40" y="128" width="120" height="50" fill="#F8FAFC" /><path d="M78 128 Q100 146 122 128 Z" fill="currentColor" opacity="0" /><path d="M80 128 Q100 144 120 128" fill="none" stroke="#CBD5E1" strokeWidth="3" /><rect x="40" y="128" width="22" height="50" fill="#F97316" opacity="0.9" /><rect x="138" y="128" width="22" height="50" fill="#F97316" opacity="0.9" /></g>;
    case 'body-hoodie':
      return <g><rect x="40" y="126" width="120" height="52" fill="#64748B" /><path d="M78 126 Q100 142 122 126" fill="none" stroke="#475569" strokeWidth="4" /><rect x="78" y="148" width="44" height="16" rx="6" fill="#475569" /><path d="M92 130 v12 M108 130 v12" stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round" /></g>;
    case 'body-jersey':
      return <g><rect x="40" y="126" width="120" height="52" fill="#2563EB" /><path d="M84 126 L100 140 L116 126" fill="none" stroke="#fff" strokeWidth="4" /><text x="100" y="164" textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff" fontFamily="ui-sans-serif, system-ui">01</text><rect x="40" y="126" width="10" height="52" fill="#FACC15" /><rect x="150" y="126" width="10" height="52" fill="#FACC15" /></g>;
    case 'body-suit':
      return <g><rect x="40" y="124" width="120" height="54" fill="#1F2937" /><path d="M84 124 L100 160 L116 124 Z" fill="#fff" /><path d="M96 128 L104 128 L106 150 L100 158 L94 150 Z" fill="#DC2626" /><circle cx="128" cy="152" r="2" fill="#94A3B8" /><circle cx="128" cy="162" r="2" fill="#94A3B8" /></g>;
    case 'body-sweater':
      return <g><rect x="40" y="124" width="120" height="54" fill="#B91C1C" /><path d="M40 140 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8 l10 -8 l10 8" fill="none" stroke="#fff" strokeWidth="3" /><g stroke="#fff" strokeWidth="2.5" strokeLinecap="round"><path d="M100 152 v16 M92 160 h16 M94 154 l12 12 M106 154 l-12 12" /></g></g>;
    case 'body-karate':
      return <g><rect x="40" y="124" width="120" height="54" fill="#F8FAFC" /><path d="M78 124 L104 158 M122 124 L96 158" stroke="#CBD5E1" strokeWidth="4" /><rect x="40" y="156" width="120" height="8" fill="#111827" /><path d="M104 164 l6 14 M110 164 l10 12" stroke="#111827" strokeWidth="5" strokeLinecap="round" /></g>;
    case 'body-cape':
      return <path d="M60 116 Q100 132 140 116" fill="none" stroke="#B91C1C" strokeWidth="6" strokeLinecap="round" />;
    default:
      return null;
  }
}

function Headwear({ id }: { id?: string }) {
  switch (id) {
    case 'head-cap':
      return <g><path d="M58 80 Q60 42 100 40 Q140 42 142 80 Z" fill="#F97316" /><path d="M58 80 Q40 82 28 76 Q40 70 62 72 Z" fill="#C2410C" /><circle cx="100" cy="42" r="4" fill="#C2410C" /><path d="M70 66 Q100 58 130 66" stroke="#fff" strokeWidth="3" fill="none" opacity="0.6" /></g>;
    case 'head-beanie':
      return <g><path d="M56 82 Q56 38 100 36 Q144 38 144 82 Z" fill="#0EA5E9" /><rect x="52" y="72" width="96" height="14" rx="7" fill="#0369A1" /><circle cx="100" cy="32" r="10" fill="#F8FAFC" /></g>;
    case 'head-party':
      return <g><path d="M76 74 L100 16 L124 74 Z" fill="#EC4899" /><path d="M84 56 L116 56 M90 40 L110 40" stroke="#FDE047" strokeWidth="5" /><circle cx="100" cy="16" r="7" fill="#FDE047" /></g>;
    case 'head-viking':
      return <g><path d="M54 84 Q54 40 100 38 Q146 40 146 84 Z" fill="#94A3B8" /><rect x="52" y="76" width="96" height="10" rx="5" fill="#64748B" /><path d="M56 70 Q30 64 30 34 Q44 54 62 56 Z" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" /><path d="M144 70 Q170 64 170 34 Q156 54 138 56 Z" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" /><g fill="#475569"><circle cx="76" cy="81" r="2.5" /><circle cx="100" cy="81" r="2.5" /><circle cx="124" cy="81" r="2.5" /></g></g>;
    case 'head-crown':
      return <g><path d="M64 76 L64 44 L80 60 L100 34 L120 60 L136 44 L136 76 Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="3" strokeLinejoin="round" /><circle cx="100" cy="62" r="5" fill="#EF4444" /><circle cx="78" cy="68" r="3.5" fill="#22C55E" /><circle cx="122" cy="68" r="3.5" fill="#6366F1" /></g>;
    case 'head-santa':
      return <g><path d="M58 80 Q70 30 116 30 Q150 34 160 70 L142 60 Q130 46 112 48 Q78 52 76 80 Z" fill="#DC2626" /><rect x="52" y="72" width="96" height="14" rx="7" fill="#F8FAFC" /><circle cx="162" cy="72" r="9" fill="#F8FAFC" /></g>;
    case 'head-pumpkin':
      return <g><ellipse cx="100" cy="58" rx="40" ry="24" fill="#EA580C" /><path d="M86 38 Q84 58 88 78 M114 38 Q116 58 112 78 M100 34 V82" stroke="#C2410C" strokeWidth="3" fill="none" /><path d="M100 36 Q98 24 106 18" stroke="#15803D" strokeWidth="5" fill="none" strokeLinecap="round" /></g>;
    default:
      return null;
  }
}

function Eyewear({ id }: { id?: string }) {
  switch (id) {
    case 'eyes-shades':
      return <g><rect x="62" y="96" width="34" height="22" rx="9" fill="#111827" /><rect x="104" y="96" width="34" height="22" rx="9" fill="#111827" /><path d="M96 104 h8" stroke="#111827" strokeWidth="4" /><path d="M68 100 l10 0" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.5" /></g>;
    case 'eyes-star':
      return <g fill="#EC4899" stroke="#9D174D" strokeWidth="2" strokeLinejoin="round"><path d="M80 90 l5 10 l11 1 l-8 8 l2 11 l-10 -5 l-10 5 l2 -11 l-8 -8 l11 -1 z" /><path d="M120 90 l5 10 l11 1 l-8 8 l2 11 l-10 -5 l-10 5 l2 -11 l-8 -8 l11 -1 z" /><path d="M94 106 h12" stroke="#9D174D" strokeWidth="3" /></g>;
    case 'eyes-nerd':
      return <g fill="none" stroke="#1F2937" strokeWidth="4"><circle cx="80" cy="107" r="15" /><circle cx="120" cy="107" r="15" /><path d="M95 105 q5 -4 10 0" /></g>;
    case 'eyes-goggles':
      return <g><rect x="44" y="100" width="112" height="7" fill="#0F172A" /><circle cx="80" cy="106" r="15" fill="#38BDF8" opacity="0.75" stroke="#0F172A" strokeWidth="4" /><circle cx="120" cy="106" r="15" fill="#38BDF8" opacity="0.75" stroke="#0F172A" strokeWidth="4" /></g>;
    default:
      return null;
  }
}

function Ears({ id }: { id?: string }) {
  if (id === 'ears-headphones') {
    return <g><path d="M46 108 Q44 44 100 42 Q156 44 154 108" fill="none" stroke="#1F2937" strokeWidth="8" strokeLinecap="round" /><rect x="34" y="96" width="20" height="30" rx="8" fill="#F97316" stroke="#1F2937" strokeWidth="3" /><rect x="146" y="96" width="20" height="30" rx="8" fill="#F97316" stroke="#1F2937" strokeWidth="3" /></g>;
  }
  if (id === 'ears-earbuds') {
    return <g fill="#A3E635" stroke="#365314" strokeWidth="2"><circle cx="46" cy="110" r="6" /><circle cx="154" cy="110" r="6" /><path d="M46 116 v14 M154 116 v14" strokeWidth="2.5" /></g>;
  }
  return null;
}

function Background({ id, uid }: { id?: string; uid: string }) {
  switch (id) {
    case 'bg-gym':
      return <g><rect width="200" height="200" fill="#1E1B4B" /><path d="M0 150 H200" stroke="#F472B6" strokeWidth="3" /><path d="M0 40 H200" stroke="#22D3EE" strokeWidth="2" opacity="0.7" /><g fill="#312E81"><rect x="14" y="70" width="8" height="80" /><rect x="178" y="70" width="8" height="80" /><rect x="6" y="96" width="24" height="6" rx="3" fill="#6366F1" /><rect x="170" y="96" width="24" height="6" rx="3" fill="#6366F1" /></g><rect y="150" width="200" height="50" fill="#0F0D2E" /></g>;
    case 'bg-beach':
      return <g><rect width="200" height="200" fill="#BAE6FD" /><circle cx="160" cy="40" r="18" fill="#FDE047" /><rect y="120" width="200" height="30" fill="#38BDF8" /><path d="M0 124 q12 -6 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0" stroke="#E0F2FE" strokeWidth="3" fill="none" /><rect y="150" width="200" height="50" fill="#FDE68A" /></g>;
    case 'bg-mountain':
      return <g><rect width="200" height="200" fill="#DBEAFE" /><path d="M-10 170 L60 60 L110 140 L150 80 L220 170 Z" fill="#64748B" /><path d="M60 60 L48 80 L60 74 L72 82 Z M150 80 L140 96 L152 92 L162 98 Z" fill="#fff" /><path d="M150 80 V58 l14 6 l-14 6" stroke="#EF4444" strokeWidth="2" fill="#EF4444" /><rect y="160" width="200" height="40" fill="#86EFAC" /></g>;
    case 'bg-night':
      return <g><rect width="200" height="200" fill="#0F172A" /><circle cx="160" cy="36" r="14" fill="#FEF9C3" /><g fill="#1E293B"><rect x="4" y="90" width="34" height="80" /><rect x="40" y="70" width="28" height="100" /><rect x="132" y="80" width="30" height="90" /><rect x="164" y="100" width="36" height="70" /></g><g fill="#FDE047" opacity="0.8"><rect x="12" y="100" width="5" height="6" /><rect x="24" y="116" width="5" height="6" /><rect x="48" y="82" width="5" height="6" /><rect x="56" y="104" width="5" height="6" /><rect x="140" y="92" width="5" height="6" /><rect x="172" y="112" width="5" height="6" /></g><rect y="168" width="200" height="32" fill="#334155" /></g>;
    case 'bg-space':
      return <g><rect width="200" height="200" fill="#020617" /><g fill="#fff">{[[20, 30], [60, 18], [150, 26], [180, 70], [30, 120], [170, 140], [110, 20], [14, 170]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 1.6 : 2.4} className="ff-twinkle" style={{ animationDelay: `${i * 0.3}s` }} />)}</g><circle cx="160" cy="44" r="16" fill="#A855F7" /><ellipse cx="160" cy="44" rx="26" ry="6" fill="none" stroke="#F0ABFC" strokeWidth="2.5" /><ellipse cx="100" cy="196" rx="120" ry="20" fill="#334155" /></g>;
    case 'bg-snow':
      return <g><rect width="200" height="200" fill="#E0F2FE" /><g fill="#fff">{[[24, 30], [70, 50], [130, 24], [176, 56], [40, 90], [160, 110], [100, 70]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" className="ff-twinkle" style={{ animationDelay: `${i * 0.25}s` }} />)}</g><path d="M0 160 Q50 146 100 158 T200 154 V200 H0 Z" fill="#fff" /></g>;
    default: // bg-park
      return (
        <g>
          <defs><linearGradient id={`${uid}-sky`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#E0F2FE" /><stop offset="1" stopColor="#FEF3C7" /></linearGradient></defs>
          <rect width="200" height="200" fill={`url(#${uid}-sky)`} />
          <circle cx="164" cy="38" r="15" fill="#FDE047" opacity="0.9" />
          <g fill="#4ADE80"><circle cx="26" cy="120" r="20" /><rect x="23" y="128" width="6" height="30" fill="#A16207" /></g>
          <path d="M0 158 Q60 140 120 156 T200 150 V200 H0 Z" fill="#86EFAC" />
        </g>
      );
  }
}

function Celebration({ id }: { id: string }) {
  const pieces = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: 8 + ((i * 53) % 184), d: (i % 7) * 0.18, c: ['#F97316', '#22C55E', '#6366F1', '#EAB308', '#EC4899'][i % 5], r: (i * 37) % 360 })), []);
  if (id === 'cel-stars') {
    return <g fill="#FACC15">{pieces.slice(0, 9).map((p, i) => <path key={i} transform={`translate(${p.x} ${20 + ((i * 41) % 120)}) scale(0.6)`} d="M0 -10 L3 -3 L10 -3 L4 2 L6 10 L0 5 L-6 10 L-4 2 L-10 -3 L-3 -3 Z" className="ff-twinkle" style={{ animationDelay: `${p.d}s` }} />)}</g>;
  }
  if (id === 'cel-hearts') {
    return <g fill="#F43F5E">{pieces.slice(0, 9).map((p, i) => <path key={i} transform={`translate(${p.x} ${16 + ((i * 29) % 100)}) scale(0.7)`} d="M0 6 C-10 -2 -6 -10 0 -5 C6 -10 10 -2 0 6 Z" className="ff-confetti" style={{ animationDelay: `${p.d}s`, animationDuration: '2.4s', animationIterationCount: 'infinite' }} />)}</g>;
  }
  if (id === 'cel-fireworks') {
    return <g strokeWidth="3" strokeLinecap="round">{[[40, 40, '#F97316'], [160, 50, '#6366F1'], [100, 24, '#22C55E']].map(([x, y, c], i) => <g key={i} stroke={c as string} transform={`translate(${x} ${y})`} className="ff-twinkle" style={{ animationDelay: `${i * 0.4}s` }}>{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M0 6 L0 16" transform={`rotate(${a})`} />)}</g>)}</g>;
  }
  return <g>{pieces.map((p, i) => <rect key={i} x={p.x} y="-6" width="7" height="11" rx="2" fill={p.c} transform={`rotate(${p.r} ${p.x} 0)`} className="ff-confetti" style={{ animationDelay: `${p.d}s`, animationDuration: '1.8s', animationIterationCount: 'infinite' }} />)}</g>;
}
