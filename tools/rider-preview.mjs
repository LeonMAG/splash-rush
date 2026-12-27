// Bundle a self-contained review page, independent of the production game.
import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const glb=readFileSync('qa/racer.glb').toString('base64');
const bundle=await build({entryPoints:['tools/rider-stage.js'],bundle:true,format:'iife',minify:true,write:false});
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Rider-Lab.html',`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Splash Rush • Rider lab</title>
<style>
*{box-sizing:border-box}body{margin:0;color:white;font:600 clamp(12px,1.3vw,16px) system-ui;background:#071834}
canvas{display:block;touch-action:none;width:100vw;height:100dvh}
header,footer{position:fixed;left:4vw;right:4vw;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header{top:5vh;justify-content:space-between;pointer-events:none}
h1{font:italic 1000 clamp(20px,4vw,47px)/.95 system-ui;letter-spacing:-.06em;margin:.2em 0}
small{color:#bcf3ff;text-transform:uppercase;letter-spacing:.17em}
em{color:#e4ff37}footer{bottom:4vh;background:#021536cc;padding:12px;border:1px solid #fff3;border-radius:20px;backdrop-filter:blur(15px)}
button{cursor:pointer;border:none;background:#18416a;color:white;border-radius:10px;padding:.68em .9em;font:inherit}
button[aria-pressed=true],#run{color:#051d3d;background:#e4ff37}
input{flex:1;min-width:80px;accent-color:#e4ff37}output{font-variant-numeric:tabular-nums}
@media(max-width:640px){footer{gap:5px}input{flex-basis:60%}}
</style>
<canvas aria-label="Interactive jet ski comparison"></canvas>
<header><div><small>Splash Rush / Rider lab</small><h1>Race <em>craft</em></h1></div><div id="stats">Loading…</div></header>
<footer>
<button data-mode="Near" aria-pressed="true">Blender</button>
<button data-mode="Far">Low detail</button>
<button data-mode="Current">Original</button>
<button id="reset">Reset view</button>
<button id="run">Play</button>
<input type="range" min="0" max="6" step=".01" value="0" aria-label="Animation time">
<output>0.00 s</output>
</footer>
<script id="model" type="application/octet-stream">${glb}</script>
<script>${bundle.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script')}</script>
<!-- ${readFileSync('third-party/three-LICENSE.txt','utf8').replaceAll('--','—')} -->
</html>`);
