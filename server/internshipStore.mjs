import { get, put, list, head, BlobPreconditionFailedError } from '@vercel/blob';
const base = () => 'internships/v1/' + (process.env.VERCEL_ENV === 'production' ? 'prod/' : 'preview/');
const opts = { access: 'private', cacheControlMaxAge: 60 };
export const blobStore = {
  async read(key) {
    const result = await get(base() + key, { access:'private', useCache:false });
    if (!result) return null;
    if (result.statusCode !== 200 || !result.stream || !result.blob?.etag) throw new Error('Storage read failed');
    // Check server metadata for security-sensitive ACL and rate-limit records.
    // Fail closed if a cached object does not match the current version.
    if(key.startsWith('access/')){const metadata=await head(base()+key);if(metadata.etag!==result.blob.etag)throw new Error('Access record changed; retry.');}
    return { data: await new Response(result.stream).json(), etag:result.blob.etag };
  },
  async write(key,data,etag) {
    try {
      await put(base()+key, JSON.stringify(data), { ...opts, contentType:'application/json', addRandomSuffix:false, allowOverwrite:!!etag, ...(etag?{ifMatch:etag}:{}) });
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || /already exists|already has a blob|precondition/i.test(e?.message||'')) { const err=new Error('This record changed. Refresh and retry.'); err.status=409; throw err; }
      throw e;
    }
  },
  async scan(prefix,cursor) {
    const result = await list({ prefix:base()+prefix, limit:40, ...(cursor?{cursor}:{}) });
    return { keys:result.blobs.map(b=>b.pathname.slice(base().length)), cursor:result.hasMore?result.cursor:null };
  }
};
