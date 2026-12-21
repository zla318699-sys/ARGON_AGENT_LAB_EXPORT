import { Fragment } from 'react';

/**
 * Today's plan drawn to scale: focus blocks with the breaks between them. It repeats what the
 * sentences next to it say, so it is hidden from assistive technology.
 */
export function DayTimeline({ blocks, focus, rest }: { blocks: number; focus: number; rest: number }) {
  return (
    <div aria-hidden="true" className="flex h-3 w-full overflow-hidden rounded-full">
      {Array.from({ length: blocks }, (_, i) => (
        <Fragment key={i}>
          {i > 0 ? <span className="min-w-1 basis-0 bg-canvas" style={{ flexGrow: rest }} /> : null}
          <span className="basis-0 rounded-full bg-secondary" style={{ flexGrow: focus }} />
        </Fragment>
      ))}
    </div>
  );
}
