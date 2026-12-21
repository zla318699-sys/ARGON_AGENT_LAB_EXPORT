import { cx } from '../cx';

/**
 * The review ladder: spaced reviews drawn as steps that climb toward the summit (the Aurora point).
 * Purely geometric, so it mirrors with the reading direction; the meaning is always given as text
 * next to it, and the drawing itself is hidden from assistive technology.
 */
export function AscentLadder({
  rises,
  className,
  emphasis = 'summit',
}: {
  /** One value per step, each 0-1 and increasing. */
  rises: readonly number[];
  className?: string;
  emphasis?: 'summit' | 'none';
}) {
  const width = 600;
  const height = 220;
  const pad = 14;
  const count = Math.max(rises.length, 1);
  const tread = (width - pad * 2) / count;
  const y = (rise: number) => height - pad - rise * (height - pad * 2);

  let path = `M ${pad} ${height - pad}`;
  const nodes: { x: number; y: number }[] = [];
  rises.forEach((rise, i) => {
    const x = pad + i * tread;
    path += ` L ${x} ${y(rise)} L ${x + tread} ${y(rise)}`;
    nodes.push({ x, y: y(rise) });
  });
  const summit = nodes.at(-1);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
      className={cx('block h-auto w-full overflow-visible rtl:-scale-x-100', className)}
    >
      <path
        d={path}
        fill="none"
        stroke="var(--glass-border)"
        strokeWidth="10"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={path}
        fill="none"
        stroke="var(--ink-muted)"
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {nodes.map((node, i) => (
        <circle
          key={i}
          cx={node.x}
          cy={node.y}
          r={i === nodes.length - 1 ? 0 : 4.5}
          fill="var(--canvas)"
          stroke="var(--ink-muted)"
          strokeWidth="2"
        />
      ))}
      {summit && emphasis === 'summit' ? (
        <g>
          <circle cx={summit.x + tread} cy={summit.y} r="15" fill="var(--accent-soft)" />
          <circle cx={summit.x + tread} cy={summit.y} r="7" fill="var(--accent)" />
        </g>
      ) : null}
    </svg>
  );
}
