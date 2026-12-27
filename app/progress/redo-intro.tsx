'use client';

import { useWords } from '@/app/language';
import { place, useAction } from '@/app/use-action';
import { INTRO } from '@/lib/situations';

export default function RedoIntro() {
  const { busy, error, go } = useAction();
  const w = useWords();
  return (
    <>
      <button
        type="button"
        className="secondary"
        disabled={busy}
        onClick={() => go(() => place({ situation: INTRO }))}
      >
        {w.common.checkLevel}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
