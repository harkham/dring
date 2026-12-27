import { auth } from '@/lib/auth';
import { words } from '@/lib/request';

async function handler(req: Request) {
  const service = await auth();
  return service
    ? service.auth.handler(req)
    : Response.json({ error: (await words()).errors.noGoogle }, { status: 404 });
}

export { handler as GET, handler as POST };
