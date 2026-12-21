import * as blob from '@vercel/blob';
import { createSyncHandler } from '../server/sync.js';

export default { fetch: createSyncHandler(blob) };
