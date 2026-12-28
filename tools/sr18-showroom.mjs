import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {sr18Bundle} from './sr18-bundle.mjs';

process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const high=process.argv.includes('--sr18-high');
const bundle=await build({entryPoints:['tools/sr18-stage.js'],bundle:true,format:'iife',minify:true,write:false,plugins:[sr18Bundle(high)]});
const font=name=>'data:font/woff2;base64,'+readFileSync('assets/'+name+'.woff2').toString('base64');
const license=['three-LICENSE.txt','archivo-OFL.txt','kanit-OFL.txt'].map(f=>readFileSync('third-party/'+f,'utf8')).join('\n');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/SR18-Studio'+(high?'-High':'')+'.html',readFileSync('tools/sr18.html','utf8')
  .replace('UI_FONT',()=>font('archivo')).replace('RACE_FONT',()=>font('race'))
  .replace('/*STAGE*/',()=>bundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script'))
  .replace('</html>',()=>'<!-- '+license.replaceAll('--','—')+' -->\n</html>'));
