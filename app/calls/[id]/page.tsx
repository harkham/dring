import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getTalk, levelOf, titleOf, toView } from '@/lib/db';
import { words } from '@/lib/request';
import { recoverReport } from '@/lib/talks';
import Call from './call';

type Props = { params: Promise<{ id: string }> };

async function mine(params: Props['params']) {
  const user = await requireUser();
  const talk = getTalk((await params).id);
  return talk?.userId === user.id ? talk : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const talk = await mine(params);
  const w = await words();
  return { title: talk ? titleOf(talk, w) : w.call.title };
}

export default async function Page({ params }: Props) {
  const talk = await mine(params);
  if (!talk) notFound();
  recoverReport(talk.id);
  return <Call initial={toView(getTalk(talk.id)!, await words())} level={levelOf(talk.userId)} />;
}
