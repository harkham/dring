import { redirect } from 'next/navigation';
import Face from '@/app/face';
import LanguageChoice from '@/app/language';
import Logo from '@/app/logo';
import { currentUser } from '@/lib/auth';
import { words } from '@/lib/request';
import GoogleButton from './google-button';

export const generateMetadata = async () => ({ title: (await words()).signIn.title });

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentUser()) redirect('/');
  const { error } = await searchParams;
  const w = (await words()).signIn;
  const errors: Record<string, string> = {
    NOT_INVITED: w.notInvited,
    access_denied: w.cancelled,
  };
  return (
    <main className="welcome-page sky">
      <div className="hello">
        <p className="brand">
          <Logo />
          Dring
        </p>
        <h1>{w.heading}</h1>
        <p>{w.lead}</p>
        <GoogleButton />
        <LanguageChoice />
        {error && (
          <p className="notice" role="alert">
            {errors[error] ?? w.failed}
          </p>
        )}
      </div>
      <div className="crowd">
        {(['ben', 'maya', 'alex', 'priya', 'sam'] as const).map((f) => (
          <Face key={f} name={f} />
        ))}
      </div>
    </main>
  );
}
