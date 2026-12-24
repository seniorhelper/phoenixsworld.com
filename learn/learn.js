/* Phoenix's World learning games - shared kit. No data leaves the page; stars live in localStorage only. */
(function(){
'use strict';
var D=document,NS='http://www.w3.org/2000/svg',L=window.L={};
var ST={svg:1,g:1,path:1,circle:1,ellipse:1,rect:1,line:1,text:1,defs:1,linearGradient:1,radialGradient:1,stop:1,polygon:1,polyline:1,use:1,clipPath:1,tspan:1,filter:1,feGaussianBlur:1,feDropShadow:1};
L.reduced=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
L.mk=function(t,a,p,h){var e=ST[t]?D.createElementNS(NS,t):D.createElement(t);if(a)for(var k in a){if(k==='text')e.textContent=a[k];else e.setAttribute(k,a[k]);}if(h!=null)e.innerHTML=h;if(p)p.appendChild(e);return e;};
L.rnd=function(a,b){return a+Math.random()*(b-a);};
L.ri=function(a,b){return Math.floor(L.rnd(a,b+1));};
L.pick=function(a){return a[Math.floor(Math.random()*a.length)];};
L.shuffle=function(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;};
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){}return null;}
/* sound: only after a first tap, never speech */
var muted=ls('pw_mute')==='1',cache={};
L.snd=function(n,v){if(muted)return;try{var a=cache[n]||(cache[n]=new Audio('/sounds/'+n+'.mp3'));a.volume=v||.5;a.currentTime=0;var p=a.play();if(p&&p.catch)p.catch(function(){});}catch(e){}};
var AFF=['I am a great learner.','I can do hard things.','Mistakes help my brain grow.','I am kind and I am brave.','I keep trying and I get better.','I am proud of myself.','My ideas matter.','I am loved just as I am.','I can learn anything, one step at a time.','I am a star, and I shine.','I am strong and I am smart.','Today I did something awesome.'];
var KIND=['Almost! Try another.','Good try! Have another look.','So close! One more go.','Nice thinking. Try a different one.'];
L.aff=function(){return L.pick(AFF);};
L.say=function(t){var m=D.getElementById('lgMsg');if(m)m.textContent=t||'';};
L.good=function(t){L.snd('ding',.45);L.say(t||'Yes! Great job!');};
L.oops=function(t,node){L.snd('pluck',.4);L.say(t||L.pick(KIND));if(node&&node.classList){node.classList.add('no');setTimeout(function(){node.classList.remove('no');},900);}};
/* svg helpers */
var gid=0;L.id=function(p){return (p||'g')+(++gid);};
L.defs=function(svg,h){var d=svg.querySelector('defs')||svg.insertBefore(L.mk('defs'),svg.firstChild);d.insertAdjacentHTML('beforeend',h);};
L.lin=function(id,c1,c2,v){return '<linearGradient id="'+id+'" x1="0" y1="0" x2="'+(v===false?1:0)+'" y2="'+(v===false?0:1)+'"><stop offset="0" stop-color="'+c1+'"/><stop offset="1" stop-color="'+c2+'"/></linearGradient>';};
L.rad=function(id,c1,c2,cx,cy){return '<radialGradient id="'+id+'" cx="'+(cx||.35)+'" cy="'+(cy||.3)+'" r=".85"><stop offset="0" stop-color="'+c1+'"/><stop offset="1" stop-color="'+c2+'"/></radialGradient>';};
L.pt=function(svg,e){var p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;var m=svg.getScreenCTM();return m?p.matrixTransform(m.inverse()):{x:0,y:0};};
/* make an svg node or html node keyboard + pointer friendly */
L.btn=function(n,fn,label){n.setAttribute('role','button');n.setAttribute('tabindex','0');if(label)n.setAttribute('aria-label',label);
  n.addEventListener('click',function(e){fn(e);});
  n.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();fn(e);}});return n;};
