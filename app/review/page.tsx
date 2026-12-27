import Link from 'next/link';
import Face from '@/app/face';
import Icon from '@/app/pictogram';
import Split from '@/app/split';
import { requireUser } from '@/lib/auth';
import { PER_REVIEW } from '@/lib/cards';
import { dueCards, nextReview } from '@/lib/db';
import { timeZone, words } from '@/lib/request';
import Review from './review';

export const dynamic = 'force-dynamic';
export const generateMetadata = async () => ({ title: (await words()).review.title });

export default async function Page() {
  const user = await requireUser();
  const w = await words();
  const cards = dueCards(user.id).slice(0, PER_REVIEW);
  if (cards.length) return <Review cards={cards} />;
  const next = nextReview(user.id);
  const zone = await timeZone();
  return (
    <main className="page">
      <Split color="sky" stage={<Face name="alex" />}>
        <h1>{w.review.nothing}</h1>
        <p className="lead">
          {next
            ? w.review.next(
                new Date(next).toLocaleDateString(w.locale, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  timeZone: zone,
                }),
              )
            : w.review.nothingYet}
        </p>
        <Link className="button go" href="/">
          <Icon name="phone" />
          {w.common.callSomeone}
        </Link>
      </Split>
    </main>
  );
}
