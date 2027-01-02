import {t} from './i18n.js';
import {clamp} from './sim.js';
import {ballAltitude,swellY} from './swell.js';
const $=id=>document.getElementById(id);
const words={
  gold: t("GOLD", "ORO", "OR", "OURO", "GOLD", "ЗОЛОТО", "金球", "決勝", "골든", "ذهبي"),
  p2: t("P2", "J2", "J2", "J2", "S2", "И2", "玩家2", "P2", "P2", "لاعب 2"),
  p1: t("P1", "J1", "J1", "J1", "S1", "И1", "玩家1", "P1", "P1", "لاعب 1"),
  you: t("You", "Tú", "Toi", "Você", "Du", "Ты", "你", "自分", "나", "أنت")
};
const names=[words.p1,words.p2,'Nilo','Sol'];
export function makeTelecast(){
  const layer=$('markers');
  const locator=document.createElement('span');
  locator.id='ballLock';locator.setAttribute('aria-hidden','true');
  layer.append(locator);
  const tags=names.map((name,i)=>{
    const el=document.createElement('span');
    el.className='pilotTag'+(i%2?' coral':'');el.textContent=name;layer.append(el);return el;
  });
  return (m,view,wide)=>{
    const playing=(m.premier||m.open&&m.mode<2||m.mode===1&&view.replay)&&m.phase!=='over';
    const replay=playing&&view.replay;
    const show=playing&&!replay&&m.phase!=='point';
    layer.hidden=!show;
    $('replay').hidden=!replay;document.body.classList.toggle('replaying',!!replay);
    if(!playing)return;
    if(m.premier){
    const seconds=Math.ceil(m.remaining);
    $('goal').textContent=m.overtime?words.gold:Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    $('goal').classList.toggle('urgent',seconds<=15);
    }else $('goal').classList.remove('urgent');
    if(replay){$('velocity').textContent=replay.speed+' km/h';return;}
    if(!show)return;
    const placed=[],shared=m.local||wide;
    for(const tag of tags)tag.hidden=true;
    const height=p=>m.open?swellY(p.x,p.z,m.time,m.wave,m.map):0;
    const centre=ballAltitude(m.b.y,height(m.b));
    const ball=view.project(m.b.x,centre,m.b.z);
    const edge=view.project(m.b.x+1.18*Math.cos(view.heading),centre,m.b.z-1.18*Math.sin(view.heading));
    const radius=Math.abs(edge.x-ball.x);
    locator.hidden=!m.open||m.mode!==1||ball.depth>1||ball.depth<0||m.b.owner>=0||radius>19;
    if(!locator.hidden){
      const size=Math.round(Math.max(19,2*radius+12));
      locator.style.width=size+'px';
      locator.style.opacity=String(Math.min(1,(19-radius)/6));
      locator.style.transform='translate3d('+Math.round(ball.x)+'px,'+Math.round(ball.y)+'px,0) translate(-50%,-50%)';
    }
    const r=clamp(innerHeight*.024,12,22);
    for(const p of m.ps){
      const tag=tags[p.id];
      const q=view.project(p.x,p.y+height(p)+(p.titan>0?3.9:shared?1.95:2.55),p.z);
      let y=q.y-3;
      tag.hidden=p.out>0||(!shared&&!p.id)||q.depth>1||q.depth<0||q.x<.025*innerWidth||q.x>.975*innerWidth||y<30||y>.98*innerHeight;
      if(tag.hidden)continue;
      if(p.id===1)tag.textContent=m.local?words.p2:'Kai';
      if(!p.id)tag.textContent=m.local?words.p1:words.you;
      if(Math.abs(q.x-ball.x)<r*2.2&&Math.abs(y-ball.y)<r*2)y=ball.y-r*2;
      for(const [x,py] of placed)if(Math.abs(x-q.x)<3*r&&Math.abs(y-py)<1.36*r)y=py-r*1.52;
      placed.push([q.x,y]);tag.style.transform='translate3d('+Math.round(q.x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%)';
      tag.classList.toggle('small',shared&&p.id>=(m.local?2:1)||(!shared&&p.flip>0));
    }
  };
}
export function mapTeams(c,m){
  c.save();
  c.scale(2.84,2.84);
  c.beginPath();c.roundRect(-24,-38,48,76,8);
  c.fillStyle='#153979ba';c.fill();c.strokeStyle='#77eaff99';c.lineWidth=.6;c.stroke();
  c.beginPath();c.moveTo(-24,0);c.lineTo(24,0);c.moveTo(7,0);c.arc(0,0,7,0,Math.PI*2);c.stroke();
  c.fillStyle='#ff6761';c.fillRect(-7.5,-39,15,2);
  c.fillStyle='#36cfff';c.fillRect(-7.5,37,15,2);
  for(const pad of m.pads)if(pad.wait<=0){c.fillStyle='#f9ff61';c.fillRect(pad.x-.65,pad.z-.65,1.3,1.3);}
  for(const p of m.ps){
    c.save();c.translate(p.x,p.z);c.rotate(-p.angle);
    c.beginPath();c.moveTo(0,-4);c.lineTo(2.75,2.6);c.lineTo(0,1.65);c.lineTo(-2.75,2.6);c.closePath();
    c.fillStyle=p.id%2?'#ff5362':'#24caff';c.strokeStyle=p.id?'#071344':'white';c.lineWidth=1.5;c.stroke();c.fill();c.restore();
  }
  c.beginPath();c.arc(m.b.x,m.b.z,2.7,0,Math.PI*2);c.lineWidth=1.1;c.strokeStyle='#020b32';c.stroke();c.fillStyle='#fff';c.fill();c.restore();
}