/* drag: opts {start(pt),move(pt),end(pt,moved),tap()} ; keyboard Enter/Space = tap */
L.drag=function(svg,n,o){var on=false,moved=false,sx=0,sy=0;
  n.setAttribute('role','button');n.setAttribute('tabindex','0');if(o.label)n.setAttribute('aria-label',o.label);
  n.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&o.tap){e.preventDefault();o.tap();}});
  n.addEventListener('pointerdown',function(e){if(e.button>0)return;on=true;moved=false;sx=e.clientX;sy=e.clientY;try{n.setPointerCapture(e.pointerId);}catch(x){}if(o.start)o.start(L.pt(svg,e));e.preventDefault();});
  n.addEventListener('pointermove',function(e){if(!on)return;if(!moved&&Math.abs(e.clientX-sx)+Math.abs(e.clientY-sy)>8)moved=true;if(moved&&o.move)o.move(L.pt(svg,e));});
  function up(e){if(!on)return;on=false;var p=L.pt(svg,e);if(moved){if(o.end)o.end(p,true);}else{if(o.tap)o.tap();if(o.end)o.end(p,false);}}
  n.addEventListener('pointerup',up);n.addEventListener('pointercancel',function(e){if(on){on=false;if(o.end)o.end(L.pt(svg,e),true);}});};
/* art: original kitty */
L.cat=function(o){o=o||{};var c1=o.c1||'#ffc06b',c2=o.c2||'#ef8a3a',id=L.id('ct'),s=o.s||1,x=o.x||0,y=o.y||0,mouth=o.open?'<ellipse cx="0" cy="-2" rx="6" ry="7" fill="#8a2a4a"/><ellipse cx="0" cy="2" rx="4" ry="3" fill="#ff8aa8"/>':'<path d="M-8 -4 Q-4 3 0 -3 Q4 3 8 -4" fill="none" stroke="#8a2a4a" stroke-width="3" stroke-linecap="round"/>';
 return '<g transform="translate('+x+','+y+') scale('+s+')"><defs>'+L.rad(id,c1,c2,.35,.25)+'</defs><ellipse cx="0" cy="72" rx="52" ry="9" fill="rgba(42,31,77,.18)"/><g class="lg-tail"><path d="M36 46 Q82 40 76 -4" fill="none" stroke="'+c2+'" stroke-width="15" stroke-linecap="round"/></g><g class="lg-bob"><ellipse cx="0" cy="40" rx="40" ry="34" fill="url(#'+id+')"/><ellipse cx="0" cy="50" rx="22" ry="20" fill="#fff" opacity=".6"/><ellipse cx="-20" cy="70" rx="13" ry="8" fill="'+c1+'"/><ellipse cx="20" cy="70" rx="13" ry="8" fill="'+c1+'"/><path d="M-40 -34 L-36 -76 L-8 -50 Z" fill="'+c2+'"/><path d="M40 -34 L36 -76 L8 -50 Z" fill="'+c2+'"/><path d="M-34 -44 L-33 -66 L-17 -50 Z" fill="#ffb3c9"/><path d="M34 -44 L33 -66 L17 -50 Z" fill="#ffb3c9"/><ellipse cx="0" cy="-16" rx="46" ry="38" fill="url(#'+id+')"/><ellipse cx="-16" cy="-20" rx="6" ry="8.5" fill="#2a1f4d"/><ellipse cx="16" cy="-20" rx="6" ry="8.5" fill="#2a1f4d"/><circle cx="-14" cy="-23" r="2.6" fill="#fff"/><circle cx="18" cy="-23" r="2.6" fill="#fff"/><ellipse cx="-30" cy="-6" rx="8" ry="5" fill="#ff8fb3" opacity=".55"/><ellipse cx="30" cy="-6" rx="8" ry="5" fill="#ff8fb3" opacity=".55"/><path d="M-4 -10 L4 -10 L0 -5 Z" fill="#e0527c"/><g transform="translate(0,2)">'+mouth+'</g><path d="M-26 -6 L-50 -10 M-26 -1 L-50 4 M26 -6 L50 -10 M26 -1 L50 4" stroke="#8a6a5a" stroke-width="2" stroke-linecap="round"/>'+(o.crown?'<path d="M-18 -52 L-22 -78 L-9 -64 L0 -82 L9 -64 L22 -78 L18 -52 Z" fill="#ffd84d" stroke="#e0a500" stroke-width="2" stroke-linejoin="round"/><circle cx="0" cy="-60" r="3.5" fill="#ff5fa2"/>':'')+'</g></g>';};
