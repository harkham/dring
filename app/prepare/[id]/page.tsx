import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { recoverBrief } from '@/lib/briefs';
import { getBrief, toBriefView } from '@/lib/db';
import { words } from '@/lib/request';
import Sheet from './sheet';

type Props = { params: Promise<{ id: string }> };

async function mine(params: Props['params']) {
  const user = await requireUser();
  const brief = getBrief((await params).id);
  return brief?.userId === user.id ? brief : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await mine(params))?.content?.title ?? (await words()).prepare.title };
}

export default async function Page({ params }: Props) {
  const brief = await mine(params);
  if (!brief) notFound();
  recoverBrief(brief.id);
  return <Sheet initial={toBriefView(getBrief(brief.id)!)} />;
}
