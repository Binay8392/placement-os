import initSqlJs from 'sql.js';

// Validate downloaded assets before passing them to Emscripten. A stale
// deployment URL or SPA fallback can otherwise serve HTML instead of WASM.
export async function loadSqlEngine(wasmUrl:string,download:typeof fetch=fetch){
 const response=await download(wasmUrl);
 if(!response.ok)throw new Error('SQLite binary download failed.');
 const bytes=await response.arrayBuffer();
 const magic=new Uint8Array(bytes,0,Math.min(4,bytes.byteLength));
 if(magic.length!==4||magic[0]!==0||magic[1]!==97||magic[2]!==115||magic[3]!==109)throw new Error('Invalid SQLite binary.');
 return initSqlJs({locateFile:()=>wasmUrl,wasmBinary:bytes});
}
