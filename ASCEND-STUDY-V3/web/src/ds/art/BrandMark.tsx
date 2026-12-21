/** ASCEND mark: a peak with the summit point. Never mirrored (it is a logo). */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <rect width="48" height="48" rx="14" fill="var(--glass-strong)" stroke="var(--glass-border)" />
      <g transform="translate(0 3)">
        <path
          d="M11 34 L24 15 L37 34"
          fill="none"
          stroke="var(--ink)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="8" r="3.6" fill="var(--accent)" />
      </g>
    </svg>
  );
}
