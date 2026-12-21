import * as blob from '@vercel/blob';
import { createPairHandler } from '../server/pair.js';

export default { fetch: createPairHandler(blob) };
