import { respond } from '@/app/api/respond';
import { readQuota } from '@/lib/quota';

export const GET = () => respond(async () => ({ quota: await readQuota() }));
