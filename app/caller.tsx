'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useWords } from '@/app/language';
import { CUSTOM, type Partner, robin, type SituationId, situations } from '@/lib/situations';
import { type Level, levels } from '@/lib/types';
import Face from './face';
import Icon from './pictogram';
import Split from './split';
import { place, useAction } from './use-action';

const contacts: { id: SituationId; partner: Partner }[] = [
  ...situations.map(({ id, partner }) => ({ id, partner })),
  { id: CUSTOM, partner: robin },
];

/** Shows a short value; the list of the device shows the full wording. */
function Dial({
  label,
  shown,
  value,
  onChange,
  options,
}: {
  label: string;
  shown: string;
  value: string;
  onChange: (value: string) => void;
  options: [value: string, text: string][];
}) {
  return (
    <label className="dial">
      <span>{label}</span>
      <strong aria-hidden="true">
        {shown}
        <Icon name="down" />
      </strong>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Caller({ first, level }: { first: SituationId; level: Level }) {
  const [id, setId] = useState<SituationId>(first);
  const w = useWords();
  const [topic, setTopic] = useState('');
  const [minutes, setMinutes] = useState('10');
  const [speaks, setSpeaks] = useState('auto');
  const [correction, setCorrection] = useState('after');
  const { busy, error, go } = useAction();
  const strip = useRef<HTMLUListElement>(null);
  const { partner } = contacts.find((c) => c.id === id)!;
  const { title, hint } = w.situations[id];

  // On a phone the contacts scroll sideways: the chosen one stays in view.
  useEffect(() => {
    const list = strip.current!;
    const chosen = list.children[contacts.findIndex((c) => c.id === id)] as HTMLElement;
    list.scrollTo({
      left: chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2,
      behavior: list.scrollLeft ? 'smooth' : 'instant',
    });
  }, [id]);

  const call = (e: FormEvent) => {
    e.preventDefault();
    void go(() =>
      place({ situation: id, topic, level: speaks, minutes: Number(minutes), correction }),
    );
  };

  return (
    <Split
      className="home"
      color={partner.color}
      stage={
        <>
          <div className="who">
            <h1>{partner.name}</h1>
            <p>
              <strong>{title}.</strong> {hint}.
            </p>
          </div>
          <p className="bubble" lang="en" key={id}>
            {partner.hello}
          </p>
          <Face name={partner.face} key={partner.face} />
        </>
      }
    >
      <h2 className="pick-title">{w.common.chooseWho}</h2>
      <ul className="contacts" ref={strip}>
        {contacts.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => setId(c.id)} aria-pressed={c.id === id}>
              <span className={`avatar ${c.partner.color}`}>
                <Face name={c.partner.face} still />
              </span>
              <strong>{c.partner.name}</strong>
              <span>{w.situations[c.id].title}</span>
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={call}>
        {id === CUSTOM && (
          <label className="topic">
            {w.home.topic}
            <textarea
              rows={2}
              required
              maxLength={1500}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={w.home.topicExample}
            />
          </label>
        )}
        <div className="dials">
          <Dial
            label={w.home.length}
            shown={`${minutes} min`}
            value={minutes}
            onChange={setMinutes}
            options={[5, 10, 15, 20].map((m) => [String(m), `${m} minutes`])}
          />
          <Dial
            label={w.home.speaks}
            shown={speaks === 'auto' ? level : speaks}
            value={speaks}
            onChange={setSpeaks}
            options={[
              ['auto', w.home.atYourLevel(level)],
              ...levels.map((l): [string, string] => [l, w.home.speaksAt(l)]),
            ]}
          />
          <Dial
            label={w.home.corrections}
            shown={correction === 'live' ? w.home.liveShort : w.home.afterShort}
            value={correction}
            onChange={setCorrection}
            options={[
              ['after', w.home.after],
              ['live', w.home.live],
            ]}
          />
        </div>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="go" disabled={busy}>
          <Icon name="phone" />
          {busy ? w.common.oneMoment : w.home.call(partner.name)}
        </button>
      </form>
    </Split>
  );
}
