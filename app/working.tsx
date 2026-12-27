import type { Face as Name } from '@/lib/types';
import Face from './face';
import Split from './split';

/** Waits for work done by Codex, which can take a minute. */
export default function Working({
  face,
  color,
  title,
  text,
}: {
  face: Name;
  color: string;
  title: string;
  text: string;
}) {
  return (
    <Split
      color={color}
      stage={
        <>
          <p className="bubble typing" aria-hidden="true">
            <i />
            <i />
            <i />
          </p>
          <Face name={face} mode="waiting" />
        </>
      }
    >
      <div role="status" className="stack">
        <h1>{title}</h1>
        <p className="lead">{text}</p>
      </div>
    </Split>
  );
}
