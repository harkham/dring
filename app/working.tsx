import type { Face as Name } from '@/lib/types';
import Face from './face';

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
    <section className={`scene ${color}`} role="status">
      <div className="pitch">
        <h1 className="long">{title}</h1>
        <p className="hint">{text}</p>
      </div>
      <div className="figure">
        <p className="bubble typing" aria-hidden="true">
          <i />
          <i />
          <i />
        </p>
        <Face name={face} mode="waiting" />
      </div>
    </section>
  );
}
