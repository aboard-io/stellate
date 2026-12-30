// Shared by the offline fitters. Keep the study collection outside the checkout.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const referenceRoot = resolve(process.env.STELLATE_REF || fileURLToPath(new URL('../../stellate-ref/', import.meta.url)));
