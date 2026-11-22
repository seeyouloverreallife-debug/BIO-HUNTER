(function(){
const module=undefined;
// lumibloom_motion.js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.BIOHunter ??= {}).LumibloomMotion = factory();
})(globalThis, function () {
  'use strict';
  const SCALE=.113;
  const REST=Object.freeze({
    origin:[640,650], head:[640,310], mouth:[640,315], body:[640,645],
    wingL:[421,625], wingR:[859,625], lantern:[640,1085],
    antennaL:[410,103], antennaR:[870,103]
  });
  const smooth=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
  function attach(b){
    b.motion={gait:0,travel:0,pose:0,x:b.x,y:b.y};
  }
  function step(b,dt){
    const m=b.motion;
    const distance=Math.hypot(b.x-m.x,b.y-m.y);
    m.gait+=distance*.13;
    m.x=b.x;m.y=b.y;
    m.travel+=(Math.min(1,distance/(dt*80))-m.travel)*Math.min(1,dt*12);
    const pose=b.state==='fallen'?-1:b.move==='hopGlide'&&b.state==='active'?1:
      b.move==='blinkFlash'&&b.state==='windup'?-.43:b.move==='dawnbloom'&&b.state==='windup'?.7:0;
    m.pose+=(pose-m.pose)*Math.min(1,dt*10);
  }
  function rig(b,ground=false){
    const m=b.motion;
    const fall=b.state==='fallen'?smooth(b.elapsed*4):Math.max(0,-m.pose-.2);
    return {x:b.x,y:b.y-(ground?0:b.height),angle:b.angle+Math.PI/2+fall*.22,
      scale:b.config.scale,t:b.time,gait:m.gait,travel:m.travel,pose:m.pose,fall,
      brokenWings:!b.parts.wings,brokenLantern:!b.parts.lantern};
  }
  function mapPoint(r,u,v){
    const [ox,oy]=REST.origin;
    const x=u-ox,y=v-oy;
    const outside=smooth((Math.abs(x)-165)/320);
    const leg=smooth((v-270)/150)*smooth((1190-v)/240)*outside;
    const antenna=smooth((385-v)/290);
    const wing=smooth((v-330)/185)*smooth((1030-v)/210)*smooth((Math.abs(x)-70)/180);
    const tail=smooth((v-860)/280);
    const stride=Math.sin(r.gait+(x>0?Math.PI:0)+v*.016)*leg*r.travel;
    const wide=r.pose*(r.brokenWings?28:97);
    const dx=x*(1+r.fall*.12)+Math.sign(x)*(wide*wing+stride*22)
      +Math.sin(r.t*3.8+x*.006)*antenna*18;
    const dy=y*(1-r.fall*.15)+stride*37-(r.brokenLantern?25:0)*tail
      +Math.sin(r.t*5.4)*antenna*(r.pose<-.1?8:16);
    const k=SCALE*r.scale,c=Math.cos(r.angle),s=Math.sin(r.angle);
    return {x:r.x+(dx*c-dy*s)*k,y:r.y+(dx*s+dy*c)*k};
  }
  function point(b,joint){return mapPoint(rig(b),...(REST[joint]||REST.origin));}
  return {VERSION:'1.0.0',SCALE,REST,attach,step,rig,point,mapPoint};
});
;
// lumibloom.js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./lumibloom_motion.js'));
  else (root.BIOHunter ??= {}).Lumibloom = factory(root.BIOHunter.LumibloomMotion);
})(globalThis, function (Motion) {
  'use strict';
  const VERSION='1.1.0', STEP=1/120, EPS=1e-7, TAU=Math.PI*2;
  const finite=Number.isFinite, point=(x,y)=>({x,y}), copy=value=>JSON.parse(JSON.stringify(value));
  const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));
  const distance=(a,z)=>Math.hypot(a.x-z.x,a.y-z.y);
  const direction=(a,z)=>Math.atan2(z.y-a.y,z.x-a.x);
  const offset=(p,a,d)=>point(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d);
  const validPoint=p=>p&&finite(p.x)&&finite(p.y);
  const circle=(p,r)=>({type:'circle',x:p.x,y:p.y,r});
  const capsule=(a,z,r)=>({type:'capsule',x:a.x,y:a.y,x2:z.x,y2:z.y,r});
  const sector=(p,angle,degrees,r)=>({type:'sector',x:p.x,y:p.y,r,angle,arc:degrees*Math.PI/180});
  const mix=Object.freeze(['light','plant']);
  const move=(th,element,phase,tele,active,recovery,damage,extra={})=>
    Object.freeze({th,element,phase,tele,active,recovery,damage,...extra});
  const MOVES=Object.freeze({
    antennaWhip: move('หนวดฟาด','light',1,.70,.15,.70,12,{parryable:true,range:97}),
    hopGlide: move('กระโดดร่อน','light',1,.75,.30,.80,14,{range:193}),
    blinkFlash: move('กระพริบวาบ','light',1,.90,.10,.90,0,{repeatTele:.70,range:119}),
    seedSpit: move('พ่นเมล็ด','plant',1,.80,.10,1,10,{cap:20,range:252}),
    vineSnare: move('เถาคล้อง','plant',1,.90,.20,1,10,{range:210}),
    lanternSweep: move('กวาดโคม','light',2,.85,.25,1.20,16,{elements:mix,range:163}),
    tailFlash: move('ระเบิดแสงจากโคม','light',2,.95,.20,.85,9,
      {solo:true,range:208,arc:74,beamLength:160,whiteout:2.75,cooldown:16}),
    dawnbloom: move('รุ่งดอกไม้','light',1,1.40,.30,1.20,12,{elements:mix,solo:true,range:142})
  });
  const PARTS=Object.freeze({
    head:Object.freeze({th:'หัว/หนวด',element:'light',hp:null}),
    wings:Object.freeze({th:'ปีกเรือง',element:'light',hp:260}),
    lantern:Object.freeze({th:'โคมดอกไม้',element:'plant',hp:300}),
    body:Object.freeze({th:'กระดองมอส',element:'plant',hp:null})
  });
  const TUNING=Object.freeze({balanceDivisor:.00115,advantage:1.5,fuseThreshold:60,fuseCooldown:22,
    splitTime:3,weakTime:6,lightLock:8,firstBreak:1.15});
  const boundsDefault=Object.freeze({cx:480,cy:312,r:312});

  function segmentDistance(p,a,z) {
    const dx=z.x-a.x,dy=z.y-a.y;
    const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return distance(p,point(a.x+dx*t,a.y+dy*t));
  }
  function contains(shape,p,pad=p.r||0) {
    if(shape.safe)return false;
    pad+=shape.edgePadding||0;
    const d=distance(shape,p);
    if(shape.type==='capsule')return segmentDistance(p,shape,point(shape.x2,shape.y2))<=shape.r+pad;
    if(shape.type==='circle')return d<=shape.r+pad;
    if(shape.type!=='sector'||d>shape.r+pad)return false;
    const delta=direction(shape,p)-shape.angle;
    return d<=pad||Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=shape.arc/2+Math.asin(clamp(pad/d,0,1));
  }
  function safeContains(shape,p){return !!shape.safe&&distance(shape,p)+(p.r||0)<=shape.r+EPS;}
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
    const valid=p=>distance(p,center)<=bounds.r-r+.01&&rocks.every(o=>distance(o,p)>o.r+r);
    const clear=(a,z)=>rocks.every(o=>segmentDistance(o,a,z)>o.r+r);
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

  function create(options={}) {
    const config={hp:1100,scale:1,intensity:1,pressureAI:true,huntAI:true,deathReason:'retreat',...options.config};
    config.hp=finite(config.hp)&&config.hp>0?config.hp:1100;
    config.scale=finite(config.scale)?clamp(config.scale,.5,2):1;
    config.intensity=finite(config.intensity)?clamp(config.intensity,0,4):1;
    const k=config.scale,hooks=options.hooks||{};
    const bounds={...boundsDefault,...options.bounds};
    for(const key of ['cx','cy','r'])if(!finite(bounds[key]))bounds[key]=boundsDefault[key];
    bounds.r=Math.max(100,bounds.r);
    const center=point(bounds.cx,bounds.cy);
    let world=options.world||{},player=null,seed=(options.seed??2206)>>>0||1;
    const rocks=()=>[...(world.rocks||[]),...(world.obstacles||[])]
      .filter(o=>validPoint(o)&&finite(o.r)&&o.r>0&&o.solid!==false);
    const b={id:options.id||'lumibloom',kind:'lumibloom',elements:mix,config,bounds,
      x:finite(options.x)?options.x:bounds.cx,y:finite(options.y)?options.y:bounds.cy,
      angle:finite(options.angle)?options.angle:-Math.PI/2,r:41*k,height:0,hp:config.hp,maxHp:config.hp,
      state:'approach',phase:1,elapsed:0,time:0,tick:0,move:null,dead:false,suspended:false,balance:0,
      parts:{head:null,wings:260,lantern:300,body:null}};
    if(finite(config.initialBalance))b.balance=clamp(config.initialBalance,-99.999,99.999);
    Object.assign(b,fitPoint(b,b.r,rocks(),bounds));
    let events=[],acc=0,sequence=0,attackSequence=0,castSequence=0,hazardSequence=0;
    let cast=null,combo=null,wait=.42,behavior='idle',route=null,nextRoute=0,lastMove=null;
    let hazards=[],projectiles=[],boxes=[];
    let weakUntil=0,lockUntil=0,fallenUntil=0,splitSide=null,nextFuse=0,nextFlash=0,stagger=0,firstBreak=false,published=0;
    const seenHits=new Set(),parries=new Map();
    const emit=(type,data={})=>{
      const event={time:b.time,bossId:b.id,eventId:b.id+':event:'+(++sequence),x:b.x,y:b.y,...copy(data),type};
      events.push(event);
      return event;
    };
    function random(){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/4294967296;
    }
    function setBehavior(mode){
      if(mode===behavior)return;
      behavior=mode;
      emit('behavior',{behavior:mode});
    }
    function setBalance(value,reason,force=false){
      b.balance=clamp(value,-100,100);
      if(force||Math.abs(b.balance-published)>=5-EPS||b.balance===0&&published!==0){
        published=b.balance;emit('balance',{value:b.balance,reason});
      }
    }
    function phaseCheck(){
      if(b.phase===1&&b.hp<=b.maxHp*.5){
        b.phase=2;emit('phase',{from:1,to:2,phase:2,hp:b.hp});
      }
    }
    function clearEffects(reason){
      for(const p of projectiles)emit('projectile',{stage:'fade',id:p.id,reason,x:p.x,y:p.y});
      for(const h of hazards)emit('hazardFade',{id:h.id,kind:h.kind,reason,x:h.x,y:h.y});
      projectiles=[];hazards=[];boxes=[];parries.clear();
    }
    function stopCombo(reason){
      if(combo)emit('comboEnd',{comboId:combo.id,moves:combo.moves,reason});
      combo=null;
    }
    function abort(reason){
      if(cast?.id==='dawnbloom'&&!cast.fuseDone){
        emit('fuseBroken',{castId:cast.castId,reason,bonusApplied:false});
      }
      cast=null;b.move=null;b.height=0;route=null;nextRoute=0;
      stopCombo(reason);clearEffects(reason);setBehavior('idle');
    }
    function enterStagger(reason,duration){
      abort(reason);
      b.state='stagger';b.elapsed=0;wait=duration;
      emit('stagger',{reason,duration});
    }
    function split(){
      splitSide=b.balance<0?'light':'plant';
      abort('split');
      b.state='fallen';b.elapsed=0;fallenUntil=b.time+TUNING.splitTime;
      if(splitSide==='light')weakUntil=b.time+TUNING.weakTime;
      else lockUntil=b.time+TUNING.lightLock;
      emit('elementSplit',{side:splitSide,duration:TUNING.splitTime,
        lanternWeakDuration:splitSide==='light'?TUNING.weakTime:0,lightLockDuration:splitSide==='plant'?TUNING.lightLock:0});
      setBalance(0,'split',true);
    }
    function breakFuse(reason){
      const q=cast;
      q.fuseDone=true;
      const delta=q.fuseSign*15;
      setBalance(b.balance+delta,'fuseBroken',true);
      emit('fuseBroken',{castId:q.castId,reason,bonusApplied:true,delta,value:b.balance});
      if(Math.abs(b.balance)>=100-EPS)split();
      else enterStagger('fuseBroken',1);
    }
    function takeHit(h={}) {
      if(b.dead||b.suspended||typeof h.id!=='string'||!h.id||seenHits.has(h.id)||!finite(h.damage)||h.damage<0)return false;
      const fusing=cast?.id==='dawnbloom'&&b.state==='windup';
      if(h.kind==='parry'&&(!fusing||h.castId&&h.castId!==cast.castId))return false;
      seenHits.add(h.id);
      if(seenHits.size>4096)seenHits.delete(seenHits.values().next().value);
      const part=Object.hasOwn(PARTS,h.part)?h.part:'body';
      const multiplier=(firstBreak?TUNING.firstBreak:1)*(part==='lantern'&&b.time<weakUntil?1.3:1);
      const damage=Math.min(b.hp,h.damage*multiplier);
      b.hp=Math.max(0,b.hp-damage);
      emit('damageTaken',{id:h.id,part,element:PARTS[part].element,damage,multiplier});
      phaseCheck();
      if(!b.hp){
        abort('death');b.state='calm';b.dead=true;
        emit('death',{reason:config.deathReason==='final'?'final':'retreat'});
        return true;
      }
      let broken=false;
      if(b.parts[part]>0){
        b.parts[part]=Math.max(0,b.parts[part]-h.damage);
        if(!b.parts[part]){
          broken=true;firstBreak=true;emit('partBreak',{part,name:PARTS[part].th,element:PARTS[part].element});
        }
      }
      if(b.state==='fallen')return true;
      if(h.damage>0){
        const delta=h.damage/(b.maxHp*TUNING.balanceDivisor)*(h.elementAdvantage===true?TUNING.advantage:1);
        setBalance(b.balance+(PARTS[part].element==='light'?delta:-delta),'confirmedHit');
      }
      if(finite(h.stagger)&&h.stagger>0)stagger+=h.stagger;
      const meter=stagger>=100;
      if(meter)stagger=0;
      if(fusing&&(h.kind==='parry'||h.kind==='heavy'||h.damage>=b.maxHp*.015||h.stagger>=35||broken||meter)){
        breakFuse(h.kind==='parry'?'parry':broken?'partBreak':meter?'stagger':'heavy');
      }else if(Math.abs(b.balance)>=100-EPS)split();
      else if(broken||meter)enterStagger(broken?'partBreak':'meter',1.15);
      return true;
    }

    function moveLegal(from,to,r,physical=rocks()){
      return distance(to,center)<=bounds.r-r+.01&&physical.every(o=>segmentDistance(o,from,to)>=o.r+r-EPS);
    }
    function limitTravel(from,to,r,physical=rocks()){
      if(moveLegal(from,to,r,physical))return to;
      const a=direction(from,to),d=distance(from,to);
      let lo=0,hi=d;
      for(let i=0;i<14;i++){
        const mid=(lo+hi)/2;
        if(moveLegal(from,offset(from,a,mid),r,physical))lo=mid;else hi=mid;
      }
      return offset(from,a,lo);
    }
    function moveToward(to,speed){
      const from=point(b.x,b.y),amount=Math.min(speed*STEP,distance(from,to));
      const goal=limitTravel(from,offset(from,direction(from,to),amount),b.r);
      const resolved=hooks.resolveMovement?.({from:{...from},to:{...goal},radius:b.r});
      const chosen=validPoint(resolved)&&distance(from,resolved)<=distance(from,goal)+.01&&moveLegal(from,resolved,b.r)?resolved:goal;
      Object.assign(b,point(chosen.x,chosen.y));
    }
    function walk(){
      if(!config.huntAI||!player)return;
      const d=distance(b,player);
      if(d<83*k){setBehavior('stalk');return;}
      if(!route||b.time>=nextRoute){
        const aim=direction(player,b),target=offset(player,aim,72*k);
        const physical=rocks(),goal=fitPoint(target,b.r,physical,bounds);
        route=pathTo(point(b.x,b.y),goal,b.r,physical,bounds);
        nextRoute=b.time+.32;
      }
      if(!route){setBehavior('blocked');return;}
      if(route.points.length>2&&distance(b,route.points[1])<4)route.points.splice(1,1);
      const next=route.points[1];
      b.angle=direction(b,next);setBehavior('pursue');
      moveToward(next,(b.phase===1?108:119)*k);
    }

    function allowed(id,force=false){
      const spec=MOVES[id];
      return !!spec&&(force||b.phase>=spec.phase)&&!(b.time<lockUntil&&spec.element==='light')
        &&(force||id!=='tailFlash'||b.time>=nextFlash-EPS)
        &&(force||id!=='dawnbloom'||Math.abs(b.balance)>=TUNING.fuseThreshold&&b.time>=nextFuse-EPS);
    }
    function startMove(id,p=player,force=false){
      if(b.dead||b.suspended||b.state!=='approach'||!validPoint(p)||!allowed(id,force))return false;
      player=p;
      const spec=MOVES[id],origin=point(b.x,b.y),aim=direction(b,p);
      const reach=(b.parts.wings>0?180:135)*k;
      const landing=id==='hopGlide'?limitTravel(origin,offset(origin,aim,Math.min(reach,distance(origin,p))),b.r):null;
      const shotOrigin=offset(origin,aim,35*k);
      cast={id,spec,castId:b.id+':cast:'+(++castSequence),origin,aim,landing,shotOrigin,
        target:fitPoint(p,p.r||14,[],bounds),fuseSign:Math.sign(b.balance)||1,fuseDone:false,
        strike:1,fired:false,hitSteps:new Set(),lastHit:-Infinity,total:0};
      if(id==='tailFlash'){
        const facing=aim+Math.PI,turn=facing-b.angle;
        cast.turnFrom=b.angle;
        cast.turnDelta=Math.atan2(Math.sin(turn),Math.cos(turn));
        cast.beamOrigin=Motion.point({...b,angle:facing},'lantern');
        nextFlash=b.time+spec.cooldown;
      }else b.angle=aim;
      b.move=id;b.state='windup';b.elapsed=0;route=null;
      setBehavior('attack');
      emit('move',{move:id,stage:'windup',castId:cast.castId,strike:1,duration:spec.tele});
      if(id==='dawnbloom'){
        nextFuse=b.time+TUNING.fuseCooldown;
        emit('fuseStart',{castId:cast.castId,side:cast.fuseSign<0?'light':'plant',value:b.balance,duration:spec.tele});
      }
      return true;
    }
    function seedShapes(q) {
      const n=b.parts.lantern>0?4:3;
      return Array.from({length:n},(_,i)=>{
        const a=q.aim+(i/(n-1)-.5)*Math.PI*50/180;
        return {...capsule(q.shotOrigin,limitTravel(q.shotOrigin,offset(q.shotOrigin,a,250*k),6*k,rocks().filter(o=>o.blocksProjectiles!==false)),6*k),projectile:true};
      });
    }
    function shapes(q,active=false) {
      switch(q.id){
        case 'antennaWhip':return [sector(q.origin,q.aim,100,90*k)];
        case 'hopGlide':return [capsule(q.origin,q.landing,18*k)];
        case 'blinkFlash':return [circle(q.origin,120*k)];
        case 'seedSpit':return q.shots;
        case 'vineSnare':return [circle(q.target,50*k)];
        case 'tailFlash':return [sector(q.beamOrigin,q.aim,q.spec.arc,q.spec.beamLength*k)];
        case 'lanternSweep':{
          const a=q.aim+(clamp(b.elapsed/q.spec.active,0,1)-.5)*220*Math.PI/180;
          return active?[capsule(q.origin,offset(q.origin,a,160*k),13*k)]:
            [{...sector(q.origin,q.aim,220,160*k),edgePadding:13*k}];
        }
        case 'dawnbloom':return [circle(q.origin,140*k)];
        default:return [];
      }
    }
    function attack(q,shape,step,extras={}) {
      const spec=q.spec,damage=spec.damage;
      boxes.push({...shape,move:q.id,castId:q.castId,damage:damage*config.intensity,element:spec.element,parryable:!!spec.parryable});
      if(!player||player.alive===false||player.invulnerable||!contains(shape,player)||q.hitSteps.has(step)||b.time-q.lastHit<.35-EPS)return false;
      const amount=Math.min(damage,(spec.cap??damage)-q.total);
      if(amount<=0&&damage>0)return false;
      q.hitSteps.add(step);q.lastHit=b.time;q.total+=amount;
      const e=emit('hit',{targetId:player.id||'player',attackId:b.id+':attack:'+(++attackSequence),
        castId:q.castId,move:q.id,element:spec.element,...(spec.elements?{elements:spec.elements}:{}),
        damage:amount*config.intensity,parryable:!!spec.parryable,unblockable:false,x:player.x,y:player.y,shape,...extras});
      if(e.parryable)parries.set(e.attackId,e);
      return true;
    }
    function activate(q){
      b.state='active';b.elapsed=0;
      const release=q.id==='tailFlash'?{shape:shapes(q,true)[0]}:{};
      emit('move',{move:q.id,stage:'active',castId:q.castId,strike:q.strike,duration:q.spec.active,...release});
      if(q.id==='dawnbloom'){
        q.fuseDone=true;setBalance(0,'fuseEnd',true);emit('fuseEnd',{castId:q.castId});
      }
    }
    function activeStrike(q){
      if(q.id==='hopGlide'){
        const before=point(b.x,b.y);
        moveToward(q.landing,distance(q.origin,q.landing)/q.spec.active);
        b.height=12*k*Math.sin(Math.PI*clamp(b.elapsed/q.spec.active,0,1));
        attack(q,capsule(before,b,18*k),'glide');
        return;
      }
      if(q.id==='lanternSweep'){
        const beam=shapes(q,true)[0];
        b.angle=direction(beam,point(beam.x2,beam.y2))+Math.PI;
        attack(q,beam,'sweep');
        return;
      }
      if(q.fired||b.elapsed<.025-EPS)return;
      q.fired=true;
      const shape=shapes(q,true)[0];
      if(q.id==='seedSpit'){
        for(const [index,s] of q.shots.entries()){
          const from=point(s.x,s.y),to=point(s.x2,s.y2);
          const p={id:q.castId+':seed:'+index,...from,from,to,r:s.r,age:0,life:Math.max(STEP,distance(from,to)/(345*k)),plan:q};
          projectiles.push(p);
          emit('projectile',{stage:'spawn',id:p.id,x:p.x,y:p.y,to,r:p.r,castId:q.castId,move:q.id});
        }
      }else if(q.id==='blinkFlash')attack(q,shape,'blind',{status:'blind',statusT:1.2});
      else if(q.id==='vineSnare')attack(q,shape,'vine',{status:'bind',statusT:.8});
      else if(q.id==='dawnbloom')attack(q,shape,'bloom',{status:'blind',statusT:1});
      else if(q.id==='tailFlash'){
        if(attack(q,shape,'flash',{status:'blind',statusT:q.spec.whiteout,screenEffect:{kind:'whiteout',duration:q.spec.whiteout}})){
          combo={id:q.castId+':combo',moves:[q.id,'vineSnare'],index:0,scripted:true};
          emit('comboStart',{comboId:combo.id,moves:combo.moves});
          emit('comboStep',{comboId:combo.id,index:0,move:q.id});
        }
      }else attack(q,shape,'strike');
    }
    function terrain(){
      const physical=rocks().filter(o=>o.blocksProjectiles!==false);
      for(const p of projectiles.slice()){
        p.age+=STEP;
        const u=clamp(p.age/p.life,0,1),from=point(p.x,p.y);
        const goal=point(p.from.x+(p.to.x-p.from.x)*u,p.from.y+(p.to.y-p.from.y)*u);
        let to=limitTravel(from,goal,p.r,physical),stop=distance(goal,to)>.001||u>=1;
        const result=hooks.resolveProjectile?.({from:{...from},to:{...to},radius:p.r});
        if(validPoint(result)&&distance(from,result)<=distance(from,to)+.01&&moveLegal(from,result,p.r,physical)){
          stop||=!!result.hit||distance(to,result)>.001;
          to=point(result.x,result.y);
        }
        if(!p.hit)p.hit=attack(p.plan,capsule(from,to,p.r),p.id);
        Object.assign(p,to);
        if(!stop)continue;
        projectiles=projectiles.filter(v=>v!==p);
        emit('projectile',{stage:'impact',id:p.id,...to,move:'seedSpit'});
        const h={...circle(to,23*k),id:b.id+':sprout:'+(++hazardSequence),kind:'sprout',move:'seedSpit',
          castId:p.plan.castId,element:'plant',spawn:b.time,life:3,damage:0,slow:.25,statusHint:{slow:.25}};
        hazards.push(h);
        const {type:shapeType,...fields}=h;
        emit('hazardSpawn',{...fields,shapeType});
      }
      for(const h of hazards.slice())if(b.time>=h.spawn+h.life-EPS){
        hazards=hazards.filter(z=>z!==h);emit('hazardFade',{id:h.id,kind:h.kind,reason:'expired',x:h.x,y:h.y});
      }
    }
    function finishMove(){
      emit('moveEnd',{move:cast.id,castId:cast.castId});
      cast=null;b.move=null;b.elapsed=0;b.height=0;
      b.state='approach';
      if(combo?.index===0){
        b.state='link';wait=combo.scripted?.28:b.phase===1?.5:.42;
        emit('comboLink',{comboId:combo.id,index:0,duration:wait});
      }else{
        stopCombo('complete');wait=b.phase===1?1:.8;setBehavior('idle');
      }
    }
    function tickMove(){
      const q=cast;
      b.elapsed+=STEP;
      if(q.id==='tailFlash'&&b.state==='windup'){
        const turn=clamp(b.elapsed/.44,0,1);
        b.angle=q.turnFrom+q.turnDelta*turn*turn*(3-2*turn);
      }
      if(b.state==='windup'&&b.elapsed>=(q.strike===1?q.spec.tele:q.spec.repeatTele)-EPS)activate(q);
      if(b.state==='active'){
        activeStrike(q);
        if(b.elapsed<q.spec.active-EPS)return;
        if(q.id==='blinkFlash'&&q.strike===1&&b.parts.wings>0){
          q.strike=2;q.fired=false;b.state='windup';b.elapsed=0;
          emit('move',{move:q.id,stage:'windup',castId:q.castId,strike:2,duration:q.spec.repeatTele});
        }else{
          b.state='recovery';b.elapsed=0;b.height=0;
          emit('move',{move:q.id,stage:'recover',castId:q.castId,duration:q.spec.recovery});
        }
      }else if(b.state==='recovery'&&b.elapsed>=q.spec.recovery-EPS)finishMove();
    }
    function castNow(id,p=player,force=false){
      if(!startMove(id,p,force))return false;
      if(id==='seedSpit')cast.shots=seedShapes(cast);
      return true;
    }
    function decide(){
      if(allowed('dawnbloom')&&castNow('dawnbloom'))return;
      const dist=distance(b,player);
      if(dist>=55*k&&dist<=MOVES.tailFlash.range*k&&allowed('tailFlash')&&castNow('tailFlash'))return;
      const eligible=Object.keys(MOVES).filter(id=>!MOVES[id].solo&&allowed(id)&&dist<=MOVES[id].range*k);
      if(!eligible.length){walk();return;}
      const preferred=dist<99*k?['antennaWhip','vineSnare','lanternSweep']:['hopGlide','seedSpit','lanternSweep'];
      const openers=eligible.filter(id=>preferred.includes(id)&&id!==lastMove);
      const choices=openers.length?openers:eligible;
      const lead=choices[Math.floor(random()*choices.length)];
      lastMove=lead;
      if(!castNow(lead))return;
      const rest=eligible.filter(id=>id!==lead);
      if(config.pressureAI&&rest.length){
        combo={id:cast.castId+':combo',moves:[lead,rest[Math.floor(random()*rest.length)]],index:0};
        emit('comboStart',{comboId:combo.id,moves:combo.moves});
        emit('comboStep',{comboId:combo.id,index:0,move:lead});
      }
    }
    function tick(manual){
      b.time=++b.tick*STEP;boxes=[];
      if(b.dead)return;
      for(const [key,e] of parries)if(b.time-e.time>2)parries.delete(key);
      if(b.balance!==0&&b.state!=='fallen'){
        const next=Math.max(0,Math.abs(b.balance)-STEP*(b.phase===1?3:2));
        setBalance(Math.sign(b.balance)*next,'regen');
      }
      if(cast)tickMove();
      else if(b.state==='fallen'){
        b.elapsed+=STEP;
        if(b.time>=fallenUntil-EPS){b.state='approach';b.elapsed=0;wait=0;emit('splitEnd',{side:splitSide});}
      }else{
        wait-=STEP;
        if(b.state==='stagger'&&wait<=EPS){b.state='approach';b.elapsed=0;}
        if(b.state==='link'&&wait<=EPS){
          const id=combo?.moves[1];b.state='approach';
          if((!manual||combo?.scripted)&&id&&player?.alive!==false&&distance(b,player)<=MOVES[id].range*k&&castNow(id)){
            combo.index=1;emit('comboStep',{comboId:combo.id,index:1,move:id});
          }else{stopCombo('outOfRange');wait=.55;}
        }else if(b.state==='approach'&&!manual&&player&&player.alive!==false){
          if(wait<=EPS)decide();
          else walk();
        }
      }
      terrain();Motion.step(b,STEP);
    }
    function cancelMove(reason='hostCancel'){
      if(b.dead)return false;
      const fallen=b.state==='fallen';
      abort(reason);
      b.suspended=['sceneExit','targetDefeated'].includes(reason);
      if(!fallen){b.state='stagger';b.elapsed=0;wait=.8;}
      emit('cancel',{reason,suspended:b.suspended});
      return true;
    }
    function update(dt,input={}){
      if(input.world)world=input.world;
      if(validPoint(input.player))player=input.player;
      if(player?.alive===false&&!b.dead&&!b.suspended)cancelMove('targetDefeated');
      if(finite(dt)&&dt>0&&!b.suspended){
        acc+=clamp(dt,.004,.25);
        while(acc>=STEP-EPS){acc-=STEP;tick(!!input.manual);}
      }
      const out=events;events=[];return out;
    }
    function getTelegraphs(){
      const flights=projectiles.filter(p=>!p.hit).map(p=>({
        ...capsule(p,p.to,p.r),move:'seedSpit',castId:p.plan.castId,strike:1,
        projectile:true,traveling:true,active:false,locked:true,safe:false,parryable:false,progress:1,timeToImpact:0
      }));
      if(!cast||!['windup','active'].includes(b.state))return copy(flights);
      const active=b.state==='active',tele=cast.strike===1?cast.spec.tele:cast.spec.repeatTele;
      const current=active&&cast.id==='seedSpit'&&cast.fired?[]:shapes(cast,active);
      return copy([...current.map(s=>({...s,move:cast.id,castId:cast.castId,strike:cast.strike,active,
        locked:true,safe:false,parryable:!!cast.spec.parryable,
        progress:active?1:clamp(b.elapsed/tele,0,1),timeToImpact:active?0:Math.max(0,tele-b.elapsed)})),...flights]);
    }
    function getHurtboxes(){
      if(b.dead)return [];
      return [['head','head',18],['wings','wingL',16],['wings','wingR',16],['lantern','lantern',24],['body','body',36]]
        .map(([part,joint,r])=>({...circle(Motion.point(b,joint),r*k),id:b.id+':'+joint,part,element:PARTS[part].element,
          broken:b.parts[part]===0,weak:part==='lantern'&&b.time<weakUntil}));
    }
    function snapshot(){
      return copy({version:VERSION,id:b.id,kind:b.kind,x:b.x,y:b.y,r:b.r,angle:b.angle,height:b.height,time:b.time,tick:b.tick,
        hp:b.hp,maxHp:b.maxHp,phase:b.phase,state:b.state,elapsed:b.elapsed,move:b.move,dead:b.dead,suspended:b.suspended,
        parts:b.parts,balance:b.balance,nextFuse,nextFlash,castId:cast?.castId??null,combo,behavior:{mode:behavior},seed,
        splitState:{side:splitSide,fallenRemaining:Math.max(0,fallenUntil-b.time),lanternWeakRemaining:Math.max(0,weakUntil-b.time),
          lightLockRemaining:Math.max(0,lockUntil-b.time)},
        projectiles:projectiles.map(p=>({id:p.id,x:p.x,y:p.y,r:p.r}))});
    }
    Motion.attach(b);
    if(b.balance)setBalance(b.balance,'initial',true);
    return Object.assign(b,{update,takeHit,getHurtboxes,getTelegraphs,getHitboxes:()=>copy(boxes),
      getHazards:()=>copy(hazards.map(h=>({...h,remaining:Math.max(0,h.spawn+h.life-b.time)}))),getObstacles:()=>copy(rocks()),
      snapshot,cancelMove,startMove:castNow,getMouth:()=>Motion.point(b,'mouth'),
      resume(){if(b.dead)return false;b.suspended=false;emit('resume');return true;},
      setEnvironment(value){world=value||{};route=null;Object.assign(b,fitPoint(b,b.r,rocks(),bounds));},
      interact(e={}){
        const hit=parries.get(e.attackId);
        if(e.action!=='parry'||!hit||e.playerId!==hit.targetId||b.dead||b.suspended)return false;
        parries.delete(e.attackId);emit('parry',{attackId:e.attackId,targetId:e.playerId,move:hit.move});return true;
      }});
  }
  return {VERSION,STEP,MOVES,PARTS,TUNING,create,contains,safeContains,fitPoint,pathTo,segDist:segmentDistance,
    geometry:{contains,safeContains,fitPoint,pathTo,segDist:segmentDistance}};
});
;
// lumibloom_mesh.js
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./lumibloom_motion.js'));else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.LumibloomMesh=factory(root.BIOHunter.LumibloomMotion);}})(typeof globalThis!=='undefined'?globalThis:this,function(Motion){
'use strict';
const xs=Array.from({length:9},(_,i)=>i*160),ys=Array.from({length:11},(_,i)=>i*128),vertices=ys.flatMap(y=>xs.map(x=>({x,y}))),faces=[];
for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){const a=j*xs.length+i,z=a+1,c=a+xs.length,d=c+1;faces.push([a,z,d],[a,d,c]);}
function jacobian(uv,p){const [a,z,c]=uv,[u,v,w]=p,den=(z.x-a.x)*(c.y-a.y)-(c.x-a.x)*(z.y-a.y);return((v.x-u.x)*(w.y-u.y)-(w.x-u.x)*(v.y-u.y))/den;}
function triangle(ctx,image,uv,p){const [u0,u1,u2]=uv,[p0,p1,p2]=p,du1=u1.x-u0.x,dv1=u1.y-u0.y,du2=u2.x-u0.x,dv2=u2.y-u0.y,den=du1*dv2-du2*dv1,dx1=p1.x-p0.x,dy1=p1.y-p0.y,dx2=p2.x-p0.x,dy2=p2.y-p0.y,a=(dx1*dv2-dx2*dv1)/den,c=(dx2*du1-dx1*du2)/den,b=(dy1*dv2-dy2*dv1)/den,d=(dy2*du1-dy1*du2)/den,e=p0.x-a*u0.x-c*u0.y,f=p0.y-b*u0.x-d*u0.y,cx=(p0.x+p1.x+p2.x)/3,cy=(p0.y+p1.y+p2.y)/3;
 ctx.save();ctx.beginPath();p.forEach((q,i)=>{const prev=p[(i+2)%3],next=p[(i+1)%3],la=Math.hypot(q.x-prev.x,q.y-prev.y)||1,lz=Math.hypot(next.x-q.x,next.y-q.y)||1,n1={x:(q.y-prev.y)/la,y:-(q.x-prev.x)/la},n2={x:(next.y-q.y)/lz,y:-(next.x-q.x)/lz},den=Math.max(.005,1+n1.x*n2.x+n1.y*n2.y),dx=(n1.x+n2.x)*.65/den,dy=(n1.y+n2.y)*.65/den,x=q.x+dx,y=q.y+dy;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(image,0,0,image.width,image.height,0,0,1280,1280);ctx.restore();}
function makeRenderer(image,canvasFactory){let stats={triangles:0,inverted:0,minJacobian:0,mode:'lumibloom-deformation'},surface=null;const factory=canvasFactory||(()=>typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(1,1));return{draw(ctx,rig){const points=vertices.map(v=>Motion.mapPoint(rig,v.x,v.y));if(!surface)surface=factory();const side=Math.ceil(480*rig.scale+64),quality=2,x=rig.x-side/quality/2,y=rig.y-side/quality/2;if(surface.width!==side){surface.width=side;surface.height=side;}const target=surface.getContext('2d');target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,side,side);target.setTransform(quality,0,0,quality,-x*quality,-y*quality);target.globalCompositeOperation='source-over';stats={triangles:0,inverted:0,minJacobian:Infinity,mode:'lumibloom-deformation'};for(const ids of faces){const uv=ids.map(i=>vertices[i]),p=ids.map(i=>points[i]),j=jacobian(uv,p);if(!Number.isFinite(j))continue;stats.minJacobian=Math.min(stats.minJacobian,j);if(j<=0){stats.inverted++;continue;}triangle(target,image,uv,p);stats.triangles++;}ctx.drawImage(surface,x,y,side/quality,side/quality);},getStats:()=>({...stats}),layout:{sourceSize:[1280,1280],vertices,faces,rest:Motion.REST,renderScale:Motion.SCALE}};}
return{VERSION:'1.0.0',makeRenderer,vertices,faces,jacobian};
});
;
// lumibloom_vfx.js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./lumibloom.js'));
  else (root.BIOHunter ??= {}).LumibloomVFX = factory(root.BIOHunter.Lumibloom);
})(globalThis, function (Core) {
  'use strict';
  const TAU=Math.PI*2, amber='255,214,121', green='180,244,131', pearl='255,243,205';
  const rgba=(rgb,a)=>'rgba('+rgb+','+Math.min(1,Math.max(0,a))+')';
  const ring=(c,x,y,r)=>{c.beginPath();c.arc(x,y,Math.max(0,r),0,TAU);};
  const rgbFor=spec=>spec?.elements?pearl:spec?.element==='plant'?green:amber;
  function shape(c,s){
    c.beginPath();
    if(s.type==='capsule'){
      const a=Math.atan2(s.y2-s.y,s.x2-s.x);
      c.arc(s.x,s.y,s.r,a+Math.PI/2,a+3*Math.PI/2);
      c.arc(s.x2,s.y2,s.r,a-Math.PI/2,a+Math.PI/2);
    }else if(s.type==='sector'){
      c.moveTo(s.x,s.y);c.arc(s.x,s.y,s.r,s.angle-s.arc/2,s.angle+s.arc/2);
    }else c.arc(s.x,s.y,s.r,0,TAU);
    c.closePath();
  }
  function glow(c,p,r,rgb,a){
    const g=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    g.addColorStop(0,rgba(rgb,a));g.addColorStop(.26,rgba(rgb,a*.45));g.addColorStop(1,rgba(rgb,0));
    ring(c,p.x,p.y,r);c.fillStyle=g;c.fill();
  }
  function telegraphs(c,b){
    c.save();
    for(const s of b.getTelegraphs()){
      const color=s.move==='tailFlash'?pearl:rgbFor(Core.MOVES[s.move]);
      shape(c,s);c.fillStyle=rgba(color,s.active?.37:s.traveling?.11:.11+.17*s.progress);c.fill();
      if(s.edgePadding){
        c.lineJoin='round';c.lineWidth=s.edgePadding*2;c.strokeStyle=rgba(color,.14+.11*s.progress);c.stroke();
      }
      c.setLineDash(s.active?[]:s.parryable?[2,4]:[8,5]);
      c.lineDashOffset=-b.time*22;c.strokeStyle=rgba(color,s.active?.95:.72);
      c.lineWidth=s.move==='dawnbloom'?3:1.8;c.stroke();c.setLineDash([]);
      if(s.move==='tailFlash'&&!s.active){
        const inner={...s,r:s.r*(.24+.76*s.progress)};
        shape(c,inner);c.strokeStyle=rgba(amber,.47);c.lineWidth=1;c.stroke();
        glow(c,s,16,pearl,.28+.26*s.progress);
      }
      if(s.type==='circle'&&!s.active){
        ring(c,s.x,s.y,s.r*(.12+.88*s.progress));c.strokeStyle=rgba(color,.28);c.lineWidth=1;c.stroke();
        ring(c,s.x,s.y,2.7);c.fillStyle=rgba(color,.75);c.fill();
      }
      if(s.type==='capsule'&&!s.active){
        const a=Math.atan2(s.y2-s.y,s.x2-s.x);
        c.beginPath();c.moveTo(s.x2-Math.cos(a-.58)*13,s.y2-Math.sin(a-.58)*13);
        c.lineTo(s.x2,s.y2);c.lineTo(s.x2-Math.cos(a+.58)*13,s.y2-Math.sin(a+.58)*13);
        c.strokeStyle=rgba(color,.8);c.stroke();
      }
    }
    c.restore();
  }
  function tendrils(c,x,y,r,u,count=11){
    c.lineCap='round';
    for(let i=0;i<count;i++){
      const a=i*TAU/count+.11,r0=r*.16,r1=r*(.38+.62*u),v=Math.sin(i*29.2);
      c.beginPath();c.moveTo(x+Math.cos(a)*r0,y+Math.sin(a)*r0);
      c.quadraticCurveTo(x+Math.cos(a+v*.47)*r1*.61,y+Math.sin(a+v*.47)*r1*.61,x+Math.cos(a)*r1,y+Math.sin(a)*r1);
      c.strokeStyle=rgba(green,.6*u);c.lineWidth=1.5+u;c.stroke();
      ring(c,x+Math.cos(a)*r1,y+Math.sin(a)*r1,2.4);c.fillStyle=rgba(amber,.65*u);c.fill();
    }
  }
  function hazards(c,b){
    c.save();
    for(const h of b.getHazards()){
      glow(c,h,h.r,green,.35);
      ring(c,h.x,h.y,h.r);c.strokeStyle=rgba(green,.68);c.lineWidth=1.4;c.setLineDash([3,4]);c.stroke();c.setLineDash([]);
      tendrils(c,h.x,h.y,h.r,Math.min(1,h.remaining*2),5);
    }
    c.restore();
  }
  function pollen(c,p,count,r,u,color){
    c.fillStyle=rgba(color,(1-u)*.82);
    for(let i=0;i<count;i++){
      const a=i*2.39996+p.x*.013,d=r*(.25+(i%7)/8)*(.15+.85*u);
      ring(c,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,1.1+i%3*.63);c.fill();
    }
  }
  function atlas(c,image,row,p,size,u,a){
    if(!image||!(image.naturalWidth||image.width)||image.complete===false)return false;
    const cell=(image.naturalWidth||image.width)/4,frame=Math.min(3,Math.floor(u*4));
    c.save();c.globalAlpha=a;c.drawImage(image,frame*cell,row*cell,cell,cell,p.x-size/2,p.y-size/2,size,size);c.restore();
    return true;
  }
  function lightCone(c,s,u){
    const fade=(1-u)**2;
    c.save();
    shape(c,s);c.clip();
    const endX=s.x+Math.cos(s.angle)*s.r,endY=s.y+Math.sin(s.angle)*s.r;
    const gradient=c.createLinearGradient(s.x,s.y,endX,endY);
    gradient.addColorStop(0,rgba('255,255,247',.98*fade));
    gradient.addColorStop(.42,rgba(pearl,.78*fade));
    gradient.addColorStop(1,rgba(amber,.31*fade));
    c.fillStyle=gradient;shape(c,s);c.fill();
    for(let i=1;i<10;i++){
      const direction=s.angle+s.arc*(i/10-.5);
      c.beginPath();c.moveTo(s.x,s.y);
      c.lineTo(s.x+Math.cos(direction)*s.r,s.y+Math.sin(direction)*s.r);
      c.lineWidth=i%2?1.4:3;c.strokeStyle=rgba(pearl,(.4+i%3*.13)*fade);c.stroke();
    }
    c.restore();
    glow(c,s,s.r*.22,pearl,.9*fade);
  }
  function draw(c,b,cues,image){
    c.save();
    const s=b.snapshot(), k=b.config.scale;
    for(const p of s.projectiles){
      glow(c,p,16*k,green,.9);ring(c,p.x,p.y,4.8*k);c.fillStyle=rgba(amber,.96);c.fill();
    }
    for(const e of cues){
      const u=(b.time-e.time)/e.life;
      if(u<0||u>=1)continue;
      if(e.move==='tailFlash'&&e.shape){lightCone(c,e.shape,u);continue;}
      const fade=(1-u),spec=Core.MOVES[e.move],color=e.side==='plant'?green:rgbFor(spec);
      const r=(e.move==='dawnbloom'?140:e.move==='blinkFlash'?120:e.move==='antennaWhip'?90:70)*k;
      const spriteRow=e.move==='lanternSweep'?3:e.move==='vineSnare'||e.side==='plant'?2:e.move==='seedSpit'?1:0;
      const t=e.shape||e;
      if(e.move==='vineSnare')tendrils(c,t.x,t.y,50*k,Math.sin(Math.PI*(.3+.7*u)));
      else if(e.move==='antennaWhip'||e.move==='hopGlide'){
        if(t.type){shape(c,t);c.strokeStyle=rgba(amber,.89*fade);c.lineWidth=(1+4*fade)*k;c.stroke();}
        pollen(c,e,14,r, u,color);
      }else{
        glow(c,e,Math.max(16,r*fade),color,.64*fade);
        ring(c,e.x,e.y,r*(.12+.88*u));c.strokeStyle=rgba(color,.83*fade);c.lineWidth=(1+5*fade)*k;c.stroke();
        pollen(c,e,e.move==='dawnbloom'?42:25,r,u,color);
      }
      atlas(c,image,spriteRow,e,r*1.45,u,.65*fade);
    }
    if(s.move==='dawnbloom'&&s.state==='windup'){
      const p=b.getHurtboxes().find(h=>h.part==='lantern')||b;
      const progress=Math.min(1,s.elapsed/Core.MOVES.dawnbloom.tele);
      glow(c,p,(20+33*progress)*k,amber,.24+.7*progress);
      for(let i=0;i<23;i++){
        const a=i*2.4+s.time*1.7,r=(24+i%8*6)*(1-.8*progress)*k;
        ring(c,p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,1.3+i%3*.7);
        c.fillStyle=rgba(i%2?green:amber,.46+progress*.4);c.fill();
      }
    }
    if(s.move==='tailFlash'&&s.state==='windup'){
      const p=b.getHurtboxes().find(h=>h.part==='lantern')||b;
      const charge=Math.min(1,s.elapsed/Core.MOVES.tailFlash.tele);
      glow(c,p,(15+31*charge)*k,pearl,.24+.74*charge);
      ring(c,p.x,p.y,(4+6*charge)*k);
      c.strokeStyle=rgba(pearl,.72*charge);c.lineWidth=1.5;c.stroke();
    }
    c.restore();
  }
  return {VERSION:'1.1.0',amber,green,pearl,rgba,ring,shape,glow,telegraphs,hazards,draw};
});
;
// lumibloom_skin.js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(
    require('./lumibloom_motion.js'),require('./lumibloom_mesh.js'),require('./lumibloom_vfx.js'));
  else (root.BIOHunter ??= {}).LumibloomSkin=factory(root.BIOHunter.LumibloomMotion,root.BIOHunter.LumibloomMesh,root.BIOHunter.LumibloomVFX);
})(globalThis, function (Motion,Mesh,VFX) {
  'use strict';
  const {amber,green,rgba,ring,glow}=VFX;
  const goodImage=image=>!!image&&(image.naturalWidth||image.width)>0&&image.complete!==false;
  function fallback(c,b,rig){
    c.save();c.translate(rig.x,rig.y);c.rotate(rig.angle);c.scale(rig.scale,rig.scale);
    const ellipse=(x,y,a,z,color)=>{
      c.beginPath();c.ellipse(x,y,a,z,0,0,Math.PI*2);c.fillStyle=color;c.fill();
      c.strokeStyle='#213522';c.lineWidth=1.8;c.stroke();
    };
    for(const sign of [-1,1])for(let i=0;i<3;i++){
      const y=-22+i*24,dy=(i-1)*16+Math.sin(rig.gait+i*1.6+sign)*rig.travel*6;
      c.beginPath();c.moveTo(sign*18,y);c.lineTo(sign*39,y+dy*.5);c.lineTo(sign*52,y+dy);
      c.strokeStyle='#39431e';c.lineWidth=6;c.stroke();c.strokeStyle='#768841';c.lineWidth=2;c.stroke();
    }
    ellipse(0,-30,18,15,'#334522');
    for(const sign of [-1,1]){
      c.beginPath();c.moveTo(sign*7,-38);c.quadraticCurveTo(sign*16,-55,sign*27,-65);
      c.lineWidth=3;c.strokeStyle='#8e7139';c.stroke();
      ellipse(sign*27,-65,5,2.7,'#e6aa45');
      ellipse(sign*(14+rig.pose*3),-3,16,31,rig.brokenWings?'#535633':'#557044');
    }
    ellipse(0,38,19,22,rig.brokenLantern?'#846124':'#ce962e');
    ellipse(0,44,11,14,'#f8c761');
    c.restore();
  }
  function closedPetals(c,p,angle,k){
    c.save();c.translate(p.x,p.y);c.rotate(angle+Math.PI/2);c.scale(k,k);
    for(let i=0;i<5;i++){
      const x=(i-2)*5;
      c.beginPath();c.moveTo(x*1.5,-14);c.quadraticCurveTo(x+12,2,x*.53,19);
      c.quadraticCurveTo(x-11,5,x*1.5,-14);c.fillStyle=i%2?'#5d7436':'#889346';c.fill();
      c.lineWidth=.8;c.strokeStyle='#c6ce77';c.stroke();
    }
    c.restore();
  }
  function makeRenderer(image){
    let mesh=null,atlas=null,environment={},visuals=[],session=null,mode='fallback';
    return {
      setImage(value){image=value;mesh=null;},
      setEffectImages(value={}){atlas=value.glow||value.glowAtlas||value.atlas||null;},
      setEnvironmentImages(value={}){environment=value;},
      observe(b,events){
        if(session!==b){session=b;visuals=[];}
        for(const e of events){
          if(['cancel','death'].includes(e.type)){visuals=[];continue;}
          if(e.type==='elementSplit'){
            visuals.length=0;visuals.push({...e,life:1.13});continue;
          }
          if(e.type==='move'&&e.stage==='active'){
            const s=e.shape||b.getTelegraphs().find(t=>t.move===e.move&&t.strike===e.strike);
            const anchored=(e.move==='vineSnare'||e.move==='tailFlash')&&s;
            const life=e.move==='dawnbloom'?1:e.move==='tailFlash'?.40:.58;
            visuals.push({...e,...(anchored?{x:s.x,y:s.y}:{}),shape:s,life});
          }else if(['fuseBroken','partBreak','phase','hazardSpawn'].includes(e.type))visuals.push({...e,life:.7});
        }
        visuals=visuals.filter(e=>b.time-e.time<e.life);
      },
      draw(c,b){
        const s=b.snapshot(),rig=Motion.rig(b),k=b.config.scale;
        c.save();
        if(b.dead)c.globalAlpha*=.72;
        if(goodImage(image)){
          mesh??=Mesh.makeRenderer(image);mesh.draw(c,rig);mode='mesh';
        }else{fallback(c,b,rig);mode='fallback';}
        if(b.dead){c.restore();return;}
        const lantern=Motion.point(b,'lantern'),amberPower=Math.max(0,-s.balance/100);
        const plantPower=Math.max(0,s.balance/100),pulse=.85+.15*Math.sin(b.time*9);
        if(s.splitState.lightLockRemaining>0)closedPetals(c,lantern,b.angle,k);
        else glow(c,lantern,22*k,amber,(b.parts.lantern?.42:.20)*pulse+s.splitState.lanternWeakRemaining/15);
        if(plantPower>.05||s.splitState.lightLockRemaining>0){
          glow(c,lantern,(24+plantPower*13)*k,green,.18+plantPower*.75);
          const body=Motion.point(b,'body');
          for(let i=0;i<7;i++){
            const a=i*2.4+b.time*.65,r=(21+i%3*8)*k;
            ring(c,body.x+Math.cos(a)*r,body.y+Math.sin(a)*r,k*(1+.7*plantPower));
            c.fillStyle=rgba(green,(.25+plantPower*.65)*pulse);c.fill();
          }
        }
        for(const name of ['antennaL','antennaR','wingL','wingR']){
          const tip=name.startsWith('antenna'),p=Motion.point(b,name);
          glow(c,p,(tip?11+13*amberPower:13+9*amberPower)*k,amber,
            (tip?.5:.14)*pulse+amberPower*(.55+.15*Math.sin(b.time*17)));
        }
        c.restore();
      },
      drawEffects(c,b){if(!b.dead)VFX.draw(c,b,visuals,atlas);},
      getEnvironmentImages:()=>environment,
      getStats(){return {mode,mesh:mesh?.getStats()||null,cues:visuals.length,atlas:goodImage(atlas)};}
    };
  }
  function drawObstacles(c,b){
    c.save();
    for(const o of b.getObstacles()){
      if(o.hidden)continue;
      ring(c,o.x,o.y,o.r);c.fillStyle='#273523';c.fill();c.strokeStyle='#88906a';c.lineWidth=1.5;c.stroke();
      c.beginPath();c.ellipse(o.x-3,o.y-4,o.r*.77,o.r*.46,-.4,0,Math.PI*2);
      c.strokeStyle='#536247';c.lineWidth=3;c.stroke();
    }
    c.restore();
  }
  return {VERSION:'1.0.0',makeRenderer,drawTelegraphs:VFX.telegraphs,drawHazards:VFX.hazards,drawObstacles};
});
;
// host_adapter.js
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports=factory(require('./lumibloom.js'),require('./lumibloom_skin.js'));
  else (root.BIOHunter ??= {}).createLumibloomAdapter=factory(root.BIOHunter.Lumibloom,root.BIOHunter.LumibloomSkin);
})(globalThis, function (Core,Skin) {
  'use strict';
  return function createLumibloomAdapter(options={}){
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setEffectImages(options.effectImages);renderer.setEnvironmentImages(options.environmentImages);
    const adapter={boss,renderer,update(dt,input){
      const events=boss.update(dt,input);renderer.observe(boss,events);return events;
    },draw(c){
      Skin.drawHazards(c,boss);Skin.drawTelegraphs(c,boss);Skin.drawObstacles(c,boss);
      renderer.draw(c,boss);renderer.drawEffects(c,boss);
    }};
    for(const method of ['takeHit','getMouth','getHurtboxes','getHitboxes','getTelegraphs','getHazards',
      'getObstacles','snapshot','cancelMove','resume','setEnvironment','startMove','interact']){
      adapter[method]=(...args)=>boss[method](...args);
    }
    return adapter;
  };
});

})();
if (typeof module === 'object' && module.exports) module.exports = globalThis.BIOHunter;
