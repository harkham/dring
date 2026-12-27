import type { Metadata } from 'next';
import Link from 'next/link';
import Face from '@/app/face';
import Split from '@/app/split';
import { requireUser } from '@/lib/auth';
import { recoverBrief } from '@/lib/briefs';
import { listBriefs } from '@/lib/db';
import { words } from '@/lib/request';
import { partnerOf } from '@/lib/situations';
import Paste from './paste';

export const dynamic = 'force-dynamic';
export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await words()).prepare.title,
});

export default async function Page() {
  const user = await requireUser();
  const w = await words();
  for (const b of listBriefs(user.id)) recoverBrief(b.id);
  const briefs = listBriefs(user.id);
  return (
    <main className="page">
      <Split color="lime" stage={<Face name="robin" />}>
        <h1>{w.prepare.heading}</h1>
        <p className="lead">{w.prepare.lead}</p>
        <Paste />
      </Split>
      {briefs.length > 0 && (
        <section>
          <h2>{w.prepare.before}</h2>
          <ul className="calls">
            {briefs.map((b) => {
              const partner = partnerOf(b.content?.situation ?? 'custom');
              return (
                <li key={b.id}>
                  <Link href={`/prepare/${b.id}`}>
                    <span className={`avatar ${partner.color}`}>
                      <Face name={partner.face} still />
                    </span>
                    <span>
                      <strong>
                        {b.content?.title ??
                          (b.status === 'writing' ? w.prepare.inProgress : w.prepare.toRetry)}
                      </strong>
                      <span className="soft">{partner.name}</span>
                    </span>
                    <span className="soft">
                      {new Date(b.createdAt).toLocaleDateString(w.locale, {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
