import { GET as get, POST as post } from '../server/githubSync.mjs';
export function GET(request) { return get(request); }
export function POST(request) { return post(request); }
