const filters = document.querySelectorAll('.filters button');
filters.forEach(btn => btn.addEventListener('click', () => {
  filters.forEach(el => el.setAttribute('aria-pressed', String(el === btn)));
  document.querySelectorAll('[data-category]').forEach(el => {
    el.hidden = btn.textContent !== 'All' && el.dataset.category !== btn.textContent;
  });
}));

// Draw the front and back halves separately so each orbit passes behind the portrait.
const view = document.querySelector('.visual');
const layers = ['far', 'near'].map(id => document.getElementById(id).getContext('2d'));
const control = document.querySelector('.motion');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const {sin, cos, PI} = Math;
const tau = PI*2;
let running = !preference.matches, visible = true, elapsed = 0, last = 0, frame = 0;
let x=0, y=0, targetX=0, targetY=0;
const orbits = [
  {radius:465, angle:-.39, tilt:1.10, speed:.42, start:2.72, color:'74,162,255'},
  {radius:433, angle:.43, tilt:1.03, speed:-.32, start:.44, color:'176,205,255'},
  {radius:402, angle:-1.18,tilt:.84, speed:.25, start:6.17, color:'64,141,255'}
];
const soundtrack=document.getElementById('score');
function render(t) {
  // Each beat of the 80 BPM track illuminates the leading edge of the orbit.
  const beat = !running || soundtrack.paused ? 0 : Math.exp(-5 * (soundtrack.currentTime % .75));
  for (const c of layers) c.clearRect(-500,-500,1000,1000);
  orbits.forEach((orbit,i)=>{
    const a=orbit.angle+sin(t*.29+i)*.09+x*.17;
    const b=orbit.tilt+cos(t*.23+i)*.075+y*.12;
    const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
    function project(theta,r=orbit.radius){
      const u=r*cos(theta),v=r*sin(theta)*cb,z=r*sin(theta)*sb;
      const perspective=2700/(2700-z);
      return [(u*ca-v*sa)*perspective,(u*sa+v*ca)*perspective+38,z];
    }
    const head=t*orbit.speed*1.32+orbit.start;
    for(let side=0;side<2;side++){
      const c=layers[side];
      const start=side?0:PI;
      function path(offset){
        c.beginPath();
        for(let j=0;j<=110;j++){
          const p=project(start+j*PI/110,orbit.radius+offset);
          c.lineTo(p[0],p[1]);
        }
      }
      function line(width,alpha){
        c.strokeStyle='rgba('+orbit.color+','+alpha+')';
        c.lineWidth=width;c.stroke();
      }
      path(0);
      line(14,.028);line(6,.055);line(2.4,.16);line(1.15,i===0?.89:.55);
      if(i===0){
        path(14);line(.82,.36);

      }
      if(i===2){path(39);line(.9,.22)}
    }
    // Taper each light streak at both ends, fading into the base orbit.
    for (let n=0;n<76;n++){
      const step=Math.sign(orbit.speed)*.019;
      const start=head-n*step;
      const p=project(start),q=project(start-1.1*step);
      const c=layers[p[2]>0?1:0],gain=Math.sin(PI*n/76)**2;
      c.beginPath();c.moveTo(p[0],p[1]);c.lineTo(q[0],q[1]);
      for(const [weight,opacity] of [[30,.04],[16,.095],[6,.35],[2.5,.95]]){
        c.lineWidth=weight*(1+.48*beat);c.strokeStyle='rgba('+orbit.color+','+gain*opacity+')';c.stroke();
      }
      c.strokeStyle='rgba(206,239,255,'+gain**4*.86+')';c.lineWidth=1.1;c.stroke();
    }
  });
}
function resize(){
  const size = Math.round(view.getBoundingClientRect().width*Math.min(devicePixelRatio,2));
  for(const c of layers){
    c.canvas.width=c.canvas.height=size;c.setTransform(size/1000,0,0,size/1000,size/2,size/2);
  }
  render(elapsed);
}
function animate(now){
  if(now-last>1000/55){
    elapsed+=Math.min(65,now-last)/1000;
    x+=(targetX-x)*.075;y+=(targetY-y)*.075;
    render(elapsed);last=now;
  }
  frame=requestAnimationFrame(animate);
}
function update(){
  cancelAnimationFrame(frame);
  control.title=running?'Pause animation':'Play animation';
  control.setAttribute('aria-label',control.title);
  control.querySelector('path').setAttribute('d',running?'M8 6v12M16 6v12':'M7 5v14l12-7Z');
  document.documentElement.classList.toggle('paused',!running);
  if(running&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(animate)}
}
control.addEventListener('click',()=>{running=!running;update()});
preference.addEventListener('change',()=>{running=!preference.matches;update()});
document.addEventListener('visibilitychange',update);
window.addEventListener('pointermove',event=>{
  targetX=event.clientX/innerWidth-.5;targetY=event.clientY/innerHeight-.5;
},{passive:true});
new ResizeObserver(resize).observe(view);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(view);
resize();update();

