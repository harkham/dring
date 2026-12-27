'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ConfirmDelete from '@/app/confirm';
import Face from '@/app/face';
import { useWords } from '@/app/language';
import Icon from '@/app/pictogram';
import Say from '@/app/say';
import Split from '@/app/split';
import { place, useAction } from '@/app/use-action';
import Working from '@/app/working';
import { api } from '@/lib/api';
import { partnerOf } from '@/lib/situations';
import type { BriefView } from '@/lib/types';
import { explain } from '@/lib/words';

export default function Sheet({ initial }: { initial: BriefView }) {
  const w = useWords();
  const router = useRouter();
  const [brief, setBrief] = useState(initial);
  const [problem, setProblem] = useState('');
  const { busy, error, go } = useAction();
  const { id, status, content } = brief;

  useEffect(() => {
    if (status !== 'writing') return;
    const timer = setInterval(
      () =>
        api<BriefView>(`/briefs/${id}`, undefined, 'GET').then(
          (b) => {
            setBrief(b);
            setProblem('');
          },
          (e) => setProblem(e.message),
        ),
      1500,
    );
    return () => clearInterval(timer);
  }, [id, status]);

  const remove = (
    <ConfirmDelete
      label={w.prepare.remove}
      question={w.prepare.removeSure}
      onConfirm={async () => {
        await api(`/briefs/${id}`, undefined, 'DELETE');
        router.push('/prepare');
        router.refresh();
      }}
    />
  );

  if (!content)
    return (
      <main className="page">
        {status === 'writing' ? (
          <Working
            face="robin"
            color="lime"
            title={w.prepare.writing}
            text={w.prepare.writingLead}
          />
        ) : (
          <section className="blank">
            <h1>{w.prepare.failed}</h1>
            <p className="error">{brief.error && explain(w, brief.error)}</p>
            <button
              type="button"
              className="primary"
              onClick={() =>
                api(`/briefs/${id}`).then(
                  () => setBrief({ ...brief, status: 'writing' }),
                  (e) => setProblem(e.message),
                )
              }
            >
              {w.common.tryAgain}
            </button>
            {remove}
          </section>
        )}
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
      </main>
    );

  const partner = partnerOf(content.situation);
  return (
    <main className="page">
      <Split color={partner.color} stage={<Face name={partner.face} />}>
        <Link className="back" href="/prepare">
          <Icon name="back" />
          {w.prepare.all}
        </Link>
        <h1>{content.title}</h1>
        <p className="lead">{content.goal}</p>
        <button
          type="button"
          className="go"
          disabled={busy}
          onClick={() => go(() => place({ briefId: id }))}
        >
          <Icon name="phone" />
          {busy ? w.common.oneMoment : w.prepare.rehearse(partner.name)}
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </Split>
      <section>
        <h2>{w.prepare.phrases}</h2>
        <p className="soft under">{w.prepare.phrasesWhy}</p>
        <ul className="words">
          {content.phrases.map((p) => (
            <li key={p.text}>
              <div>
                <h3 lang="en">{p.text}</h3>
                <p>{p.meaning}</p>
                <p className="soft" lang="en">
                  {p.example}
                </p>
              </div>
              <Say text={p.text} />
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>{w.prepare.questions}</h2>
        <ul className="placed">
          {content.questions.map((q) => (
            <li key={q.text}>
              <Icon name="help" />
              <div>
                <p className="better" lang="en">
                  {q.text}
                </p>
                <p>{q.advice}</p>
              </div>
              <Say text={q.text} />
            </li>
          ))}
        </ul>
      </section>
      {remove}
    </main>
  );
}
