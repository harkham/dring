'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useWords } from '@/app/language';
import { api } from '@/lib/api';
import type { Scene } from '@/lib/types';

/** What to talk about with Robin: something new, or a scene kept from before. */
export default function Scenes({
  scenes,
  topic,
  setTopic,
}: {
  scenes: Scene[];
  topic: string;
  setTopic: (topic: string) => void;
}) {
  const w = useWords();
  const router = useRouter();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const chosen = scenes.find((s) => s.topic === topic.trim());

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      setNaming(false);
      setName('');
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const keep = () => run(() => api('/scenes', { name, topic }));
  const remove = (id: number) =>
    run(async () => {
      await api(`/scenes/${id}`, undefined, 'DELETE');
      setTopic('');
    });

  return (
    <div className="scenes">
      {scenes.length > 0 && (
        <div className="chips" role="group" aria-label={w.home.scenes}>
          <button type="button" aria-pressed={!chosen} onClick={() => setTopic('')}>
            {w.home.newScene}
          </button>
          {scenes.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s === chosen}
              onClick={() => {
                setTopic(s.topic);
                setNaming(false);
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
      <div className="about">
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
        {chosen ? (
          <button type="button" className="link" disabled={busy} onClick={() => remove(chosen.id)}>
            {w.home.deleteScene}
          </button>
        ) : (
          topic.trim() &&
          !naming && (
            <button type="button" className="link" onClick={() => setNaming(true)}>
              {w.home.keepScene}
            </button>
          )
        )}
      </div>
      {naming && !chosen && (
        <div className="naming">
          <input
            // biome-ignore lint/a11y/noAutofocus: it appears because the button was just pressed
            autoFocus
            aria-label={w.home.sceneName}
            placeholder={w.home.sceneExample}
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // This field is inside the form that places the call.
              e.preventDefault();
              if (name.trim()) void keep();
            }}
          />
          <button
            type="button"
            className="tonal"
            disabled={busy || !name.trim() || !topic.trim()}
            onClick={keep}
          >
            {w.home.keep}
          </button>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
