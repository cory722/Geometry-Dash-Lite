// Original one-button rhythm platformer inspired by the genre.
// No copyrighted Geometry Dash assets or level data are used.
(() => {
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720, DPR = 1;
function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
addEventListener('resize', resize); resize();

const levels = [
 ['Stereo Madness',7, '#20d6ff'], ['Back on Track',8, '#28efb5'], ['Polargeist',9, '#a66cff'],
 ['Dry Out',10, '#ff9d36'], ['Base After Base',11, '#ffcf40'], ["Can't Let Go",12, '#ff5d78'],
 ['Jumper',13, '#6be48b'], ['Time Machine',14, '#4bcfff'], ['Cycles',15, '#b5e54a'],
 ['xStep',16, '#fc5bc4'], ['Clutterfunk',17, '#7b79ff'], ['Theory of Everything',18, '#ff6d4a'],
 ['Electroman Adventures',19, '#28baff'], ['Clubstep',20, '#ef3838'], ['Electrodynamix',21, '#00f0ca'],
 ['Hexagon Force',22, '#ffbf36'], ['Blast Processing',23, '#ff4978'], ['Theory of Everything 2',24, '#be55ff'],
 ['Geometrical Dominator',25, '#56ec83'], ['Deadlocked',26, '#e51d79'], ['Fingerdash',27, '#35b8ff']
];

const saveKey = 'gd-lite-progress';
let progress = JSON.parse(localStorage.getItem(saveKey) || '{}');
let scene = 'menu', selected = 0, muted = false;
let audioCtx = null;

function beep(freq, duration=.06, volume=.025) {
  if (muted) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(volume, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + duration);
  o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + duration);
}

function lerp(a,b,t){ return a+(b-a)*t; }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }

let player, obstacles, particles, stars, camera, distance, attempts, won, startTime;
const groundY = () => H * .78;

function resetGame() {
  player = {x: Math.max(110,W*.15), y: groundY()-46, vy:0, size:38, rot:0, onGround:true, trail:[]};
  obstacles=[]; particles=[]; stars=[]; camera=0; distance=0; won=false; attempts=(attempts||0)+1; startTime=performance.now();
  const seed = selected * 997 + 31;
  let rng = () => { let x=Math.sin(seed+distance*0.0001)*43758.5453; return x-Math.floor(x); };
  rng = seeded(selected * 92821 + 17);
  const count = 38 + selected * 2;
  let x = W*.55;
  for(let i=0;i<count;i++) {
    x += 240 + rng()*240;
    const kind = rng();
    if(kind < .20) obstacles.push({type:'spike',x,y:groundY()-42,w:42,h:42});
    else if(kind < .50) obstacles.push({type:'block',x,y:groundY()-62-rng()*55,w:48,h:48+rng()*55});
    else if(kind < .66) obstacles.push({type:'double',x,y:groundY()-42,w:84,h:42});
    else if(kind < .82) obstacles.push({type:'orb',x,y:groundY()-150-rng()*100,r:16});
    else obstacles.push({type:'spike',x,y:groundY()-42,w:42,h:42});
  }
  scene='game';
}

function seeded(s) {
  let a=s>>>0;
  return () => { a=(a*1664525+1013904223)>>>0; return a/4294967296; };
}

function jump() {
  if(scene==='menu') return;
  if(scene==='gameover') { resetGame(); return; }
  if(scene==='won') { scene='menu'; return; }
  if(player.onGround) {
    player.vy=-Math.sqrt(2*1550*60/60); // tuned per frame
    player.onGround=false; beep(220+selected*18);
  } else {
    for(const o of obstacles) {
      if(o.type==='orb' && !o.used) {
        const dx=player.x-o.x-camera, dy=player.y-o.y;
        if(dx*dx+dy*dy < 110*110) { o.used=true; player.vy=-680; beep(440+selected*12); }
      }
    }
  }
}

