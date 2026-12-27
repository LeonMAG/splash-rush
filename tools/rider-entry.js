import {prepare} from './rider-runtime.js';
prepare().then(()=>import('../src/main.js')).catch(error=>{
  console.error(error);
  document.body.textContent='SR-17 could not load. Rebuild the trial with the exported model.';
});
