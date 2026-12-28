// Bundle the Blender trial only when explicitly selected. Keep the GLB fully
// reversible. Native streaming decompression avoids a separate WASM decoder.
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

export function sr18Bundle(high=false){
  const asset=new URL(high?'../qa/sr18-high.glb':'../qa/sr18.glb',import.meta.url);
  const runtime=fileURLToPath(new URL('./sr18-runtime.js',import.meta.url));
  return {
    name:'sr18',
    setup(builder){
      builder.onResolve({filter:/^\.\/(riders|rider-runtime)\.js$/},args=>{
        if(args.importer.endsWith('view.js')||args.importer.endsWith('rider-entry.js'))return {path:runtime};
      });
      builder.onLoad({filter:/[\\/]sr18\.glb$/},()=>{
        const bytes=readFileSync(asset);
        const data=gzipSync(bytes,{level:9}).toString('base64');
        console.log('SR-18 GLB',bytes.length,'bytes,',data.length,'base64 gzip characters');
        return {loader:'js',contents:`
          const packed=Uint8Array.fromBase64?Uint8Array.fromBase64(data()):Uint8Array.from(atob(data()),c=>c.charCodeAt(0));
          function data(){return "${data}"}
          const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
          export default new Response(stream).arrayBuffer().then(buffer=>new Uint8Array(buffer));
        `};
      });
    }
  };
}
