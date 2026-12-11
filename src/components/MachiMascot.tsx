import type { MascotMood } from '../lib/gamification';
import type { UserLevel } from '../types/models';

interface MachiMascotProps {
  level: UserLevel;
  mood: MascotMood;
  size?: number;
}

const LEVEL_OUTFIT: Record<
  UserLevel,
  { body: string; trim: string; accessory: string; badgeText: string }
> = {
  Noob: { body: '#64748B', trim: '#94A3B8', accessory: 'none', badgeText: 'N' },
  Bronze: { body: '#B45309', trim: '#F59E0B', accessory: 'bandana', badgeText: 'B' },
  Silver: { body: '#00A79D', trim: '#E2E8F0', accessory: 'hoodie', badgeText: 'S' },
  Gold: { body: '#D97706', trim: '#FFB347', accessory: 'varsity', badgeText: 'G' },
  Diamond: { body: '#0284C7', trim: '#7DD3FC', accessory: 'visor', badgeText: 'D' },
  Master: { body: '#14213D', trim: '#FFB347', accessory: 'crown', badgeText: 'M' },
};

const MOOD_LABEL: Record<MascotMood, string> = {
  calm: 'Calm & steady',
  happy: 'Hyped & on streak!',
  worried: 'Deadline close — focus!',
  dizzy: 'Overdue dizzy! Clear a task',
};

export function MachiMascot({ level, mood, size = 104 }: MachiMascotProps) {
  const outfit = LEVEL_OUTFIT[level];
  const animClass =
    mood === 'happy'
      ? 'animate-cm-float'
      : mood === 'worried' || mood === 'dizzy'
        ? 'animate-cm-wobble'
        : 'animate-cm-float';

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        role="img"
        aria-label={`Machi character at ${level} level, mood: ${MOOD_LABEL[mood]}`}
        className={animClass}
      >
        {/* Background halo */}
        <circle cx="60" cy="62" r="52" fill="#00A79D" fillOpacity="0.12" />

        {/* Master graduation cape */}
        {outfit.accessory === 'crown' && (
          <path d="M26 84 L60 66 L94 84 L100 112 L20 112 Z" fill="#FFB347" opacity="0.88" />
        )}

        {/* Outfit torso */}
        <path
          d="M32 82 C32 68, 88 68, 88 82 L94 110 L26 110 Z"
          fill={outfit.body}
        />
        <path d="M48 74 L60 88 L72 74" stroke={outfit.trim} strokeWidth="4" fill="none" strokeLinecap="round" />

        {/* Level emblem on shirt */}
        <circle cx="60" cy="96" r="9" fill={outfit.trim} />
        <text
          x="60"
          y="100"
          textAnchor="middle"
          fontSize="10"
          fontWeight="800"
          fill="#14213D"
        >
          {outfit.badgeText}
        </text>

        {/* Head */}
        <circle cx="60" cy="48" r="24" fill="#FDE6C4" stroke="#14213D" strokeWidth="2.5" />

        {/* Hair / Cap / Crown */}
        <path
          d="M36 44 C36 25, 84 25, 84 44 C76 34, 44 34, 36 44 Z"
          fill="#14213D"
        />
        {outfit.accessory === 'bandana' && (
          <path d="M37 37 Q60 30 83 37" stroke="#FFB347" strokeWidth="5" fill="none" strokeLinecap="round" />
        )}
        {outfit.accessory === 'crown' && (
          <path
            d="M42 26 L47 14 L60 22 L73 14 L78 26 Z"
            fill="#FFB347"
            stroke="#14213D"
            strokeWidth="2"
          />
        )}
        {outfit.accessory === 'visor' && (
          <rect x="40" y="40" width="40" height="12" rx="6" fill="#00A79D" fillOpacity="0.45" stroke="#0284C7" strokeWidth="2" />
        )}

        {/* Eyes & Mouth by mood (strictly playful & friendly, zero dark imagery) */}
        {mood === 'dizzy' ? (
          <>
            {/* Cartoon spiral/whirl eyes + orbiting stars */}
            <circle cx="50" cy="48" r="4.5" fill="none" stroke="#14213D" strokeWidth="2" strokeDasharray="3 2" />
            <circle cx="70" cy="48" r="4.5" fill="none" stroke="#14213D" strokeWidth="2" strokeDasharray="3 2" />
            <path d="M52 61 Q56 57 60 61 Q64 65 68 61" stroke="#14213D" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <circle cx="32" cy="24" r="3" fill="#FFB347" />
            <circle cx="88" cy="22" r="2.5" fill="#00A79D" />
          </>
        ) : mood === 'worried' ? (
          <>
            <path d="M44 41 L53 43" stroke="#14213D" strokeWidth="2" strokeLinecap="round" />
            <path d="M76 41 L67 43" stroke="#14213D" strokeWidth="2" strokeLinecap="round" />
            <circle cx="50" cy="49" r="3" fill="#14213D" />
            <circle cx="70" cy="49" r="3" fill="#14213D" />
            <path d="M52 62 Q60 57 68 62" stroke="#14213D" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            {/* Sweat drop */}
            <path d="M87 38 C87 38, 92 45, 87 48 C82 45, 87 38, 87 38 Z" fill="#38BDF8" />
          </>
        ) : mood === 'happy' ? (
          <>
            <path d="M46 48 Q50 43 54 48" stroke="#14213D" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <path d="M66 48 Q70 43 74 48" stroke="#14213D" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <path d="M50 57 Q60 67 70 57" stroke="#14213D" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <circle cx="90" cy="28" r="3" fill="#FFB347" />
            <circle cx="28" cy="34" r="2.5" fill="#00A79D" />
          </>
        ) : (
          <>
            <circle cx="50" cy="48" r="3" fill="#14213D" />
            <circle cx="70" cy="48" r="3" fill="#14213D" />
            <path d="M52 58 Q60 64 68 58" stroke="#14213D" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span className="text-[11px] font-semibold text-[var(--cm-ink-muted)]">
        {MOOD_LABEL[mood]}
      </span>
    </div>
  );
}
