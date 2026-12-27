import Link from 'next/link';
import { words } from '@/lib/request';

export default async function NotFound() {
  const w = await words();
  return (
    <main className="page">
      <section className="blank">
        <h1>{w.notFound.title}</h1>
        <p>{w.notFound.text}</p>
        <Link className="button primary" href="/">
          {w.common.callSomeone}
        </Link>
      </section>
    </main>
  );
}
