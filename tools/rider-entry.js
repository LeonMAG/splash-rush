import {prepare} from './rider-runtime.js';
prepare().then(()=>import('../src/main.js')).catch(error=>{
  console.error(error);
  document.body.textContent='Rider loading failed. Use a current browser and check the exported model.';
});