addEventListener('keydown', e => { if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW') { e.preventKeyDefault?.(); jump(); } });
canvas.addEventListener('pointerdown', e => { e.preventDefault(); if(scene==='menu') menuClick(e.clientX,e.clientY); else jump(); });

function menuClick(mx,my) {
  const cols=3, cardW=Math.min(310,(W-80)/cols), cardH=92;
  const startY=170;
  const i=Math.floor((mx-40)/(cardW+12));
  const r=Math.floor((my-startY)/(cardH+12));
  if(i>=0&&i<cols&&r>=0&&r<7) {
    const n=r*cols+i;
    if(n<levels.length) { selected=n; resetGame(); beep(360); }
  }
}

function hit(a,b) {
  return a.x < b.x+b.w && a.x+a.size > b.x && a.y < b.y+b.h && a.y+a.size > b.y;
}

function update(dt) {
  if(scene!=='game') return;
  const speed = 330 + selected*7;
  camera += speed*dt;
  distance=camera;
  player.vy += 1550*dt;
  player.y += player.vy*dt;
  player.rot += dt*6;
  const gy=groundY()-player.size;
  if(player.y>=gy) { player.y=gy; player.vy=0; player.onGround=true; player.rot=Math.round(player.rot/(Math.PI/2))*Math.PI/2; }
  player.trail.unshift({x:player.x-camera*.01,y:player.y}); if(player.trail.length>12) player.trail.pop();

  for(const o of obstacles) {
    const sx=o.x-camera;
    if(sx<-100) continue;
    if(o.type==='spike') {
      const px=player.x+7, py=player.y+7, ps=player.size-14;
      if(px+ps>sx+5 && px<sx+o.w-5 && py+ps>o.y+8 && py<o.y+o.h) die();
    } else if(o.type==='block') {
      if(hit({x:player.x,y:player.y,size:player.size},{x:sx,y:o.y,w:o.w,h:o.h})) die();
    } else if(o.type==='double') {
      if(hit({x:player.x,y:player.y,size:player.size},{x:sx,y:o.y,w:o.w,h:o.h})) die();
    }
  }
  if(distance > 38*240+selected*480+W*2) win();
}

function die() {
  if(scene!=='game') return;
  for(let i=0;i<18;i++) particles.push({x:player.x,y:player.y,vx:(Math.random()-.5)*500,vy:(Math.random()-.7)*500,a:1,c:levels[selected][2]});
  beep(90,.18,.04); scene='gameover';
}
function win() {
  progress[selected]=1; localStorage.setItem(saveKey,JSON.stringify(progress)); beep(660,.12,.04); setTimeout(()=>beep(880,.15,.04),100); scene='won';
}

function roundedRect(x,y,w,h,r) {
  ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill();
}

function drawBackground(t) {
  const c=levels[selected] ? levels[selected][2] : '#20d6ff';
  ctx.fillStyle='#07111f'; ctx.fillRect(0,0,W,H);
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#0b1d36'); g.addColorStop(.72,'#101b32'); g.addColorStop(.72,c+'18'); g.addColorStop(1,'#07111f');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.globalAlpha=.18;
  ctx.strokeStyle=c; ctx.lineWidth=1;
  const grid=90, ox=-(camera*.12)%grid;
  for(let x=ox;x<W;x+=grid){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,groundY());ctx.stroke();}
  for(let y=groundY()%grid;y<groundY();y+=grid){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  ctx.globalAlpha=1;
  ctx.fillStyle=c+'33'; ctx.fillRect(0,groundY(),W,H-groundY());
  ctx.fillStyle=c; ctx.fillRect(0,groundY(),W,5);
}

function drawPlayer() {
  ctx.save(); ctx.translate(player.x+player.size/2,player.y+player.size/2); ctx.rotate(player.rot);
  ctx.fillStyle=levels[selected][2]; ctx.shadowBlur=18; ctx.shadowColor=levels[selected][2]; roundedRect(-player.size/2,-player.size/2,player.size,player.size,5); ctx.shadowBlur=0;
  ctx.fillStyle='#fff'; ctx.fillRect(-10,-7,7,7); ctx.fillRect(4,-7,7,7);
  ctx.restore();
}

function drawMenu(t) {
  ctx.fillStyle='#07111f'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#20d6ff'; ctx.font='900 44px system-ui'; ctx.textAlign='center'; ctx.fillText('GEOMETRY DASH LITE',W/2,92);
  ctx.fillStyle='#91a0b8'; ctx.font='600 16px system-ui'; ctx.fillText('21 ORIGINAL RHYTHM LEVELS',W/2,125);
  const cols=3, gap=12, cardW=Math.min(310,(W-80-gap*(cols-1))/cols), cardH=92, startX=(W-(cardW*cols+gap*(cols-1)))/2, startY=170;
  for(let i=0;i<levels.length;i++) {
    const r=Math.floor(i/cols), c=i%cols, x=startX+c*(cardW+gap), y=startY+r*(cardH+gap);
    const mx = window._mx||-100, my=window._my||-100;
    const hover=mx>x&&mx<x+cardW&&my>y&&my<y+cardH;
    ctx.fillStyle=hover?'#1c3152':'#111e35'; roundedRect(x,y,cardW,cardH,12);
    ctx.fillStyle=progress[i]?levels[i][2]:'#56627a'; ctx.fillRect(x,y,7,cardH);
    ctx.textAlign='left'; ctx.fillStyle='#fff'; ctx.font='800 18px system-ui'; ctx.fillText(`${i+1}. ${levels[i][0]}`,x+20,y+38);
    ctx.fillStyle='#91a0b8'; ctx.font='700 13px system-ui'; ctx.fillText(progress[i]?'COMPLETED':`DIFFICULTY ${levels[i][1]}`,x+20,y+67);
  }
  ctx.textAlign='right'; ctx.fillStyle='#91a0b8'; ctx.font='700 14px system-ui'; ctx.fillText('CLICK A LEVEL',W-25,H-25);
}

function drawGame(t) {
  drawBackground(t);
  for(const o of obstacles) {
    const sx=o.x-camera;
    if(sx<-100||sx>W+100) continue;
    ctx.fillStyle=levels[selected][2]; ctx.shadowBlur=12; ctx.shadowColor=levels[selected][2];
    if(o.type==='spike'||o.type==='double') {
      const count=o.type==='double'?2:1;
      for(let i=0;i<count;i++) {
        ctx.beginPath(); ctx.moveTo(sx+i*42,o.y+o.h); ctx.lineTo(sx+i*42+21,o.y); ctx.lineTo(sx+i*42+42,o.y+o.h); ctx.closePath(); ctx.fill();
      }
    } else if(o.type==='block') { roundedRect(sx,o.y,o.w,o.h,5); }
    else if(o.type==='orb') { ctx.beginPath(); ctx.arc(sx,o.y,o.r,0,Math.PI*2); ctx.fillStyle=o.used?'#455066':levels[selected][2]; ctx.fill(); }
  }
  ctx.shadowBlur=0;
  for(let i=player.trail.length-1;i>=0;i--) { const p=player.trail[i]; ctx.globalAlpha=(1-i/player.trail.length)*.28; ctx.fillStyle=levels[selected][2]; ctx.fillRect(player.x-i*18,p.y+i*0.3,player.size*.55,player.size*.55); }
  ctx.globalAlpha=1; drawPlayer();
  for(let i=particles.length-1;i>=0;i--) { const p=particles[i]; p.x+=p.vx/60;p.y+=p.vy/60;p.vy+=900/60;p.a-=.025;ctx.globalAlpha=Math.max(0,p.a);ctx.fillStyle=p.c;ctx.fillRect(p.x,p.y,7,7);if(p.a<=0)particles.splice(i,1);} ctx.globalAlpha=1;

  ctx.textAlign='left';ctx.fillStyle='#fff';ctx.font='800 20px system-ui';ctx.fillText(levels[selected][0],25,42);
  ctx.textAlign='right';ctx.font='700 14px system-ui';ctx.fillStyle='#aab8cf';ctx.fillText(`ATTEMPT ${attempts}`,W-25,38);
  ctx.fillStyle='#2a3b57';ctx.fillRect(W/2-150,25,300,8);ctx.fillStyle=levels[selected][2];ctx.fillRect(W/2-150,25,300*clamp(camera/(38*240+selected*480+W*2),0,1),8);

  if(scene==='gameover'||scene==='won') {
    ctx.fillStyle='#050914b8';ctx.fillRect(0,0,W,H);
    ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font='900 52px system-ui';ctx.fillText(scene==='won'?'LEVEL COMPLETE':'CRASHED',W/2,H/2-35);
    ctx.fillStyle='#aab8cf';ctx.font='700 18px system-ui';ctx.fillText(scene==='won'?'Click or press Space to return':'Click or press Space to retry',W/2,H/2+25);
  }
}

canvas.addEventListener('mousemove',e=>{window._mx=e.clientX;window._my=e.clientY;});
let last=performance.now();
function loop(now) {
  const dt=Math.min((now-last)/1000,.033); last=now;
  update(dt); if(scene==='menu') drawMenu(now/1000); else drawGame(now/1000);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

canvas.addEventListener('contextmenu',e=>e.preventDefault());
})();
