import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { cx } from '../cx';
import { useReducedMotion } from '../motion';
import { NovaEyes, NovaMouth, NovaProp, type Eyes, type Mouth, type Prop } from './parts';
import './nova.css';

/** The thirteen states of the brief (spec 18), each tied to a real moment in the app. */
export const NOVA_STATES = [
  'welcome',
  'idle',
  'thinking',
  'explaining',
  'encouraging',
  'hinting',
  'correct',
  'incorrect',
  'achievement',
  'celebration',
  'focus',
  'simulation',
  'revision',
] as const;
export type NovaState = (typeof NOVA_STATES)[number];

/** One face per state. Incorrect is concerned, never sad: a mistake is worth another look, not shame. */
const FACES: Record<NovaState, { eyes: Eyes; mouth: Mouth; prop: Prop }> = {
  welcome: { eyes: 'open', mouth: 'grin', prop: 'sparkle' },
  idle: { eyes: 'open', mouth: 'soft', prop: 'none' },
  thinking: { eyes: 'up', mouth: 'o', prop: 'dots' },
  explaining: { eyes: 'open', mouth: 'talk', prop: 'note' },
  encouraging: { eyes: 'happy', mouth: 'smile', prop: 'heart' },
  hinting: { eyes: 'raised', mouth: 'soft', prop: 'bulb' },
  correct: { eyes: 'happy', mouth: 'grin', prop: 'check' },
  incorrect: { eyes: 'concerned', mouth: 'wavy', prop: 'retry' },
  achievement: { eyes: 'star', mouth: 'smile', prop: 'medal' },
  celebration: { eyes: 'star', mouth: 'grin', prop: 'confetti' },
  focus: { eyes: 'calm', mouth: 'flat', prop: 'target' },
  simulation: { eyes: 'side', mouth: 'soft', prop: 'pointer' },
  revision: { eyes: 'open', mouth: 'smile', prop: 'clock' },
};

export type NovaPresence = 'full' | 'still' | 'hidden';

interface NovaProps {
  state: NovaState;
  /** Width and height in pixels. */
  size?: number;
  /** The student's choice (spec 18): full, still (no movement), or hidden (focus mode). */
  presence?: NovaPresence;
  /** Out of the accessibility tree, for when the text beside NOVA already says what she means. */
  decorative?: boolean;
  className?: string;
}

/**
 * NOVA, the companion (spec 18): an iridescent droplet with an orbit ring. Her movement plays a set
 * number of times when her state changes and never loops forever; under reduced motion she is still.
 */
export function Nova({ state, size = 96, presence = 'full', decorative = false, className }: NovaProps) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const id = useId();
  if (presence === 'hidden') return null;

  const face = FACES[state];
  const animate = presence === 'full' && !reduced;
  const body = `${id}-body`;
  const shine = `${id}-shine`;

  return (
    <svg
      key={state}
      data-nova=""
      data-state={state}
      data-expression={`${face.eyes}-${face.mouth}-${face.prop}`}
      data-animate={String(animate)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : t(`nova.states.${state}`)}
      aria-hidden={decorative ? true : undefined}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={cx('nova shrink-0 overflow-visible', className)}
    >
      <defs>
        <linearGradient id={body} x1="0.7" y1="0" x2="0.3" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--lavender)' }} />
          <stop offset="0.5" style={{ stopColor: 'var(--aurora)' }} />
          <stop offset="1" style={{ stopColor: 'var(--sky)' }} />
        </linearGradient>
        <radialGradient id={shine} cx="0.36" cy="0.42" r="0.6">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={58} cy={114} rx={26} ry={3.6} className="nova-shadow fill-on-fill" opacity={0.22} />
      <g className="nova-figure">
        <g className="nova-ring-back">
          <path
            d="M12 92 A46 11 0 0 1 104 92"
            fill="none"
            strokeWidth={2.4}
            className="stroke-lavender"
            opacity={0.55}
            transform="rotate(-8 58 92)"
          />
        </g>
        <path
          className="nova-body"
          d="M74 6 C 76 24, 92 40, 92 70 C 92 90.4, 76.8 106, 58 106 C 39.2 106, 24 90.4, 24 72 C 24 52, 40 42, 54 34 C 64 28, 72 20, 74 6 Z"
          fill={`url(#${body})`}
        />
        <path
          d="M74 6 C 76 24, 92 40, 92 70 C 92 90.4, 76.8 106, 58 106 C 39.2 106, 24 90.4, 24 72 C 24 52, 40 42, 54 34 C 64 28, 72 20, 74 6 Z"
          fill={`url(#${shine})`}
        />
        <ellipse cx={42} cy={58} rx={9} ry={5} fill="#fff" opacity={0.5} transform="rotate(-24 42 58)" />
        <ellipse cx={39} cy={82} rx={5.6} ry={3.2} className="fill-rose" opacity={0.38} />
        <ellipse cx={77} cy={82} rx={5.6} ry={3.2} className="fill-rose" opacity={0.38} />
        <g className="nova-face">
          <NovaEyes eyes={face.eyes} />
          <NovaMouth mouth={face.mouth} />
        </g>
        <g className="nova-ring-front">
          <path
            d="M12 92 A46 11 0 0 0 104 92"
            fill="none"
            strokeWidth={2.6}
            className="stroke-lavender"
            transform="rotate(-8 58 92)"
          />
          <circle cx={19} cy={99} r={3.6} className="fill-aurora" />
        </g>
      </g>
      <NovaProp prop={face.prop} />
    </svg>
  );
}
