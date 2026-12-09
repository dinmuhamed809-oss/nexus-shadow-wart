(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const canvas = $("gameCanvas"), ctx = canvas.getContext("2d");
  const screens = {menu:$("menuScreen"), game:$("gameScreen"), end:$("endScreen")};
  const heroes = {
    vanguard:{name:"СТРАЖ",hp:130,speed:190,damage:25,rate:380,color:"#ffd27e",projectile:"#ffe5a8",special:"ЩИТ"},
    ranger:{name:"РЕЙНДЖЕР",hp:95,speed:235,damage:20,rate:260,color:"#80f2d1",projectile:"#a5ffe3",special:"ЗАЛП"},
    mystic:{name:"МИСТИК",hp:100,speed:195,damage:31,rate:470,color:"#c7a0ff",projectile:"#e0caff",special:"ВСПЛЕСК"}
  };
  let chosen="vanguard", hero, player, enemies=[], shots=[], particles=[], wave=1, kills=0, xp=0, xpNeed=30;
  let running=false, paused=false, last=0, spawnTimer=0, attackTimer=0, specialReady=true, joystickVector={x:0,y:0}, soundOn=false, audio=null;
  let world={w:720,h:1000}, dpr=1, toastTimer=0;

  document.querySelectorAll(".hero-card").forEach(card=>card.addEventListener("click",()=>{
    document.querySelectorAll(".hero-card").forEach(c=>c.classList.remove("selected"));
    card.classList.add("selected"); chosen=card.dataset.hero;
  }));
  $("startBtn").addEventListener("click",startGame);
  $("againBtn").addEventListener("click",startGame);
  $("menuBtn").addEventListener("click",()=>showScreen("menu"));
  $("endMenuBtn").addEventListener("click",()=>showScreen("menu"));
  $("resumeBtn").addEventListener("click",()=>{paused=false;$("pauseOverlay").classList.add("hidden");last=performance.now();});
  $("soundBtn").addEventListener("click",()=>{soundOn=!soundOn;$("soundBtn").textContent=soundOn?"♫":"♪";if(soundOn){try{audio=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}});
  $("attackBtn").addEventListener("pointerdown",e=>{e.preventDefault();attack();});
  $("specialBtn").addEventListener("pointerdown",e=>{e.preventDefault();useSpecial();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&running&&!paused)pauseGame();});
  function showScreen(which){running=false;Object.values(screens).forEach(s=>s.classList.add("hidden"));screens[which].classList.remove("hidden");}
  function resize(){
    const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
    dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  window.addEventListener("resize",resize);
  function startGame(){
    hero=heroes[chosen];player={x:world.w/2,y:world.h/2,r:22,hp:hero.hp,maxHp:hero.hp,invuln:0,level:1};
    enemies=[];shots=[];particles=[];wave=1;kills=0;xp=0;xpNeed=30;spawnTimer=.4;attackTimer=0;specialReady=true;joystickVector={x:0,y:0};paused=false;
    $("pauseOverlay").classList.add("hidden");$("heroName").textContent=hero.name;$("specialBtn").disabled=false;
    showScreen("game");resize();updateHud();toast("ВОЛНА 1 — ПРИГОТОВЬСЯ");last=performance.now();running=true;requestAnimationFrame(loop);
  }
  function pauseGame(){paused=true;$("pauseOverlay").classList.remove("hidden");}
  function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),1500);}
  function updateHud(){
    $("wave").textContent=wave;$("level").textContent=player.level;
    $("hpText").textContent=Math.max(0,Math.ceil(player.hp))+" / "+player.maxHp;
    $("hpBar").style.width=(100*player.hp/player.maxHp)+"%";
    $("xpText").textContent=xp+" / "+xpNeed;$("xpBar").style.width=(100*xp/xpNeed)+"%";
  }
  function sound(freq=440,duration=.07){
    if(!soundOn||!audio)return;try{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=freq;g.gain.value=.035;o.connect(g);g.connect(audio.destination);o.start();g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.stop(audio.currentTime+duration);}catch(e){}
  }
  function nearestEnemy(){let best=null,dist=Infinity;for(const e of enemies){const d=Math.hypot(e.x-player.x,e.y-player.y);if(d<dist){dist=d;best=e;}}return best;}
  function attack(){
    if(!running||paused||attackTimer>0)return;
    const target=nearestEnemy();if(!target){toast("ВРАГОВ ПОКА НЕТ");return;}
    const a=Math.atan2(target.y-player.y,target.x-player.x);
    const speed=hero.rate<300?520:430;
    shots.push({x:player.x,y:player.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:hero.name==="МИСТИК"?8:6,damage:hero.damage,color:hero.projectile,life:1.3});
    attackTimer=hero.rate/1000;sound(520,.05);
  }
  function useSpecial(){
    if(!running||paused||!specialReady)return;
    specialReady=false;$("specialBtn").disabled=true;
    if(chosen==="vanguard"){player.hp=Math.min(player.maxHp,player.hp+35);player.invuln=1.4;burst(player.x,player.y,"#ffe09a",22);toast("ЩИТ АКТИВИРОВАН");}
    else if(chosen==="ranger"){for(let i=0;i<9;i++){const a=i*Math.PI*2/9;shots.push({x:player.x,y:player.y,vx:Math.cos(a)*480,vy:Math.sin(a)*480,r:6,damage:hero.damage*1.4,color:"#a5ffe3",life:1.1});}toast("РАДИАЛЬНЫЙ ЗАЛП");}
    else{for(const e of enemies){e.hp-=hero.damage*2;burst(e.x,e.y,"#d7b5ff",5);}toast("МАГИЧЕСКИЙ ВСПЛЕСК");}
    sound(760,.18);setTimeout(()=>{specialReady=true;if(running)$("specialBtn").disabled=false;},6500);updateHud();
  }
  function spawnEnemy(){
    const side=Math.floor(Math.random()*4),pad=35;let x,y;
    if(side===0){x=Math.random()*world.w;y=-pad;}else if(side===1){x=world.w+pad;y=Math.random()*world.h;}else if(side===2){x=Math.random()*world.w;y=world.h+pad;}else{x=-pad;y=Math.random()*world.h;}
    const brute=Math.random()<Math.min(.12+wave*.025,.35);
    const hp=(brute?65:32)+wave*5;
    enemies.push({x,y,r:brute?21:15,hp,maxHp:hp,speed:(brute?45:66)+Math.min(wave*2,30),damage:brute?17:10,brute,hit:0});
  }
  function burst(x,y,color,count=8){for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,s=35+Math.random()*145;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.25+Math.random()*.35,color});}}
  function levelUp(){player.level++;xp-=xpNeed;xpNeed=Math.floor(xpNeed*1.45);player.maxHp+=12;player.hp=Math.min(player.maxHp,player.hp+30);hero.damage+=4;toast("УРОВЕНЬ "+player.level+" · СИЛА РАСТЁТ");sound(880,.2);}
  function loop(now){
    if(!running)return;requestAnimationFrame(loop);if(paused)return;
    const dt=Math.min((now-last)/1000,.035);last=now;update(dt);draw();
  }
  function update(dt){
    attackTimer=Math.max(0,attackTimer-dt);player.invuln=Math.max(0,player.invuln-dt);
    const len=Math.hypot(joystickVector.x,joystickVector.y)||1;
    player.x=Math.max(player.r,Math.min(world.w-player.r,player.x+joystickVector.x/len*hero.speed*dt*(Math.hypot(joystickVector.x,joystickVector.y)>0?1:0)));
    player.y=Math.max(player.r,Math.min(world.h-player.r,player.y+joystickVector.y/len*hero.speed*dt*(Math.hypot(joystickVector.x,joystickVector.y)>0?1:0)));
    spawnTimer-=dt;if(spawnTimer<=0&&enemies.length<Math.min(5+wave*2,18)){spawnEnemy();spawnTimer=Math.max(.45,1.35-wave*.06);}
    for(const e of enemies){
      const a=Math.atan2(player.y-e.y,player.x-e.x),d=Math.hypot(player.x-e.x,player.y-e.y);
      if(d>player.r+e.r-2){e.x+=Math.cos(a)*e.speed*dt;e.y+=Math.sin(a)*e.speed*dt;}
      else if(player.invuln<=0){player.hp-=e.damage*dt;if(player.hp<=0){player.hp=0;endGame(false);}}
      e.hit=Math.max(0,e.hit-dt);
    }
    for(const s of shots){s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;for(const e of enemies){if(e.hp>0&&Math.hypot(s.x-e.x,s.y-e.y)<s.r+e.r){e.hp-=s.damage;s.life=0;e.hit=.1;burst(s.x,s.y,s.color,4);break;}}}
    shots=shots.filter(s=>s.life>0&&s.x>-30&&s.x<world.w+30&&s.y>-30&&s.y<world.h+30);
    enemies=enemies.filter(e=>{if(e.hp<=0){kills++;xp+=e.brute?15:8;burst(e.x,e.y,e.brute?"#ffad70":"#8ce9d8",10);if(xp>=xpNeed)levelUp();if(kills%10===0){wave++;toast("ВОЛНА "+wave+" — ВРАГИ СИЛЬНЕЕ");}return false;}return true;});
    for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;p.vx*=.96;p.vy*=.96;}particles=particles.filter(p=>p.life>0);
    updateHud();
  }
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    ctx.clearRect(0,0,w,h);const scale=Math.min(w/world.w,h/world.h),ox=(w-world.w*scale)/2,oy=(h-world.h*scale)/2;
    ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
    ctx.fillStyle="#111d2b";ctx.fillRect(0,0,world.w,world.h);
    ctx.strokeStyle="#1c3044";ctx.lineWidth=1;for(let x=0;x<=world.w;x+=60){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,world.h);ctx.stroke();}for(let y=0;y<=world.h;y+=60){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(world.w,y);ctx.stroke();}
    ctx.strokeStyle="#29445a";ctx.lineWidth=5;ctx.strokeRect(8,8,world.w-16,world.h-16);
    // Decorative energy nodes
    for(let i=0;i<8;i++){const x=45+(i%2)*630,y=100+i*112;ctx.fillStyle="#3ce0e922";ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);ctx.fill();}
    for(const s of shots){ctx.shadowBlur=13;ctx.shadowColor=s.color;ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;}
    for(const e of enemies){
      ctx.save();ctx.translate(e.x,e.y);ctx.fillStyle=e.brute?"#a84f55":"#3d9c8c";ctx.shadowColor=e.brute?"#ff6b70":"#53f0c7";ctx.shadowBlur=13;
      ctx.beginPath();ctx.arc(0,0,e.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
      ctx.fillStyle="#14212d";ctx.beginPath();ctx.arc(-5,-2,2.5,0,Math.PI*2);ctx.arc(5,-2,2.5,0,Math.PI*2);ctx.fill();
      if(e.brute){ctx.fillStyle="#f4b58d";ctx.beginPath();ctx.moveTo(-12,-13);ctx.lineTo(-19,-25);ctx.lineTo(-5,-17);ctx.fill();ctx.beginPath();ctx.moveTo(12,-13);ctx.lineTo(19,-25);ctx.lineTo(5,-17);ctx.fill();}
      ctx.fillStyle="#26354a";ctx.fillRect(-17,-e.r-10,34,4);ctx.fillStyle="#ff7281";ctx.fillRect(-17,-e.r-10,34*Math.max(0,e.hp/e.maxHp),4);ctx.restore();
    }
    // Hero
    ctx.save();ctx.translate(player.x,player.y);ctx.shadowBlur=player.invuln>0?24:14;ctx.shadowColor=hero.color;ctx.fillStyle=player.invuln>0?"#ffffff":hero.color;
    ctx.beginPath();ctx.arc(0,0,player.r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle="#152337";ctx.beginPath();ctx.arc(-7,-4,3,0,Math.PI*2);ctx.arc(7,-4,3,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#ffffffaa";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,player.r+5,-Math.PI*.8,Math.PI*.8);ctx.stroke();ctx.restore();
    for(const p of particles){ctx.globalAlpha=Math.max(0,p.life*2);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
    ctx.restore();
  }
  function endGame(win){running=false;showScreen("end");$("endTitle").textContent=win?"ПОБЕДА!":"МИССИЯ ОКОНЧЕНА";$("endTitle").style.color=win?"#4de7f5":"#ff7887";$("finalWave").textContent=wave;$("finalKills").textContent=kills;}
  // Virtual joystick: works with touch and mouse pointer events.
  const joy=$("joystick"),stick=$("stick");let joyPointer=null;
  function moveJoy(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const max=31,d=Math.hypot(dx,dy)||1;if(d>max){dx=dx/d*max;dy=dy/d*max;}stick.style.transform=`translate(${dx}px,${dy}px)`;joystickVector={x:dx/max,y:dy/max};}
  joy.addEventListener("pointerdown",e=>{e.preventDefault();joyPointer=e.pointerId;joy.setPointerCapture(joyPointer);moveJoy(e);});
  joy.addEventListener("pointermove",e=>{if(e.pointerId===joyPointer)moveJoy(e);});
  function releaseJoy(e){if(e.pointerId===joyPointer){joyPointer=null;joystickVector={x:0,y:0};stick.style.transform="translate(0,0)";}}
  joy.addEventListener("pointerup",releaseJoy);joy.addEventListener("pointercancel",releaseJoy);
  // Prevent accidental page zoom while using game controls.
  document.addEventListener("contextmenu",e=>e.preventDefault());
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(()=>{}));
  }
})();
