'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useWords } from '@/app/language';
import { CUSTOM, type Partner, robin, type SituationId, situations } from '@/lib/situations';
import type { Today } from '@/lib/today';
import { type Level, levels, type Mode, type Scene } from '@/lib/types';
import Face from './face';
import Icon from './pictogram';
import QuotaLeft from './quota';
import Scenes from './scenes';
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

export default function Caller({
  today,
  level,
  scenes,
}: {
  today: Today & { done: boolean };
  level: Level;
  scenes: Scene[];
}) {
  const [id, setId] = useState<SituationId>(today.situation);
  const w = useWords();
  const [topic, setTopic] = useState('');
  const [chosenMinutes, setMinutes] = useState('');
  const [speaks, setSpeaks] = useState('auto');
  const [correction, setCorrection] = useState('after');
  const [mode, setMode] = useState<Mode>('talk');
  const { busy, error, go } = useAction();
  const strip = useRef<HTMLUListElement>(null);
  const { partner } = contacts.find((c) => c.id === id)!;
  const { title, hint } = w.situations[id];
  const listening = mode === 'listen';
  const daily = !today.done && id === today.situation && !listening;
  // The call of the day is short on purpose; the length chosen by hand always wins.
  const minutes = chosenMinutes || (daily ? '5' : '10');
  const point = daily ? today.point : null;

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
      place({
        situation: id,
        topic,
        level: speaks,
        minutes: Number(minutes),
        correction,
        pointId: point?.id,
        mode,
      }),
    );
  };

  return (
    <Split
      className="home"
      color={partner.color}
      stage={
        <>
          <div className="who">
            {daily && <p className="daily">{w.home.today}</p>}
            <h1>{partner.name}</h1>
            <p>
              <strong>{listening && id !== CUSTOM ? w.call.story(partner.name) : title}.</strong>{' '}
              {listening
                ? w.home.listenHint
                : point
                  ? w.home.toWorkOn(w.points[point.key])
                  : `${hint}.`}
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
        <div className="choice" role="group" aria-label={w.home.mode}>
          {(['talk', 'listen'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={m === mode} onClick={() => setMode(m)}>
              {w.home[m]}
            </button>
          ))}
        </div>
        {id === CUSTOM && <Scenes scenes={scenes} topic={topic} setTopic={setTopic} />}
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
        <QuotaLeft minutes={Number(minutes)} />
      </form>
    </Split>
  );
}
