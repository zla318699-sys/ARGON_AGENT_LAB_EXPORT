/**
 * NOVA's features, drawn on a 120 x 120 grid: eyes at (48, 72) and (68, 72), the mouth under them at
 * y 86, and the prop that tells the state in the top corner. Colours come from the design tokens.
 */
export type Eyes = 'open' | 'happy' | 'up' | 'raised' | 'star' | 'calm' | 'side' | 'concerned';
export type Mouth = 'soft' | 'smile' | 'grin' | 'o' | 'talk' | 'flat' | 'wavy';
export type Prop =
  | 'none'
  | 'sparkle'
  | 'dots'
  | 'note'
  | 'heart'
  | 'bulb'
  | 'check'
  | 'retry'
  | 'medal'
  | 'confetti'
  | 'target'
  | 'pointer'
  | 'clock';

const LINE = { fill: 'none', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function OpenEye({ x, y, dx = 0, dy = 0 }: { x: number; y: number; dx?: number; dy?: number }) {
  return (
    <g className="nova-eye">
      <ellipse cx={x + dx} cy={y + dy} rx={4} ry={5.2} className="fill-on-fill" />
      <circle cx={x + dx + 1.4} cy={y + dy - 1.8} r={1.4} fill="#fff" />
    </g>
  );
}

function Star({ x, y, r }: { x: number; y: number; r: number }) {
  const i = r * 0.32;
  return (
    <path
      d={`M${x} ${y - r} L${x + i} ${y - i} L${x + r} ${y} L${x + i} ${y + i} L${x} ${y + r} L${x - i} ${y + i} L${x - r} ${y} L${x - i} ${y - i} Z`}
      className="fill-gold"
    />
  );
}

export function NovaEyes({ eyes }: { eyes: Eyes }) {
  switch (eyes) {
    case 'open':
      return (
        <>
          <OpenEye x={48} y={72} />
          <OpenEye x={68} y={72} />
        </>
      );
    case 'up':
      return (
        <>
          <OpenEye x={48} y={72} dx={1.5} dy={-2.5} />
          <OpenEye x={68} y={72} dx={1.5} dy={-2.5} />
        </>
      );
    case 'side':
      return (
        <>
          <OpenEye x={48} y={72} dx={2.5} />
          <OpenEye x={68} y={72} dx={2.5} />
        </>
      );
    case 'happy':
      return (
        <g {...LINE} className="stroke-on-fill">
          <path d="M43 74 q5 -6.5 10 0" />
          <path d="M63 74 q5 -6.5 10 0" />
        </g>
      );
    case 'raised':
      return (
        <>
          <OpenEye x={48} y={72} />
          <OpenEye x={68} y={72} />
          <path d="M63 62 q5 -4.5 10 0" {...LINE} className="stroke-on-fill" />
        </>
      );
    case 'star':
      return (
        <>
          <Star x={48} y={72} r={6.5} />
          <Star x={68} y={72} r={6.5} />
        </>
      );
    case 'calm':
      return (
        <g {...LINE} className="stroke-on-fill">
          <path d="M43 73 h10" />
          <path d="M63 73 h10" />
        </g>
      );
    case 'concerned':
      return (
        <>
          <OpenEye x={48} y={73} />
          <OpenEye x={68} y={73} />
          <g {...LINE} className="stroke-on-fill">
            <path d="M42 64.5 l9 -2.5" />
            <path d="M74 64.5 l-9 -2.5" />
          </g>
        </>
      );
  }
}

export function NovaMouth({ mouth }: { mouth: Mouth }) {
  switch (mouth) {
    case 'soft':
      return <path d="M54 87 q4 3.2 8 0" {...LINE} className="nova-mouth stroke-on-fill" />;
    case 'smile':
      return <path d="M52 86 q6 5.5 12 0" {...LINE} className="nova-mouth stroke-on-fill" />;
    case 'grin':
      return (
        <g className="nova-mouth">
          <path d="M50.5 85 q7.5 10 15 0 z" className="fill-on-fill" />
          <path d="M54 89.6 q4 2.6 8 0" className="fill-rose" />
        </g>
      );
    case 'o':
      return <ellipse cx={58} cy={88} rx={3} ry={3.6} className="nova-mouth fill-on-fill" />;
    case 'talk':
      return <ellipse cx={58} cy={88} rx={4.6} ry={3} className="nova-mouth fill-on-fill" />;
    case 'flat':
      return <path d="M53 88 h10" {...LINE} className="nova-mouth stroke-on-fill" />;
    case 'wavy':
      return <path d="M51 89 q3.5 -3 7 0 t7 0" {...LINE} className="nova-mouth stroke-on-fill" />;
  }
}

export function NovaProp({ prop }: { prop: Prop }) {
  switch (prop) {
    case 'none':
      return null;
    case 'sparkle':
      return (
        <g className="nova-prop">
          <Star x={100} y={20} r={7} />
          <Star x={110} y={36} r={3.6} />
        </g>
      );
    case 'dots':
      return (
        <g className="nova-prop fill-lavender">
          <circle className="nova-dot" cx={92} cy={30} r={3} />
          <circle className="nova-dot" cx={101} cy={21} r={4} />
          <circle className="nova-dot" cx={111} cy={11} r={5} />
        </g>
      );
    case 'note':
      return (
        <g className="nova-prop">
          <rect
            x={88}
            y={10}
            width={26}
            height={22}
            rx={5}
            className="fill-surface stroke-aurora"
            strokeWidth={2}
          />
          <g {...LINE} strokeWidth={2} className="stroke-aurora">
            <path d="M93 17 h16" />
            <path d="M93 22 h12" />
            <path d="M93 27 h8" />
          </g>
        </g>
      );
    case 'heart':
      return (
        <path
          className="nova-prop fill-peach"
          d="M100 33 C 90 26, 90 15, 96 14 C 98.5 13.6, 100 15.5, 100 17 C 100 15.5, 101.5 13.6, 104 14 C 110 15, 110 26, 100 33 Z"
        />
      );
    case 'bulb':
      return (
        <g className="nova-prop">
          <circle cx={100} cy={19} r={9} className="fill-gold" />
          <rect x={96} y={27} width={8} height={6} rx={1.6} className="fill-lavender" />
          <path d="M97 19 q3 -4 6 0" {...LINE} strokeWidth={1.8} stroke="#fff" />
        </g>
      );
    case 'check':
      return (
        <g className="nova-prop">
          <circle cx={100} cy={21} r={10} className="fill-emerald" />
          <path d="M95 21 l3.4 3.6 l6.6 -7" {...LINE} className="stroke-on-fill" />
        </g>
      );
    case 'retry':
      return (
        <g className="nova-prop" {...LINE} strokeWidth={3}>
          <path d="M107 22 a7.5 7.5 0 1 1 -3 -6" className="stroke-rose" />
          <path d="M104.5 10.5 v6 h-6" className="stroke-rose" />
        </g>
      );
    case 'medal':
      return (
        <g className="nova-prop">
          <path d="M94 6 l4 11 h4 l4 -11" className="fill-sky" />
          <circle cx={100} cy={24} r={9} className="fill-gold" />
          <Star x={100} y={24} r={4.5} />
          <circle
            cx={100}
            cy={24}
            r={9}
            fill="none"
            strokeWidth={1.6}
            className="stroke-on-fill"
            strokeOpacity={0.35}
          />
        </g>
      );
    case 'confetti':
      return (
        <g className="nova-prop">
          <rect
            className="nova-bit fill-gold"
            x={86}
            y={12}
            width={5}
            height={5}
            rx={1}
            transform="rotate(20 88 14)"
          />
          <rect
            className="nova-bit fill-rose"
            x={104}
            y={8}
            width={4}
            height={7}
            rx={1}
            transform="rotate(-25 106 11)"
          />
          <circle className="nova-bit fill-sky" cx={112} cy={26} r={2.6} />
          <circle className="nova-bit fill-emerald" cx={96} cy={28} r={2.2} />
          <rect
            className="nova-bit fill-lavender"
            x={16}
            y={30}
            width={5}
            height={5}
            rx={1}
            transform="rotate(35 18 32)"
          />
          <circle className="nova-bit fill-peach" cx={24} cy={18} r={2.6} />
        </g>
      );
    case 'target':
      return (
        <g className="nova-prop">
          <circle cx={100} cy={21} r={9.5} fill="none" strokeWidth={2.2} className="stroke-aurora" />
          <circle cx={100} cy={21} r={4} className="fill-aurora" />
        </g>
      );
    case 'pointer':
      return (
        <path
          className="nova-prop fill-sky stroke-on-fill"
          strokeWidth={1.2}
          strokeLinejoin="round"
          d="M94 10 L94 31 L99 26.5 L102.6 34 L106.4 32.2 L102.8 24.8 L109.4 24.4 Z"
        />
      );
    case 'clock':
      return (
        <g className="nova-prop">
          <circle cx={100} cy={21} r={10} className="fill-coral" />
          <g {...LINE} strokeWidth={2.2} className="stroke-on-fill">
            <path d="M100 21 v-6" className="nova-hand" />
            <path d="M100 21 h4.5" />
          </g>
        </g>
      );
  }
}
