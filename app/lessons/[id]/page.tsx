import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { getLesson, ownerOfPoint, toLessonView } from '@/lib/db';
import { recoverLesson } from '@/lib/lessons';
import { words } from '@/lib/request';
import LessonPage from './lesson';

type Props = { params: Promise<{ id: string }> };

async function mine(params: Props['params']) {
  const user = await requireUser();
  const lesson = getLesson((await params).id);
  return lesson && ownerOfPoint(lesson.pointId) === user.id ? lesson : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = await mine(params);
  return { title: lesson ? toLessonView(lesson).point : (await words()).lesson.title };
}

export default async function Page({ params }: Props) {
  const lesson = await mine(params);
  if (!lesson) notFound();
  recoverLesson(lesson.id);
  return <LessonPage initial={toLessonView(getLesson(lesson.id)!)} />;
}