L.STAR='M0 -22 L6.5 -7 L22 -6 L10 4.5 L13.5 20 L0 12 L-13.5 20 L-10 4.5 L-22 -6 L-6.5 -7 Z';
L.star=function(x,y,s,fill){return '<path transform="translate('+x+','+y+') scale('+(s||1)+')" d="'+L.STAR+'" fill="'+(fill||'#ffd84d')+'" stroke="#c98a00" stroke-width="2.5" stroke-linejoin="round"/>';};
L.cloud=function(x,y,s,o){return '<g transform="translate('+x+','+y+') scale('+(s||1)+')" opacity="'+(o||1)+'"><ellipse cx="0" cy="8" rx="46" ry="16" fill="#fff"/><circle cx="-18" cy="-4" r="18" fill="#fff"/><circle cx="8" cy="-10" r="22" fill="#fff"/><circle cx="28" cy="0" r="15" fill="#fff"/></g>';};

/* build engine: drag or tap pieces onto matching slots.
   o={slots:[{k,x,y,ghost,art,w,h,say}],pieces:[{k,art,w,h,name}],shelfY,shelfH,onPlace(slot,piece),onDone(),wrong(piece,slot)} */
L.build=function(svg,o){var sl=[],pc=[],sel=null,left=o.slots.length,H=o.shelfH||88;
 o.slots.forEach(function(s){var g=L.mk('g',{transform:'translate('+s.x+','+s.y+')'},svg);L.mk('g',{'class':'gh'},g,s.ghost);var hit=L.mk('rect',{x:-s.w/2-6,y:-s.h/2-6,width:s.w+12,height:s.h+12,fill:'transparent'},g);g.setAttribute('data-sk',s.k);s.g=g;s.full=false;L.btn(g,function(){if(sel&&!s.full)tryPlace(sel,s,true);else if(!sel)L.say('Pick a piece first, then tap where it goes.');},'Empty spot for '+(s.name||s.k));sl.push(s);});
 var n=o.pieces.length,cols=n<=3?n:Math.ceil(n/2),cw=600/cols;
 L.shuffle(o.pieces).forEach(function(p,i){var cx=cw*(i%cols)+cw/2,cy=o.shelfY+H*Math.floor(i/cols)+H/2,sc=Math.min(1,66/Math.max(p.w,p.h));
  var g=L.mk('g',{transform:'translate('+cx+','+cy+')','class':'lg-shelfp'},svg),ring=L.mk('rect',{x:-cw/2+6,y:-H/2+4,width:cw-12,height:H-8,rx:10,fill:'rgba(255,255,255,.55)',stroke:'#2a1f4d','stroke-width':3},g),inner=L.mk('g',{transform:'scale('+sc+')'},g,p.art);
  g.setAttribute('data-k',p.k);p.g=g;p.cx=cx;p.cy=cy;p.sc=sc;p.inner=inner;p.ring=ring;p.placed=false;
  L.drag(svg,g,{label:p.name||p.k,tap:function(){select(p);},start:function(){inner.setAttribute('transform','scale(1)');},
   move:function(pt){g.setAttribute('transform','translate('+pt.x+','+(pt.y-20)+')');},
   end:function(pt,moved){if(!moved)return;var best=null,bd=1e9,any=null,ad=1e9;sl.forEach(function(s){if(s.full)return;var d=Math.hypot(s.x-pt.x,s.y-(pt.y-20));if(s.k===p.k&&d<bd){bd=d;best=s;}if(d<ad){ad=d;any=s;}});
    if(best&&bd<95)tryPlace(p,best);else{back(p);if(any&&ad<70&&any.k!==p.k){L.oops(o.wrong?o.wrong(p,any):null);}}}});pc.push(p);});
 function back(p){p.g.setAttribute('transform','translate('+p.cx+','+p.cy+')');p.inner.setAttribute('transform','scale('+p.sc+')');}
 function select(p){if(p.placed)return;if(sel&&sel!==p)sel.ring.setAttribute('stroke','#2a1f4d');sel=p;p.ring.setAttribute('stroke','#7a3ddb');p.ring.setAttribute('stroke-width',6);L.snd('tap',.4);L.say('Now tap where the '+(p.name||p.k)+' goes!');}
 function tryPlace(p,s,fromTap){if(p.k!==s.k){back(p);L.oops(o.wrong?o.wrong(p,s):null);return;}
  p.placed=true;s.full=true;left--;if(sel===p)sel=null;p.g.remove();s.g.querySelector('.gh').remove();L.mk('g',{'class':'lg-popin'},s.g,s.art);L.snd('pop',.5);L.good(s.say||'It fits!');if(o.onPlace)o.onPlace(s,p);if(left===0&&o.onDone)setTimeout(o.onDone,700);}
 return {slots:sl,pieces:pc};};
