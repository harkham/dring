'use client';

import { type FormEvent, useState } from 'react';
import { useWords } from '@/app/language';
import { CUSTOM, type Partner, robin, type SituationId, situations } from '@/lib/situations';
import { type Level, levels } from '@/lib/types';
import Face from './face';
import { place, useAction } from './use-action';

const contacts: { id: SituationId; partner: Partner }[] = [
  ...situations.map(({ id, partner }) => ({ id, partner })),
  { id: CUSTOM, partner: robin },
];

export default function Caller({ first, level }: { first: SituationId; level: Level }) {
  const [id, setId] = useState<SituationId>(first);
  const w = useWords();
  const [topic, setTopic] = useState('');
  const [minutes, setMinutes] = useState('10');
  const [speaks, setSpeaks] = useState('auto');
  const [correction, setCorrection] = useState('after');
  const { busy, error, go } = useAction();
  const { partner } = contacts.find((c) => c.id === id)!;
  const { title, hint } = w.situations[id];

  const call = (e: FormEvent) => {
    e.preventDefault();
    void go(() =>
      place({ situation: id, topic, level: speaks, minutes: Number(minutes), correction }),
    );
  };

  return (
    <>
      <section className={`scene ${partner.color}`}>
        <form className="pitch" onSubmit={call}>
          <h1>{partner.name}</h1>
          <p className="hint">
            <strong>{title}.</strong> {hint}.
          </p>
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
            <label>
              <span className="sr">{w.home.length}</span>
              <select value={minutes} onChange={(e) => setMinutes(e.target.value)}>
                {[5, 10, 15, 20].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr">{w.home.speaks}</span>
              <select value={speaks} onChange={(e) => setSpeaks(e.target.value)}>
                <option value="auto">{w.home.atYourLevel(level)}</option>
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {w.home.speaksAt(l)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr">{w.home.corrections}</span>
              <select value={correction} onChange={(e) => setCorrection(e.target.value)}>
                <option value="after">{w.home.after}</option>
                <option value="live">{w.home.live}</option>
              </select>
            </label>
          </div>
          <div className="actions">
            <button type="submit" className="go" disabled={busy}>
              {busy ? w.common.oneMoment : w.home.call(partner.name)}
            </button>
          </div>
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
        </form>
        <div className="figure">
          <p className="bubble" lang="en" key={id}>
            {partner.hello}
          </p>
          <Face name={partner.face} key={partner.face} />
        </div>
      </section>
      <section aria-labelledby="contacts">
        <h2 id="contacts" className="sr">
          {w.common.chooseWho}
        </h2>
        <ul className="contacts">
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
      </section>
    </>
  );
}
