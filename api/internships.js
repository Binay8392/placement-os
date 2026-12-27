import { blobStore } from '../server/internshipStore.mjs';
import { createHandler } from '../server/internships.mjs';
const handler=createHandler({store:blobStore});
export const GET=handler;
export const POST=handler;
export const DELETE=handler;