// The entire skill set is visible on the page. These native dialogs connect it to work samples.
const skillBoard = document.querySelector('.circuit');
for (const button of skillBoard.querySelectorAll('.bank')) {
  const panel = document.getElementById(button.getAttribute('aria-controls'));
  button.addEventListener('click', () => {
    button.setAttribute('data-on', '');
    panel.showModal();
    panel.scrollTop = 0;
  });
  panel.querySelector('.dismiss').addEventListener('click', () => panel.close());
  panel.addEventListener('click', e => {
    if (e.target === panel) panel.close();
  });
  panel.addEventListener('close', () => button.removeAttribute('data-on'));
  panel.querySelector('.related').addEventListener('click', e => {
    const target = document.querySelector(e.currentTarget.hash);
    if (target.id === 'credentials') {
      const topic = {'detail-2':'AI','detail-3':'Networking','detail-4':'Other'}[panel.id];
      [...filters].find(option => option.textContent === topic).click();
    }
    panel.close();
    target.setAttribute('tabindex', '-1');
    target.focus({preventScroll:true});
  });
}

// First-party loop. Start playback only on a user gesture and track the
// media element so the UI reflects browser-initiated pauses too.
const player = soundtrack;
const music = document.querySelector('.music');
const label = music.querySelector('.sound-label');
const slot = document.querySelector('.audio-slot');
const title = 'Night Signal';
player.volume = 0.62;
let inHeader = true;
function refreshPlayer() {
  const active = !player.paused && !player.ended;
  music.setAttribute('aria-pressed', String(active));
  label.textContent = active ? 'Music on' : 'Music off';
  music.title = (active ? 'Pause ' : 'Play ') + title;
  // Keep pause and resume in the same place until the header returns.
  music.classList.toggle('docked', !inHeader && (active || music.classList.contains('docked')));
}
music.addEventListener('click',async () => {
  if (!player.paused) {
    player.pause();
    return;
  }
  try {
    await player.play();
  } catch(error) {
    if(error.name === 'AbortError') return;
    refreshPlayer();
    label.textContent = 'Retry music';
    music.title = 'Audio unavailable. Try again';
  }
});
['playing','pause','ended'].forEach(name=>player.addEventListener(name, refreshPlayer));
new IntersectionObserver(([entry])=>{
  inHeader=entry.isIntersecting;
  refreshPlayer();
}).observe(slot);
window.addEventListener('pagehide',()=>player.pause());

// All text is visible without any motion scripts. On first entry, animate
// only the reveal, then release transforms for keyboard and pointer use.
document.querySelectorAll('.campus path,.campus rect,.project-symbol path').forEach(path=>path.setAttribute('pathLength','1'));
document.querySelectorAll('.contact-art path,.timeline article').forEach((node,i)=>node.style.setProperty('--n',i));
const arrivals = new IntersectionObserver(entries=>{
  const shown=entries.filter(e=>e.isIntersecting);
  shown.forEach(({target},i)=>{
    arrivals.unobserve(target);
    if(!running || preference.matches) return;
    target.style.setProperty('--delay',Math.min(i*42,210)+'ms');
    target.classList.add('enter');
    setTimeout(()=>target.classList.remove('enter'),2100);
  });
},{threshold:.07});
document.querySelectorAll('.heading,section>h2,.bank,.board,.project,.timeline article,.degree,.gallery>div,.distinctions>section,footer .wrap')
  .forEach(node=>arrivals.observe(node));
filters.forEach(btn=>btn.addEventListener('click',()=>{
  if(!running || preference.matches)return;
  document.querySelectorAll('.gallery>div:not([hidden])').forEach((el,i)=>{
    el.classList.remove('enter');
    el.getAnimations().forEach(a=>a.cancel());
    el.animate([{opacity:.2,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:350,delay:Math.min(160,i*24),easing:'ease-out',fill:'backwards'});
  });
}));
const progress = document.querySelector('#reading-line');
let scrollTick=false;
function paintProgress(){
  const distance = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = 'scaleX('+Math.max(0, Math.min(1, scrollY/Math.max(1,distance)))+')';
  scrollTick=false;
}
function queueProgress(){
  if(!scrollTick){scrollTick=true;requestAnimationFrame(paintProgress)}
}
window.addEventListener('scroll',queueProgress,{passive:true});
new ResizeObserver(queueProgress).observe(document.body);
document.querySelectorAll('.bank,.degree,.distinctions section').forEach(tile=>{
  tile.addEventListener('pointermove',e=>{
    if(!running || preference.matches || e.pointerType!=='mouse')return;
    const rect=tile.getBoundingClientRect();
    tile.style.setProperty('--cx',e.clientX-rect.left+'px');
    tile.style.setProperty('--cy',e.clientY-rect.top+'px');
  });
});
skillBoard.addEventListener('pointermove',e=>{
  if(!running || preference.matches || e.pointerType!=='mouse')return;
  const r=skillBoard.getBoundingClientRect();
  skillBoard.style.setProperty('--ry',((e.clientX-r.left)/r.width-.5)*20+'deg');
  skillBoard.style.setProperty('--rx',(.5-(e.clientY-r.top)/r.height)*18+'deg');
});
skillBoard.addEventListener('pointerleave',()=>{
  skillBoard.style.removeProperty('--ry');
  skillBoard.style.removeProperty('--rx');
});
