(function(){
const module=undefined;
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).FloetuskGeometry=factory();
})(globalThis,function(){
  'use strict';
  const EPS=1e-7,TAU=Math.PI*2,finite=Number.isFinite;
  const point=(x,y)=>({x,y}),clamp=(n,a,z)=>Math.max(a,Math.min(n,z));
  const distance=(a,z)=>Math.hypot(z.x-a.x,z.y-a.y),direction=(a,z)=>Math.atan2(z.y-a.y,z.x-a.x);
  const offset=(p,a,r)=>point(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r);
  const boundsDefault={cx:480,cy:312,r:312};
  function segmentDistance(p,a,z) {
    const dx=z.x-a.x,dy=z.y-a.y;
    const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return distance(p,point(a.x+dx*t,a.y+dy*t));
  }
  function contains(shape,p,pad=p.r||0) {
    if(shape.safe)return false;
    pad+=shape.edgePadding||0;
    if(shape.holes?.some(h=>distance(h,p)+pad<=h.r+EPS))return false;
    const d=distance(shape,p);
    if(shape.type==='capsule')return segmentDistance(p,shape,point(shape.x2,shape.y2))<=shape.r+pad;
    if(shape.type==='circle')return d<=shape.r+pad;
    if(shape.type==='ring')return d<=shape.r+pad&&d+pad>(shape.innerR??shape.inner??0)+EPS;
    if(shape.type!=='sector'||d>shape.r+pad)return false;
    const delta=direction(shape,p)-shape.angle;
    return d<=pad||Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=shape.arc/2+Math.asin(clamp(pad/d,0,1));
  }
  function safeContains(shape,p){
    if(!shape.safe)return false;
    const d=distance(shape,p),r=p.r||0;
    return d+r<=shape.r+EPS&&(shape.type!=='ring'||d-r>shape.innerR+EPS);
  }
  function fitPoint(p,r,rocks=[],bounds=boundsDefault) {
    const center=point(bounds.cx,bounds.cy),limit=Math.max(1,bounds.r-r);
    let result=point(p.x,p.y);
    for(let i=0;i<12;i++){
      for(const rock of rocks){
        const gap=distance(result,rock),stop=rock.r+r+.2;
        if(gap<stop)result=offset(rock,gap<EPS?direction(rock,center)+.19:direction(rock,result),stop);
      }
      if(distance(result,center)>limit)result=offset(center,direction(center,result),limit);
    }
    return result;
  }
  // Visibility graph around inflated obstacles, shared by walking and test fixtures.
  function pathTo(from,to,r,rocks,bounds) {
    const center=point(bounds.cx,bounds.cy);
    const valid=p=>distance(p,center)<=bounds.r-r+.01&&rocks.every(o=>distance(o,p)>=o.r+r-EPS);
    const clear=(a,z)=>rocks.every(o=>segmentDistance(o,a,z)>=o.r+r-EPS);
    if(!valid(from)||!valid(to))return null;
    if(clear(from,to))return {points:[from,to],length:distance(from,to)};
    const nodes=[from,to], costs=[0], prev=[], visited=new Set();
    for(const o of rocks)for(let i=0;i<16;i++){
      const p=offset(o,i*TAU/16,(o.r+r+1)/Math.cos(Math.PI/16));
      if(valid(p))nodes.push(p);
    }
    while(costs.length<nodes.length)costs.push(Infinity);
    while(visited.size<nodes.length){
      let a=-1;
      for(let i=0;i<nodes.length;i++)if(!visited.has(i)&&(a<0||costs[i]<costs[a]))a=i;
      if(a<=-1||!finite(costs[a])||a===1)break;
      visited.add(a);
      for(let z=1;z<nodes.length;z++)if(!visited.has(z)&&clear(nodes[a],nodes[z])){
        const cost=costs[a]+distance(nodes[a],nodes[z]);
        if(cost<costs[z]){costs[z]=cost;prev[z]=a;}
      }
    }
    if(!finite(costs[1]))return null;
    const points=[];
    for(let i=1;i!==undefined;i=prev[i])points.unshift(nodes[i]);
    return {points,length:costs[1]};
  }

  return {point,clamp,distance,direction,offset,contains,safeContains,fitPoint,pathTo,segmentDistance};
});
;
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).FloetuskMotion=factory();
})(globalThis,function(){
  'use strict';
  const TAU=Math.PI*2;
  const landmarks=Object.freeze({
    tuskL:[[-16,-84,13]],tuskR:[[16,-84,13]],backplate:[[0,0,30],[0,31,29]],
    flippers:[[-52,-8,19],[52,-8,19]],body:[[0,55,30]],head:[[0,-56,25]]
  });
  function pose(b){
    const k=b.config.scale,m=b.motion;
    const angle=b.angle+Math.PI/2+m.fall*.22;
    const push=Math.sin(m.stride*TAU)*m.effort,reach=m.reach*(1-m.fall);
    return {angle,x:b.x,y:b.y,sx:k*(1+.043*push+.12*m.fall-.2*m.depth+.105*m.glide),
      sy:k*(1-.038*push-.17*m.fall-.25*m.depth+.09*reach-.135*m.glide),
      alpha:1-.38*m.depth,depth:m.depth,reach,push};
  }
  function point(o,x,y,r){
    const flare=Math.abs(x)>39?o.push*Math.sign(x)*4:0;
    const u=(x+flare)*o.sx,v=(y+(y<0?-7*o.reach:0))*o.sy;
    const c=Math.cos(o.angle),s=Math.sin(o.angle);
    return {x:o.x+c*u-s*v,y:o.y+s*u+c*v,r:r*Math.min(o.sx,o.sy)};
  }
  function step(b,dt){
    const m=b.motion;
    const distance=Math.hypot(b.x-m.x,b.y-m.y);
    m.x=b.x;m.y=b.y;
    const walking=b.state==='approach'||b.move==='frozenFlood';
    if(walking)m.stride+=distance/(62*b.config.scale);
    const ease=Math.min(1,dt*12);
    m.effort+=((walking?Math.min(1,distance/(dt*84*b.config.scale)):0)-m.effort)*ease;
    m.fall+=(Number(b.state==='fallen'||b.dead)-m.fall)*ease;
    m.depth+=(Number(b.submerged)-m.depth)*Math.min(1,dt*15);
    m.reach+=(Number(b.state==='windup'&&!b.submerged)-m.reach)*ease;
    const sliding=b.move==='flipperRiposte'&&b.state==='windup'&&distance>45*b.config.scale*dt;
    m.glide+=(Number(sliding)-m.glide)*ease;
  }
  return {landmarks,attach(b){b.motion={x:b.x,y:b.y,stride:0,effort:0,depth:0,fall:0,reach:0,glide:0};},step,pose,point,
    part:(b,id)=>landmarks[id].map(args=>point(pose(b),...args)),mouth:b=>point(pose(b),0,-59,12)};
});
;
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./floetusk_geometry.js'),require('./floetusk_motion.js'));
  else (root.BIOHunter??={}).Floetusk=factory(root.BIOHunter.FloetuskGeometry,root.BIOHunter.FloetuskMotion);
})(globalThis,function(G,Motion){
  'use strict';
  const VERSION='1.6.0',STEP=1/120,EPS=1e-7,TAU=Math.PI*2,ICE='ice',WATER='water';
  const RIPOSTE='flipperRiposte',UNDERTOW='undertowSweep',SNOW='snowBarricade',FLOOD='frozenFlood';
  const FLOOD_SITES=15,FLOOD_MIN_SITES=11,FLOOD_WET_MULTIPLIER=2;
  const FLOOD_CHASE=.82,FLOOD_RECOVERY_CHASE=.48;
  const FLOOD_MELEE_LIMIT=2,FLOOD_IMPACT_GAP=.10;
  const RIPOSTE_TELL=.10,RIPOSTE_GLIDE=.225,RIPOSTE_LAND=RIPOSTE_TELL+RIPOSTE_GLIDE;
  const {clamp,point,distance,direction,offset,fitPoint,pathTo,segmentDistance,contains,safeContains}=G;
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),finite=Number.isFinite;
  const copy=v=>JSON.parse(JSON.stringify(v)),pos=p=>point(p.x,p.y);
  const angleDiff=(a,z)=>Math.atan2(Math.sin(z-a),Math.cos(z-a));
  const circle=(p,r)=>({type:'circle',...pos(p),r});
  const capsule=(a,z,r)=>({...circle(a,r),type:'capsule',x2:z.x,y2:z.y});
  const sector=(p,a,span,r)=>({...circle(p,r),type:'sector',angle:a,arc:span*Math.PI/180});
  const ring=(p,innerR,r)=>({...circle(p,r),type:'ring',innerR,inner:innerR});
  const playerR=p=>finite(p.r)&&p.r>0?p.r:14;
  const part=(th,element,hp=null)=>Object.freeze({th,element,hp});
  const move=(th,element,phase,tele,active,recovery,damage,range,extra={})=>
    Object.freeze({th,element,phase,tele,active,recovery,damage,range,...extra});
  const PARTS=Object.freeze({
    tuskL:part('งาซ้าย',ICE,520),tuskR:part('งาขวา',ICE,520),backplate:part('เกราะหลัง',ICE,680),
    flippers:part('ครีบ',WATER,600),body:part('ลำตัว',WATER),head:part('หัว',WATER)
  });
  const MOVES=Object.freeze({
    tuskSlam:move('ทุบงา',ICE,1,.80,.20,.90,26,134,{parryable:true}),
    flipperSlap:move('ตบครีบ',WATER,1,.65,.15,.75,18,114),
    bellySlide:move('ไถลท้อง',ICE,1,.95,.60,1.20,28,308,{cooldown:7}),
    waterJet:move('พ่นน้ำ',WATER,1,.85,.30,1,14,254,{cooldown:4}),
    holeDive:move('ดำน้ำ',WATER,1,.70,1.40,.80,22,358,{solo:true,cooldown:12}),
    icicleRain:move('ฝนหยาดน้ำแข็ง',ICE,2,1,.80,1.20,12,292,{cooldown:10}),
    tidalCrash:move('คลื่นซัด',WATER,2,1.10,.40,1.30,30,490,{solo:true,cooldown:20}),
    frostTusk:move('งาเยือกคู่',ICE,3,.80,.20,1.20,22,156,{secondTele:.60,secondActive:.20,secondDamage:26,cooldown:8}),
    glacierBreach:move('ทะลุธารน้ำแข็ง',ICE,3,2.40,.60,1.60,18,550,{mixed:true,solo:true,cooldown:37}),
    freezeTide:move('กระแสเยือกแข็ง',ICE,1,1.50,.30,1.20,24,350,{mixed:true,solo:true,cooldown:24}),
    [RIPOSTE]:move('ไถลหลบฟาดงา',ICE,2,.80,.20,1.20,22,202,{solo:true,cooldown:8.5}),
    [UNDERTOW]:move('กวาดคลื่นตัดทาง',WATER,2,.70,.25,1.20,20,166,{solo:true,cooldown:10}),
    [SNOW]:move('ก่อกำแพงหิมะ',ICE,2,.90,.20,1.20,0,285,{solo:true,cooldown:12}),
    [FLOOD]:move('น้ำหลากเยือกแข็ง',WATER,3,2.40,.25,1.80,18,620,
      {mixed:true,solo:true,secondTele:.95,secondActive:.30,secondDamage:30,cooldown:42})
  });
  const ARENA=Object.freeze({id:'arena_hd_glacier',th:'ทะเลสาบน้ำแข็ง',bounds:Object.freeze({cx:480,cy:312,r:312})});
  const TUNING=Object.freeze({hp:3600,bodyRadius:53,floeHp:80,floeLife:20,floeRadius:27,maxFloes:4,
    snowLife:10,snowBoost:1.55,snowRadius:22,snowSpan:130,snowCells:6,maxSnowWalls:2,
    holeRadius:47,holeSlow:.70,tiltAt:50,divisor:.00036,decay:3,advantage:1.5,fuseAt:60,fuseBonus:15,
    walk:[104,116,128],turn:[1.4,1.57,1.72],chain:[2,3,3],link:[.45,.38,.30],rest:[.9,.7,.5]});

  function create(options={}){
    const config={hp:TUNING.hp,scale:1,intensity:1,huntAI:true,pressureAI:true,riposteAI:true,deathReason:'retreat',...options.config};
    config.hp=finite(config.hp)&&config.hp>0?config.hp:TUNING.hp;
    config.scale=finite(config.scale)?clamp(config.scale,.55,1.55):1;
    config.intensity=finite(config.intensity)?clamp(config.intensity,0,4):1;
    const k=config.scale,r=TUNING.bodyRadius*k,hooks=options.hooks||{},bounds={...ARENA.bounds,...options.bounds};
    for(const key of Object.keys(ARENA.bounds))if(!finite(bounds[key]))bounds[key]=ARENA.bounds[key];
    bounds.r=Math.max(125,bounds.r);
    const center=point(bounds.cx,bounds.cy);
    let seed=(options.seed??5531)>>>0||1,world=options.world||{},player=null,events=[],floes=[],waterholes=[],snowWalls=[];
    const rocks=()=>[...(world.rocks||[]),...(world.obstacles||[])].filter(o=>
      valid(o)&&finite(o.r)&&o.r>0&&o.solid!==false&&!(o.kind==='snowwall'&&o.bossPassable));
    const solids=()=>[...rocks(),...floes];
    const playerSolids=()=>[...solids(),...snowWalls.flatMap(wall=>wall.nodes)];
    const b={id:options.id||'floetusk',kind:'floetusk',arenaId:ARENA.id,element:WATER,elements:[ICE,WATER],config,bounds,r,
      ...fitPoint(point(finite(options.x)?options.x:center.x,finite(options.y)?options.y:center.y),r,rocks(),bounds),
      angle:finite(options.angle)?options.angle:-Math.PI/2,time:0,tick:0,elapsed:0,phase:1,state:'approach',
      hp:config.hp,maxHp:config.hp,dead:false,suspended:false,move:null,submerged:false,splitSide:null,snowBoost:1,
      balance:finite(config.initialBalance)?clamp(config.initialBalance,-99.99,99.99):0,
      parts:Object.fromEntries(Object.entries(PARTS).map(([id,s])=>[id,s.hp]))};
    Motion.attach(b);
    let plan=null,combo=null,route=null,routeAt=0,nextAt=.55,behavior='idle',lastMove=null,walkSpeed=0;
    let carry=0,serial=0,attackId=0,castId=0,floeId=0,comboId=0,wallId=0,boxes=[];
    let fallenUntil=0,dazedUntil=0,waterLock=0,thawWeak=0,firstBreak=false,published=0;
    const cooldowns={},hitsSeen=new Set(),parries=new Map(),riposteSeen=new Set();
    let threats=[],undertowUntil=0;
    const activePlayer=()=>player&&player.alive!==false;
    const emit=(type,data={})=>events.push({time:b.time,bossId:b.id,eventId:b.id+':event:'+(++serial),...pos(b),...copy(data),type});
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/4294967296;
    }
    function setBehavior(mode,goal=null){
      if(behavior===mode)return;
      behavior=mode;emit('behavior',{behavior:mode,goal:goal&&pos(goal)});
    }
    function initHoles(){
      const radius=Math.min(TUNING.holeRadius*k,bounds.r*.21),obstacles=rocks();
      waterholes=[];
      for(const [i,angle] of [-2.26,.94].entries()){
        const spot=offset(center,angle,bounds.r*.43);
        const at=fitPoint(spot,r+2,obstacles,bounds);
        if(obstacles.some(o=>distance(at,o)<r+o.r)||waterholes.some(o=>distance(at,o)<radius*2+12))continue;
        waterholes.push({...circle(at,radius),id:b.id+':hole:'+(i+1),kind:'waterhole',freeze:0,reportedClosed:false});
      }
    }
    initHoles();
    function balanceTo(value,reason,force=false){
      b.balance=clamp(value,-100,100);
      if(force||Math.abs(b.balance-published)>=5-EPS||b.balance===0&&published!==0){
        published=b.balance;emit('balance',{value:b.balance,reason});
      }
    }
    const holeClosed=h=>b.time<waterLock-EPS||h.freeze>=1-EPS;
    const openHoles=()=>waterholes.filter(h=>!holeClosed(h));
    const holeView=({reportedClosed,...h})=>({...h,closed:holeClosed(h),fraction:b.time<waterLock-EPS?1:h.freeze,
      element:WATER,slowMultiplier:holeClosed(h)?1:TUNING.holeSlow,damage:0});
    const floeView=f=>({...f,maxHp:TUNING.floeHp,life:TUNING.floeLife,state:f.hp<=TUNING.floeHp*.52?'cracked':'intact',solid:true});
    const wallView=({nodes,expires,...shape})=>({...shape,life:TUNING.snowLife,remaining:Math.max(0,expires-b.time)});
    const boostAt=()=>b.submerged?1:snowWalls.some(w=>w.nodes.some(s=>contains(s,b,0)))?TUNING.snowBoost:1;
    const snowBetween=(a,z)=>snowWalls.some(w=>w.nodes.some(s=>segmentDistance(s,a,z)<s.r));
    function refreshSnowBoost(){
      const multiplier=boostAt();
      if(multiplier===b.snowBoost)return;
      b.snowBoost=multiplier;emit('snowBoost',{active:multiplier>1,multiplier});
    }
    function removeWall(wall,reason){
      snowWalls=snowWalls.filter(w=>w!==wall);
      emit('snowWallEnd',{...wallView(wall),reason});
    }
    function clearWalls(reason){
      for(const wall of [...snowWalls])removeWall(wall,reason);
      refreshSnowBoost();
    }
    function wallNodes(shape){
      return Array.from({length:TUNING.snowCells},(_,i)=>{
        const t=i/(TUNING.snowCells-1);
        return circle(point(shape.x+(shape.x2-shape.x)*t,shape.y+(shape.y2-shape.y)*t),shape.r);
      });
    }
    function wallFits(nodes,p){
      const terrain=[...playerSolids(),...waterholes];
      return nodes.every(s=>distance(s,center)<=bounds.r-s.r-4&&
        (!p||distance(s,p)>=s.r+playerR(p)+2)&&terrain.every(o=>distance(s,o)>s.r+o.r+4));
    }
    function wallFor(p){
      const lead=aimAt(p,.28),heading=direction(b,lead),gap=clamp(distance(b,lead)*.39,68*k,108*k);
      for(const shift of [0,.31,-.31,.62,-.62]){
        const mid=offset(b,heading+shift,gap);
        const normal=direction(b,mid)+Math.PI/2,half=TUNING.snowSpan*k*.5;
        const shape=capsule(offset(mid,normal,-half),offset(mid,normal,half),TUNING.snowRadius*k);
        const nodes=wallNodes(shape);
        if(wallFits(nodes,p))return {shape,nodes};
      }
      return null;
    }
    function raiseWall(q){
      const {shape,nodes}=q.snow;
      if(!wallFits(nodes,activePlayer()?player:null)){
        q.wallBlocked=true;emit('snowWallDeferred',{move:q.id,castId:q.castId,reason:'occupied'});return;
      }
      if(snowWalls.length>=TUNING.maxSnowWalls)removeWall(snowWalls[0],'capacity');
      const id=b.id+':snowwall:'+(++wallId);
      const wall={...shape,id,kind:'snowwall',expires:b.time+TUNING.snowLife,
        nodes:nodes.map((s,i)=>({...s,id:id+':'+i,wallId:id,kind:'snowwall',solid:true,bossPassable:true,blocksProjectiles:false}))};
      snowWalls.push(wall);
      emit('snowWallSpawn',{...wallView(wall),move:q.id,castId:q.castId});
    }
    function setSubmerged(value,q){
      if(b.submerged===value)return;
      b.submerged=value;emit('submerge',{move:q?.id??b.move,castId:q?.castId??null,submerged:value});
    }
    function abort(reason){
      const q=plan;
      if(q?.id==='freezeTide'&&!q.fuseHandled)emit('fuseBroken',{castId:q.castId,reason,delta:0,bonusApplied:false,value:b.balance});
      if(q?.followUp){
        emit('moveCancel',{move:q.followUp.id,castId:q.followUp.castId,parentCastId:q.castId,reason});
      }
      if(q)emit('moveCancel',{move:q.id,castId:q.castId,reason});
      if(combo)emit('comboEnd',{id:combo.id,reason});
      setSubmerged(false,q);
      plan=null;combo=null;route=null;b.move=null;boxes=[];walkSpeed=0;undertowUntil=0;parries.clear();
    }
    function daze(duration,reason){
      abort(reason);b.state='dazed';b.elapsed=0;dazedUntil=Math.max(dazedUntil,b.time+duration);setBehavior('dazed');
    }
    function removeFloe(f,reason){
      if(!floes.includes(f))return false;
      floes=floes.filter(o=>o!==f);route=null;emit('floeBreak',{...floeView(f),reason});
      if(plan?.cover?.floe===f&&b.state!=='recovery'){
        const move=plan.id,castId=plan.castId;
        daze(.80,'coverLost');emit('coverLost',{move,castId,objectId:f.objectId,reason});
      }
      return true;
    }
    function createFloes(q){
      const radius=TUNING.floeRadius*k,count=b.parts.tuskL===0||b.parts.tuskR===0?1:2;
      let placed=0;
      for(const delta of [.50,-.50,1.05,-1.05,1.50,-1.50]){
        const at=offset(q.origin,q.aim+delta,119*k);
        if(q.protection){
          const {safe,refugeR,route}=q.protection,points=route.points;
          if(distance(at,safe)<radius+refugeR+8||
            points.slice(1).some((point,i)=>segmentDistance(at,points[i],point)<radius+refugeR+3))continue;
        }
        if(distance(at,center)>bounds.r-radius-8||activePlayer()&&distance(at,player)<radius+playerR(player)+8||
          playerSolids().some(o=>distance(at,o)<radius+o.r+8)||waterholes.some(o=>distance(at,o)<radius+o.r+6))continue;
        if(floes.length>=TUNING.maxFloes)removeFloe(floes[0],'capacity');
        const objectId=b.id+':floe:'+(++floeId);
        const f={...circle(at,radius),id:objectId,objectId,kind:'floe',hp:TUNING.floeHp,remaining:TUNING.floeLife};
        floes.push(f);route=null;emit('floeSpawn',floeView(f));
        if(++placed>=count)break;
      }
    }
    function terrain(){
      for(const wall of [...snowWalls])if(b.time>=wall.expires-EPS)removeWall(wall,'melted');
      for(const f of [...floes]){
        f.remaining=Math.max(0,f.remaining-STEP*(b.balance>TUNING.tiltAt?2:1));
        if(f.remaining<=EPS)removeFloe(f,'melted');
      }
      for(const h of waterholes){
        h.freeze=clamp(h.freeze+STEP*(b.balance<-TUNING.tiltAt?1/1.10:-1/.80),0,1);
        const closed=holeClosed(h);
        if(h.reportedClosed!==closed){h.reportedClosed=closed;emit('waterhole',{...holeView(h),reason:'temperature'});}
      }
    }
    function die(){
      if(b.dead)return;
      b.dead=true;abort('death');
      for(const f of [...floes])removeFloe(f,'death');
      clearWalls('death');
      b.state='calm';b.elapsed=0;emit('death',{reason:config.deathReason==='final'?'final':'retreat'});
    }
    function phaseCheck(){
      const fraction=b.hp/b.maxHp,phase=fraction<=.33?3:fraction<=.66?2:1;
      if(phase<=b.phase)return;
      const from=b.phase;b.phase=phase;
      if(phase===3){
        cooldowns.glacierBreach=Math.max(cooldowns.glacierBreach??0,b.time+3.5);
        cooldowns[FLOOD]=Math.max(cooldowns[FLOOD]??0,b.time+4.4);
      }
      emit('phase',{from,to:phase,phase,hp:b.hp});
    }
    function split(){
      const ice=b.balance<0;b.splitSide=ice?ICE:WATER;
      abort('elementSplit');b.state='fallen';b.elapsed=0;fallenUntil=b.time+3;setBehavior('fallen');
      if(ice){
        waterLock=b.time+8;
        for(const h of waterholes){
          h.reportedClosed=true;emit('waterhole',{...holeView(h),reason:'split'});
        }
      }else thawWeak=b.time+6;
      emit('elementSplit',{side:b.splitSide,duration:3,waterLockDuration:ice?8:0,weakDuration:ice?0:6});
      balanceTo(0,'split',true);
    }
    function breakFuse(reason){
      const q=plan;
      if(q?.id!=='freezeTide'||b.state!=='windup'||q.fuseHandled)return false;
      q.fuseHandled=true;const delta=q.fuseSign*TUNING.fuseBonus;
      balanceTo(b.balance+delta,'fuseBroken',true);
      emit('fuseBroken',{castId:q.castId,reason,bonusApplied:true,delta,value:b.balance});
      if(Math.abs(b.balance)>=100-EPS)split();else daze(1,'fuseBroken');
      return true;
    }
    function record(h){
      hitsSeen.add(h.id);
      if(hitsSeen.size>2048)hitsSeen.delete(hitsSeen.values().next().value);
    }
    function takeHit(h={}){
      if(b.dead||b.suspended||typeof h.id!=='string'||!h.id||hitsSeen.has(h.id)||!finite(h.damage)||h.damage<0)return false;
      if(h.objectId){
        const f=floes.find(o=>o.objectId===h.objectId);
        if(!f||h.damage<=0)return false;
        record(h);f.hp=Math.max(0,f.hp-h.damage);emit('floeDamage',floeView(f));
        if(f.hp<=EPS)removeFloe(f,'playerHit');
        return true;
      }
      if(h.kind==='parry'){
        if(plan?.id!=='freezeTide'||b.state!=='windup'||h.castId&&h.castId!==plan.castId||
          !valid(h.source)||distance(h.source,b)>130*k)return false;
        record(h);return breakFuse('parry');
      }
      if(h.damage<=0)return false;
      record(h);
      const key=Object.hasOwn(PARTS,h.part)?h.part:'body',element=PARTS[key].element;
      const weak=element===ICE&&b.time<thawWeak-EPS,multiplier=(firstBreak?1.15:1)*(weak?1.30:1);
      const dealt=Math.min(b.hp,h.damage*multiplier);b.hp-=dealt;
      let broken=false;
      if(b.parts[key]>0){
        b.parts[key]=Math.max(0,b.parts[key]-h.damage);
        if(!b.parts[key]){broken=true;firstBreak=true;emit('partBreak',{part:key,name:PARTS[key].th,element});}
      }
      emit('damageTaken',{id:h.id,part:key,element,damage:dealt,multiplier,elementAdvantage:h.elementAdvantage===true,submerged:b.submerged});
      if(b.hp<=0){die();return true;}
      phaseCheck();
      if(b.state!=='fallen'){
        const heavy=h.kind==='heavy'||h.damage>=b.maxHp*.015||h.stagger>=35||broken;
        const delta=h.damage/(b.maxHp*TUNING.divisor)*(h.elementAdvantage===true?TUNING.advantage:1);
        balanceTo(b.balance+(element===ICE?delta:-delta),'confirmedHit');
        if(Math.abs(b.balance)>=100-EPS)split();
        else if(heavy){
          if(plan?.riposte&&b.state==='windup'&&plan.age<RIPOSTE_LAND-EPS)daze(.75,'riposteInterrupted');
          else breakFuse(h.kind==='heavy'?'heavy':'stagger');
        }
      }
      return true;
    }

    function clear(a,z,radius,obstacles=solids()){
      return distance(z,center)<=bounds.r-radius+.01&&obstacles.every(o=>segmentDistance(o,a,z)>=o.r+radius-EPS);
    }
    function limit(a,z,radius,obstacles=solids()){
      if(clear(a,z,radius,obstacles))return z;
      let lo=0,hi=1;
      for(let i=0;i<17;i++){
        const x=(lo+hi)/2,p=point(a.x+(z.x-a.x)*x,a.y+(z.y-a.y)*x);
        if(clear(a,p,radius,obstacles))lo=x;else hi=x;
      }
      return point(a.x+(z.x-a.x)*lo,a.y+(z.y-a.y)*lo);
    }
    function travel(from,to,radius,projectile=false){
      const obstacles=solids().filter(o=>!projectile||o.blocksProjectiles!==false);
      const clipped=limit(from,to,radius,obstacles),hook=projectile?hooks.resolveProjectile:hooks.resolveMovement;
      const custom=hook?.({from:pos(from),to:pos(clipped),radius});
      const accepted=valid(custom)&&distance(from,custom)<=distance(from,clipped)+.01&&clear(from,custom,radius,obstacles);
      const at=accepted?pos(custom):clipped;
      return {at,blocked:distance(at,to)>.20||!!(accepted&&custom.hit)};
    }
    function walkTo(z,speed){
      const from=pos(b),d=distance(from,z);
      if(d<.001)return {blocked:false};
      const route=travel(from,offset(from,direction(from,z),Math.min(d,speed*boostAt()*STEP)),b.r);
      b.x=route.at.x;b.y=route.at.y;return route;
    }
    function swimAlong(route,progress){
      let left=route.length*clamp(progress,0,1);
      for(let i=1;i<route.points.length;i++){
        const from=route.points[i-1],to=route.points[i],length=distance(from,to);
        if(left>=length&&i<route.points.length-1){left-=length;continue;}
        const next=offset(from,direction(from,to),Math.min(left,length));
        if(distance(b,next)<.001)return true;
        const step=travel(b,next,b.r);
        b.x=step.at.x;b.y=step.at.y;
        if(distance(from,to)>EPS)b.angle+=clamp(angleDiff(b.angle,direction(from,to)),-STEP*3.6,STEP*3.6);
        return !step.blocked;
      }
      return true;
    }
    function coverFor(p,id,source,aim){
      const objects=playerSolids(),rP=playerR(p);
      if(distance(b,p)>b.r+rP+.05)objects.push(circle(b,b.r));
      const choices=[];
      for(const floe of floes){
        const attackAim=id==='tidalCrash'?aim:direction(source,floe);
        const safeRadius=40*k,shape=capsule(source,offset(source,attackAim,bounds.r*2),70*k);
        if(id==='tidalCrash'&&!contains(shape,floe,-10*k))continue;
        for(const gap of [66,78,92])for(const delta of [0,.28,-.28]){
          const at=offset(floe,attackAim+delta,gap*k);
          if(distance(at,center)>bounds.r-rP-1||id==='tidalCrash'&&!contains(shape,at,0))continue;
          const route=pathTo(pos(p),at,rP,objects,bounds);
          if(!route)continue;
          const tell=Math.max(MOVES[id].tele,Math.ceil((route.length/(180*TUNING.holeSlow*.70)+.43)/STEP)*STEP);
          const timeLeft=floe.remaining/(b.balance>TUNING.tiltAt?2:1);
          if(tell>4.75||timeLeft<tell+MOVES[id].active+STEP)continue;
          choices.push({floe,route,at,tell,safe:circle(at,safeRadius)});
        }
      }
      return choices.sort((a,z)=>a.route.length-z.route.length)[0]??null;
    }
    function divePair(p,force,maxEntry){
      const holes=openHoles();
      if(holes.length!==2)return null;
      const target=force?p:aimAt(p,.35);
      return holes.map((entry,i)=>({entry,exit:holes[1-i]})).filter(({entry,exit})=>
        distance(b,entry)<=maxEntry*k&&(force||distance(exit,target)+31*k<distance(b,target)))
        .sort((a,z)=>force?distance(b,a.entry)-distance(b,z.entry):distance(a.exit,target)-distance(z.exit,target))[0]??null;
    }
    function findDive(p,force){
      const pair=divePair(p,force,95),objects=solids();
      if(!pair)return null;
      const {entry,exit}=pair;
      const enter=pathTo(pos(b),pos(entry),b.r,objects,bounds);
      const swim=pathTo(pos(entry),pos(exit),b.r,objects,bounds);
      return enter&&swim&&enter.length<=112*k?{entry,exit,enter,swim}:null;
    }
    function readThreats(input){
      const visible=[];
      for(const entry of Array.isArray(input)?input.slice(0,16):[]){
        const s=entry?.shape,left=entry?.timeToImpact;
        if(entry?.hostile!==true||typeof entry.id!=='string'||!entry.id||!finite(left)||left<0||left>1.8||
          !valid(s)||s.safe||!finite(s.r)||s.r<=0||s.r>2000)continue;
        const base=circle(s,s.r);
        let shape;
        if(s.type==='circle')shape=base;
        if(s.type==='ring'&&finite(s.innerR)&&s.innerR>=0&&s.innerR<s.r)shape=ring(s,s.innerR,s.r);
        if(s.type==='sector'&&finite(s.angle)&&finite(s.arc)&&s.arc>0&&s.arc<=TAU)shape={...base,type:'sector',angle:s.angle,arc:s.arc};
        if(s.type==='capsule'&&finite(s.x2)&&finite(s.y2))shape=capsule(s,point(s.x2,s.y2),s.r);
        if(shape)visible.push({id:entry.id,impactAt:b.time+left,shape});
      }
      return visible;
    }
    function riposteFor(p,force){
      const pad=b.r*.86,active=threats.filter(e=>e.impactAt>=b.time-EPS);
      const threat=force?null:active.find(e=>{
        const left=e.impactAt-b.time;
        return left>=.345&&left<=1.10&&!riposteSeen.has(e.id)&&contains(e.shape,b,pad);
      });
      if(!force&&!threat)return null;
      const side=direction(b,p),solidsNow=solids(),reach=(b.parts.flippers===0?73:108)*k;
      for(const delta of [Math.PI/2,-Math.PI/2,2.22,-2.22,2.78,-2.78,Math.PI]){
        const target=offset(b,side+delta,reach);
        if(distance(p,target)<b.r+playerR(p)||distance(p,target)>MOVES[RIPOSTE].range*k||
          !clear(b,target,b.r,solidsNow)||active.some(e=>contains(e.shape,target,pad)))continue;
        return {target,threatId:threat?.id??null};
      }
      return null;
    }
    function findBreach(){
      const objects=solids();
      const sites=[center,...Array.from({length:8},(_,i)=>offset(center,i*TAU/8,83*k))];
      for(const p of sites){
        const swim=pathTo(pos(b),p,b.r,objects,bounds);
        if(swim)return {at:p,swim};
      }
      return null;
    }
    function aimAt(p,lead){
      return fitPoint(point(p.x+(finite(p.vx)?clamp(p.vx,-180,180)*lead:0),p.y+(finite(p.vy)?clamp(p.vy,-180,180)*lead:0)),
        playerR(p),playerSolids(),bounds);
    }
    function rainAt(p){
      const drops=[],radius=19*k,target=aimAt(p,.20);
      const add=at=>{
        const z=fitPoint(at,radius,[],bounds);
        if(drops.every(other=>distance(z,other)>radius*1.8))drops.push(circle(z,radius));
      };
      add(target);
      for(let i=0;i<22&&drops.length<8;i++){
        add(offset(target,i*2.39996+direction(b,p),(47+i*6.8)*k));
      }
      return drops;
    }
    function floodRefuge(p,first,iceR,ground,heading){
      const rP=playerR(p);
      if(distance(b,p)>b.r+rP+.05)ground.push(circle(b,b.r));
      const refugeR=rP+11,near=iceR+refugeR+5;
      for(const gap of [0,near,near+14,near+30,near+52,near+83,near+126,near+173,bounds.r]){
        for(let i=0;i<(gap?24:1);i++){
          const at=offset(p,heading+i*TAU/24,gap);
          if(distance(at,center)+refugeR>bounds.r-2||
            distance(b,at)<b.r+refugeR+4*k||
            distance(first,at)<iceR+refugeR+3||
            ground.some(o=>distance(o,at)<o.r+refugeR))continue;
          const route=pathTo(pos(p),at,rP,ground,bounds);
          if(!route)continue;
          const tell=Math.max(MOVES[FLOOD].tele,Math.ceil((route.length/(180*TUNING.holeSlow*.70)+.45)/STEP)*STEP);
          if(tell>4.70)continue;
          return {safe:at,refugeR,route,tell};
        }
      }
      return null;
    }
    function floodFor(p){
      const iceR=Math.min(49*k,bounds.r*.20),waterR=iceR*.65,ground=playerSolids();
      const first=fitPoint(p,iceR+3,[],bounds),heading=direction(center,p);
      const refuge=floodRefuge(p,first,iceR,[...ground],heading);
      if(!refuge)return null;
      const spots=[first];
      const add=candidate=>{
        const at=fitPoint(candidate,iceR+3,[],bounds);
        if(distance(at,refuge.safe)<iceR+refuge.refugeR+3||
          spots.some(s=>distance(at,s)<iceR*1.72)||
          ground.some(o=>distance(o,at)<o.r+8*k))return;
        spots.push(at);
      };
      for(let i=0;i<10&&spots.length<FLOOD_SITES;i++)add(offset(center,heading+.26+i*TAU/10,bounds.r*.73));
      for(let i=0;i<7&&spots.length<FLOOD_SITES;i++)add(offset(center,heading+.54+i*TAU/7,bounds.r*.38));
      if(spots.length<FLOOD_SITES)add(center);
      for(let i=0;i<48&&spots.length<FLOOD_SITES;i++)add(offset(center,heading+i*2.39996,bounds.r*(.18+(i%8)*.073)));
      if(spots.length<FLOOD_MIN_SITES)return null;
      return {...refuge,spots,waterR,iceR,orbit:1,orbiting:false};
    }
    const floodWet=q=>q?.id===FLOOD&&q.ledger.get(player?.id||'player')?.steps.has(1)===true;
    function allowed(id,force=false){
      const m=MOVES[id];
      return !!m&&(force||b.phase>=m.phase&&b.time>=(cooldowns[id]??0)-EPS)&&
        !(b.time<waterLock-EPS&&(m.element===WATER||m.mixed))&&
        (force||id!=='freezeTide'||Math.abs(b.balance)>=TUNING.fuseAt)&&
        (force||id!==UNDERTOW||undertowUntil>b.time+EPS);
    }
    function announce(q,stage){
      b.state=stage.kind;b.elapsed=0;
      if(q.id==='freezeTide'&&stage.kind==='active'){
        q.fuseHandled=true;balanceTo(0,'fuseEnd',true);emit('fuseEnd',{castId:q.castId});
      }
      if(stage.kind==='active'&&q.id==='holeDive')setSubmerged(true,q);
      if(stage.kind==='recovery')setSubmerged(false,q);
      emit('move',{move:q.id,stage:stage.kind==='recovery'?'recover':stage.kind,castId:q.castId,duration:stage.duration,strike:stage.strike});
    }
    function startMove(id,p=player,force=false){
      if(!valid(p)||b.dead||b.suspended||b.state!=='approach'||!allowed(id,force))return false;
      const m=MOVES[id],origin=pos(b),aim=direction(b,id==='bellySlide'?aimAt(p,.25):p);
      const q={id,m,aim,origin,age:0,index:0,tele:m.tele,active:m.active,marks:new Set(),ledger:new Map(),
        fuseSign:Math.sign(b.balance)||1};
      if(id==='bellySlide'){
        const length=(b.parts.backplate===0?210:300)*k;
        q.slide={length,target:limit(origin,offset(origin,aim,length),b.r),done:false};
        if(distance(origin,q.slide.target)<9*k)return false;
      }
      if(id==='holeDive'){
        q.dive=findDive(p,force);
        if(!q.dive)return false;
        q.active+=b.parts.flippers===0?.25:0;
      }
      if(id===RIPOSTE){
        q.riposte=riposteFor(p,force);
        if(!q.riposte)return false;
        q.aim=direction(q.riposte.target,p);
      }
      if(id===SNOW){
        q.snow=wallFor(p);
        if(!q.snow)return false;
      }
      if(id===FLOOD){
        q.flood=floodFor(p);
        if(!q.flood){emit('moveDeferred',{move:id,reason:'noReachableRefuge'});return false;}
        q.tele=q.flood.tell;
        q.followUpCount=0;
      }
      if(id==='glacierBreach'){
        q.breach=findBreach();
        if(!q.breach)return false;
      }
      if(id==='tidalCrash'||id==='glacierBreach'){
        q.cover=coverFor(p,id,q.breach?.at??origin,aim);
        if(!q.cover){emit('moveDeferred',{move:id,reason:'noReachableFloe'});return false;}
        q.tele=q.cover.tell;
      }
      if(id==='icicleRain')q.drops=rainAt(p);
      if(id==='waterJet'){
        const angles=b.parts.flippers===0?[-.18,.18]:[-.349,0,.349];
        q.jets=angles.map((shift,i)=>({
          ...capsule(origin,travel(origin,offset(origin,aim+shift,240*k),9*k,true).at,9*k),strike:i+1
        }));
      }
      const layout=[['windup',q.tele,1],['active',q.active,1]];
      if(m.secondTele)layout.push(['windup',m.secondTele,2],['active',m.secondActive,2]);
      layout.push(['recovery',m.recovery,null]);
      let cursor=0;
      q.timeline=layout.map(([kind,duration,strike])=>{
        const start=cursor;cursor+=duration;
        return {kind,duration,strike,start,end:cursor};
      });
      q.castId=b.id+':cast:'+(++castId);
      plan=q;player=p;route=null;
      if(!q.flood)walkSpeed=0;
      b.move=id;
      if(force&&id!=='holeDive'&&id!=='glacierBreach'&&id!==RIPOSTE)b.angle=q.aim;
      if(m.cooldown)cooldowns[id]=b.time+m.cooldown;
      if(id===FLOOD||id==='glacierBreach'){
        const other=id===FLOOD?'glacierBreach':FLOOD;
        cooldowns[other]=Math.max(cooldowns[other]??0,b.time+11);
      }
      if(id===UNDERTOW)undertowUntil=0;
      setBehavior(q.riposte?'riposte':'attack',q.riposte?.target);announce(q,q.timeline[0]);
      if(q.dive)emit('diveRoute',{move:id,castId:q.castId,entryId:q.dive.entry.id,exitId:q.dive.exit.id,
        exit:pos(q.dive.exit),intercept:!force});
      if(q.riposte){
        const {threatId,target}=q.riposte;
        if(threatId){
          riposteSeen.add(threatId);
          if(riposteSeen.size>256)riposteSeen.delete(riposteSeen.values().next().value);
        }
        emit('riposte',{move:id,castId:q.castId,stage:'guard',threatId,from:origin,to:target});
      }
      if(id==='freezeTide')emit('fuseStart',{castId:q.castId,side:q.fuseSign<0?ICE:WATER,duration:q.tele,value:b.balance});
      return true;
    }

    function areas(q){
      const {id,m,origin,aim}=q;
      const holes=q.protection?[circle(q.protection.safe,q.protection.refugeR)]:undefined;
      switch(id){
        case 'tuskSlam':return [{...sector(origin,aim,90,120*k),parryable:true,holes}];
        case 'flipperSlap':return [{...sector(origin,aim,150,100*k),holes}];
        case 'bellySlide':return q.slide.done?[]:[capsule(b.state==='active'?b:origin,q.slide.target,30*k)];
        case 'waterJet':return q.jets;
        case RIPOSTE:return [{...sector(q.riposte.target,aim,115,176*k),parryable:true,slideFrom:origin}];
        case UNDERTOW:return [sector(origin,aim,157,152*k)];
        case SNOW:return q.wallBlocked?[]:[{...q.snow.shape,barrier:true}];
        case FLOOD:{
          const {spots,waterR,iceR,safe,refugeR}=q.flood,delay=q.active+m.secondTele;
          return [
            ...spots.map((p,i)=>({...circle(p,waterR),element:WATER,strike:1,site:i+1})),
            ...spots.map((p,i)=>({...circle(p,iceR),element:ICE,strike:2,site:i+1,delay,
              activeLength:m.secondActive,warningDuration:m.secondTele})),
            {...circle(safe,refugeR),safe:true,refuge:'floodGap',activeLength:delay+m.secondActive}
          ];
        }
        case 'holeDive':return [{...circle(q.dive.exit,80*k),delay:q.active-.20,activeLength:.20,emerge:true}];
        case 'icicleRain':return q.drops.map((s,i)=>({...s,strike:i+1,delay:Math.floor(i/3)*.35,activeLength:.10}));
        case 'frostTusk':return [
          {...sector(origin,aim-.11,104,132*k),activeLength:m.active,strike:1},
          {...sector(origin,aim+.11,112,146*k),delay:m.active+m.secondTele,activeLength:m.secondActive,strike:2,parryable:true}
        ];
        case 'freezeTide':{
          if(b.state!=='active')return [ring(origin,80*k,260*k)];
          const top=(100+160*clamp(b.elapsed/(q.active-STEP),0,1))*k;
          return [ring(origin,top-20*k,top)];
        }
        case 'tidalCrash':
        case 'glacierBreach':{
          const safe=q.cover.safe,holes=[safe],floeId=q.cover.floe.objectId;
          const refuge={...safe,safe:true,floeId,refuge:'floe',activeLength:q.active};
          if(id==='tidalCrash')return [{...capsule(origin,offset(origin,aim,bounds.r*2),70*k),holes},refuge];
          const at=q.breach.at;
          return [{...circle(at,bounds.r*.62),holes,activeLength:.24,strike:1},
            {...circle(center,bounds.r),holes,delay:.35,activeLength:.25,strike:2},refuge];
        }
        default:return [];
      }
    }
    function castTelegraphs(q,state){
      if(!q||state==='recovery')return [];
      return areas(q).flatMap(({delay=0,strike=1,activeLength=q.active,...s})=>{
        const left=q.tele+delay-q.age;
        if(left<=-activeLength+EPS)return [];
        const advert=s.warningDuration??(s.emerge?.80:q.tele+delay);
        return [{...s,move:q.id,castId:q.castId,element:s.element??q.m.element,mixed:!!q.m.mixed,locked:true,strike,safe:!!s.safe,
          parentCastId:q.parentCastId,parryable:!!s.parryable,active:state==='active'&&left<=EPS,
          progress:clamp(1-left/advert,0,1),timeToImpact:Math.max(0,left)}];
      });
    }
    function getTelegraphs(){
      const attack=plan?.followUp;
      return [...castTelegraphs(plan,b.state),...castTelegraphs(attack,attack?.stage)];
    }
    function hit(q,s,step,damage,options={}){
      const {cap=damage,parryable=false,...extra}=options,element=s.element??q.m.element;
      boxes.push({...s,move:q.id,castId:q.castId,parentCastId:q.parentCastId,element,damage:damage*config.intensity,parryable});
      if(!activePlayer()||player.invulnerable||!contains(s,player))return false;
      const id=player.id||'player',memo=q.ledger.get(id)??{steps:new Set(),last:-Infinity,total:0};
      if(memo.steps.has(step)||b.time-memo.last<.35-EPS||memo.total>=cap-EPS)return false;
      const amount=Math.min(damage,cap-memo.total),key=b.id+':attack:'+(++attackId);
      memo.steps.add(step);memo.last=b.time;memo.total+=amount;q.ledger.set(id,memo);
      if(parryable)parries.set(key,{targetId:id,move:q.id,castId:q.castId,parentCastId:q.parentCastId,at:b.time});
      emit('hit',{move:q.id,castId:q.castId,parentCastId:q.parentCastId,attackId:key,targetId:id,element,damage:amount*config.intensity,
        parryable,unblockable:false,shape:s,x:player.x,y:player.y,...extra});
      return true;
    }
    function once(q,key,fn){
      if(q.marks.has(key))return;
      q.marks.add(key);fn();
    }
    function impact(q,s,strike=1){
      emit('impact',{move:q.id,castId:q.castId,parentCastId:q.parentCastId,shape:s,strike,x:s.x,y:s.y,element:s.element??q.m.element});
    }
    function strike(q,stage){
      const {m,id}=q,ss=areas(q),s=ss[0],a=b.elapsed;
      switch(id){
        case 'tuskSlam':
          once(q,0,()=>{createFloes(q);impact(q,s);});hit(q,s,0,m.damage,{parryable:true});break;
        case 'flipperSlap':
          once(q,0,()=>impact(q,s));
          hit(q,s,0,m.damage,{knockback:{x:Math.cos(q.aim)*74*k,y:Math.sin(q.aim)*74*k,duration:.25}});break;
        case 'bellySlide':{
          if(q.slide.done)break;
          const from=pos(b),result=walkTo(q.slide.target,q.slide.length/(q.active-STEP));
          const tile=capsule(from,b,30*k);
          if(distance(from,b)>EPS)hit(q,tile,0,m.damage);
          if(result.blocked||distance(b,q.slide.target)<.24){
            q.slide.done=true;const f=floes.find(o=>distance(o,b)<=o.r+b.r+.72);
            if(f){
              removeFloe(f,'slide');emit('slideCrash',{move:id,castId:q.castId,objectId:f.objectId,duration:1});
              daze(1,'slideCrash');
            }else impact(q,circle(b,39*k));
          }
          break;
        }
        case 'waterJet':
          once(q,0,()=>ss.forEach(tile=>impact(q,tile,tile.strike)));
          for(const tile of ss)hit(q,tile,0,m.damage,{strike:tile.strike});
          break;
        case RIPOSTE:
          once(q,0,()=>impact(q,s));hit(q,s,0,m.damage,{parryable:true});break;
        case UNDERTOW:
          once(q,0,()=>impact(q,s));hit(q,s,0,m.damage,{status:'slow',statusT:1.05,slowMultiplier:.76});break;
        case SNOW:
          once(q,0,()=>raiseWall(q));break;
        case FLOOD:{
          const wave=stage.strike,tiles=ss.filter(s=>s.strike===wave),wet=wave===2&&floodWet(q);
          const multiplier=wet?FLOOD_WET_MULTIPLIER:1,damage=wave===1?m.damage:m.secondDamage*multiplier;
          const cap=m.damage+m.secondDamage*FLOOD_WET_MULTIPLIER;
          once(q,'wave:'+wave,()=>tiles.forEach(tile=>impact(q,tile,wave)));
          for(const tile of tiles){
            hit(q,tile,wave,damage,{cap,strike:wave,site:tile.site,floodWet:wave===1||wet,damageMultiplier:multiplier});
          }
          break;
        }
        case 'holeDive':{
          const release=q.active-.20;
          if(a<release-EPS){
            if(!swimAlong(q.dive.swim,a/release))daze(.8,'swimBlocked');
          }else{
            if(!swimAlong(q.dive.swim,1)){daze(.8,'exitBlocked');break;}
            once(q,0,()=>{setSubmerged(false,q);impact(q,s);});
            hit(q,s,0,m.damage);
          }
          break;
        }
        case 'icicleRain':
          for(const tile of ss){
            if(a<tile.delay-EPS||a>=tile.delay+tile.activeLength-EPS)continue;
            once(q,tile.strike,()=>impact(q,tile,tile.strike));
            hit(q,tile,tile.strike,m.damage,{cap:24,strike:tile.strike});
          }
          break;
        case 'tidalCrash':
          once(q,0,()=>impact(q,s));hit(q,s,0,m.damage);break;
        case 'frostTusk':{
          const second=stage.strike===2,tile=ss[stage.strike-1];
          once(q,stage.strike,()=>impact(q,tile,stage.strike));
          hit(q,tile,stage.strike,second?m.secondDamage:m.damage,{cap:32,parryable:second,strike:stage.strike});break;
        }
        case 'glacierBreach':
          once(q,'surface',()=>setSubmerged(false,q));
          for(const tile of ss){
            const delay=tile.delay??0;
            if(tile.safe||a<delay-EPS||a>=delay+tile.activeLength-EPS)continue;
            once(q,tile.strike,()=>impact(q,tile,tile.strike));
            hit(q,tile,tile.strike,m.damage,{cap:32,strike:tile.strike});
          }
          break;
        case 'freezeTide':
          once(q,0,()=>impact(q,ring(q.origin,80*k,260*k)));
          hit(q,s,0,m.damage,{status:'slow',statusT:1.50,slowMultiplier:.70});break;
      }
    }
    function endMove(q){
      plan=null;b.move=null;b.state='approach';b.elapsed=0;lastMove=q.id;emit('moveEnd',{move:q.id,castId:q.castId});
      if(q.flood)route=null;
      if(q.id==='holeDive')undertowUntil=b.time+1.55;
      const i=b.phase-1;
      if(combo&&++combo.index<combo.moves.length){nextAt=b.time+TUNING.link[i];return;}
      if(combo){emit('comboEnd',{id:combo.id,reason:'finished'});combo=null;}
      nextAt=b.time+TUNING.rest[i];
    }
    function followUpEvent(attack,stage,duration){
      emit('move',{move:attack.id,castId:attack.castId,parentCastId:attack.parentCastId,stage,strike:1,duration});
    }
    function tryFloodAttack(q){
      if(q.followUpCount>=FLOOD_MELEE_LIMIT||b.state==='recovery')return;
      const water=q.timeline[1],ice=q.timeline[3],origin=pos(b),aim=direction(b,player);
      if(distance(origin,player)>120*k+playerR(player))return;
      const choices=q.lastFollowUp==='flipperSlap'?['tuskSlam','flipperSlap']:['flipperSlap','tuskSlam'];
      for(const id of choices){
        const m=MOVES[id],first=q.age+m.tele,last=first+m.active;
        if(!allowed(id)||last>ice.start-FLOOD_IMPACT_GAP+EPS||
          first<water.end+FLOOD_IMPACT_GAP-EPS&&last>water.start-FLOOD_IMPACT_GAP+EPS)continue;
        const attack={id,m,origin,aim,protection:q.flood,parentCastId:q.castId,
          age:0,tele:m.tele,active:m.active,stage:'windup'};
        if(!contains(areas(attack)[0],player,playerR(player)))continue;
        attack.castId=b.id+':cast:'+(++castId);
        attack.marks=new Set();attack.ledger=new Map();
        q.followUp=attack;q.followUpCount++;q.lastFollowUp=id;
        b.angle+=angleDiff(b.angle,aim);
        route=null;walkSpeed=0;
        setBehavior('floodAttack');followUpEvent(attack,'windup',m.tele);
        return;
      }
    }
    function tickFlood(q){
      const attack=q.followUp;
      if(attack){
        attack.age+=STEP;
        const ready=attack.tele+attack.active;
        if(attack.age>=ready+attack.m.recovery-EPS){
          emit('moveEnd',{move:attack.id,castId:attack.castId,parentCastId:q.castId});
          q.followUp=null;
        }else if(attack.age>=ready-EPS){
          if(attack.stage!=='recovery'){
            attack.stage='recovery';followUpEvent(attack,'recover',attack.m.recovery);
          }
        }else if(attack.age>=attack.tele-EPS){
          if(attack.stage!=='active'){
            attack.stage='active';followUpEvent(attack,'active',attack.active);
          }
          strike(attack,{strike:1});
        }
      }
      if(!q.followUp||q.followUp.stage==='recovery'){
        walk(q.flood);
        if(!q.followUp)tryFloodAttack(q);
      }
    }
    function glide(q){
      if(q.age<RIPOSTE_TELL-EPS||q.riposte.landed)return;
      once(q,'glide',()=>emit('riposte',{move:q.id,castId:q.castId,stage:'glide',from:q.origin,to:q.riposte.target}));
      const u=clamp((q.age-RIPOSTE_TELL)/RIPOSTE_GLIDE,0,1),eased=u*u*(3-2*u);
      const at=point(q.origin.x+(q.riposte.target.x-q.origin.x)*eased,q.origin.y+(q.riposte.target.y-q.origin.y)*eased);
      const step=travel(b,at,b.r);
      b.x=step.at.x;b.y=step.at.y;
      if(step.blocked){daze(.75,'riposteBlocked');return;}
      if(u>=1-EPS)q.riposte.landed=true;
    }
    function tickPlan(){
      const q=plan;q.age+=STEP;
      let stage=q.timeline[q.index];
      if(q.age>=stage.end-EPS){
        stage=q.timeline[++q.index];
        if(!stage){endMove(q);return;}
        announce(q,stage);
      }
      b.elapsed=Math.max(0,q.age-stage.start);
      if(q.flood&&activePlayer())tickFlood(q);
      else if(stage.kind==='windup'){
        if(q.riposte)glide(q);
        if(plan!==q)return;
        if(q.dive){
          if(!swimAlong(q.dive.enter,b.elapsed/(q.tele-STEP)))daze(.80,'entryBlocked');
        }else if(q.breach){
          if(b.elapsed>=.33){
            setSubmerged(true,q);
            if(!swimAlong(q.breach.swim,(b.elapsed-.33)/(q.tele-.38)))daze(.80,'breachBlocked');
          }
        }else b.angle+=clamp(angleDiff(b.angle,q.aim),-STEP*3.2,STEP*3.2);
      }
      if(stage.kind==='active')strike(q,stage);
    }
    function startCombo(ids,p=player,force=false){
      if(!Array.isArray(ids)||combo||b.state!=='approach')return false;
      const moves=ids.filter(id=>MOVES[id]&&!MOVES[id].solo&&allowed(id,force)).slice(0,TUNING.chain[b.phase-1]);
      if(!moves.length||!startMove(moves[0],p,force))return false;
      combo={id:b.id+':combo:'+(++comboId),moves,index:0,force};emit('comboStart',{id:combo.id,moves});
      return true;
    }
    function decide(){
      if(b.time<nextAt-EPS)return;
      const d=distance(b,player);
      const near=id=>d<=MOVES[id].range*k&&(id!=='waterJet'||
        clear(b,player,9*k,solids().filter(o=>o.blocksProjectiles!==false)));
      if(combo){
        const id=combo.moves[combo.index];
        if((near(id)||combo.force)&&startMove(id,player,combo.force))return;
        emit('comboEnd',{id:combo.id,reason:'rangeOrLock'});combo=null;nextAt=b.time+.35;return;
      }
      if(config.riposteAI&&threats.length&&near(RIPOSTE)&&allowed(RIPOSTE)&&startMove(RIPOSTE))return;
      if(near(UNDERTOW)&&allowed(UNDERTOW)&&startMove(UNDERTOW))return;
      const throughSnow=snowBetween(b,player);
      for(const id of ['freezeTide','glacierBreach',FLOOD,'tidalCrash','holeDive',SNOW]){
        if(!allowed(id)||!near(id))continue;
        if(id==='holeDive'&&(throughSnow||d<145*k||!divePair(player,false,80)))continue;
        if((id==='glacierBreach'||id==='tidalCrash')&&!floes.length)continue;
        if(id===SNOW&&(d<172*k||snowWalls.length>=TUNING.maxSnowWalls))continue;
        if(startMove(id))return;
        cooldowns[id]=b.time+1.1;
      }
      if(Math.abs(angleDiff(b.angle,direction(b,player)))>1.1)return;
      if(throughSnow&&d>=145*k&&near('bellySlide')&&allowed('bellySlide')&&clear(b,player,b.r)&&startMove('bellySlide'))return;
      const close=d<145*k;
      const choices=Object.keys(MOVES).filter(id=>!MOVES[id].solo&&allowed(id)&&near(id)&&
        (close?id!=='bellySlide':id!=='waterJet'||d>164*k));
      if(!choices.length)return;
      const novel=choices.filter(id=>id!==lastMove),pool=novel.length?novel:choices;
      const first=pool[Math.floor(random()*pool.length)];
      if(!config.pressureAI){startMove(first);return;}
      const rest=choices.filter(id=>id!==first),chain=[first];
      while(rest.length&&chain.length<TUNING.chain[b.phase-1])chain.push(rest.splice(Math.floor(random()*rest.length),1)[0]);
      if(chain.length>1)startCombo(chain);else startMove(first);
    }
    function walk(flood=null){
      const lead=aimAt(player,.18),d=distance(b,player),stage=b.phase-1;
      const objects=solids();
      if(flood)objects.push(circle(flood.safe,flood.refugeR+4*k));
      const hole=!flood&&allowed('holeDive')&&d>=165*k&&!snowBetween(b,lead)?divePair(player,false,125)?.entry:null;
      const stalkAt=flood?Math.max(87*k,b.r+playerR(player)+13*k):(undertowUntil>b.time?104:89)*k;
      const radial=direction(lead,b);
      if(flood)flood.orbiting=distance(lead,b)<stalkAt+(flood.orbiting?44:20)*k;
      const arc=flood?.orbiting ? .52*flood.orbit : 0;
      const chaseGoal=(delta=arc)=>fitPoint(offset(lead,radial+delta,stalkAt),b.r,objects,bounds);
      const target=hole?pos(hole):chaseGoal();
      if(!flood&&distance(b,target)<3*k){
        b.angle+=clamp(angleDiff(b.angle,direction(b,player)),-TUNING.turn[stage]*STEP,TUNING.turn[stage]*STEP);
        walkSpeed=0;setBehavior('stalk',target);return;
      }
      if(!route||b.time>=routeAt||distance(target,route.requested)>24*k){
        const origin=pos(b);
        let goal=target,towardHole=!!hole,path=pathTo(origin,goal,b.r,objects,bounds);
        if(!path&&hole){goal=chaseGoal();towardHole=false;path=pathTo(origin,goal,b.r,objects,bounds);}
        if(flood&&(!path||path.length<3*k)){
          for(const sign of [-flood.orbit,flood.orbit]){
            goal=chaseGoal(sign*.93);
            path=pathTo(origin,goal,b.r,objects,bounds);
            if(path&&path.length>=3*k){flood.orbit=sign;break;}
          }
        }
        route=path?{...path,target:goal,requested:target,towardHole}:null;routeAt=b.time+.32;
      }
      if(!route){walkSpeed=0;setBehavior('blocked');return;}
      if(route.points.length>2&&distance(b,route.points[1])<2.8*k&&clear(b,route.points[2],b.r,objects))route.points.splice(1,1);
      const to=route.points[1],turn=angleDiff(b.angle,direction(b,flood?player:to));
      b.angle+=clamp(turn,-TUNING.turn[stage]*STEP,TUNING.turn[stage]*STEP);
      const pace=flood?(b.state==='recovery'?FLOOD_RECOVERY_CHASE:FLOOD_CHASE):clamp((1.22-Math.abs(turn))/.78,0,1);
      const desired=TUNING.walk[stage]*k*pace;
      walkSpeed+=clamp(desired-walkSpeed,-132*k*STEP,104*k*STEP);
      setBehavior(flood?'floodPursuit':route.towardHole?'seekHole':desired<.1?'turn':'pursue',route.target);
      const cadence=.89+.11*Math.cos(b.motion.stride*TAU);
      if(walkSpeed>EPS&&walkTo(to,walkSpeed*cadence).blocked){route=null;walkSpeed=0;}
    }
    function tick(manual){
      b.time=++b.tick*STEP;boxes=[];
      for(const [id,e] of parries)if(b.time-e.at>2)parries.delete(id);
      if(b.balance!==0&&b.state!=='fallen'){
        balanceTo(Math.sign(b.balance)*Math.max(0,Math.abs(b.balance)-TUNING.decay*STEP),'decay');
      }
      terrain();
      if(plan)tickPlan();
      else if(b.state==='fallen'||b.state==='dazed'){
        b.elapsed+=STEP;
        if(b.time>=(b.state==='fallen'?fallenUntil:dazedUntil)-EPS){
          emit('rise',{from:b.state});b.state='approach';b.elapsed=0;nextAt=b.time+.12;
        }
      }else if(!manual&&activePlayer()){
        if(config.huntAI)walk();
        decide();
      }
      refreshSnowBoost();
      Motion.step(b,STEP);
    }
    function cancelMove(reason='hostCancel'){
      if(b.dead)return false;
      const recovery=b.state==='recovery'&&plan?plan.m.recovery-b.elapsed:0;
      abort(reason);b.suspended=['sceneExit','targetDefeated'].includes(reason);
      if(b.suspended){
        for(const f of [...floes])removeFloe(f,reason);
        clearWalls(reason);
      }
      b.state=b.time<fallenUntil-EPS?'fallen':'dazed';b.elapsed=0;
      dazedUntil=Math.max(dazedUntil,b.time+Math.max(.8,recovery));
      emit('cancel',{reason,suspended:b.suspended});return true;
    }
    function update(dt,input={}){
      if(input.world)world=input.world;
      if(valid(input.player))player=input.player;
      if(player?.alive===false&&!b.dead&&!b.suspended)cancelMove('targetDefeated');
      if(finite(dt)&&dt>0&&!b.suspended&&!b.dead){
        threats=readThreats(input.threats);
        carry+=clamp(dt,.004,.25);
        while(carry>=STEP-EPS&&!b.suspended&&!b.dead){carry-=STEP;tick(!!input.manual);}
      }
      const out=events;events=[];return out;
    }
    function getHurtboxes(){
      if(b.dead)return [];
      return Object.entries(PARTS).flatMap(([id,p])=>Motion.part(b,id).map((s,i)=>({...s,type:'circle',part:id,element:p.element,
        id:b.id+':part:'+id+':'+i,broken:b.parts[id]===0,weak:p.element===ICE&&b.time<thawWeak-EPS,submerged:b.submerged})));
    }
    function snapshot(){
      return copy({version:VERSION,id:b.id,kind:b.kind,arenaId:b.arenaId,...pos(b),angle:b.angle,r:b.r,elements:b.elements,
        hp:b.hp,maxHp:b.maxHp,time:b.time,tick:b.tick,phase:b.phase,elapsed:b.elapsed,dead:b.dead,suspended:b.suspended,
        state:b.state,move:b.move,submerged:b.submerged,balance:b.balance,parts:b.parts,cooldowns,combo,
        castId:plan?.castId??null,timeline:plan?.timeline??null,moveAge:plan?.age??0,
        floodWet:b.state!=='recovery'&&floodWet(plan),
        floodAttack:plan?.followUp?{move:plan.followUp.id,castId:plan.followUp.castId,
          parentCastId:plan.castId,stage:plan.followUp.stage,age:plan.followUp.age}:null,
        splitState:{side:b.splitSide,fallenRemaining:Math.max(0,fallenUntil-b.time),
          waterLockRemaining:Math.max(0,waterLock-b.time),iceWeakRemaining:Math.max(0,thawWeak-b.time)},
        behavior:{mode:behavior,goal:route?.target??plan?.riposte?.target??null,walkSpeed,snowBoost:b.snowBoost,
          riposte:plan?.riposte??null,undertowRemaining:Math.max(0,undertowUntil-b.time)},
        floes:floes.map(floeView),waterholes:waterholes.map(holeView),snowWalls:snowWalls.map(wallView),
        safeGoal:plan?.cover?.at??plan?.flood?.safe??null,
        safePath:plan?.cover?.route??plan?.flood?.route??null,seed});
    }
    if(b.balance!==0)balanceTo(b.balance,'initial',true);
    return Object.assign(b,{update,takeHit,getHurtboxes,getMouth:()=>Motion.mouth(b),
      getHitboxes:()=>copy(boxes),getTelegraphs:()=>copy(getTelegraphs()),
      getObstacles:mode=>copy([...rocks(),...floes.map(floeView),...(mode==='boss'?[]:snowWalls.flatMap(w=>w.nodes))]),
      getSnowWalls:()=>copy(snowWalls.map(wallView)),
      getHazards:()=>b.dead||b.suspended?[]:waterholes.map(holeView),
      getProjectiles:()=>[],snapshot,cancelMove,startMove,startCombo,
      resume(){if(b.dead)return false;b.suspended=false;emit('resume');return true;},
      setEnvironment(next){
        if(b.dead)return false;
        const held=b.suspended;cancelMove('environmentChange');b.suspended=held;
        for(const f of [...floes])removeFloe(f,'environmentChange');
        clearWalls('environmentChange');
        world=next||{};Object.assign(b,fitPoint(b,b.r,rocks(),bounds));initHoles();return true;
      },
      interact(h={}){
        if(h.action==='hitFloe')return takeHit(h);
        const e=parries.get(h.attackId);
        if(h.action!=='parry'||b.dead||b.suspended||!e||e.targetId!==h.playerId)return false;
        parries.delete(h.attackId);emit('parry',{attackId:h.attackId,...e});return true;
      }});
  }
  return {VERSION,STEP,MOVES,PARTS,TUNING,ARENA,create,geometry:G,fitPoint,pathTo,contains,safeContains};
});
;
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./floetusk_motion.js'));
  else (root.BIOHunter??={}).FloetuskVFX=factory(root.BIOHunter.FloetuskMotion);
})(globalThis,function(Motion){
  'use strict';
  const TAU=Math.PI*2,ICE='162,223,255',WATER='78,217,209',WHITE='241,253,255',SAFE='155,243,177',
    NAVY='8,27,49',AMBER='255,211,150';
  const css=(rgb,a=1)=>'rgba('+rgb+','+Math.min(1,Math.max(0,a))+')';
  const ready=im=>!!im&&(im.naturalWidth||im.width)>0&&im.complete!==false;
  function disc(c,x,y,r){c.moveTo(x+Math.max(0,r),y);c.arc(x,y,Math.max(0,r),0,TAU);}
  function trace(c,s){
    c.beginPath();
    if(s.type==='sector'){
      c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,s.angle-s.arc/2,s.angle+s.arc/2);c.closePath();
    }else if(s.type==='capsule'){
      const a=Math.atan2(s.y2-s.y,s.x2-s.x);
      c.arc(s.x,s.y,s.r,a+Math.PI/2,a+3*Math.PI/2);
      c.arc(s.x2,s.y2,s.r,a-Math.PI/2,a+Math.PI/2);c.closePath();
    }else{
      disc(c,s.x,s.y,s.r);
      if(s.type==='ring')disc(c,s.x,s.y,s.innerR);
    }
    for(const h of s.holes||[])disc(c,h.x,h.y,h.r);
  }
  function ring(c,p,r,color,alpha,width=1.7){
    if(r<=0)return;
    c.beginPath();disc(c,p.x,p.y,r);c.strokeStyle=css(color,alpha);c.lineWidth=width;c.stroke();
  }
  function glow(c,p,r,color,alpha){
    if(r<=0)return;
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,css(color,alpha));g.addColorStop(.42,css(color,alpha*.40));g.addColorStop(1,css(color,0));
    c.beginPath();disc(c,p.x,p.y,r);c.fillStyle=g;c.fill();
  }
  function label(c,p,text,color){
    c.textAlign='center';c.textBaseline='middle';c.font='700 14px system-ui';
    c.strokeStyle='#0c232e';c.lineWidth=5;c.strokeText(text,p.x,p.y);
    c.fillStyle=css(color);c.fillText(text,p.x,p.y);
  }
  function atlas(c,image,row,p,d,u,alpha){
    if(!ready(image))return;
    const w=(image.naturalWidth||image.width)/4,h=(image.naturalHeight||image.height)/4,col=Math.min(3,Math.floor(u*4));
    c.save();c.globalAlpha*=alpha;c.drawImage(image,w*col,h*row,w,h,p.x-d/2,p.y-d/2,d,d);c.restore();
  }
  function frost(c,p,r,alpha,count=11){
    c.beginPath();
    for(let i=0;i<count;i++){
      const a=i*2.39996,len=r*(.72+i%4*.088);
      c.moveTo(p.x,p.y);
      for(let j=1;j<=5;j++){
        const a1=a+Math.sin(i*3+j*9)*.18,d=len*j/5,x=p.x+Math.cos(a1)*d,y=p.y+Math.sin(a1)*d;
        c.lineTo(x,y);
        if(j===3){c.lineTo(x+Math.cos(a+.6)*len*.2,y+Math.sin(a+.6)*len*.2);c.moveTo(x,y);}
      }
    }
    c.strokeStyle=css(NAVY,alpha*.85);c.lineWidth=5.3;c.stroke();
    c.strokeStyle=css(ICE,alpha);c.lineWidth=2;c.stroke();
    c.strokeStyle=css(WHITE,alpha*.85);c.lineWidth=.65;c.stroke();
  }
  function flakes(c,p,r,u,color,alpha,n=32,mode='spray'){
    c.fillStyle=css(color,alpha);c.strokeStyle=css(color,alpha*.73);c.lineWidth=1;
    for(let i=0;i<n;i++){
      const a=i*2.39996+u*.18,d=r*(.25+(i*13%37)/43)*(u*.86+.38);
      const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d-Math.sin(u*Math.PI)*(i%6)*6,sz=1.2+i%4*1.15;
      c.beginPath();
      if(mode==='ice'){
        c.moveTo(x-sz,y+sz);c.lineTo(x+Math.cos(a)*sz,y-sz*3.8);
        c.lineTo(x+sz*2,y-sz);c.closePath();c.fill();c.stroke();
      }else{
        c.ellipse(x,y,sz*(1.2+u),sz*.65,a,0,TAU);c.fill();
      }
    }
  }
  function arenaClip(c,b){
    c.beginPath();disc(c,b.bounds.cx,b.bounds.cy,b.bounds.r);c.clip();
  }
  function clipOuter(c,s){
    if(!s.holes?.length)return;
    trace(c,{...s,holes:[]});c.clip('evenodd');
  }
  function clipDamage(c,s){
    clipOuter(c,s);trace(c,s);c.clip('evenodd');
  }
  function wake(c,from,to,u,alpha){
    const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
    c.save();c.translate(from.x,from.y);c.rotate(a);
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(0,sign*12);
      c.bezierCurveTo(d*.19,sign*(30+14*u),d*.68,sign*(25+12*u),d,0);
      c.strokeStyle=css(WATER,.48*alpha);c.lineWidth=9*(1-u)+1;c.stroke();
      c.strokeStyle=css(WHITE,.72*alpha);c.lineWidth=2.2;c.stroke();
    }
    c.restore();
  }
  function fanWave(c,s,u,alpha,ice){
    c.save();clipDamage(c,s);
    const near=s.r*(.20+.78*u),left=s.angle-s.arc*.5,right=s.angle+s.arc*.5;
    const color=ice?ICE:WATER;
    for(let i=0;i<3;i++){
      const radius=Math.max(1,near-i*12);
      const gradient=c.createRadialGradient(s.x,s.y,Math.max(0,radius-24),s.x,s.y,radius);
      gradient.addColorStop(0,css(color,0));gradient.addColorStop(.77,css(color,.30*alpha));
      gradient.addColorStop(1,css(WHITE,.82*alpha));
      c.beginPath();c.moveTo(s.x,s.y);c.arc(s.x,s.y,radius,left,right);c.closePath();
      c.fillStyle=gradient;c.fill();
      c.beginPath();c.arc(s.x,s.y,radius,left+.035,right-.035);
      c.strokeStyle=css(WHITE,alpha*(.87-i*.20));c.lineWidth=i===0?4.8:1.3;c.stroke();
    }
    for(let i=0;i<31;i++){
      const a=left+(i*13%31)/30*s.arc,d=near+(i%5-2)*9*u;
      const x=s.x+Math.cos(a)*d,y=s.y+Math.sin(a)*d;
      const size=2+i%5;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+size,y-size*1.6);c.lineTo(x+size*1.9,y);
      c.closePath();c.fillStyle=css(i%2?WHITE:color,alpha*.77);c.fill();
    }
    c.restore();
  }
  function hazards(c,b,image){
    c.save();
    for(const h of b.getHazards()){
      c.save();c.beginPath();disc(c,h.x,h.y,h.r);c.clip();
      c.fillStyle='#102537';c.fillRect(h.x-h.r,h.y-h.r,h.r*2,h.r*2);
      if(ready(image))c.drawImage(image,h.x-h.r,h.y-h.r,h.r*2,h.r*2);
      for(let i=0;i<3;i++){
        const u=(b.time*.55+i/3)%1;
        ring(c,h,h.r*(.15+u*.73),WATER,(1-u)*.46*(1-h.fraction),1.5);
      }
      glow(c,h,h.r,ICE,h.fraction*.63);
      if(h.fraction>.04)frost(c,h,h.r*.99,h.fraction,9);
      c.restore();
      ring(c,h,h.r,h.closed?WHITE:ICE,h.closed?.78:.82,2.1);
    }
    c.restore();
  }
  function snowWall(c,s){
    const angle=Math.atan2(s.y2-s.y,s.x2-s.x),length=Math.hypot(s.x2-s.x,s.y2-s.y),r=s.r;
    const left=1-Math.min(1,(s.remaining??s.life)/2);
    c.save();trace(c,s);
    c.fillStyle='#3e6980';c.fill();
    c.lineWidth=3.4;c.strokeStyle='#18394de8';c.stroke();c.clip();
    c.translate(s.x,s.y);c.rotate(angle);
    const ice=c.createLinearGradient(0,-r,0,r);
    ice.addColorStop(0,'#b4e5fa');ice.addColorStop(.26,'#f2fdff');ice.addColorStop(.57,'#c6e9f5');
    ice.addColorStop(.78,'#87b7d0');ice.addColorStop(1,'#416e90');
    c.fillStyle=ice;c.fillRect(-r,-r,length+2*r,r*2);
    for(let i=0;i<17;i++){
      const x=i*length/16,y=(Math.sin(i*1.25)*.30-.19)*r;
      c.beginPath();c.ellipse(x,y,r*(.39+i%4*.13),r*(.28+i%3*.15),i%3*.18,0,TAU);
      c.fillStyle=css(i%4===0?ICE:WHITE,.64-left*.25);c.fill();
    }
    c.lineCap='round';
    for(let i=0;i<6;i++){
      const x=(i+.25)*length/6;
      c.beginPath();c.moveTo(x-r*.4,r*.15);
      c.lineTo(x+r*.12,r*.44);c.lineTo(x+r*.3,r*.76);
      c.strokeStyle=css('65,118,154',.42+left*.20);c.lineWidth=2.3;c.stroke();
      c.strokeStyle=css(WHITE,.44);c.lineWidth=.75;c.stroke();
    }
    for(let i=0;i<44;i++){
      const x=(i*31%77)/76*length,y=((i*17%43)/42-.49)*r*1.8;
      c.beginPath();disc(c,x,y,1+i%4*.54);
      c.fillStyle=css(i%3?WHITE:'104,165,190',.42-left*.15);c.fill();
    }
    c.restore();
  }
  function obstacles(c,b,image){
    c.save();
    for(const wall of b.getSnowWalls())snowWall(c,wall);
    for(const o of b.getObstacles()){
      if(o.hidden||o.kind==='snowwall')continue;
      if(o.kind!=='floe'){
        c.beginPath();disc(c,o.x,o.y,o.r);c.fillStyle='#394f63';c.fill();
        ring(c,o,o.r,ICE,.62,1.7);continue;
      }
      const broken=o.state==='cracked';
      if(ready(image)){
        const w=(image.naturalWidth||image.width)/2,h=image.naturalHeight||image.height;
        c.drawImage(image,broken?w:0,0,w,h,o.x-o.r*1.15,o.y-o.r*1.15,o.r*2.3,o.r*2.3);
      }else{
        c.beginPath();
        for(let i=0;i<10;i++){
          const a=i*TAU/10,d=o.r*(.83+.12*(i%3));
          const x=o.x+Math.cos(a)*d,y=o.y+Math.sin(a)*d;
          if(i)c.lineTo(x,y);else c.moveTo(x,y);
        }
        c.closePath();c.fillStyle='#608ea7';c.fill();c.strokeStyle='#d3f4fb';c.lineWidth=2;c.stroke();
        if(broken)frost(c,o,o.r*.81,.85,4);
      }
      if(b.balance>50)ring(c,o,o.r,WATER,.36+.26*Math.sin(b.time*8),2.7);
      ring(c,o,o.r,NAVY,.82,1.8);
      c.fillStyle=css(NAVY,.9);c.fillRect(o.x-o.r*.64,o.y-o.r-7,o.r*1.28,4);
      c.fillStyle='#d8f5ff';c.fillRect(o.x-o.r*.64,o.y-o.r-7,o.r*1.28*o.hp/o.maxHp,4);
    }
    c.restore();
  }
  function floodWarning(c,s,b){
    if(s.safe){
      glow(c,s,s.r,SAFE,.30);ring(c,s,s.r,NAVY,.89,5);ring(c,s,s.r,SAFE,.98,2.8);
      label(c,s,'ช่องหลบ',SAFE);
      return;
    }
    const ice=s.strike===2,color=ice?ICE:WATER;
    if(ice&&!s.active&&s.progress===0){
      c.setLineDash([3,6]);ring(c,s,s.r,ICE,.48,1.7);c.setLineDash([]);
      return;
    }
    trace(c,s);
    c.fillStyle=css(color,.09+.18*s.progress);c.fill();
    ring(c,s,s.r,NAVY,.90,4.8);
    c.setLineDash(s.active?[]:ice?[9,4]:[4,4]);c.lineDashOffset=-b.time*(ice?20:12);
    ring(c,s,s.r,color,.98,ice?3:2.3);c.setLineDash([]);
    if(ice){
      frost(c,s,s.r*(.47+.51*s.progress),.38+.58*s.progress,7);
      ring(c,s,s.r*(.52+.44*s.progress),WHITE,.42+.42*s.progress,1.15);
    }else{
      for(let i=0;i<3;i++){
        const ripple=(b.time*.54+i/3)%1;
        ring(c,s,s.r*(.27+.65*ripple),WATER,.60*(1-ripple),1.4);
      }
      glow(c,s,s.r,WATER,.32*s.progress);
    }
  }
  function warnings(c,b){
    c.save();arenaClip(c,b);
    const shapes=b.getTelegraphs();
    for(const s of [...shapes.filter(o=>!o.safe),...shapes.filter(o=>o.safe)]){
      if(s.move==='frozenFlood'){
        floodWarning(c,s,b);
        continue;
      }
      if(s.barrier){
        if(s.active)continue;
        trace(c,s);c.fillStyle=css(ICE,.18+.24*s.progress);c.fill();c.lineWidth=4;c.strokeStyle=css(NAVY,.87);c.stroke();
        c.setLineDash([8,5]);c.lineWidth=2.1;c.strokeStyle=css(WHITE,.94);c.stroke();c.setLineDash([]);
        label(c,{x:(s.x+s.x2)*.5,y:(s.y+s.y2)*.5},'กำแพงหิมะ',WHITE);
        continue;
      }
      const color=s.safe?SAFE:s.parentCastId?'255,178,133':s.mixed?ICE:s.element==='water'?WATER:AMBER;
      const faint=s.emerge&&s.timeToImpact>.8;
      c.save();clipOuter(c,s);
      trace(c,s);
      c.fillStyle=css(color,s.safe?.18:faint?.035:s.active?.22:.085+.14*s.progress);c.fill('evenodd');
      c.strokeStyle=css(NAVY,faint?.57:.94);c.lineWidth=s.safe?5:4;c.stroke();
      c.setLineDash(s.active?[]:s.safe?[5,4]:s.parryable?[3,4]:[9,5]);c.lineDashOffset=-b.time*22;
      c.strokeStyle=css(color,faint?.45:.92);c.lineWidth=s.safe||s.parentCastId?3:2.25;c.stroke();c.setLineDash([]);
      if(s.safe)label(c,s,'ที่กำบัง',SAFE);
      else if(s.emerge){
        ring(c,s,s.r*(.36+.64*s.progress),WATER,.68*s.progress,2);
        if(!faint&&!s.active)label(c,s,'กำลังโผล่',WHITE);
      }else if(s.slideFrom&&!s.active&&s.progress<.58){
        wake(c,s.slideFrom,s,s.progress,.58);
        ring(c,s,18*b.config.scale,WHITE,.76,1.9);
      }else if(s.move==='undertowSweep'&&!s.active){
        fanWave(c,s,.20+.56*s.progress,.35,false);
      }else if(s.move==='icicleRain')ring(c,s,s.r*(.24+.76*s.progress),WHITE,.66,1.3);
      else if(s.move==='glacierBreach'&&s.strike===1&&b.state==='windup'){
        c.save();clipDamage(c,s);
        frost(c,s,s.r,.31+.59*s.progress,15);c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  function stream(c,s,t,alpha,width){
    const dx=s.x2-s.x,dy=s.y2-s.y,angle=Math.atan2(dy,dx);
    c.lineCap='round';
    for(let i=0;i<12;i++){
      const u=(t*2.5+i*.107)%1,perp=(i%5-2)*width*.19;
      const x=s.x+dx*u-Math.sin(angle)*perp,y=s.y+dy*u+Math.cos(angle)*perp;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*.085,y+dy*.085);
      c.strokeStyle=css(i%3?WATER:WHITE,alpha*Math.sin(u*Math.PI));c.lineWidth=1.5+i%4*.8;c.stroke();
    }
  }
  function tidalSheet(c,s,t){
    c.save();clipDamage(c,s);
    const dx=s.x2-s.x,dy=s.y2-s.y,a=Math.atan2(dy,dx),len=Math.hypot(dx,dy);
    c.translate(s.x,s.y);c.rotate(a);
    const g=c.createLinearGradient(0,-s.r,0,s.r);
    g.addColorStop(0,css(WATER,.04));g.addColorStop(.25,css(WATER,.48));
    g.addColorStop(.76,css(ICE,.48));g.addColorStop(1,css(WATER,.04));
    c.fillStyle=g;c.fillRect(-s.r,-s.r,len+s.r*2,s.r*2);
    for(let i=0;i<65;i++){
      const x=(i*39+t*720)%len,y=((i*101)%100/100-.5)*s.r*2;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+11,y+5,x+29+i%8*4,y-2);
      c.strokeStyle=css(WHITE,.42+i%3*.13);c.lineWidth=1.4+i%4*.65;c.stroke();
    }
    c.restore();
  }
  function underwater(c,b){
    const o=Motion.pose(b);
    if(o.depth<=.03)return;
    c.save();const radius=b.r*(.94+o.depth*.35);
    glow(c,b,radius*1.25,'3,22,48',.59*o.depth);
    for(let i=0;i<4;i++){
      const u=(b.time*1.62+i/4)%1;
      ring(c,b,radius*(.57+.73*u),WATER,(1-u)*o.depth*.64,1.5);
    }
    flakes(c,b,radius,(b.time*.7)%1,WHITE,.56*o.depth,12);
    c.restore();
  }
  function body(c,b){
    const tilt=Math.abs(b.balance)/100,mixed=b.move==='freezeTide'&&b.state==='windup';
    if(mixed){
      const a=b.elapsed/1.5,r=b.r*(.84+a*.57);
      for(let i=0;i<3;i++)ring(c,b,r+i*12,i%2===0?WATER:ICE,(.25+.53*a)/(i+1),2.7);
      flakes(c,b,r,(b.time*2)%1,ICE,.78,38,'ice');
    }
    if(tilt<.03&&b.state!=='fallen'&&b.state!=='dazed')return;
    const cold=b.balance<0||b.state==='fallen'&&b.splitSide==='ice';
    const color=cold?ICE:WATER,ids=cold?['tuskL','tuskR','backplate']:['head','flippers'];
    for(const id of ids)for(const p of Motion.part(b,id)){
      const f=Math.max(tilt,b.state==='fallen'?.67:0);
      glow(c,p,p.r*1.4,color,f*(.76+.18*Math.sin(b.time*13)));
      if(f>.43)flakes(c,p,p.r,(b.time*.87)%1,color,f*.88,9,cold?'ice':'spray');
    }
    if(b.state==='fallen'&&cold)frost(c,b,b.r*.92,.82,9);
    if(b.state==='dazed')ring(c,Motion.mouth(b),18*b.config.scale,AMBER,.67,2.2);
  }
  function floodBurst(c,p,strike,u,alpha,image){
    const ice=strike===2,progress=Math.min(1,u*1.45),wave=p.r*(.30+.68*progress),color=ice?ICE:WATER;
    c.save();trace(c,p);c.clip();
    glow(c,p,p.r,color,(ice?.80:.66)*alpha);
    ring(c,p,wave,color,.93*alpha,ice?8*alpha+1:5.5*alpha+1);
    ring(c,p,wave*.86,WHITE,.93*alpha,ice?3.5:2.1);
    if(ice){
      frost(c,p,p.r,.81*alpha,9);
      const length=(.48+.34*Math.sin(progress*Math.PI/2))*p.r;
      for(let i=0;i<9;i++){
        const a=i*2.39996+p.site*.72,x=p.x+Math.cos(a)*wave*.63,y=p.y+Math.sin(a)*wave*.63;
        const tipX=x+Math.cos(a)*length*.58,tipY=y+Math.sin(a)*length*.35-length*.48;
        const width=(3+i%3*1.6)*p.r/49;
        c.beginPath();c.moveTo(x-width,y+width);c.lineTo(tipX,tipY);c.lineTo(x+width,y);c.closePath();
        c.fillStyle=css(i%2?WHITE:ICE,.84*alpha);c.fill();
        c.strokeStyle=css(NAVY,.39*alpha);c.lineWidth=.8;c.stroke();
      }
    }
    flakes(c,p,p.r*1.34,u,WHITE,.84*alpha,ice?23:19,ice?'ice':'spray');
    atlas(c,image,ice?1:0,p,p.r*1.86,u,.76*alpha);
    c.restore();
  }
  function effects(c,b,cues,image){
    c.save();arenaClip(c,b);
    for(const s of b.getTelegraphs()){
      if(!s.active||s.safe)continue;
      if(s.move==='waterJet')stream(c,s,b.elapsed,.92,22);
      if(s.move==='tidalCrash')tidalSheet(c,s,b.elapsed);
      if(s.move==='freezeTide'){
        ring(c,s,s.r,ICE,.91,6);ring(c,s,s.innerR,WHITE,.76,2.7);
      }
    }
    if(b.state==='active'&&b.move==='bellySlide'){
      const at={x:b.x-Math.cos(b.angle)*b.r*.68,y:b.y-Math.sin(b.angle)*b.r*.68};
      flakes(c,at,b.r*1.32,(b.elapsed*1.6)%1,ICE,.83,36,'ice');
      glow(c,at,b.r*.89,ICE,.48);
    }
    if(b.snowBoost>1&&(b.state==='approach'||b.move==='bellySlide')){
      const at={x:b.x-Math.cos(b.angle)*b.r*.52,y:b.y-Math.sin(b.angle)*b.r*.52};
      glow(c,at,b.r,ICE,.40);
      flakes(c,at,b.r*1.17,(b.time*2.1)%1,WHITE,.80,27);
    }
    if(b.move==='frozenFlood'&&b.motion.effort>.12){
      const at={x:b.x-Math.cos(b.angle)*b.r*.66,y:b.y-Math.sin(b.angle)*b.r*.66};
      flakes(c,at,b.r*.82,(b.motion.stride*.72)%1,WATER,.66*b.motion.effort,17);
    }
    for(const e of cues){
      const u=(b.time-e.time)/e.life;
      if(u<0||u>=1)continue;
      const alpha=1-u,p=e.shape??e,breach=e.move==='glacierBreach'&&e.type==='impact';
      if(e.move==='frozenFlood'&&e.type==='impact'){
        floodBurst(c,p,e.strike,u,alpha,image);
        continue;
      }
      if(e.type==='snowWallSpawn'||e.type==='snowWallEnd'){
        for(const t of [.14,.32,.50,.68,.86]){
          const at={x:e.x+(e.x2-e.x)*t,y:e.y+(e.y2-e.y)*t};
          glow(c,at,34*b.config.scale,WHITE,.46*alpha);
          flakes(c,at,39*b.config.scale,u,WHITE,.84*alpha,14);
        }
        continue;
      }
      if(e.type==='riposte'){
        wake(c,e.from,e.to,u,alpha);
        flakes(c,e.to,27*b.config.scale,u,ICE,alpha*.66,16,'ice');
        continue;
      }
      if(e.type==='impact'&&(e.move==='undertowSweep'||e.move==='flipperRiposte')){
        const ice=e.move==='flipperRiposte';
        fanWave(c,p,Math.min(1,u*2.4),alpha,ice);
        if(ice)frost(c,e,34*b.config.scale,alpha*.54,6);
        continue;
      }
      const splash=e.element==='water'||e.move==='holeDive'||e.type==='submerge'||e.side==='water',
        color=splash?WATER:ICE,r=(breach?p.r*.73:Math.min(115,p.r??46))*(1+.18*u);
      if(e.move==='waterJet'||e.move==='tidalCrash')continue;
      if(breach){
        c.save();clipDamage(c,p);
        glow(c,p,p.r*.76,ICE,.69*alpha);
        frost(c,p,p.r*(.66+.35*u),alpha,18);
        for(let i=0;i<3;i++)ring(c,p,p.r*(.28+.69*u-i*.068),i===0?WHITE:WATER,alpha*.78,8-i*2);
        flakes(c,p,p.r*1.15,u,WHITE,alpha,56,'ice');atlas(c,image,2,p,270,u,.73*alpha);
        c.restore();continue;
      }
      if(e.move==='tuskSlam'||e.move==='icicleRain'||e.move==='frostTusk'||e.type==='slideCrash'||e.type==='floeBreak'){
        frost(c,p,r*.79,alpha,8);
        flakes(c,p,r,u,color,alpha,26,'ice');
      }else flakes(c,p,r,u,color,.90*alpha,30);
      ring(c,p,r*(.32+.69*u),color,.84*alpha,3.8*alpha+1);
      glow(c,p,r*.91,color,.54*alpha);atlas(c,image,splash?0:e.move==='freezeTide'?2:1,p,r*2,u,.76*alpha);
    }
    underwater(c,b);body(c,b);c.restore();
  }
  return {ready,css,disc,trace,ring,glow,hazards,obstacles,warnings,effects,ICE,WATER,WHITE,SAFE};
});
;
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./floetusk_motion.js'),require('./floetusk_vfx.js'));
  else (root.BIOHunter??={}).FloetuskSkin=factory(root.BIOHunter.FloetuskMotion,root.BIOHunter.FloetuskVFX);
})(globalThis,function(Motion,VFX){
  'use strict';
  const visible=new Set(['impact','elementSplit','fuseBroken','floeSpawn','floeBreak','slideCrash','submerge','snowWallSpawn','snowWallEnd']);
  function oval(c,x,y,rx,ry,color){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function fallback(c,push,reach){
    oval(c,0,15,45,67,'#4a647d');oval(c,0,34,31,48,'#7199ba');
    for(const sign of [-1,1]){
      oval(c,sign*(48+3*push),11,14,22,'#3a5269');oval(c,sign*20,76,15,18,'#314c62');
    }
    oval(c,0,-35-4*reach,28,23,'#617581');
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(sign*13,-38);c.quadraticCurveTo(sign*31,-69,sign*18,-92-6*reach);
      c.lineWidth=9;c.strokeStyle='#b5ecfb';c.lineCap='round';c.stroke();
    }
  }
  function makeRenderer(image){
    let atlas=null,environment={},cues=[],owner=null,mode='fallback';
    return {
      setImage(value){image=value;},
      setEffectImages(set={}){atlas=set.tide||set.atlas||null;},
      setEnvironmentImages(set={}){environment={floe:set.floe||null,hole:set.hole||null};},
      getEnvironmentImages(){return environment;},
      observe(b,list){
        if(owner!==b){owner=b;cues=[];}
        for(const e of list){
          if(e.type==='cancel'||e.type==='death'){cues=[];continue;}
          if(e.type==='moveCancel')cues=cues.filter(p=>p.castId!==e.castId);
          if(e.type==='riposte'&&e.stage==='glide')cues.push({...e,life:.51});
          if(visible.has(e.type)){
            const life=e.move==='frozenFlood'?(e.strike===2?1.05:.70):e.move==='glacierBreach'?1.25:e.type==='elementSplit'?1:.68;
            cues.push({...e,life});
          }
        }
        cues=cues.filter(e=>b.time-e.time<e.life);
      },
      draw(c,b){
        const o=Motion.pose(b);
        c.save();c.translate(o.x,o.y);c.rotate(o.angle);c.scale(o.sx,o.sy);c.globalAlpha*=o.alpha*(b.dead?.76:1);
        if(VFX.ready(image)){
          mode='painted';
          c.drawImage(image,-75,-105-4*o.reach,150,207+4*o.reach);
        }else{mode='fallback';fallback(c,o.push,o.reach);}
        c.restore();
      },
      drawEffects(c,b){VFX.effects(c,b,cues,atlas);},
      getStats(){return {mode,atlas:VFX.ready(atlas),floe:VFX.ready(environment.floe),hole:VFX.ready(environment.hole),cues:cues.length};}
    };
  }
  return {VERSION:'1.6.0',makeRenderer,drawTelegraphs:VFX.warnings,
    drawHazards(c,b,renderer){VFX.hazards(c,b,renderer?.getEnvironmentImages().hole);},
    drawObstacles(c,b,renderer){VFX.obstacles(c,b,renderer?.getEnvironmentImages().floe);}};
});
;
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./floetusk.js'),require('./floetusk_skin.js'));
  else (root.BIOHunter??={}).createFloetuskAdapter=factory(root.BIOHunter.Floetusk,root.BIOHunter.FloetuskSkin);
})(globalThis,function(Core,Skin){
  'use strict';
  return function createFloetuskAdapter(options={}){
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setEffectImages(options.effectImages);renderer.setEnvironmentImages(options.environmentImages);
    const adapter={boss,renderer,
      update(dt,input){const events=boss.update(dt,input);renderer.observe(boss,events);return events;},
      draw(c){Skin.drawHazards(c,boss,renderer);Skin.drawObstacles(c,boss,renderer);Skin.drawTelegraphs(c,boss);
        renderer.draw(c,boss);renderer.drawEffects(c,boss);}
    };
    for(const key of ['takeHit','getMouth','getHurtboxes','getHitboxes','getTelegraphs','getHazards','getObstacles','getSnowWalls','getProjectiles',
      'snapshot','cancelMove','resume','setEnvironment','startMove','startCombo','interact']){
      adapter[key]=(...args)=>boss[key](...args);
    }
    return adapter;
  };
});
})();
if(typeof module==='object'&&module.exports)module.exports=globalThis.BIOHunter;