/* kit init */
L.level=0;L.stage=null;L.starsKey='';
var cfg=null,earned=0,ptot=0;
function stars(){return parseInt(ls(L.starsKey)||'0',10)||0;}
function showStars(){var b=D.getElementById('lgStars'),t=D.getElementById('lgTot');if(b)b.textContent=stars();if(t){var n=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('pw_s_')===0)n+=parseInt(localStorage.getItem(k),10)||0;}}catch(e){}t.textContent=n;}}
L.pips=function(done,total){var p=D.getElementById('lgPips');if(!p)return;p.innerHTML='';p.setAttribute('role','img');p.setAttribute('aria-label',done+' of '+total+' done');for(var i=0;i<total;i++)L.mk('i',{'class':i<done?'on':''},p);};
L.restart=function(){var st=D.getElementById('lgStage');st.innerHTML='';L.say('');L.stage=st;L.pips(0,cfg.rounds||5);cfg.start(L.level,st);};
L.win=function(extra){var st=D.getElementById('lgStage'),n=L.level+1,k=stars()+n;ls(L.starsKey,String(k));showStars();L.snd('tada',.5);
  var w=L.mk('div',{'class':'lg-win'},st),svg='';for(var i=0;i<3;i++)svg+='<svg viewBox="-26 -26 52 52" aria-hidden="true">'+L.star(0,0,1,i<n?'#ffd84d':'#e6e1f0')+'</svg>';
  var c=L.mk('div',{'class':'lg-wc',role:'status'},w,'<div class="lg-wstars">'+svg+'</div><h2>You did it!</h2><p>'+(extra||'Wonderful playing.')+'</p><em>Say it: &ldquo;'+L.aff()+'&rdquo;</em><div class="row"></div>');
  var row=c.querySelector('.row'),b1=L.mk('button',{'class':'lg-btn big go',type:'button'},row,'Play again');b1.onclick=function(){L.restart();};
  if(L.level<2){var b2=L.mk('button',{'class':'lg-btn big',type:'button'},row,'Try a harder one');b2.onclick=function(){L.setLevel(L.level+1);};}
  if(!L.reduced)for(var j=0;j<8;j++){var s=L.mk('span',{'class':'lg-spark','aria-hidden':'true'},w,L.pick(['⭐','✨','💖','🌟']));s.style.left=(6+j*12)+'%';s.style.animationDelay=(j*.25)+'s';}
  setTimeout(function(){b1.focus();},650);};
L.setLevel=function(n){L.level=n;var b=D.querySelectorAll('.lg-lvb');for(var i=0;i<b.length;i++)b[i].setAttribute('aria-pressed',i===n?'true':'false');L.restart();};
L.init=function(c){cfg=c;L.starsKey='pw_s_'+c.slug;
  var lv=D.getElementById('lgLv'),names=c.levels||['Easy','Medium','Hard'],mt=D.getElementById('lgMute');
  names.forEach(function(nm,i){var b=L.mk('button',{'class':'lg-lvb',type:'button','aria-pressed':i===0?'true':'false'},lv,nm+'<small>'+'★★★'.slice(0,i+1)+'</small>');b.onclick=function(){L.setLevel(i);};});
  if(mt){var upd=function(){mt.textContent=muted?'🔇':'🔊';mt.setAttribute('aria-label',muted?'Sound is off. Turn sound on':'Sound is on. Turn sound off');};upd();mt.onclick=function(){muted=!muted;ls('pw_mute',muted?'1':'0');upd();if(!muted)L.snd('pop');};}
  showStars();L.restart();};
})();
