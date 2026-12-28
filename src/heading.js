import {ballAltitude,swellY} from './swell.js';

// Projected points behind the lens are mirrored. Use the horizontal
// bearing from the rider instead, in the same frame as the handlebars.
export function bearing(dx,dz,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return Math.atan2(dx*c-dz*s,-dx*s-dz*c);
}

export function targetCue(el,m,view,o,touch){
  const p=m.ps[0];
  const altitude=m.open?swellY(o.x,o.z,m.time,m.wave,m.map):0;
  const ball=o===m.b;
  const height=ball?ballAltitude(o.y,altitude):altitude+1;
  const s=view.project(o.x,height,o.z);
  const x=s.x/innerWidth,y=s.y/innerHeight;
  const behind=s.depth>1||s.depth<0;
  if(!behind&&x>.032&&x<.968&&y>.044&&y<(touch?.73:.94))return false;
  const dx=o.x-p.x,dz=o.z-p.z,heading=view.heading;
  let angle=bearing(dx,dz,heading);
  // A lob above the lens is still ahead. Lead the eye up to it.
  if(!behind&&y<.044&&x>0&&x<1)angle=Math.atan2(x-.5,.5-y);
  const east=Math.sin(angle),north=Math.cos(angle);
  const rear=north<0,limit=touch?.64:.888;
  let u=.5+east*(touch?.36:.425),v=.47-north*(rear?limit-.47:.29);
  // Keep the rear marker clear of the stern and the touch slider.
  if(rear&&Math.abs(u-.5)<.14&&touch)u=.5+(east<0?-.14:.14);
  if(!el.classList.contains('bearing')){
    el.classList.add('bearing');
    el.innerHTML='<svg><use/></svg><span></span>';
  }
  const glyph=m.mode===1?'goal':m.mode===0?'volley':'jump';
  if(el.dataset.icon!==glyph){
    el.dataset.icon=glyph;
    el.querySelector('use').setAttribute('href','#i-'+glyph);
  }
  el.style.left=100*u+'%';el.style.top=100*v+'%';
  el.style.transform='translate(-50%,-50%)';
  el.style.setProperty('--bearing',angle+'rad');
  el.style.setProperty('--reach',(-1.6-1.23*Math.abs(east))+'em');
  const range=Math.round(Math.hypot(dx,dz))+' m';
  if(el.lastChild.textContent!==range)el.lastChild.textContent=range;
  return true;
}
