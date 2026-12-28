import {build} from 'esbuild';
import {sr18Bundle} from './tools/sr18-bundle.mjs';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read=path=>fs.readFileSync(path,'utf8');
const inline=(file,type)=>'data:'+type+';base64,'+fs.readFileSync('assets/'+file).toString('base64');
const balance=process.argv.includes('--balance');
const css=['style','roulette','broadcast',...(balance?['balance-input','balance']:[])].map(name=>read('src/'+name+'.css')).join('\n').replace('COVERART',inline('cover.png','image/png')).replace('BAYART',inline('bay.jpg','image/jpeg')).replace('LAGOONART',inline('lagoon.jpg','image/jpeg')).replace('COASTART',inline('coast.jpg','image/jpeg')).replace('STORMART',inline('storm.jpg','image/jpeg')).replace('RACEFONT',inline('race.woff2','font/woff2')).replace('UIFONT',inline('archivo.woff2','font/woff2'));
const dev=process.argv.includes('--dev');
const trial=process.argv.includes('--rider');
const wake=process.argv.includes('--wake');
const high=process.argv.includes('--sr18-high');
const articulated=high||process.argv.includes('--sr18');
if((trial&&articulated)||(high&&process.argv.includes('--sr18')))throw Error('Choose a single rider build');
const suffix=articulated?(high?'-SR18-High':'-SR18'):(trial?'-SR17':'');
const riderPlugin={
  name:'sr17-trial',
  setup(builder){
    builder.onResolve({filter:/^\.\/riders\.js$/},()=>({
      path:fileURLToPath(new URL('./tools/rider-runtime.js',import.meta.url))
    }));
  }
};
const r=await build({
  entryPoints:[trial||articulated?'tools/rider-entry.js':'src/main.js'],
  plugins:articulated?[sr18Bundle(high)]:trial?[riderPlugin]:[],loader:{'.glb':'binary'},
  bundle:true,format:'iife',target:'es2020',minify:!dev,legalComments:'inline',write:false,external:['node:module'],define:{__BALANCE__:String(balance),__WAKE_LAB__:String(wake),__RIDER_TRIAL__:String(trial||articulated),__SR18__:String(articulated),__LAB__:String(dev),'globalThis.process':'undefined','import.meta.url':'document.baseURI'}});
const licenses=fs.readdirSync('third-party').filter(f=>!f.startsWith('barlow-')).sort().map(f=>f+'\n'+read('third-party/'+f)).join('\n\n');
const html=read('src/shell.html').replace('/*STYLE*/',()=>css).replace('/*CODE*/',()=>r.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')).replace('</html>',()=>'<!--\n'+licenses.replaceAll('--','—')+'\n-->\n</html>');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/'+((dev?'lab':'Splash-Rush')+suffix+(wake?'-Wake':'')+(balance?'-Balance':''))+'.html',html);
console.log('Standalone HTML · '+Math.round(Buffer.byteLength(html)/1024)+' KiB');
