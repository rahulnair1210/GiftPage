// Vercel Function. vercel.json rewrites every /api/* request here with ?path=<rest of the path>.
import { handle } from '../server/router.js';

// Vercel exposes geo via x-vercel-ip-* request headers, which the router reads directly.
export default { fetch: (request) => handle(request) };
