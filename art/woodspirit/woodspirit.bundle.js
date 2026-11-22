
/* woodspirit_motion.js */
(function(root,factory) {
  if (typeof module==='object' && module.exports) module.exports=factory();
  else (root.BIOHunter ??= {}).WoodSpiritMotion=factory();
})(globalThis,function() {
  'use strict';
  const memory=new WeakMap(), SCALE=.145;
  const REST={
    sourceSize:[1280,1280],center:[640,660],mouth:[640,42],head:[640,138],
    antlers:[640,213],antlerL:[433,178],antlerR:[847,178],mantle:[640,456],heart:[640,585],tail:[640,1160],
    legs:{frontL:[402,449],frontR:[878,449],hindL:[402,861],hindR:[878,861]}
  };
  function attach(b) {
    memory.set(b,{x:b.x,y:b.y,time:b.time,heading:b.angle,phase:0,speed:0,sway:0,rest:0});
  }
  function step(b,dt) {
    const s=memory.get(b);
    if (!s || b.time<=s.time) return;
    const distance=Math.hypot(b.x-s.x,b.y-s.y)/b.config.scale;
    const turn=Math.atan2(Math.sin(b.angle-s.heading),Math.cos(b.angle-s.heading));
    const blend=1-Math.exp(-14*dt);
    s.heading+=turn*blend;
    s.sway+=(Math.max(-.4,Math.min(.4,turn))-s.sway)*blend;
    s.phase+=distance*.079;
    s.speed+=(distance/dt-s.speed)*blend;
    const rebirth=b.getRebirthState?.();
    const rebirthRest=rebirth?.stage==='collapse'?Math.min(1,rebirth.phaseProgress*1.42):rebirth?.stage==='cocoon'?1:
      rebirth?.stage==='reveal'?Math.max(0,1-rebirth.phaseProgress*1.52):null;
    const rest=b.dead?1:rebirthRest??(b.state==='fall'?.85:
      b.move==='antlerCrush'&&b.state==='windup'?.27+.13*Math.min(1,b.elapsed):
      (b.state==='sidestep'||b.state==='rush')&&!b.lift?.19:0);
    s.rest+=(rest-s.rest)*blend;
    s.x=b.x; s.y=b.y; s.time=b.time;
  }
  function pose(b) {
    const s=memory.get(b) || {heading:b.angle,phase:0,speed:0,sway:0,rest:0};
    return {...s,x:b.x,y:b.y,angle:s.heading,scale:b.config.scale||1,lift:b.lift||0,time:b.time};
  }
  function mapPoint(p,x,y) {
    let f=(REST.center[1]-y)*SCALE,w=(x-REST.center[0])*SCALE;
    const tail=Math.max(0,(y-810)/470), neck=Math.exp(-Math.pow((y-205)/240,2));
    const gait=Math.min(1,p.speed/130);
    f *= 1-.17*p.rest;
    w *= 1+.045*p.rest+.008*Math.sin(p.time*3);
    w += (Math.sin(p.time*2+y*.003)*1.5-p.sway*8)*neck;
    w += tail*(Math.sin(p.time*3.1)*4-p.sway*18);
    for (const [id,[lx,ly]] of Object.entries(REST.legs)) {
      const weight=Math.exp(-((x-lx)**2+(y-ly)**2)/22000);
      const phase=p.phase+(['frontR','hindL'].includes(id)?Math.PI:0);
      f+=weight*Math.sin(phase)*gait*6;
      w+=weight*Math.cos(phase)*gait*2;
    }
    const ca=Math.cos(p.angle),sa=Math.sin(p.angle);
    return {x:p.x+(f*ca-w*sa)*p.scale,y:p.y+(f*sa+w*ca)*p.scale-p.lift};
  }
  function point(b,joint) {
    const p=pose(b), uv=REST[joint] || REST.legs[joint];
    return {...mapPoint(p,...uv),angle:p.angle};
  }
  return {VERSION:'1.0.0',REST,SCALE,attach,step,pose,mapPoint,point,mouth:b=>point(b,'mouth')};
});


/* woodspirit.js */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./woodspirit_motion.js'));
  else (root.BIOHunter ??= {}).WoodSpirit = factory(root.BIOHunter.WoodSpiritMotion);
})(globalThis, function(Motion) {
  'use strict';

  const VERSION = '2.2.0', STEP = 1 / 120, TAU = Math.PI * 2, EPS = 1e-7;
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const copy = value => JSON.parse(JSON.stringify(value));
  const point = (x, y) => ({x, y});
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const direction = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const offset = (p, a, r) => point(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
  const angleDiff = a => Math.atan2(Math.sin(a), Math.cos(a));
  const circle = (p, r) => ({type:'circle', x:p.x, y:p.y, r});
  const capsule = (a, b, r) => ({type:'capsule', x:a.x, y:a.y, x2:b.x, y2:b.y, r});
  const ring = (p, inner, outer) => ({...circle(p, (inner + outer) / 2), type:'ring', width:outer - inner, inner, outer});
  const sector = (p, angle, degrees, r) => ({...circle(p, r), type:'sector', angle, arc:degrees * Math.PI / 180});
  const finitePoint = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const move = (th, phase, tele, active, recovery, damage, extra = {}) =>
    Object.freeze({th, phase, tele, active, recovery, damage, ...extra});
  const MOVES = Object.freeze({
    antlerSweep:move('กวาดเขากิ่ง',1,.65,.18,.70,22,{parryable:true}),
    hoofBloom:move('กีบผลิบาน',1,.70,.15,.90,20,{repeatTele:.60,count:3}),
    vineLash:move('แส้เถาวัลย์',1,.75,.20,.90,24,{repeatTele:.60,count:2}),
    seedVolley:move('เมล็ดพัด',1,.80,.10,1,16),
    rootSnare:move('รากรัด',1,.90,.20,1.10,18),
    bloomBurst:move('ดอกบานระเบิด',1,.95,.25,1.20,26),
    pollenVeil:move('ม่านเกสร',2,1,.30,1.20,0),
    rootBind:move('ผูกไฟ',2,1.60,.10,1,0,{solo:true,cooldown:14}),
    thornHedge:move('กำแพงหนาม',2,1,.30,1.20,20),
    embraceOfRoots:move('อ้อมกอดราก',2,1.05,.20,1.40,44,{parryable:true,heavy:true}),
    springLeap:move('กระโจนฤดูผลิ',2,1.15,.35,1.50,38,{solo:true,heavy:true}),
    leafStorm:move('พายุใบร่วง',3,1.10,3,1.60,14,{solo:true,heavy:true}),
    eternalSpring:move('ฤดูใบไม้ผลินิรันดร์',2,3,.50,4.50,54,{solo:true,ultimate:true}),
    rootShears:move('คีบรากทมิฬ',3,1.05,.24,1.05,28,{hunt:1,solo:true,heavy:true,cooldown:8.2}),
    emberFang:move('เขี้ยวเถ้าถ่าน',3,.85,.19,1.06,27,{hunt:2,solo:true,count:2,repeatTele:.72,cooldown:9.8}),
    heartQuake:move('หัวใจป่าร้าว',3,1.1,.24,1.35,30,{hunt:3,solo:true,heavy:true,count:2,repeatTele:1.02,cooldown:13}),
    devouringNight:move('ราตรีกลืนชีพ',3,3.8,.60,4.50,0,{hunt:3,solo:true,ultimate:true,execution:true}),
    plantRoot:move('ปลูกรากเฝ้าล่า',3,1,.24,1.05,0,{hunt:1,solo:true,cooldown:10.5}),
    siphonThicket:move('พงรากดูดชีพ',3,1.25,.24,1.15,0,{hunt:2,solo:true,heavy:true,cooldown:14}),
    antlerCrush:move('เขาทมิฬทลายผนึก',3,1.5,.24,1.55,58,{hunt:1,solo:true,heavy:true,parryable:true,cooldown:10})
  });
  const PARTS = Object.freeze({
    antlers:{th:'เขากิ่งบาน',hp:640}, mantle:{th:'ขนใบไม้',hp:700},
    hooves:{th:'กีบดอกไม้',hp:480}, heart:{th:'ดวงใจเมล็ด',hp:null}
  });
  const RUSH=Object.freeze({windup:.23,flight:.36,settle:.20,range:Object.freeze([145,168,194]),cooldown:Object.freeze([5,4.2,3.4])});
  const REBIRTH=Object.freeze({hp:2350,duration:3.2,cocoon:.70,reveal:1.78,speed:1.17,damage:1.14,rushCooldown:2.65,ultimateInterval:55});
  const HUNT=Object.freeze([
    Object.freeze({threshold:1,speed:REBIRTH.speed,rushCooldown:REBIRTH.rushCooldown,lane:230,lead:.32,specialGap:5.2}),
    Object.freeze({threshold:.65,speed:1.26,rushCooldown:2.15,lane:207,lead:.38,specialGap:4.6}),
    Object.freeze({threshold:.30,speed:1.35,rushCooldown:1.65,lane:188,lead:.44,specialGap:3.9})
  ]);
  const HUNT_MOVES=Object.freeze(['heartQuake','emberFang','siphonThicket','rootShears','plantRoot','antlerCrush']);
  const HUNT_AFTER_SHEARS=Object.freeze(['heartQuake','emberFang','siphonThicket','plantRoot','rootShears','antlerCrush']);
  const PLANTED_ROOT=Object.freeze({
    body:19,spacing:72,arc:112,windup:.56,active:.20,stagger:.36,
    levels:Object.freeze([
      Object.freeze({count:2,limit:3,hp:96,life:14,range:104,rest:1.55,damage:10}),
      Object.freeze({count:3,limit:5,hp:132,life:16,range:112,rest:1.45,damage:13}),
      Object.freeze({count:4,limit:6,hp:168,life:18,range:120,rest:1.35,damage:16})
    ])
  });
  const FOOT_ROOT=Object.freeze({
    chance:.22,minDuration:2,maxDuration:3,chainWindow:4,chainBonus:.08,maxChainBonus:.24,cap:.66,
    lowHealthBonus:Object.freeze([0,.10,.20]),drainDamage:6,healFraction:.07,drainInterval:.5
  });
  const SIPHON_THICKET=Object.freeze({radius:108,life:8,damagePerSecond:4,rootDuration:2.5});
  const ANTLER_CRUSH=Object.freeze({radius:172,arc:100,interruptDamage:68,rootedTime:.70});
  const SEASONS = ['ใบไม้ผลิ', 'ป่ารก', 'ใบร่วง'];

  function segmentDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return distance(p, point(a.x + t * dx, a.y + t * dy));
  }
  function contains(s, p, pad = p.r || 0) {
    const d = distance(s, p);
    if (s.type === 'circle') return d <= s.r + pad;
    if (s.type === 'capsule') return segmentDistance(p, s, point(s.x2,s.y2)) <= s.r + pad;
    if (s.type === 'ring') return d + pad >= (s.inner ?? s.r - s.width/2) && d - pad <= (s.outer ?? s.r + s.width/2);
    if (s.type === 'sector' || s.type === 'wedge') {
      if (d - pad > s.r || d + pad < (s.inner || 0)) return false;
      return d <= pad || Math.abs(angleDiff(direction(s,p) - s.angle)) <= s.arc / 2 + Math.asin(clamp(pad/d,0,1));
    }
    return false;
  }
  const safeContains = (s, p) => !!p && s.safe && distance(s,p) + (p.r || 0) <= s.r + EPS;
  const fieldContains = (h,p) => contains(h,p) && !(h.safeZones || []).some(z=>safeContains(z,p));

  function fit(p, radius, bounds, rocks = []) {
    let result = point(p.x,p.y);
    for (let i=0; i<10; i++) {
      for (const rock of rocks) {
        const gap = distance(result,rock), limit = rock.r + radius + .2;
        if (gap < limit) result = offset(rock, gap > EPS ? direction(rock,result) : 0, limit);
      }
      const center = point(bounds.cx,bounds.cy), limit = Math.max(1,bounds.r-radius);
      if (distance(result,center) > limit) result = offset(center,direction(center,result),limit);
    }
    return result;
  }
  function pathBetween(from, to, radius, bounds, rocks) {
    const center = point(bounds.cx,bounds.cy);
    const valid = p => distance(p,center) <= bounds.r-radius+.01 && rocks.every(o => distance(o,p) > o.r+radius);
    const clear = (a,z) => rocks.every(o => segmentDistance(o,a,z) > o.r+radius);
    if (!valid(from) || !valid(to)) return null;
    if (clear(from,to)) return {points:[from,to],length:distance(from,to)};
    const nodes = [from,to];
    for (const o of rocks) for (let i=0; i<16; i++) {
      const p = offset(o,i*TAU/16,(o.r+radius+1)/Math.cos(Math.PI/16));
      if (valid(p)) nodes.push(p);
    }
    const visited = new Set(), costs = nodes.map(() => Infinity), previous = [];
    costs[0] = 0;
    while (visited.size < nodes.length) {
      let a = -1;
      for (let i=0; i<nodes.length; i++) if (!visited.has(i) && (a < 0 || costs[i] < costs[a])) a = i;
      if (!Number.isFinite(costs[a]) || a === 1) break;
      visited.add(a);
      for (let z=1; z<nodes.length; z++) if (!visited.has(z) && clear(nodes[a],nodes[z])) {
        const cost = costs[a] + distance(nodes[a],nodes[z]);
        if (cost < costs[z]) { costs[z] = cost; previous[z] = a; }
      }
    }
    if (!Number.isFinite(costs[1])) return null;
    const points = [];
    for (let i=1; i!==undefined; i=previous[i]) points.unshift(nodes[i]);
    return {points,length:costs[1]};
  }

  function create(options = {}) {
    const cfg = {pressureAI:true, intensity:1, scale:1, hp:4200, rebirth:true, secondHp:REBIRTH.hp,footRootChance:FOOT_ROOT.chance,...options.config};
    cfg.scale = Number.isFinite(cfg.scale) ? clamp(cfg.scale,.5,2) : 1;
    cfg.intensity = Number.isFinite(cfg.intensity) ? clamp(cfg.intensity,0,4) : 1;
    cfg.footRootChance=Number.isFinite(cfg.footRootChance)?clamp(cfg.footRootChance,0,1):FOOT_ROOT.chance;
    const maxHp = Number.isFinite(cfg.hp) && cfg.hp > 0 ? cfg.hp : 4200;
    const secondHp = Number.isFinite(cfg.secondHp) && cfg.secondHp>0 ? cfg.secondHp : REBIRTH.hp;
    const bounds = {...{cx:480,cy:312,r:320},...options.bounds};
    const center = point(bounds.cx,bounds.cy), k = cfg.scale;
    let world = options.world || {}, player = null;
    const hooks = options.hooks || {};
    const b = {id:options.id || 'woodspirit', kind:'woodspirit', element:'plant', config:cfg, bounds,
      x:options.x ?? center.x, y:options.y ?? center.y, angle:options.angle ?? -Math.PI/2,
      r:56*k, hp:maxHp, maxHp, form:1, huntLevel:0, phase:1, season:SEASONS[0], time:0, tick:0,
      state:'approach', move:null, elapsed:0, dead:false, suspended:false, lift:0,
      parts:{antlers:640,mantle:700,hooves:480}};
    const obstacles = () => [...(world.rocks || []), ...(world.obstacles || [])]
      .filter(o => finitePoint(o) && Number.isFinite(o.r) && o.r > 0 && o.solid !== false && !['sealfire','seal_fire'].includes(o.kind));
    const fires = Array.from({length:7},(_,i) => ({
      ...offset(center,-Math.PI/2+i*TAU/7,Math.min(250,bounds.r-22)),
      id:b.id+':seal:'+i,r:22,kind:'sealfire',state:'bound',knotHp:120,knotMax:120,solid:false,blocksProjectiles:false
    }));
    let seed = (options.seed ?? 6616) >>> 0 || 1, acc=0, events=[], serial=0, attackSerial=0, castSerial=0, hazardSerial=0;
    let rootSeed=(Math.imul(seed^0x9e3779b9,0x85ebca6b)>>>0)||1,groundTarget=null;
    let footHits=[],updateSerial=0;
    const rootOffers=new Map(),drainOffers=new Map();
    let rootDrain=null;
    const groundContacts=new Set();
    let current=null, combo=null, wait=.4, phaseTwoUlt=false, phaseThreeUlt=false, pendingUlt=0, nextUlt=Infinity;
    let nightReleased=false, nextNightTry=0;
    let nextRootWindup=0;
    let hazards=[], projectiles=[], hitboxes=[], regrowPool=0, firstBreak=false, heartUntil=0, staggerMeter=0;
    let route=null, nextRoute=0, lastSolo=-Infinity, lastRootSpecial=null;
    let rush=null,nextRush=0,nextRushTry=0,motionSample={id:null,at:0,position:null,velocity:point(0,0)};
    let movement='idle', dodge=null, nextEvade=0, visibleThreats=[], approachSince=0, lastOpener=null;
    let rebirthStart=null;
    const seenThreats=new Map(), outcomes=new Map(), pressureHits=[];
    const accepted = new Set(), parries = new Map(), cooldowns = {};
    const emit = (type, data = {}) => {
      const event = {type,time:b.time,x:b.x,y:b.y,bossId:b.id,eventId:b.id+':event:'+(++serial),...data};
      events.push(event);
      return event;
    };
    function random() {
      seed ^= seed<<13; seed ^= seed>>>17; seed ^= seed<<5;
      return (seed>>>0)/4294967296;
    }
    function rootRandom() {
      rootSeed^=rootSeed<<13;rootSeed^=rootSeed>>>17;rootSeed^=rootSeed<<5;
      return (rootSeed>>>0)/4294967296;
    }
    function footRootRisk(targetId,deciding=false) {
      if(b.form!==2||!cfg.footRootChance)return {chance:0,consecutive:0,remaining:0};
      // The host has not had a chance to resolve parries from the current update.
      const recent=footHits.filter(h=>h.targetId===targetId&&b.time-h.time<FOOT_ROOT.chainWindow-EPS
        && (!deciding||!h.parryable||h.updateSerial!==updateSerial));
      const ratio=b.hp/b.maxHp;
      const healthBonus=FOOT_ROOT.lowHealthBonus[ratio<=HUNT[2].threshold+EPS?2:ratio<=HUNT[1].threshold+EPS?1:0];
      const chainBonus=Math.min(FOOT_ROOT.maxChainBonus,FOOT_ROOT.chainBonus*recent.length);
      const chance=Math.min(Math.max(cfg.footRootChance,FOOT_ROOT.cap),cfg.footRootChance+healthBonus+chainBonus);
      return {chance:Math.round(chance*10000)/10000,consecutive:recent.length,
        remaining:recent.length?Math.max(0,FOOT_ROOT.chainWindow-(b.time-recent.at(-1).time)):0};
    }
    function rollFootRoot(targetId,attackId=null,parryable=false,guaranteed=0) {
      if(b.form!==2||!cfg.footRootChance)return {};
      const risk=footRootRisk(targetId,true);
      footHits=footHits.filter(h=>b.time-h.time<FOOT_ROOT.chainWindow-EPS).slice(-63);
      footHits.push({targetId,attackId,parryable,updateSerial,time:b.time});
      const root=guaranteed||(rootRandom()<risk.chance?FOOT_ROOT.minDuration+(FOOT_ROOT.maxDuration-FOOT_ROOT.minDuration)*rootRandom():0);
      return {footRootChance:guaranteed?1:risk.chance,footRootChain:risk.consecutive+1,...(root?{footRoot:root}:{})};
    }
    function offerRoot(event,duration) {
      rootOffers.set(event.eventId,{targetId:event.targetId,time:event.time,until:event.time+duration});
    }

    function acceptFootRoot(event) {
      const offer=rootOffers.get(event.eventId);
      if(!offer||offer.targetId!==event.playerId||b.time-offer.time>FOOT_ROOT.drainInterval+EPS||b.form!==2)return false;
      rootOffers.delete(event.eventId);
      if(rootDrain&&rootDrain.targetId===offer.targetId&&b.time<rootDrain.until-EPS){
        rootDrain.until=Math.max(rootDrain.until,offer.until);
      }else{
        rootDrain={targetId:offer.targetId,start:offer.time,end:offer.until,until:offer.until,
          last:offer.time,next:Math.min(offer.until,offer.time+FOOT_ROOT.drainInterval)};
      }
      return true;
    }
    function confirmRootDrain(event) {
      const pulse=drainOffers.get(event.eventId);
      if(!pulse||pulse.targetId!==event.playerId||b.time-pulse.time>2||!Number.isFinite(event.damage)||event.damage<0)return false;
      drainOffers.delete(event.eventId);
      const amount=Math.min(b.maxHp-b.hp,pulse.heal*clamp(event.damage/pulse.damage,0,1));
      if(amount>0){
        b.hp+=amount;
        emit('rootDrainHeal',{amount,hp:b.hp,maxHp:b.maxHp,targetId:pulse.targetId,x:pulse.x,y:pulse.y});
      }
      return true;
    }
    function tickRootDrain() {
      const drain=rootDrain;
      if(!drain)return;
      if(!player||player.alive===false||drain.targetId!==(player.id||'player')){rootDrain=null;return;}
      if(drain.last<drain.end-EPS&&b.time>=drain.next-EPS){
        const share=(drain.next-drain.last)/(drain.end-drain.start);
        const damage=FOOT_ROOT.drainDamage*share;
        const event=emit('rootDrain',{damage,targetId:drain.targetId,x:player.x,y:player.y});
        drainOffers.set(event.eventId,{...event,heal:b.maxHp*FOOT_ROOT.healFraction*share});
        drain.last=drain.next;
        drain.next=Math.min(drain.end,drain.next+FOOT_ROOT.drainInterval);
      }
      if(b.time>=drain.until-EPS)rootDrain=null;
    }
    const boundCount = () => fires.filter(f => f.state==='bound').length;
    const freeCount = () => 7 - boundCount();
    const freeLights = () => fires.filter(f => f.state==='free').map(f => ({
      ...circle(f,70),id:f.id+':light',kind:'firelight',damage:0,damagePerSecond:0,safe:true
    }));
    const regrowRate = () => b.dead || b.state==='fall' ? 0 : b.maxHp*.0006*boundCount()*(b.phase===3?.6:1);
    const damageScale = () => cfg.intensity*(b.form===2?REBIRTH.damage:1);
    const huntProfile = () => HUNT[b.huntLevel-1];
    function raiseHunt(level) {
      if (level<=b.huntLevel) return;
      const from=b.huntLevel;
      b.huntLevel=level;
      nextRush=Math.min(nextRush,b.time+huntProfile().rushCooldown);
      emit('huntLevel',{from,to:level,hp:b.hp,maxHp:b.maxHp});
      strengthenRoots(level);
    }
    const heartOpen = () => b.state==='fall' || b.time < heartUntil;
    const normalize = p => finitePoint(p) ? p : center;
    Object.assign(b, fit(normalize(b),b.r,bounds,obstacles()));
    if (!Number.isFinite(b.angle)) b.angle = -Math.PI/2;
    Motion.attach(b);

    function clearTemporary(reason,keepRoots=false) {
      const kept=keepRoots?hazards.filter(h=>h.kind==='plantedRoot'||h.kind==='siphonThicket'):[];
      for (const h of hazards) if (!kept.includes(h)) emit('hazardFade',{id:h.id,kind:h.kind,reason,x:h.x,y:h.y});
      for (const p of projectiles) emit('projectile',{stage:'fade',id:p.id,reason,x:p.x,y:p.y});
      hazards=kept; projectiles=[]; hitboxes=[]; parries.clear();
      groundContacts.clear();
    }
    function fadeHazard(h, reason) {
      hazards = hazards.filter(z => z !== h);
      emit('hazardFade',{id:h.id,kind:h.kind,reason,x:h.x,y:h.y});
    }
    function witherAt(fire) {
      const light = circle(fire,70);
      for (const h of hazards.slice()) if (['sprout','vine','thorn','plantedRoot'].includes(h.kind) && contains(h,light,light.r)) fadeHazard(h,'firelight');
    }
    function freeFire(fire, reason) {
      if (!fire || fire.state!=='bound') return false;
      fire.knotHp=0; fire.state='free'; regrowPool*=.6;
      emit('fireFreed',{id:fire.id,x:fire.x,y:fire.y,reason});
      emit('regrow',{stage:'wither',pool:regrowPool,reason:'fireFreed'});
      witherAt(fire);
      return true;
    }
    function ensureTwoFires() {
      const free = fires.filter(f => f.state==='free');
      if (!free.length) { freeFire(fires[0],'season'); free.push(fires[0]); }
      if (free.length === 1) freeFire(fires.filter(f=>f.state==='bound').sort((a,z)=>distance(z,free[0])-distance(a,free[0]))[0],'season');
    }
    function phases() {
      const ratio=b.hp/b.maxHp, phase=ratio<.33?3:ratio<=.66?2:1;
      if (phase > b.phase) {
        const from=b.phase;
        b.phase=phase; b.season=SEASONS[phase-1];
        ensureTwoFires();
        emit('phase',{from,to:phase,phase,season:b.season,hp:b.hp});
      }
      if (!phaseTwoUlt && ratio<=.60) { phaseTwoUlt=true; pendingUlt++; }
      if (!phaseThreeUlt && ratio<=.25) { phaseThreeUlt=true; pendingUlt++; }
    }
    function endCombo(reason) {
      if (combo) emit('comboEnd',{comboId:combo.id,moves:combo.moves.slice(),reason});
      combo=null;
    }
    function pauseMove(reason, duration, state='recovery', clear=true) {
      const remaining = current ? b.state==='recovery' ? Math.max(0,current.spec.recovery-b.elapsed) :
        b.state==='fall' ? Math.max(0,4.5-b.elapsed) : current.spec.recovery : 0;
      if (b.state==='fall') emit('fallEnd',{reason});
      if (dodge) endDodge(reason);
      if (rush) endRush(reason);
      if (current?.counterId) emit('counterEnd',{attackId:current.counterId,castId:current.castId,reason});
      pressureHits.length=0; route=null;
      setMovement('idle');
      current=null; b.move=null; b.state=state; b.elapsed=0; b.lift=0; wait=Math.max(duration,remaining);
      endCombo(reason);
      if (clear) clearTemporary(reason,state==='stagger');
    }
    function cancelMove(reason='hostCancel') {
      if (b.dead) return false;
      if (b.state==='rebirth') {
        b.suspended=['sceneExit','targetDefeated'].includes(reason);
        emit('cancel',{reason,suspended:b.suspended,duration:Math.max(0,REBIRTH.duration-b.elapsed)});
        return true;
      }
      const fall = b.state==='fall';
      if (fall) {
        clearTemporary(reason);
        endCombo(reason);
      } else pauseMove(reason,.8);
      b.suspended=['sceneExit','targetDefeated'].includes(reason);
      emit('cancel',{reason,suspended:b.suspended,duration:fall?Math.max(0,4.5-b.elapsed):wait});
      return true;
    }
    function resume() {
      if (b.dead) return false;
      b.suspended=false;
      emit('resume');
      return true;
    }
    function stagger(reason, duration=1.15) {
      if (b.state!=='fall') pauseMove(reason,duration,'stagger');
      emit('stagger',{reason,duration:b.state==='fall'?0:wait});
    }
    function beginRebirth() {
      pauseMove('rebirth',0,'rebirth');
      rootDrain=null;rootOffers.clear();drainOffers.clear();
      rebirthStart=b.time;
      regrowPool=0; heartUntil=0; staggerMeter=0;
      pendingUlt=0; phaseTwoUlt=phaseThreeUlt=true;
      emit('rebirth',{stage:'start',form:1,nextForm:2,maxHp:secondHp,duration:REBIRTH.duration});
    }
    function tickRebirth() {
      const last=b.elapsed;
      b.elapsed=b.time-rebirthStart;
      if(last<REBIRTH.cocoon-EPS&&b.elapsed>=REBIRTH.cocoon-EPS) {
        emit('rebirth',{stage:'cocoon',form:1,duration:REBIRTH.reveal-REBIRTH.cocoon});
      }
      if (b.form===1 && b.elapsed>=REBIRTH.reveal-EPS) {
        b.form=2;b.maxHp=secondHp;b.phase=3;b.season=SEASONS[2];
        ensureTwoFires();
        emit('rebirth',{stage:'reveal',form:2,maxHp:secondHp});
      }
      if (b.elapsed>=REBIRTH.duration-EPS) {
        b.hp=b.maxHp;b.state='approach';b.elapsed=0;wait=0;rebirthStart=null;
        nextUlt=b.time+28;lastSolo=b.time;nextRush=nextRushTry=0;approachSince=b.time;
        emit('rebirth',{stage:'end',form:2,hp:b.hp,maxHp:b.maxHp});
        raiseHunt(1);
      }
    }
    function getRebirthState() {
      if(rebirthStart===null)return null;
      const elapsed=b.elapsed;
      const stage=b.form===2?'reveal':elapsed>=REBIRTH.cocoon-EPS?'cocoon':'collapse';
      const from=stage==='reveal'?REBIRTH.reveal:stage==='cocoon'?REBIRTH.cocoon:0;
      const to=stage==='reveal'?REBIRTH.duration:stage==='cocoon'?REBIRTH.reveal:REBIRTH.cocoon;
      return {stage,phaseProgress:clamp((elapsed-from)/(to-from),0,1),
        progress:clamp(elapsed/REBIRTH.duration,0,1),remaining:Math.max(0,REBIRTH.duration-elapsed),maxHp:secondHp};
    }
    function takeHit(h = {}) {
      if (b.dead || b.suspended || typeof h.id!=='string' || !h.id || accepted.has(h.id) ||
          !Number.isFinite(h.damage) || h.damage < 0) return false;
      const fire = h.objectId && fires.find(f => f.id===h.objectId && f.state==='bound');
      const root = h.objectId && hazards.find(r=>r.kind==='plantedRoot'&&r.id===h.objectId);
      if (h.objectId && !fire && !root) return false;
      if (h.part==='plantedRoot'&&!root) return false;
      if (b.state==='rebirth' && !fire) return false;
      if (!h.objectId && h.part==='heart' && !heartOpen()) return false;
      accepted.add(h.id);
      if (accepted.size > 8192) accepted.delete(accepted.values().next().value);
      if (fire) {
        fire.knotHp = Math.max(0,fire.knotHp-h.damage);
        emit('objectDamage',{id:fire.id,damage:h.damage,knotHp:fire.knotHp,x:fire.x,y:fire.y});
        if (!fire.knotHp) freeFire(fire,'knot');
        return true;
      }
      if (root) {
        root.hp=Math.max(0,root.hp-h.damage);
        emit('objectDamage',{id:root.id,kind:root.kind,damage:h.damage,hp:root.hp,maxHp:root.maxHp,x:root.x,y:root.y});
        if (!root.hp) fadeHazard(root,'destroyed');
        return true;
      }
      const part=h.part || 'body';
      const multiplier=(firstBreak?1.2:1)*(part==='heart'&&b.state==='fall'?1.35:1);
      const damage=Math.min(b.hp,h.damage*multiplier);
      b.hp=Math.max(0,b.hp-damage);
      if (damage>0 && !b.suspended) {
        if (dodge) dodge.hit=true;
        pressureHits.push(b.time);
        if (pressureHits.length>8) pressureHits.shift();
      }
      const wither=['ice','fire','disease'].includes(h.element);
      regrowPool=wither?Math.max(0,regrowPool-.5*damage):
        Math.min(b.maxHp*(b.parts.mantle>0?.12:.06),regrowPool+.35*damage);
      emit('damageTaken',{id:h.id,part,damage,multiplier,element:h.element || 'neutral'});
      if (wither && damage>0) emit('regrow',{stage:'wither',pool:regrowPool,reason:h.element});
      if (b.hp<=0) {
        if (b.form===1 && cfg.rebirth) {
          beginRebirth();
          return true;
        }
        pauseMove('calm',0,'calm');
        b.dead=true; regrowPool=0;rootDrain=null;rootOffers.clear();drainOffers.clear();
        for (const f of fires) freeFire(f,'calm');
        emit('death',{reason:'calm',form:b.form});
        return true;
      }
      phases();
      if (b.form===2) {
        const ratio=b.hp/b.maxHp;
        raiseHunt(ratio<=HUNT[2].threshold?3:ratio<=HUNT[1].threshold?2:1);
      }
      if (b.parts[part]>0) {
        b.parts[part]=Math.max(0,b.parts[part]-h.damage);
        if (!b.parts[part]) {
          firstBreak=true; heartUntil=b.time+3; regrowPool=0;
          emit('partBreak',{part,name:PARTS[part].th});
          emit('regrow',{stage:'wither',pool:0,reason:'partBreak'});
          stagger('partBreak');
          return true;
        }
      }
      if (current?.id==='rootBind' && b.state==='windup' && part==='antlers') {
        current.interruptDamage+=damage;
        if (current.interruptDamage>=60) { stagger('rootBindInterrupted'); return true; }
      }
      if (current?.id==='antlerCrush'&&b.state==='windup'&&damage>0) {
        current.interruptDamage+=damage;
        if (current.interruptDamage>=ANTLER_CRUSH.interruptDamage) {
          stagger('antlerCrushInterrupted',1.25);
          return true;
        }
      }
      if (Number.isFinite(h.stagger) && h.stagger>0 && b.state!=='fall') {
        staggerMeter+=h.stagger;
        if (staggerMeter>=100) { staggerMeter=0; stagger('meter'); }
      }
      return true;
    }
    function interact(event = {}) {
      if (b.dead || b.suspended) return false;
      if (event.action==='acceptFootRoot') return acceptFootRoot(event);
      if (event.action==='confirmRootDrain') return confirmRootDrain(event);
      if (event.action!=='parry') return false;
      const hit=parries.get(event.attackId);
      if (!hit || hit.targetId!==event.playerId || b.time-hit.time>2) return false;
      parries.delete(event.attackId);
      footHits=footHits.filter(h=>h.attackId!==event.attackId);
      rootOffers.delete(hit.eventId);
      emit('parry',{attackId:event.attackId,targetId:hit.targetId,move:hit.move});
      if (hit.move==='vineLash' || hit.move==='embraceOfRoots') {
        const src = player?.id===hit.targetId ? player : hit;
        freeFire(fires.filter(f=>f.state==='bound').sort((a,z)=>distance(a,src)-distance(z,src))[0],'parry');
      }
      if (['embraceOfRoots','antlerCrush'].includes(hit.move) && current?.castId===hit.castId) stagger('parry',1.4);
      return true;
    }

    function addHazard(shape, kind, life, from, details = {}) {
      if (['sprout','vine','thorn','plantedRoot'].includes(kind) && freeLights().some(f=>contains(shape,f,f.r))) return;
      const h={...shape,id:b.id+':hazard:'+(++hazardSerial),kind,move:from.id,
        spawn:b.time,expires:b.time+life,life,damage:0,damagePerSecond:0,...details};
      if (hazards.length>=40) fadeHazard(hazards[0],'capacity');
      hazards.push(h);
      const {plan,type:shapeType,...publicFields}=h;
      emit('hazardSpawn',{...publicFields,shapeType});
      return h;
    }
    function clearHazards(area) {
      if (!finitePoint(area) || !Number.isFinite(area.r) || area.r<0) return 0;
      const selected=hazards.filter(h=>['vine','sprout','thorn','pollen','plantedRoot','siphonThicket'].includes(h.kind)&&contains(h,area,area.r));
      for (const h of selected) fadeHazard(h,'eva');
      return selected.length;
    }
    function getHazards() {
      if (b.dead) return [];
      const out=hazards.map(({plan,...h}) => ({...h,remaining:Math.max(0,h.expires-b.time),
        ...(h.kind==='siphonThicket'?{safeZones:freeLights()}:{} )}));
      if (b.phase>=2 && b.state!=='rebirth') out.push({...ring(center,bounds.r-30,bounds.r),id:b.id+':edge',
        kind:'thornRim',damage:0,damagePerSecond:6,slow:.25,
        safeZones:current?.spec.ultimate&&['windup','active'].includes(b.state)?current.safe:[]});
      return copy([...out,...freeLights()]);
    }
    function hurtboxes() {
      if (b.dead || b.state==='rebirth') return [];
      const at = (part, joint, r) => ({
        ...circle(Motion.point(b,joint),r*k),id:b.id+':part:'+joint,part,broken:b.parts[part]===0
      });
      const boxes=[{...circle(b,b.r),part:'body',id:b.id+':body'},at('head','head',20),
        at('antlers','antlerL',20),at('antlers','antlerR',20),at('mantle','mantle',28),
        ...Object.keys(Motion.REST.legs).map(j=>at('hooves',j,14))];
      if (heartOpen()) boxes.push({...at('heart','heart',18),weak:b.state==='fall'});
      for (const h of hazards) if (h.kind==='plantedRoot') {
        boxes.push({...circle(h,h.r),id:h.id,objectId:h.id,part:'plantedRoot',hp:h.hp,maxHp:h.maxHp});
      }
      return boxes;
    }
    function hit(plan, shape, raw, key, extra = {}) {
      hitboxes.push({...shape,move:plan.id,castId:plan.castId,damage:raw*damageScale(),parryable:!!extra.parryable});
      if (!player || player.alive===false || player.invulnerable || !contains(shape,player)) return false;
      const id=player.id || 'player';
      const record=plan.hits.get(id) || {last:-Infinity,total:0,steps:new Set()};
      const spacing = plan.id==='leafStorm'?.5:.35;
      if (record.steps.has(key) || b.time-record.last<spacing-EPS || record.total>=60 || raw<=0) return false;
      const amount=Math.min(raw,60-record.total);
      const damage=amount*damageScale(),attackId=b.id+':attack:'+(++attackSerial);
      const footRoot=damage>0?rollFootRoot(id,attackId,!!extra.parryable):{};
      record.total+=amount; record.last=b.time; record.steps.add(key); plan.hits.set(id,record);
      const e=emit('hit',{targetId:id,attackId,castId:plan.castId,move:plan.id,
        damage,parryable:false,unblockable:false,element:'plant',...footRoot,
        x:player.x,y:player.y,shape:copy(shape),...extra});
      if (e.parryable) parries.set(e.attackId,e);
      if (e.footRoot) offerRoot(e,e.footRoot);
      return true;
    }

    function releaseNight(q,shape) {
      nightReleased=true;
      emit('ultimate',{stage:'release',move:q.id,castId:q.castId});
      if (!player || player.alive===false || !contains(shape,player) || q.safe.some(s=>safeContains(s,player))) return;
      const amount=Math.max(1,...[player.hp,player.maxHp].filter(Number.isFinite));
      hitboxes.push({...shape,move:q.id,castId:q.castId,damage:amount,parryable:false,unblockable:true,execution:true,safeZones:copy(q.safe)});
      emit('hit',{targetId:player.id||'player',attackId:b.id+':attack:'+(++attackSerial),castId:q.castId,move:q.id,
        damage:amount,element:'plant',parryable:false,unblockable:true,execution:true,
        x:player.x,y:player.y,shape:copy(shape),safeZones:copy(q.safe)});
    }

    function tickGroundContacts() {
      if (!player||player.alive===false) return;
      if(!hazards.length){groundContacts.clear();return;}
      const id=player.id||'player';
      if(groundTarget!==id){groundContacts.clear();groundTarget=id;}
      const contacting=new Set();
      for (const h of hazards) {
        const thicket=h.kind==='siphonThicket';
        if (h.damagePerSecond<=0||!contains(h,player)||thicket&&freeLights().some(f=>safeContains(f,player))) continue;
        contacting.add(h.id);
        if (player.invulnerable||groundContacts.has(h.id)) continue;
        groundContacts.add(h.id);
        const {footRoot,footRootChance,footRootChain}=rollFootRoot(id,null,false,thicket?SIPHON_THICKET.rootDuration:0);
        const statusT=thicket?SIPHON_THICKET.rootDuration:footRoot;
        if(statusT){
          const event=emit('statusApplied',{status:'rooted',statusT,footRootChance:thicket?1:footRootChance,footRootChain,
            targetId:id,objectId:h.id,move:h.move,x:player.x,y:player.y});
          offerRoot(event,statusT);
        }
      }
      for(const source of groundContacts)if(!contacting.has(source))groundContacts.delete(source);
    }

    function validRootPosition(pos) {
      const r=PLANTED_ROOT.body*k;
      return distance(pos,center)+r<=bounds.r+EPS
        && obstacles().every(o=>distance(pos,o)>=o.r+r)
        && freeLights().every(f=>distance(pos,f)>f.r+r)
        && fires.every(f=>distance(pos,f)>f.r+r+8*k)
        && hazards.every(h=>h.kind!=='plantedRoot'||distance(pos,h)>=PLANTED_ROOT.spacing*k);
    }
    function chooseRootPositions(p) {
      const aim=direction(b,p),level=Math.max(1,b.huntLevel),count=PLANTED_ROOT.levels[level-1].count;
      const points=[];
      for (const r of [81,103,126]) {
        for (const angle of [-.64,.64,-1.92,1.92,Math.PI,0,-1.24,1.24,-2.57,2.57]) {
          const pos=offset(p,aim+angle,r*k);
          if (!validRootPosition(pos)||points.some(z=>distance(pos,z)<PLANTED_ROOT.spacing*k)) continue;
          points.push(pos);
          if(points.length===count) return points;
        }
      }
      return points;
    }
    function plantRoots(q) {
      const level=Math.max(1,b.huntLevel),stats=PLANTED_ROOT.levels[level-1];
      const positions=q.plantSites.filter(validRootPosition);
      if(!positions.length)return;
      const roots=hazards.filter(h=>h.kind==='plantedRoot');
      for(const oldest of roots.slice(0,Math.max(0,roots.length+positions.length-stats.limit)))fadeHazard(oldest,'replaced');
      positions.forEach((pos,i)=>addHazard(circle(pos,PLANTED_ROOT.body*k),'plantedRoot',stats.life,q,{
        hp:stats.hp,maxHp:stats.hp,triggerRadius:stats.range*k,level,
        castId:q.castId,nextLash:b.time+.20+i*PLANTED_ROOT.stagger,lash:null,lashCount:0
      }));
      emit('rootsPlanted',{castId:q.castId,level,count:positions.length});
    }
    function strengthenRoots(level) {
      const stats=PLANTED_ROOT.levels[level-1];
      for (const root of hazards.filter(h=>h.kind==='plantedRoot'&&h.level<level)) {
        const from=root.level;
        root.hp+=stats.hp-root.maxHp;
        root.maxHp=stats.hp;root.level=level;root.triggerRadius=stats.range*k;
        root.life=stats.life;root.expires=root.spawn+stats.life;
        emit('rootStrengthened',{id:root.id,from,to:level,hp:root.hp,maxHp:root.maxHp,x:root.x,y:root.y});
      }
    }
    function tickRoot(h) {
      const lash=h.lash;
      if (lash) {
        if (!lash.active && b.time>=lash.impactAt-EPS) {
          lash.active=true;
          emit('rootLash',{id:h.id,castId:h.castId,stage:'active',x:h.x,y:h.y});
          if (player && !freeLights().some(f=>safeContains(f,player)) && sight(h,player,0)) {
            hit({id:h.move,castId:h.castId,hits:new Map()},lash.shape,lash.damage,1,{objectId:h.id,rootLevel:lash.level});
          }
          h.nextLash=b.time+lash.rest;
        } else if (lash.active && b.time>=lash.impactAt+PLANTED_ROOT.active-EPS) h.lash=null;
        return;
      }
      if (b.time<Math.max(h.nextLash,nextRootWindup)-EPS || b.time+PLANTED_ROOT.windup>=h.expires-EPS || !player || player.alive===false
          || distance(h,player)>h.triggerRadius || !sight(h,player,0) || freeLights().some(f=>safeContains(f,player))) return;
      const shape=sector(h,direction(h,player),PLANTED_ROOT.arc,h.triggerRadius);
      const {damage,rest}=PLANTED_ROOT.levels[h.level-1];
      h.lash={shape,damage,rest,level:h.level,active:false,impactAt:b.time+PLANTED_ROOT.windup};
      nextRootWindup=b.time+PLANTED_ROOT.stagger;
      h.lashCount++;
      emit('rootLash',{id:h.id,castId:h.castId,stage:'windup',x:h.x,y:h.y,duration:PLANTED_ROOT.windup,shape:copy(shape)});
    }

    function sight(a,z,r) { return obstacles().every(o=>segmentDistance(o,a,z) >= o.r+r-EPS); }
    function stepToward(goal, speed, protectFires=false) {
      const d=distance(b,goal);
      if (d<EPS) return;
      const len=Math.min(speed*STEP,d);
      const aim=direction(b,goal), from=point(b.x,b.y);
      const nearby=fires.filter(f=>f.state==='bound'&&distance(b,f)<125);
      for (const turn of [0,.35,-.35,.7,-.7,1.15,-1.15,1.5,-1.5]) {
        let to=fit(offset(b,aim+turn,len),b.r,bounds);
        const valid = p => finitePoint(p) && distance(from,p)<=len+.01 && distance(p,center)<=bounds.r-b.r+.01 &&
          sight(from,p,b.r) && (!protectFires || nearby.every(f=>distance(f,p)>=Math.min(90,distance(f,from))-EPS));
        if (!valid(to)) continue;
        if (hooks.resolveMovement) {
          const result=hooks.resolveMovement({from:{...from},to:{...to},radius:b.r});
          if (result && valid(result)) to=result;
          else continue;
        }
        b.x=to.x; b.y=to.y;
        return;
      }
    }
    function setMovement(mode, details = {}) {
      if (movement === mode) return;
      if ((mode==='pursue'||mode==='close') && movement!=='pursue' && movement!=='close') approachSince=b.time;
      movement=mode;
      emit('tactics',{mode,...details});
    }

    function steer(goal, speed) {
      if (!route || b.time>=nextRoute) {
        const start=point(b.x,b.y), rocks=obstacles(), knots=fires.filter(f=>f.state==='bound');
        const inside=knots.find(f=>distance(f,start)<90.05);
        const keepOut=knots.filter(f=>distance(f,start)>=90.05).map(f=>({...f,r:Math.max(0,90-b.r)}));
        const barriers=[...rocks,...keepOut];
        const validTarget=fit(goal,b.r,bounds,barriers);
        if (inside) {
          const away=direction(inside,start);
          const exits=[0,.32,-.32,.65,-.65,1,-1,1.35,-1.35].map(a=>offset(inside,away+a,93))
            .filter(to=>distance(to,center)<=bounds.r-b.r && sight(start,to,b.r) &&
              knots.every(f=>segmentDistance(f,start,to)>=Math.min(90,distance(f,start))-EPS))
            .sort((a,z)=>distance(a,validTarget)-distance(z,validTarget));
          route={points:[start,exits[0]||validTarget]};
        } else route=pathBetween(start,validTarget,b.r,bounds,barriers) || {points:[start,validTarget]};
        nextRoute=b.time+.25;
      }
      if (route.points.length>2 && distance(b,route.points[1])<2) route.points.splice(1,1);
      stepToward(route.points[1],speed,true);
    }

    function playerVelocity(p) {
      if (!Number.isFinite(p.vx) || !Number.isFinite(p.vy)) return motionSample.velocity;
      return limitedVelocity(p.vx,p.vy);
    }

    function limitedVelocity(x,y) {
      const factor=180/Math.max(180,Math.hypot(x,y));
      return point(x*factor,y*factor);
    }

    function trackPlayer(p) {
      if (motionSample.id!==p.id || !motionSample.position) {
        motionSample={id:p.id,position:point(p.x,p.y),at:b.time,velocity:point(0,0)};
        return;
      }
      const span=b.time-motionSample.at;
      if (span<.045) return;
      const speed=limitedVelocity((p.x-motionSample.position.x)/span,(p.y-motionSample.position.y)/span);
      motionSample={id:p.id,position:point(p.x,p.y),at:b.time,velocity:speed};
    }

    function tryRush() {
      if (b.state!=='approach' || combo || b.time<Math.max(nextRush,nextRushTry)-EPS || !player ||
          b.phase>=2 && (pendingUlt || b.phase===3&&b.time>=nextUlt)) return false;
      const d=distance(b,player);
      if (d<178*k || d>440*k) return false;
      const v=playerVelocity(player), speed=Math.hypot(v.x,v.y);
      const escaping=speed>=105 && (v.x*(player.x-b.x)+v.y*(player.y-b.y))/d>=-45;
      const profile=huntProfile();
      const openLane=profile ? d>=profile.lane*k : d>=278*k && b.time-approachSince>=.38 && b.time>=.46;
      if (!escaping && !openLane) return false;
      const lead=profile?.lead??.32;
      const from=point(b.x,b.y), predicted=point(player.x+v.x*lead,player.y+v.y*lead);
      const main=direction(from,predicted);
      const reach=RUSH.range[b.phase-1]*k*(b.parts.hooves<=0?.72:1);
      let goal=null;
      for (const ratio of [1,.76,.62]) {
        for (const turn of [0,.28,-.28,.56,-.56]) {
          const to=offset(from,main+turn,Math.min(reach*ratio,d-74*k));
          if (distance(to,center)>bounds.r-b.r || !sight(from,to,b.r) ||
            distance(to,predicted)>distance(from,predicted)-55*k ||
            fires.some(f=>f.state==='bound'&&segmentDistance(f,from,to)<Math.min(90,distance(f,from))-EPS)) continue;
          goal=to;
          break;
        }
        if (goal) break;
      }
      if (!goal) { nextRushTry=b.time+.22;return false; }
      rush={from,to:goal,start:b.time,stage:'windup'};
      nextRush=b.time+(profile?.rushCooldown??RUSH.cooldown[b.phase-1]);
      route=null;
      b.angle=direction(from,goal);b.state='rush';b.elapsed=0;
      setMovement('rush');
      emit('huntRush',{stage:'windup',from,to:goal,duration:RUSH.windup});
      return true;
    }

    function tickRush(manual) {
      const r=rush, age=b.time-r.start;
      b.elapsed=age;
      if (manual || !player) { endRush('manual');return; }
      if (age<RUSH.windup-EPS) return;
      if (r.stage==='windup') {
        r.stage='active';
        emit('huntRush',{stage:'active',from:r.from,to:r.to,duration:RUSH.flight});
      }
      const landing=RUSH.windup+RUSH.flight;
      if (age<landing-EPS) {
        stepToward(r.to,distance(r.from,r.to)/RUSH.flight,true);
        b.lift=Math.sin(Math.PI*clamp((age-RUSH.windup)/RUSH.flight,0,1))*22*k;
        return;
      }
      if (r.stage==='active') {
        stepToward(r.to,distance(r.from,r.to)/RUSH.flight,true);
        b.lift=0;r.stage='land';
        emit('huntRush',{stage:'land',from:r.from,to:point(b.x,b.y),duration:RUSH.settle});
      }
      if (age>=landing+RUSH.settle-EPS) endRush('complete');
    }

    function endRush(reason) {
      if (!rush) return;
      emit('huntRush',{stage:'end',reason,to:point(b.x,b.y)});
      rush=null;b.state='approach';b.lift=0;b.elapsed=0;wait=0;
      if (reason==='complete') approachSince=b.time;
      setMovement('idle');
    }


    function pursue(p, desired = 86*k) {
      const d=distance(p,b), aim=direction(b,p);
      const velocity=playerVelocity(p);
      const lead=huntProfile() ? huntProfile().lead*.72 : .23;
      const target=point(p.x+velocity.x*lead,p.y+velocity.y*lead);
      const back=direction(target,b);
      const rough=offset(target,back,Math.min(desired*.69,d*.60));
      const guard=fires.filter(f=>f.state==='bound'&&distance(f,rough)<95).sort((a,z)=>distance(a,rough)-distance(z,rough))[0];
      const goal=fit(guard?offset(guard,direction(guard,rough),96):rough,b.r,bounds,obstacles());
      const sprint=d>145*k;
      setMovement(sprint?'pursue':'close');
      b.angle=aim;
      const speed=(sprint?223:166)+(b.phase-1)*23;
      steer(goal,speed*k*(b.parts.hooves>0?1:.75)*(huntProfile()?.speed??1));
    }

    function circlePlayer(p) {
      const aim=direction(p,b);
      const change=(Math.floor(b.tick/126)%2?1:-1)*.58;
      const desired=clamp(distance(b,p),72*k,114*k);
      const goal=fit(offset(p,aim+change,desired),b.r,bounds,obstacles());
      setMovement('circle');
      b.angle=direction(b,p);
      stepToward(goal,(108+(b.phase-1)*12)*k,true);
    }

    function readThreats(list) {
      if (!Array.isArray(list)) return [];
      return list.slice(0,12).flatMap(t=>{
        const s=t?.shape;
        if (typeof t?.id!=='string' || !t.id || t.hostile===false ||
          !Number.isFinite(t.timeToImpact) || t.timeToImpact<0 || t.timeToImpact>.95 ||
          !finitePoint(s) || !Number.isFinite(s.r) || s.r<=0 || s.r>1600 ||
          !['circle','capsule','ring','sector','wedge'].includes(s.type)) return [];
        const shape={type:s.type,x:s.x,y:s.y,r:s.r};
        if (s.type==='capsule') {
          if (!Number.isFinite(s.x2) || !Number.isFinite(s.y2)) return [];
          Object.assign(shape,{x2:s.x2,y2:s.y2});
        }
        if (s.type==='sector' || s.type==='wedge') {
          if (!Number.isFinite(s.angle) || !Number.isFinite(s.arc) || s.arc<=0 || s.arc>TAU) return [];
          Object.assign(shape,{angle:s.angle,arc:s.arc,inner:Number.isFinite(s.inner)?clamp(s.inner,0,s.r):0});
        }
        if (s.type==='ring') {
          const width=Number.isFinite(s.width)?s.width:s.outer-s.inner;
          if (!Number.isFinite(width) || width<=0 || width>1600) return [];
          shape.width=width;
        }
        return [{id:t.id,sourceId:t.sourceId,shape,at:b.time+t.timeToImpact}];
      });
    }

    function dodgeTarget(p, threat) {
      const from=point(b.x,b.y), aim=direction(p,b), dist=(threat?130:112)*k*(b.parts.hooves>0?1:.70);
      const rocks=obstacles();
      const pad=Math.max(b.r,...hurtboxes().map(h=>distance(b,h)+h.r))+4;
      for (const fraction of [1,.78,.58]) {
        const candidates=[];
        for (const turn of [Math.PI/2,-Math.PI/2,.82,-.82,0,1.95,-1.95]) {
          const to=offset(from,aim+turn,dist*fraction);
          if (distance(to,center)>bounds.r-b.r || !sight(from,to,b.r) ||
            fires.some(f=>f.state==='bound'&&segmentDistance(f,from,to)<Math.min(90,distance(f,from))-EPS) ||
            (threat ? contains(threat.shape,to,pad) : distance(p,to)<distance(p,b)+30*k) ||
            visibleThreats.some(t=>t.at>=b.time && contains(t.shape,to,pad))) continue;
          const score=distance(to,p)+Math.abs(turn-Math.PI/2)*2+(!sight(to,p,2)?65*k:0);
          candidates.push({to,score});
        }
        if (candidates.length) return candidates.sort((a,z)=>a.score-z.score)[0].to;
      }
      return null;
    }

    function maybeEvade() {
      if (b.time+EPS<nextEvade || !player || player.alive===false) return false;
      const hull=Math.max(b.r,...hurtboxes().map(h=>distance(b,h)+h.r));
      const relevant=visibleThreats.filter(t=>!seenThreats.has(t.id) && !outcomes.has(t.id) &&
        (!t.sourceId || t.sourceId===player.id) && t.at-b.time>=.40 &&
        contains(t.shape,b,hull)).sort((a,z)=>a.at-z.at);
      for (const t of relevant) {
        remember(seenThreats,t.id,b.time);
        const to=dodgeTarget(player,t);
        if (to) { startDodge(to,t); return true; }
      }
      if (pressureHits.length>=2 && distance(b,player)<=128*k) {
        const to=dodgeTarget(player,null);
        if (to) { startDodge(to,null); return true; }
      }
      return false;
    }

    function remember(map,key,value) {
      map.set(key,value);
      if (map.size>128) map.delete(map.keys().next().value);
    }

    function startDodge(to, threat) {
      const from=point(b.x,b.y);
      dodge={from,to,threat,targetId:player.id,elapsed:0,hit:false,landed:false};
      nextEvade=b.time+[4.5,3.75,3][b.phase-1];
      pressureHits.length=0;
      b.state='sidestep';
      b.elapsed=0;
      route=null;
      setMovement(threat?'evade':'retreat',{from,to,attackId:threat?.id});
      emit('sidestep',{stage:'windup',from,to,attackId:threat?.id,duration:.14});
    }

    function tickDodge(manual) {
      const step=dodge;
      step.elapsed+=STEP;
      b.elapsed=step.elapsed;
      if (manual) { endDodge('manual'); return; }
      if (step.elapsed<.14-EPS) return;
      if (!step.landed && step.elapsed<.45-EPS) {
        stepToward(step.to,distance(step.from,step.to)/.30,true);
        b.lift=Math.sin(Math.PI*clamp((step.elapsed-.14)/.31,0,1))*16*k;
        if (player) b.angle=direction(b,player);
        return;
      }
      if (!step.landed) {
        b.lift=0;
        step.landed=true;
        emit('sidestep',{stage:'land',from:step.from,to:point(b.x,b.y),attackId:step.threat?.id});
      }
      if (step.elapsed<.59-EPS) return;
      const threat=step.threat;
      if (!threat || step.hit || player.id!==step.targetId) { endDodge(step.hit?'caught':'settled'); return; }
      if (b.time<threat.at-EPS) return;
      const result=outcomes.get(threat.id);
      if (!result && b.time<threat.at+.65) {
        setMovement('watch');
        return;
      }
      const d=distance(b,player);
      const stillInSwing=hurtboxes().some(h=>contains(threat.shape,h));
      const moveId=d<=102*k?'antlerSweep':d<=124*k&&b.phase>=2?'embraceOfRoots':'vineLash';
      const canCounter=result==='miss' && !stillInSwing && distance(b,step.from)>=36*k && d<=242*k && sight(b,player,3);
      endDodge(result||'unconfirmed');
      if (canCounter && begin(moveId,player)) {
        current.counterId=threat.id;
        emit('counterStart',{attackId:threat.id,castId:current.castId,move:moveId});
      }
    }

    function endDodge(reason) {
      if (!dodge) return;
      emit('sidestep',{stage:'end',reason,attackId:dodge.threat?.id});
      dodge=null;
      b.state='approach'; b.elapsed=0; b.lift=0;
      wait=.14;
      setMovement('idle');
    }

    function attackRange(id) {
      return ({antlerSweep:108,hoofBloom:156,vineLash:249,seedVolley:254,rootSnare:260,
        bloomBurst:151,pollenVeil:132,thornHedge:216,embraceOfRoots:135,springLeap:300,leafStorm:192,
        rootShears:300,emberFang:270,heartQuake:240,plantRoot:280,siphonThicket:265,antlerCrush:ANTLER_CRUSH.radius})[id]*k;
    }

    function inRange(id) {
      return distance(b,player)<=attackRange(id)+EPS && sight(b,player,3);
    }

    function rootedTime(p) {
      return rootDrain&&rootDrain.targetId===(p.id||'player')?Math.max(0,rootDrain.until-b.time):0;
    }
    function canChargeRooted() {
      return rootedTime(player)>=ANTLER_CRUSH.rootedTime&&allowed('antlerCrush')&&inRange('antlerCrush');
    }

    function accessToLights(p, lights) {
      if (!p) return [];
      const r=p.r||14, rocks=obstacles(), start=fit(p,r,bounds,rocks);
      return lights.flatMap(light => {
        const goals=[light,...Array.from({length:12},(_,i)=>offset(light,i*TAU/12,Math.max(0,light.r-r-4)))];
        const routes=goals.filter(g=>safeContains(light,{...g,r})).map(g=>pathBetween(start,g,r,bounds,rocks)).filter(Boolean);
        return routes.length ? [{light, length:Math.min(...routes.map(q=>q.length))}] : [];
      });
    }
    function chooseBind(p) {
      const lights=freeLights();
      if (lights.length<3) return null;
      return fires.filter(f=>f.state==='free').sort((a,z)=>distance(a,b)-distance(z,b))
        .find(f=>accessToLights(p,lights.filter(l=>l.id!==f.id+':light')).length>=2) || null;
    }
    function timeFor(id, index) {
      const m=MOVES[id], base=index?m.repeatTele:m.tele;
      if (m.ultimate) return base;
      let time=b.phase===3?Math.max(m.heavy?.9:.6,base*.9):base;
      if (id==='rootBind' && b.parts.antlers<=0) time+=.4;
      return time;
    }
    const allowed = (id,force=false) => {
      const spec=MOVES[id];
      return !!spec && (force || (b.phase>=spec.phase && b.huntLevel>=(spec.hunt??0) && b.time >= (cooldowns[id] || 0)-EPS));
    };

    const parryableStrike = q => !!q.spec.parryable || ((q.id==='vineLash'||q.id==='emberFang')&&q.strike===1);

    function prepareStrike(q, p) {
      q.origin=point(b.x,b.y);
      q.aim=direction(b,p);
      b.angle=q.aim;
      if (q.id!=='heartQuake'||q.strike===0) q.target=point(p.x,p.y);
      q.fired=false;
      const d=distance(b,p);
      if (q.id==='hoofBloom' || q.id==='springLeap') {
        const reach=q.id==='hoofBloom'?96:b.parts.hooves>0?245:155;
        let target=fit(offset(b,q.aim,Math.min(d,reach*k)),b.r,bounds,obstacles());
        if (!q.forced) {
          const guard=fires.find(f=>f.state==='bound'&&distance(f,target)<90);
          if (guard) target=fit(offset(guard,direction(guard,b),91),b.r,bounds,obstacles());
        }
        const path=pathBetween(q.origin,target,b.r,bounds,obstacles());
        q.target=path && path.points.length===2 ? target : q.origin;
      }
      if (['rootSnare','rootShears','siphonThicket'].includes(q.id)||q.id==='heartQuake'&&q.strike===0) q.target=fit(p,p.r||14,bounds);
      q.tele=timeFor(q.id,q.strike);
      if (q.spec.ultimate) q.tele=Math.max(q.tele,q.routeLength/180+(q.spec.execution?.75:.5));
      b.state='windup'; b.elapsed=0;
      if (q.spec.ultimate) emit('ultimate',{stage:'windup',move:q.id,castId:q.castId,safe:copy(q.safe),duration:q.tele});
      emit('move',{move:q.id,stage:'windup',castId:q.castId,strike:q.strike+1,duration:q.tele,
        ...(q.id==='antlerCrush'?{targetRooted:rootedTime(p)>0}:{} )});
    }
    function begin(id,p,force=false) {
      if (b.dead || b.suspended || b.state==='rebirth' || !finitePoint(p) || !allowed(id,force) || (!force&&b.state!=='approach')) return false;
      const spec=MOVES[id];
      if (spec.execution&&nightReleased&&!force) return false;
      const plantSites=id==='plantRoot'?chooseRootPositions(p):null;
      if (plantSites&&!plantSites.length) return false;
      let fire=null, safe=[], routeLength=0;
      if (id==='rootBind') {
        fire=chooseBind(p);
        if (!fire) return false;
      }
      if (spec.ultimate) {
        if (force && freeCount()<2) ensureTwoFires();
        const access=accessToLights(p,freeLights());
        if (access.length<2) return false;
        safe=access.map(r=>r.light); routeLength=Math.min(...access.map(r=>r.length));
      }
      if (force && b.state!=='approach') pauseMove('labOverride',0);
      setMovement('idle');
      player=p;
      route=null;nextRoute=0;
      current={id,spec,castId:b.id+':cast:'+(++castSerial),strike:0,hits:new Map(),plantSites,
        count:id==='hoofBloom'&&b.parts.hooves<=0?2:spec.count||1,fire,safe,routeLength,interruptDamage:0,forced:force};
      if (spec.cooldown) cooldowns[id]=b.time+spec.cooldown;
      if (spec.solo) lastSolo=b.time;
      if (id==='rootShears'||id==='plantRoot') lastRootSpecial=id;
      if (spec.ultimate) {
        clearTemporary('ultimate');
        if (!spec.execution&&pendingUlt) pendingUlt--;
        if (!spec.execution) nextUlt=b.time+(b.form===2?REBIRTH.ultimateInterval:70);
        const goal=fit(center,b.r,bounds,obstacles());
        if (!spec.execution&&distance(b,goal)>4&&!force) {
          current.reposition=pathBetween(point(b.x,b.y),goal,b.r,bounds,obstacles());
          if (current.reposition) {
            b.state='reposition'; b.move=id; b.elapsed=0;
            emit('move',{move:id,stage:'reposition',castId:current.castId});
            return true;
          }
        }
      }
      b.move=id; prepareStrike(current,p);
      return true;
    }

    function teleShapes(q, active=false) {
      const aim=q.aim, base=q.origin;
      const r=(lo,hi,p=base)=>ring(p,lo*k,hi*k);
      switch (q.id) {
        case 'antlerSweep': return [sector(base,aim,120,100*k)];
        case 'hoofBloom': return [circle(q.target,55*k)];
        case 'vineLash': return [capsule(base,offset(base,aim+(q.strike?.1:-.1),260*k),20*k)];
        case 'seedVolley': return Array.from({length:5},(_,i)=>{
          const end=fit(offset(base,aim+(i-2)*Math.PI/18,285*k),8*k,bounds);
          return {...capsule(base,end,8*k),projectile:true};
        });
        case 'rootSnare': return [circle(q.target,50*k)];
        case 'bloomBurst': {
          const m=b.parts.antlers>0?1:.8, t=active?clamp(b.elapsed/.25,0,1):0;
          return active?[r((40+120*t)*m-10,(40+120*t)*m+10)]:[r(30*m,170*m)];
        }
        case 'pollenVeil': return [{...circle(base,150*k),terrain:true}];
        case 'rootBind': return [{...capsule(base,q.fire,9*k),utility:true},{...circle(q.fire,22),utility:true}];
        case 'thornHedge': return [-.78,0,.78].map(a=>({...capsule(base,offset(base,aim+a,220*k),12*k),terrain:true}));
        case 'embraceOfRoots': return [sector(base,aim,90,130*k)];
        case 'springLeap': return [circle(q.target,110*k),{...r(110,230,q.target),waveWarning:true,timeToImpact:q.tele+.35}];
        case 'leafStorm': return Array.from({length:b.parts.mantle>0?3:2},(_,i) => ({
          ...sector(base,aim+i*TAU/3+(active?b.elapsed*.58:0),45,200*k),type:'wedge',inner:40*k
        }));
        case 'rootShears': return [-.58,.58].map(turn=>{
          const a=aim+turn;
          return capsule(offset(q.target,a+Math.PI,84*k),offset(q.target,a,84*k),17*k);
        });
        case 'emberFang': {
          const end=fit(offset(base,aim,(q.strike?265:240)*k),18*k,bounds);
          return [capsule(base,end,(q.strike?21:18)*k)];
        }
        case 'heartQuake': return q.strike?[r(69,151,q.target)]:[circle(q.target,67*k)];
        case 'plantRoot': return q.plantSites.map(p=>({...circle(p,PLANTED_ROOT.body*k),utility:true}));
        case 'siphonThicket': return [{...circle(q.target,SIPHON_THICKET.radius*k),terrain:true,kind:'siphonThicket',safeZones:freeLights()}];
        case 'antlerCrush': return [sector(base,aim,ANTLER_CRUSH.arc,ANTLER_CRUSH.radius*k)];
        case 'eternalSpring': case 'devouringNight': return [circle(center,bounds.r),...q.safe];
        default: return [];
      }
    }
    function getTelegraphs() {
      const q=current;
      const ongoing=hazards.filter(h=>['wave','thorn'].includes(h.kind)).map(({plan,...h})=>({
        ...h,locked:true,active:true,progress:1,timeToImpact:0,parryable:false
      }));
      for(const h of hazards)if(h.kind==='siphonThicket'&&!(q?.castId===h.castId&&b.state==='active')){
        ongoing.push({...circle(h,h.r),id:h.id,castId:h.castId,kind:h.kind,move:h.move,active:true,locked:true,
          progress:1,timeToImpact:0,parryable:false,safeZones:freeLights()});
      }
      for (const h of hazards) if (h.kind==='plantedRoot'&&h.lash) {
        const left=Math.max(0,h.lash.impactAt-b.time);
        ongoing.push({...h.lash.shape,id:h.id+':lash',objectId:h.id,castId:h.castId,move:h.move,kind:'rootLash',level:h.lash.level,
          active:h.lash.active,locked:true,parryable:false,strike:h.lashCount,timeToImpact:left,progress:clamp(1-left/PLANTED_ROOT.windup,0,1),
          safeZones:freeLights()});
      }
      if (!q || !['windup','active'].includes(b.state)) return copy(ongoing);
      const active=b.state==='active', parryable=parryableStrike(q);
      return copy([...teleShapes(q,active).map(s=>({...s,locked:true,parryable:!!parryable&&!s.safe,
        ...(q.spec.execution&&!s.safe?{execution:true,unblockable:true}:{}),
        move:q.id,castId:q.castId,strike:q.strike+1,active,progress:active?1:clamp(b.elapsed/q.tele,0,1),
        timeToImpact:active?0:Math.max(0,(s.timeToImpact ?? q.tele)-b.elapsed)})),...ongoing]);
    }
    function fireProjectiles(q) {
      for (const s of teleShapes(q)) {
        const to=point(s.x2,s.y2), from=point(s.x,s.y);
        const p={id:q.castId+':seed:'+projectiles.length,...from,to,from,r:s.r,age:0,
          duration:Math.max(STEP,distance(from,to)/360),plan:q,hit:false};
        projectiles.push(p);
        emit('projectile',{stage:'spawn',id:p.id,x:p.x,y:p.y,to,r:p.r,move:q.id,castId:q.castId});
      }
    }
    function activate(q) {
      b.state='active'; b.elapsed=0;
      emit('move',{move:q.id,stage:'active',castId:q.castId,strike:q.strike+1,duration:q.spec.active});
      if (q.spec.ultimate) emit('ultimate',{stage:'active',move:q.id,castId:q.castId,safe:copy(q.safe)});
    }
    function doActive(q) {
      const id=q.id, step=q.strike+1, shapes=teleShapes(q,true);
      if (id==='hoofBloom' || id==='springLeap') {
        const flight=q.spec.active*(id==='hoofBloom'?.65:.85);
        const progress=clamp(b.elapsed/flight,0,1);
        stepToward(q.target,distance(q.origin,q.target)/flight);
        b.lift=Math.sin(progress*Math.PI)*20*k;
        if (progress>=1 && !q.fired) {
          q.fired=true; b.lift=0;
          hit(q,circle(b,id==='hoofBloom'?55*k:110*k),q.spec.damage,step);
          emit('land',{move:id,castId:q.castId,strike:step});
          if (id==='hoofBloom') addHazard(circle(b,31*k),'blossom',3,q,{slow:.2});
          else addHazard(ring(b,110*k,130*k),'wave',.95,q,{plan:q,armedAt:b.time+.35});
        }
        return;
      }
      if (id==='bloomBurst' || id==='leafStorm') {
        const key=id==='leafStorm'?Math.floor((b.elapsed+EPS)/.5):1;
        for (const shape of shapes) hit(q,shape,q.spec.damage,key);
        return;
      }
      if (q.fired || b.elapsed+.00001<Math.min(.042,q.spec.active/2)) return;
      q.fired=true;
      switch (id) {
        case 'seedVolley': fireProjectiles(q); break;
        case 'pollenVeil': addHazard(shapes[0],'pollen',5,q,{damagePerSecond:4,status:'drowse',statusT:1.5,slow:.2}); break;
        case 'thornHedge': for (const s of shapes) addHazard(s,'thorn',6,q,{touchDamage:20,plan:q}); break;
        case 'rootBind':
          if (q.fire.state==='free' && freeCount()>=3 &&
              accessToLights(player,freeLights().filter(l=>l.id!==q.fire.id+':light')).length>=2) {
            q.fire.state='bound'; q.fire.knotHp=q.fire.knotMax;
            emit('fireBound',{id:q.fire.id,x:q.fire.x,y:q.fire.y});
          }
          break;
        case 'eternalSpring':
          if (!q.safe.some(s=>safeContains(s,player))) hit(q,shapes[0],54,1,{status:'stasis',statusT:1.2,safeZones:copy(q.safe)});
          break;
        case 'devouringNight':
          nextUlt=b.time+REBIRTH.ultimateInterval;
          releaseNight(q,shapes[0]);
          break;
        case 'rootSnare':
          hit(q,shapes[0],18,step,{status:'bind',statusT:.9});
          addHazard(shapes[0],'vine',3,q);
          break;
        case 'rootShears':
          for (const shape of shapes) hit(q,shape,q.spec.damage,step);
          break;
        case 'plantRoot':
          plantRoots(q);
          break;
        case 'siphonThicket':
          addHazard(shapes[0],'siphonThicket',SIPHON_THICKET.life,q,{castId:q.castId,damagePerSecond:SIPHON_THICKET.damagePerSecond});
          break;
        case 'antlerCrush':
          if(player&&sight(q.origin,player,0))hit(q,shapes[0],q.spec.damage,step,{parryable:true});
          break;
        default: hit(q,shapes[0],q.spec.damage,step,{parryable:parryableStrike(q)});
      }
    }
    function tickTerrain() {
      for (const p of projectiles.slice()) {
        p.age+=STEP;
        const t=clamp(p.age/p.duration,0,1), from=point(p.x,p.y);
        let to=point(p.from.x+(p.to.x-p.from.x)*t,p.from.y+(p.to.y-p.from.y)*t);
        let ends=t>=1;
        if (obstacles().some(o=>o.blocksProjectiles!==false && segmentDistance(o,from,to)<=o.r+p.r)) { to=from; ends=true; }
        const resolved=hooks.resolveProjectile?.({from:{...from},to:{...to},radius:p.r});
        if (finitePoint(resolved) && distance(from,resolved)<=distance(from,to)+.05) {
          to=resolved; ends ||= !!resolved.hit;
        }
        if (!p.hit) p.hit=hit(p.plan,capsule(from,to,p.r),16,p.id);
        p.x=to.x; p.y=to.y;
        emit('projectile',{stage:'step',id:p.id,x:p.x,y:p.y,r:p.r,move:p.plan.id});
        if (ends) {
          projectiles=projectiles.filter(z=>z!==p);
          emit('projectile',{stage:'impact',id:p.id,x:p.x,y:p.y});
          addHazard(circle(p,30*k),'sprout',4,p.plan,{damagePerSecond:8});
        }
      }
      for (const h of hazards.slice()) {
        if (b.time>=h.expires-EPS) { fadeHazard(h,'expired'); continue; }
        if (h.kind==='plantedRoot') tickRoot(h);
        if (h.kind==='thorn') { const {plan,...shape}=h; hit(plan,shape,h.touchDamage,h.id); }
        if (h.kind==='wave' && b.time>=h.armedAt-EPS) {
          const t=clamp((b.time-h.armedAt)/.60,0,1);
          h.inner=(110+105*t)*k; h.outer=h.inner+15*k; h.r=(h.inner+h.outer)/2; h.width=h.outer-h.inner;
          const {plan,...shape}=h; hit(plan,shape,20,'wave');
        }
      }
      tickGroundContacts();
    }
        function finishMove() {
      const q=current;
      emit('moveEnd',{move:q.id,castId:q.castId});
      current=null; b.move=null; b.lift=0; b.elapsed=0;
      if (q.counterId) emit('counterEnd',{attackId:q.counterId,castId:q.castId});
      if (combo && combo.index+1<combo.moves.length) {
        b.state='link'; wait=[.38,.30,.24][combo.phase-1];
        combo.linkUntil=b.time+wait+[1.05,1.30,1.55][b.phase-1];
        emit('comboLink',{comboId:combo.id,index:combo.index,duration:wait});
      } else {
        endCombo('complete'); b.state='approach'; wait=cfg.pressureAI?[.75,.5,.30][b.phase-1]:1.3;
      }
    }
    function tickMove() {
      const q=current;
      b.elapsed+=STEP;
      if (b.state==='reposition') {
        const points=q.reposition.points;
        if (points.length>2 && distance(b,points[1])<3) points.splice(1,1);
        stepToward(points[1],150*k);
        if (distance(b,points.at(-1))<4 || b.elapsed>=4) {
          const access=accessToLights(player,freeLights());
          if (access.length<2) { pendingUlt++; cancelMove('noSafeRoute'); return; }
          q.safe=access.map(x=>x.light); q.routeLength=Math.min(...access.map(x=>x.length));
          prepareStrike(q,player);
        }
        return;
      }
      if (b.state==='windup' && b.elapsed>=q.tele-EPS) activate(q);
      if (b.state==='active') {
        doActive(q);
        if (b.elapsed<q.spec.active-EPS) return;
        if (++q.strike<q.count) prepareStrike(q,player);
        else if (q.spec.ultimate) {
          b.state='fall'; b.elapsed=0; b.lift=0;
          clearTemporary('fall');
          emit('fallStart',{move:q.id,castId:q.castId,duration:4.5});
        } else {
          b.state='recovery'; b.elapsed=0; b.lift=0;
          emit('move',{move:q.id,castId:q.castId,stage:'recover',duration:q.spec.recovery});
        }
      } else if (b.state==='fall' && b.elapsed>=4.5-EPS) {
        emit('fallEnd',{castId:q.castId}); finishMove();
      } else if (b.state==='recovery' && b.elapsed>=q.spec.recovery-EPS) finishMove();
    }
    function decide() {
      if (!player || player.alive===false) return;
      if (b.huntLevel===3&&!nightReleased&&b.time>=nextNightTry&&b.time-lastSolo>=2.6) {
        if (begin('devouringNight',player)) return;
        nextNightTry=b.time+.9;
      }
      const ultDue=b.phase>=2 && (pendingUlt || b.phase===3&&b.time>=nextUlt) && b.time-lastSolo>=4;
      if (ultDue && begin('eternalSpring',player)) return;
      if (maybeEvade()) return;
      if (canChargeRooted()&&begin('antlerCrush',player)) return;
      const d=distance(b,player), reach=[110,102,95][b.phase-1]*k;
      const profile=huntProfile();
      if (profile) {
        if (d>reach && tryRush()) return;
        if (b.time-lastSolo>=profile.specialGap) {
          const moves=lastRootSpecial==='rootShears'?HUNT_AFTER_SHEARS:HUNT_MOVES;
          for (const id of moves) if (allowed(id)&&inRange(id)&&begin(id,player)) return;
        }
      }
      if (b.phase>=2 && d>130*k && d<=300*k && b.time-lastSolo>=5 && inRange('springLeap') &&
        begin('springLeap',player)) return;
      if (d>reach || !sight(b,player,3)) {
        if (tryRush()) return;
        pursue(player,reach*.84);
        if (b.time-approachSince<1.35 || !sight(b,player,3)) return;
      }
      if (b.phase>=2 && b.time-lastSolo>=5 && random()<.36) {
        const solos=b.phase===3?['leafStorm','rootBind']:['rootBind','springLeap'];
        for (const id of solos) {
          if (id!=='rootBind'&&!inRange(id)) continue;
          if (begin(id,player)) return;
        }
      }
      const eligible=Object.keys(MOVES).filter(id=>allowed(id)&&!MOVES[id].solo&&inRange(id));
      if (!eligible.length) return;
      const preference=b.phase===1?['antlerSweep','hoofBloom']:['embraceOfRoots','rootSnare','antlerSweep'];
      const opener=preference.filter(id=>eligible.includes(id)&&id!==lastOpener);
      const lead=opener.length?opener[Math.floor(random()*opener.length)]:eligible[Math.floor(random()*eligible.length)];
      lastOpener=lead;
      const follow=Object.keys(MOVES).filter(id=>allowed(id)&&!MOVES[id].solo&&id!==lead);
      const selected=[lead];
      while (follow.length && selected.length<(cfg.pressureAI?b.phase+1:1)) {
        selected.push(follow.splice(Math.floor(random()*follow.length),1)[0]);
      }
      if (selected.length>1) {
        combo={id:b.id+':combo:'+(castSerial+1),index:0,moves:selected,phase:b.phase,linkUntil:0};
        emit('comboStart',{comboId:combo.id,moves:selected.slice(),phase:b.phase});
      }
      if (begin(lead,player) && combo) emit('comboStep',{comboId:combo.id,index:0,move:lead});
    }

    function linkCombo(manual) {
      if (manual || !player) { endCombo('manual'); b.state='approach'; return; }
      if (canChargeRooted()) {
        endCombo('chargeRooted');b.state='approach';
        begin('antlerCrush',player);
        return;
      }
      const id=combo.moves[combo.index+1];
      if (inRange(id)) {
        b.state='approach';combo.index++;
        if (begin(id,player)) emit('comboStep',{comboId:combo.id,index:combo.index,move:id});
        else endCombo('unavailable');
      } else if (b.time<combo.linkUntil) pursue(player,Math.min(85*k,attackRange(id)*.75));
      else {
        endCombo('targetEscaped');
        b.state='recovery'; wait=[.75,.5,.30][b.phase-1];
        setMovement('idle');
      }
    }

    function tick(manual) {
      b.tick++; b.time=b.tick*STEP; hitboxes=[];
      for (const [id,e] of parries) if (b.time-e.time>2) parries.delete(id);
      for (const [id,e] of rootOffers) if (b.time-e.time>FOOT_ROOT.drainInterval+EPS) rootOffers.delete(id);
      for (const [id,e] of drainOffers) if (b.time-e.time>2) drainOffers.delete(id);
      if (b.dead) { Motion.step(b,STEP); return; }
      if (b.state==='rebirth') { tickRebirth(); Motion.step(b,STEP); return; }
      while (pressureHits.length && pressureHits[0]<b.time-1.4) pressureHits.shift();
      if (dodge) tickDodge(manual);
      else if (rush) tickRush(manual);
      else if (current) tickMove();
      else {
        wait-=STEP;
        if (manual) setMovement('idle');
        if (b.state==='link'&&combo) {
          if (wait<=EPS) linkCombo(manual);
        } else if (wait<=EPS) {
          b.state='approach';
          if (!manual) decide();
        } else if (!manual && b.state==='approach' && player) {
          if (canChargeRooted()) begin('antlerCrush',player);
          else if (!maybeEvade() && !tryRush()) {
            if (distance(b,player)>125*k) pursue(player);
            else circlePlayer(player);
          }
        }
      }
      if (b.state!=='fall') tickTerrain();
      tickRootDrain();
      const healed=Math.min(regrowPool,b.maxHp-b.hp,regrowRate()*STEP);
      if (healed>0) {
        regrowPool-=healed; b.hp+=healed;
        if (b.tick%30===0) emit('regrow',{stage:'heal',pool:regrowPool,rate:regrowRate(),hp:b.hp});
      }
      Motion.step(b,STEP);
    }
    function update(dt,input={}) {
      updateSerial++;
      if (input.world) world=input.world;
      if (finitePoint(input.player)) { player=input.player;trackPlayer(player); }
      visibleThreats=readThreats(input.threats);
      if (Array.isArray(input.attackResults)) {
        for (const result of input.attackResults.slice(0,16)) {
          if (typeof result?.attackId==='string' && ['hit','miss','cancelled'].includes(result.outcome) &&
             !outcomes.has(result.attackId)) remember(outcomes,result.attackId,result.outcome);
        }
      }
      if (player?.alive===false && !b.suspended && !b.dead) cancelMove('targetDefeated');
      if (Number.isFinite(dt) && dt>0 && !b.suspended) {
        acc+=clamp(dt,.004,.25);
        while (acc>=STEP-EPS) { acc-=STEP; tick(!!input.manual); }
      }
      const out=events; events=[];
      return out;
    }
    const snapshot = () => copy({
      version:VERSION,id:b.id,kind:b.kind,time:b.time,tick:b.tick,x:b.x,y:b.y,r:b.r,angle:b.angle,hp:b.hp,maxHp:b.maxHp,
      state:b.state,move:b.move,elapsed:b.elapsed,form:b.form,huntLevel:b.huntLevel,phase:b.phase,season:b.season,lift:b.lift,parts:b.parts,dead:b.dead,suspended:b.suspended,
      rebirth:getRebirthState(),
      regrow:{pool:regrowPool,rate:regrowRate(),bound:boundCount()},fires,fall:b.state==='fall'?{remaining:Math.max(0,4.5-b.elapsed)}:null,
      heartOpen:heartOpen(),castId:current?.castId||null,combo,seed,pendingUlt,nightReleased,nextUlt:Number.isFinite(nextUlt)?nextUlt:null,
      footRootRisk:footRootRisk(player?.id||'player'),
      tactics:{mode:movement,nextEvade,sidestep:dodge,rush,nextRush,counter:current?.counterId??null},
      projectiles:projectiles.map(p=>({id:p.id,x:p.x,y:p.y,r:p.r}))
    });
    return Object.assign(b,{update,takeHit,interact,cancelMove,resume,snapshot,clearHazards,getHazards,getRebirthState,
      getObstacles:()=>copy([...fires,...obstacles()]),getHurtboxes:hurtboxes,getHitboxes:()=>copy(hitboxes),
      getTelegraphs,getMouth:()=>Motion.point(b,'mouth'),startMove:begin,
      setEnvironment(value){if(dodge)endDodge('environment');if(rush)endRush('environment');world=value||{}; Object.assign(b,fit(b,b.r,bounds,obstacles())); route=null;nextRoute=0;}
    });
  }
  return {VERSION,STEP,RUSH,REBIRTH,HUNT,PLANTED_ROOT,FOOT_ROOT,SIPHON_THICKET,ANTLER_CRUSH,MOVES,PARTS,SEASONS,create,contains,safeContains,fieldContains,fitPoint:fit,pathBetween,segmentDistance};
});


/* woodspirit_mesh.js */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./woodspirit_motion.js'));else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.WoodSpiritMesh=factory(root.BIOHunter.WoodSpiritMotion);}})(typeof globalThis!=='undefined'?globalThis:this,function(Motion){
'use strict';
const xs=Array.from({length:9},(_,i)=>i*160),ys=Array.from({length:11},(_,i)=>i*128),vertices=ys.flatMap(y=>xs.map(x=>({x,y}))),faces=[];
for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){const a=j*xs.length+i,z=a+1,c=a+xs.length,d=c+1;faces.push([a,z,d],[a,d,c]);}
function jacobian(uv,p){const [a,z,c]=uv,[u,v,w]=p,den=(z.x-a.x)*(c.y-a.y)-(c.x-a.x)*(z.y-a.y);return((v.x-u.x)*(w.y-u.y)-(w.x-u.x)*(v.y-u.y))/den;}
function triangle(ctx,image,uv,p){const [u0,u1,u2]=uv,[p0,p1,p2]=p,du1=u1.x-u0.x,dv1=u1.y-u0.y,du2=u2.x-u0.x,dv2=u2.y-u0.y,den=du1*dv2-du2*dv1,dx1=p1.x-p0.x,dy1=p1.y-p0.y,dx2=p2.x-p0.x,dy2=p2.y-p0.y,a=(dx1*dv2-dx2*dv1)/den,c=(dx2*du1-dx1*du2)/den,b=(dy1*dv2-dy2*dv1)/den,d=(dy2*du1-dy1*du2)/den,e=p0.x-a*u0.x-c*u0.y,f=p0.y-b*u0.x-d*u0.y,cx=(p0.x+p1.x+p2.x)/3,cy=(p0.y+p1.y+p2.y)/3;
 ctx.save();ctx.beginPath();p.forEach((q,i)=>{const prev=p[(i+2)%3],next=p[(i+1)%3],la=Math.hypot(q.x-prev.x,q.y-prev.y)||1,lz=Math.hypot(next.x-q.x,next.y-q.y)||1,n1={x:(q.y-prev.y)/la,y:-(q.x-prev.x)/la},n2={x:(next.y-q.y)/lz,y:-(next.x-q.x)/lz},den=Math.max(.005,1+n1.x*n2.x+n1.y*n2.y),dx=(n1.x+n2.x)*.65/den,dy=(n1.y+n2.y)*.65/den,x=q.x+dx,y=q.y+dy;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.closePath();ctx.clip();ctx.transform(a,b,c,d,e,f);ctx.drawImage(image,0,0,image.width,image.height,0,0,1280,1280);ctx.restore();}
function makeRenderer(image,canvasFactory){let stats={triangles:0,inverted:0,minJacobian:0,mode:'woodspirit-deformation'},surface=null;const factory=canvasFactory||(()=>typeof document!=='undefined'?document.createElement('canvas'):new OffscreenCanvas(1,1));return{draw(ctx,rig){const points=vertices.map(v=>Motion.mapPoint(rig,v.x,v.y));if(!surface)surface=factory();const side=Math.ceil(480*rig.scale+64),quality=2,x=rig.x-side/quality/2,y=rig.y-side/quality/2;if(surface.width!==side){surface.width=side;surface.height=side;}const target=surface.getContext('2d');target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,side,side);target.setTransform(quality,0,0,quality,-x*quality,-y*quality);target.globalCompositeOperation='source-over';stats={triangles:0,inverted:0,minJacobian:Infinity,mode:'woodspirit-deformation'};for(const ids of faces){const uv=ids.map(i=>vertices[i]),p=ids.map(i=>points[i]),j=jacobian(uv,p);if(!Number.isFinite(j))continue;stats.minJacobian=Math.min(stats.minJacobian,j);if(j<=0){stats.inverted++;continue;}triangle(target,image,uv,p);stats.triangles++;}ctx.drawImage(surface,x,y,side/quality,side/quality);},getStats:()=>({...stats}),layout:{sourceSize:[1280,1280],vertices,faces,rest:Motion.REST,renderScale:Motion.SCALE}};}
return{VERSION:'1.0.0',makeRenderer,vertices,faces,jacobian};
});


/* woodspirit_vfx.js */
(function(root,factory) {
  if (typeof module==='object' && module.exports) module.exports=factory(require('./woodspirit_motion'));
  else (root.BIOHunter ??= {}).WoodSpiritVFX=factory(root.BIOHunter.WoodSpiritMotion);
})(globalThis,function(Motion) {
  'use strict';
  const TAU=Math.PI*2;
  const ready=im=>!!im && (im.naturalWidth||im.width)>0 && im.complete!==false;
  function trace(ctx,s) {
    ctx.beginPath();
    if (s.type==='ring') {
      ctx.arc(s.x,s.y,s.outer??s.r+s.width/2,0,TAU);
      ctx.moveTo(s.x+(s.inner??s.r-s.width/2),s.y);
      ctx.arc(s.x,s.y,Math.max(0,s.inner??s.r-s.width/2),0,TAU,true);
    } else if (s.type==='capsule') {
      const a=Math.atan2(s.y2-s.y,s.x2-s.x);
      ctx.arc(s.x,s.y,s.r,a+Math.PI/2,a+Math.PI*1.5);
      ctx.arc(s.x2,s.y2,s.r,a-Math.PI/2,a+Math.PI/2);
      ctx.closePath();
    } else if (s.type==='sector'||s.type==='wedge') {
      const a=s.angle-s.arc/2,z=s.angle+s.arc/2;
      ctx.moveTo(s.x+Math.cos(a)*(s.inner||0),s.y+Math.sin(a)*(s.inner||0));
      ctx.arc(s.x,s.y,s.r,a,z);
      if (s.inner) ctx.arc(s.x,s.y,s.inner,z,a,true);
      else ctx.lineTo(s.x,s.y);
      ctx.closePath();
    } else ctx.arc(s.x,s.y,s.r,0,TAU);
  }
  function flower(ctx,x,y,r,tint='#fff1ce',count=5) {
    ctx.save(); ctx.translate(x,y);ctx.fillStyle=tint;
    for(let i=0;i<count;i++) {
      ctx.rotate(TAU/count);
      ctx.beginPath();ctx.ellipse(0,-r*.65,r*.37,r*.67,0,0,TAU);ctx.fill();
    }
    ctx.beginPath();ctx.arc(0,0,r*.34,0,TAU);ctx.fillStyle='#d8a058';ctx.fill();ctx.restore();
  }
  function leaf(ctx,x,y,size,angle,color,alpha=1) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha*=alpha;
    ctx.beginPath();ctx.moveTo(-size,0);
    ctx.quadraticCurveTo(-size*.25,-size*.7,size,0);
    ctx.quadraticCurveTo(size*.04,size*.49,-size,0);
    ctx.fillStyle=color;ctx.fill();
    ctx.beginPath();ctx.moveTo(-size*.65,0);ctx.lineTo(size*.76,0);
    ctx.strokeStyle='rgba(255,241,196,.65)';ctx.lineWidth=.7;ctx.stroke();ctx.restore();
  }

  function lightArc(ctx,x,y,r,a,z,color,width,alpha=1) {
    ctx.save();ctx.globalAlpha*=alpha;ctx.lineCap='round';
    ctx.beginPath();ctx.arc(x,y,Math.max(.1,r),a,z);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.restore();
  }

  function sparks(ctx,x,y,age,reach,color,count=14) {
    for (let i=0;i<count;i++) {
      const a=i*2.399963, d=reach*age*(.38+(i%6)*.12);
      leaf(ctx,x+Math.cos(a)*d,y+Math.sin(a)*d,2.3+(i%4),a+age*3,
        i%3===0?'#ffebae':color,(1-age)*.88);
    }
  }

  function drawWhip(ctx,shape,elapsed,k) {
    const dx=shape.x2-shape.x,dy=shape.y2-shape.y,length=Math.hypot(dx,dy)||1;
    const a=Math.atan2(dy,dx),power=Math.min(1,elapsed/.048), fade=Math.min(1,(.23-elapsed)/.09);
    ctx.save();trace(ctx,shape);ctx.clip();ctx.translate(shape.x,shape.y);ctx.rotate(a);
    for (let e=0;e<3;e++) {
      const side=e===1?-1:1,spread=e===0?9:13,reach=length*power*(e===0?1:.84);
      ctx.beginPath();ctx.moveTo(0,0);
      ctx.bezierCurveTo(reach*.27,spread*side,reach*.60,-spread*side,reach,spread*.32*side);
      ctx.strokeStyle='#301f33';ctx.globalAlpha=Math.max(0,fade)*.94;ctx.lineWidth=(e===0?14:7)*k;ctx.lineCap='round';ctx.stroke();
      const gradient=ctx.createLinearGradient(0,0,Math.max(1,reach),0);
      gradient.addColorStop(0,'#8e563b');gradient.addColorStop(.65,'#b99548');gradient.addColorStop(1,'#ffe6a1');
      ctx.strokeStyle=gradient;ctx.lineWidth=(e===0?8:3)*k;ctx.stroke();
    }
    for(let i=1;i<=13;i++){
      const u=i/14,x=length*power*u,y=Math.sin(i*.86+elapsed*20)*10;
      leaf(ctx,x,y,6*k,(i%2?.6:-.6),'#aac66c',Math.max(0,fade)*.87);
    }
    ctx.restore();
  }

  function drawRake(ctx,s,b,k) {
    const t=Math.min(1,b.elapsed/.16), hue=s.move==='embraceOfRoots'?'#f2b96c':'#dbe9a3';
    ctx.save();trace(ctx,s);ctx.clip();ctx.globalAlpha=.85;
    const g=ctx.createRadialGradient(s.x,s.y,s.r*.36,s.x,s.y,s.r);
    g.addColorStop(0,'rgba(228,218,135,0)');g.addColorStop(1,'rgba(241,216,150,.4)');
    ctx.fillStyle=g;ctx.fillRect(s.x-s.r,s.y-s.r,s.r*2,s.r*2);
    const start=s.angle-s.arc/2, end=start+s.arc*Math.max(.06,t);
    for(let i=0;i<4;i++){
      lightArc(ctx,s.x,s.y,s.r*(.68+.085*i),start+i*.025,end,hue,(5-i*.8)*k,.83-i*.12);
    }
    for(let i=0;i<16;i++){
      const a=start+s.arc*((i*.618+t*.45)%1),d=s.r*(.52+(i%5)*.092);
      leaf(ctx,s.x+Math.cos(a)*d,s.y+Math.sin(a)*d,5*k,a+1.27,i%3?'#c4d17c':'#ffe4a1',.74);
    }
    ctx.restore();
  }

  function drawStorm(ctx,shapes,b,k) {
    ctx.save();
    for (const s of shapes) {
      trace(ctx,s);ctx.save();ctx.clip();
      const inner=s.inner||0,span=s.r-inner;
      for(let i=0;i<18;i++){
        const p=(b.elapsed*1.4+i*.41)%1,a=s.angle+s.arc*(.83*((i*.618)%1)-.415);
        const d=inner+span*(.2+.77*p),x=s.x+Math.cos(a)*d,y=s.y+Math.sin(a)*d;
        leaf(ctx,x,y,(4+i%5)*k,a+1.45,i%4===0?'#ffedb0':i%2?'#e7aa5a':'#c68050',.82);
      }
      for(let i=1;i<=3;i++)lightArc(ctx,s.x,s.y,inner+span*i/3,s.angle-s.arc*.41,s.angle+s.arc*.43,'#f4c481',2.2*k,.6);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawSpring(ctx,b,shapes) {
    const s=shapes.find(p=>!p.safe);
    if (!s) return;
    const safe=shapes.filter(p=>p.safe), active=b.state==='active';
    const pressure=active?1:s.progress||0;
    ctx.save();trace(ctx,s);
    for(const light of safe){
      ctx.moveTo(light.x+light.r,light.y);ctx.arc(light.x,light.y,light.r,0,TAU,true);
    }
    ctx.clip('evenodd');
    const flood=Math.min(1,b.elapsed/.46),r=s.r,k=b.config.scale;
    for(let i=0;i<6;i++){
      const span=active?((i*.267+flood*.95)%1):(.26+i*.12);
      const color=active?'#fbd596':'#e0c976';
      lightArc(ctx,s.x,s.y,r*span,0,TAU,color,(active?9:2.4)*k,(active?.32:.21)*(1-span*.45));
    }
    for (let i=0;i<(active?104:60);i++) {
      const a=i*2.399963+b.time*.09,dist=r*Math.sqrt(((i*.618034+.075*b.time)%1)*.9);
      const x=s.x+Math.cos(a)*dist,y=s.y+Math.sin(a)*dist;
      const pulse=(Math.sin(b.time*4+i*.9)+1)*.5;
      if (i%4===0){
        ctx.globalAlpha=(active?.71:.34)*(.32+pressure*.68);
        flower(ctx,x,y,(2+pulse*5.2)*k,active?'#fff0c5':'#ffe1a1');
        ctx.globalAlpha=1;
      } else leaf(ctx,x,y,(2+pulse*5.2)*k,a+pulse,active?'#f0be74':'#d2bf81',(.12+pressure*.42)*(.4+pulse*.6));
    }
    ctx.restore();
    if(!active) {
      const antlers=Motion.point(b,'antlers');
      sparks(ctx,antlers.x,antlers.y,(b.time*.66)%1,48*k,'#d8db89',17);
    }
  }

  function drawHuntStrike(ctx,shape,b,k) {
    const active=shape.active, opacity=active?.92:.16+.33*shape.progress;
    ctx.save();trace(ctx,shape);ctx.clip();ctx.globalAlpha=opacity;
    if (shape.type==='capsule') {
      const dx=shape.x2-shape.x,dy=shape.y2-shape.y,a=Math.atan2(dy,dx);
      const reach=Math.hypot(dx,dy), spike=shape.move==='emberFang';
      const extension=active?Math.min(1,.25+b.elapsed/.10):1;
      ctx.translate(shape.x,shape.y);ctx.rotate(a);
      ctx.lineCap='round';
      for(let layer=0;layer<2;layer++) {
        ctx.beginPath();ctx.moveTo(0,0);
        for(let i=1;i<=12;i++) {
          const x=reach*extension*i/12, sway=spike?3:shape.r*.34;
          ctx.lineTo(x,Math.sin(i*1.64)*sway*k);
        }
        ctx.strokeStyle=layer?(spike?'#ffc68c':'#eb6f49'):'#32141b';
        ctx.lineWidth=(layer?(spike?4:5):(spike?13:17))*k;ctx.stroke();
      }
      if(active)for(let i=1;i<13;i++){
        const x=reach*extension*i/13, y=Math.sin(i*3.1+b.elapsed*11)*shape.r*.65;
        leaf(ctx,x,y,(spike?7:10)*k,spike?.1:(i%2?.77:-.77),i%3?'#eb7353':'#ffe3a1',.82);
      }
    } else {
      const start=shape.inner??3*k,end=shape.outer??shape.r;
      const thickness=end-start;
      for(let i=0;i<4;i++) {
        const t=(i+.25+(active?b.elapsed*2:0))/4;
        lightArc(ctx,shape.x,shape.y,start+thickness*t,0,TAU,i%2?'#fc8453':'#ffbc75',(4-i*.68)*k);
      }
      for(let i=0;i<24;i++){
        const a=i*2.399963+b.elapsed*.52;
        const d=start+thickness*(.15+(i%7)*.111);
        leaf(ctx,shape.x+Math.cos(a)*d,shape.y+Math.sin(a)*d,(4+i%4)*k,a,i%3?'#ce553f':'#ffe6b1',.89);
      }
    }
    ctx.restore();
  }

  function drawDevouringNight(ctx,shapes,b) {
    const arena=shapes.find(s=>s.execution);
    if (!arena) return;
    const {x,y,r,progress,active}=arena,k=b.config.scale,center=Motion.point(b,'heart');
    const surge=active?Math.min(1,b.elapsed/.6):0;
    ctx.save();
    trace(ctx,arena);
    for (const f of shapes.filter(s=>s.safe)) {ctx.moveTo(f.x+f.r,f.y);ctx.arc(f.x,f.y,f.r,0,TAU,true);}
    ctx.clip('evenodd');
    const shade=ctx.createRadialGradient(center.x,center.y,10,center.x,center.y,r*1.28);
    shade.addColorStop(0,active?'rgba(99,33,93,.54)':'rgba(113,44,104,.17)');
    shade.addColorStop(.58,'rgba(41,16,53,.63)');
    shade.addColorStop(1,'rgba(9,6,20,.91)');
    ctx.globalAlpha=active?.90-surge*.28:.43+.43*progress;
    ctx.fillStyle=shade;ctx.fillRect(x-r,y-r,r*2,r*2);
    for (let i=0;i<17;i++) {
      const angle=i*TAU/17+b.time*.043,reach=r*(active?1.6:.29+progress*.96)*(1+i%4*.079);
      ctx.beginPath();ctx.moveTo(center.x,center.y);
      for (let j=1;j<=10;j++) {
        const t=j/10,a=angle+Math.sin(j*1.68+i)*.084*t;
        ctx.lineTo(center.x+Math.cos(a)*reach*t,center.y+Math.sin(a)*reach*t);
      }
      ctx.lineCap='round';ctx.lineJoin='round';
      ctx.strokeStyle='#1d0a27';ctx.lineWidth=(active?16:8)*k;ctx.stroke();
      ctx.strokeStyle=i%3?'#b66aab':'#f3a7d1';ctx.lineWidth=(active?3.8:1.8)*k;ctx.stroke();
    }
    if (active) for(let i=0;i<4;i++){
      const front=(surge*1.36-i*.105)*r;
      if(front>0)lightArc(ctx,center.x,center.y,front,0,TAU,i?'#b26bc4':'#ffcbec',(12-i*2.1)*k,.82);
    }
    for(let i=0;i<80;i++){
      const a=i*2.399963+b.time*.08,dist=r*Math.sqrt(((i*.618+b.time*.08)%1)*.96);
      leaf(ctx,x+Math.cos(a)*dist,y+Math.sin(a)*dist,(3+i%4)*k,a+.82,
        i%5?'#d196d4':'#ffdbeb',.42+progress*.24);
    }
    ctx.restore();
  }

  function drawRebornAttack(ctx,s,b,k) {
    const hot=s.active,wind=s.progress??0,phase=Math.min(1,b.elapsed/.23);
    const glow=hot?'#ffc788':'#e28bb0',edge=hot?'#e34d64':'#8d3559';
    ctx.save();trace(ctx,s);ctx.clip();ctx.lineCap='round';
    if(s.type==='capsule'){
      const dx=s.x2-s.x,dy=s.y2-s.y,d=Math.hypot(dx,dy);
      ctx.translate(s.x,s.y);ctx.rotate(Math.atan2(dy,dx));
      ctx.beginPath();ctx.moveTo(0,0);
      for(let i=1;i<=12;i++)ctx.lineTo(d*i/12,Math.sin(i*1.58+b.time*7)*s.r*.52);
      ctx.globalAlpha=hot?.80:.27+.33*wind;
      ctx.strokeStyle='#3c142d';ctx.lineWidth=11*k;ctx.stroke();
      ctx.strokeStyle=edge;ctx.lineWidth=6*k;ctx.stroke();
      ctx.strokeStyle=glow;ctx.lineWidth=2*k;ctx.stroke();
      for(let i=1;i<10;i++){
        const spot=(i/10+b.time*.74)%1;
        leaf(ctx,d*spot,Math.cos(i*1.9)*s.r*.61,(3+i%3)*k,.34,glow,.82);
      }
    } else {
      const a=s.angle===undefined?0:s.angle-s.arc/2,z=s.angle===undefined?TAU:s.angle+s.arc/2;
      const inner=s.inner??0,outer=s.outer??s.r;
      const range=outer-inner;
      const tint=ctx.createRadialGradient(s.x,s.y,Math.max(0,inner),s.x,s.y,outer);
      tint.addColorStop(0,'rgba(69,15,40,0)');
      tint.addColorStop(.58,'rgba(95,23,52,.18)');
      tint.addColorStop(1,hot?'rgba(194,58,85,.47)':'rgba(118,48,78,.27)');
      ctx.globalAlpha=hot?.94:.35+.52*wind;
      ctx.fillStyle=tint;ctx.fillRect(s.x-outer,s.y-outer,outer*2,outer*2);
      const end=hot?a+(z-a)*Math.min(1,.43+phase):z;
      for(let i=0;i<3;i++) {
        lightArc(ctx,s.x,s.y,inner+range*(.72+i*.096),a,end,i===1?glow:edge,(hot?5-i:1.65)*k);
      }
      for(let i=0;i<10;i++){
        const a0=a+(z-a)*((i*.618+b.time*.32)%1),d=inner+range*(.48+(i%4)*.12);
        leaf(ctx,s.x+Math.cos(a0)*d,s.y+Math.sin(a0)*d,(hot?6:3.2)*k,a0+1.42,i%2?glow:edge,.82);
      }
    }
    ctx.restore();
  }

  function drawAntlerCrush(ctx,s,b,k) {
    const horn=Motion.point(b,'antlers'),charge=s.progress,age=Math.min(1,b.elapsed/.24);
    const from=s.angle-s.arc/2,to=s.angle+s.arc/2;
    ctx.save();ctx.beginPath();ctx.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);ctx.clip();
    if(!s.active){
      const r=(23+35*charge)*k;
      const suction=ctx.createRadialGradient(horn.x,horn.y,0,horn.x,horn.y,r);
      suction.addColorStop(0,'rgba(255,232,176,.86)');suction.addColorStop(.27,'rgba(255,147,82,.52)');
      suction.addColorStop(1,'rgba(173,58,64,0)');
      ctx.beginPath();ctx.arc(horn.x,horn.y,r,0,TAU);ctx.fillStyle=suction;ctx.fill();
      for(let i=0;i<21;i++){
        const t=(b.time*1.19+i*.618)%1,a=i*2.399963+t*2.1;
        const d=(11+(1-t)*(36+35*charge))*k;
        leaf(ctx,horn.x+Math.cos(a)*d,horn.y+Math.sin(a)*d,(3+i%4)*k,a,'#ffd294',.29+.65*charge);
      }
      lightArc(ctx,horn.x,horn.y,(19+20*(1-charge))*k,0,TAU,'#ffbf98',2*k,.42+.54*charge);
    }
    trace(ctx,s);ctx.clip();
    const reach=s.r*(s.active?.44+.56*age:.78+.22*charge);
    const hue=s.active?'#ffdfaa':'#f6b086';
    for(let i=0;i<4;i++){
      const distance=reach*(.53+i*.145);
      lightArc(ctx,s.x,s.y,distance,from+.045*i,to-.045*i,'#65233b',(s.active?10:4)*k,.66);
      lightArc(ctx,s.x,s.y,distance,from+.045*i,to-.045*i,hue,(s.active?3.5:1.5)*k,s.active?.95:.36+.46*charge);
    }
    if(s.active)for(let i=0;i<33;i++){
      const a=from+(to-from)*((i*.618)%1),d=reach*(.3+(i%8)*.09);
      leaf(ctx,s.x+Math.cos(a)*d,s.y+Math.sin(a)*d,(4+i%5)*k,a,i%3?'#f78672':'#ffe6b9',.86);
    }
    ctx.restore();
  }

  function drawThicket(ctx,s,time) {
    const {x,y,r,active}=s;
    ctx.save();
    trace(ctx,s);ctx.clip();
    for(const f of s.safeZones){ctx.moveTo(f.x+f.r,f.y);ctx.arc(f.x,f.y,f.r,0,TAU,true);}
    ctx.clip('evenodd');
    const floor=ctx.createRadialGradient(x,y,r*.14,x,y,r);
    floor.addColorStop(0,active?'rgba(39,16,49,.52)':'rgba(61,32,61,.18)');
    floor.addColorStop(.68,'rgba(112,41,93,.34)');floor.addColorStop(1,'rgba(204,105,170,.42)');
    ctx.fillStyle=floor;ctx.fillRect(x-r,y-r,2*r,2*r);
    for(let i=0;i<18;i++){
      const a=i*TAU/18+time*.08,rim=r*.98,tip=r*(.4+(i%4)*.095);
      ctx.beginPath();ctx.moveTo(x+Math.cos(a)*rim,y+Math.sin(a)*rim);
      ctx.quadraticCurveTo(x+Math.cos(a+.17)*r*.79,y+Math.sin(a+.17)*r*.79,x+Math.cos(a+.04)*tip,y+Math.sin(a+.04)*tip);
      ctx.lineCap='round';ctx.strokeStyle='#321b35';ctx.lineWidth=6;ctx.stroke();
      ctx.strokeStyle=active?'#cb7fae':'#c79cba';ctx.globalAlpha=active?.76:.44;ctx.lineWidth=1.5;ctx.stroke();ctx.globalAlpha=1;
      leaf(ctx,x+Math.cos(a+.05)*tip,y+Math.sin(a+.05)*tip,active?6:4,a+1.7,i%3?'#c886be':'#f7c6a6',.72);
    }
    lightArc(ctx,x,y,r-1.5,0,TAU,'#f4b1d8',3.5,.92);
    lightArc(ctx,x,y,r*.91,time*.25,time*.25+TAU*.81,'#d284b3',1.4,.78);
    ctx.restore();
  }

  function drawSiphonFlow(ctx,b,e,t) {
    const heart=Motion.point(b,'heart'),dx=heart.x-e.x,dy=heart.y-e.y;
    const distance=Math.hypot(dx,dy),k=b.config.scale;
    const bend=Math.min(25, distance*.24),nx=distance?-dy/distance:0,ny=distance?dx/distance:0;
    ctx.save();
    ctx.lineCap='round';ctx.globalAlpha=Math.min(1,t*5)*(1-t);
    ctx.beginPath();ctx.moveTo(e.x,e.y);
    ctx.quadraticCurveTo(e.x+dx*.54+nx*bend,e.y+dy*.54+ny*bend,heart.x,heart.y);
    ctx.strokeStyle='#234b3d';ctx.lineWidth=9*k;ctx.stroke();
    ctx.strokeStyle='#b7fabc';ctx.lineWidth=2.4*k;ctx.stroke();
    for(let i=0;i<4;i++){
      const u=Math.max(0,t-i*.13),wave=2*u*(1-u)*bend;
      leaf(ctx,e.x+dx*u+nx*wave,e.y+dy*u+ny*wave,(7-i)*k,Math.atan2(dy,dx),
        i%2?'#89e8a8':'#f4ffd0',1-i*.17);
    }
    ctx.globalAlpha=1;
    lightArc(ctx,heart.x,heart.y,(11+27*t)*k,0,TAU,'#bdf3b3',2.4*k,1-t);
    ctx.restore();
  }

  function drawFootRoots(ctx,p,remaining,duration,time) {
    if(!(remaining>0&&duration>0))return;
    const k=(p.r||14)/14,elapsed=duration-remaining,grow=Math.min(1,.45+elapsed*5),fade=Math.min(1,remaining*6);
    ctx.save();ctx.translate(p.x,p.y);ctx.scale(k,k);ctx.globalAlpha=fade;
    ctx.strokeStyle='#261424';ctx.lineWidth=5;
    ctx.beginPath();ctx.ellipse(0,4,22,16,0,0,TAU);ctx.stroke();
    lightArc(ctx,0,1,24,-Math.PI/2,-Math.PI/2+TAU*remaining/duration,'#ffcf91',2.5);
    ctx.lineCap='round';
    for(const side of [-1,1]){
      ctx.beginPath();ctx.moveTo(side*23,12);
      ctx.bezierCurveTo(side*7,16,-side*15,12,-side*9,-4*grow);
      ctx.bezierCurveTo(-side*7,-11*grow,side*19,-9*grow,side*11,-16*grow);
      ctx.strokeStyle='#381427';ctx.lineWidth=8;ctx.stroke();
      ctx.strokeStyle='#b95757';ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle='#ffb87e';ctx.lineWidth=1.4;ctx.stroke();
    }
    for(let i=0;i<8;i++){
      const a=i*2.39996+time*.56,d=20+i%3*3;
      leaf(ctx,Math.cos(a)*d,Math.sin(a)*d*.64-4,3.2,a,'#e894b0',.88);
    }
    ctx.restore();
  }

  function drawRootLash(ctx,s,k) {
    ctx.save();trace(ctx,s);ctx.clip();
    for(const z of s.safeZones){ctx.moveTo(z.x+z.r,z.y);ctx.arc(z.x,z.y,z.r,0,TAU,true);}
    ctx.clip('evenodd');
    const extension=s.active?1:.29+.37*s.progress;
    const head=s.angle+s.arc*.43*(s.active?-1:1),reach=s.r*extension;
    ctx.translate(s.x,s.y);ctx.rotate(head);
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(reach*.37,15*k,reach,-5*k);
    ctx.lineCap='round';ctx.strokeStyle='#3b1821';ctx.lineWidth=17*k;ctx.stroke();
    const color=s.level===3?'#ec97df':s.level===2?'#ffb365':'#ef9157';
    ctx.strokeStyle=s.active?color:'#ac6a50';ctx.lineWidth=7*k;ctx.stroke();
    if(s.active)for(let i=1;i<12;i++){
      const a=(i/12-.5)*s.arc*.85;
      leaf(ctx,Math.cos(a)*reach*.76,Math.sin(a)*reach*.76,(5+i%4)*k,a,color,.92);
    }
    ctx.restore();
  }

  function drawLiveEffects(ctx,b,s) {
    const all=b.getTelegraphs(),shapes=all.filter(h=>h.move===b.move),k=b.config.scale;
    if(b.form===2&&b.move&&!['eternalSpring','devouringNight','rootShears','emberFang','heartQuake','siphonThicket','antlerCrush'].includes(b.move)){
      ctx.save();ctx.beginPath();ctx.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);ctx.clip();
      for(const shape of shapes)if(!shape.safe&&shape.kind!=='rootLash')drawRebornAttack(ctx,shape,b,k);
      ctx.restore();
    }
    const roots=all.filter(h=>h.kind==='rootLash');
    if(roots.length){
      ctx.save();ctx.beginPath();ctx.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);ctx.clip();
      for(const root of roots)drawRootLash(ctx,root,k);
      ctx.restore();
    }
    if(b.move==='eternalSpring'&&['windup','active'].includes(b.state))drawSpring(ctx,b,shapes);
    if(b.move==='devouringNight'&&shapes.length)drawDevouringNight(ctx,shapes,b);
    if(b.move==='antlerCrush'&&shapes.length)drawAntlerCrush(ctx,shapes[0],b,k);
    if(['rootShears','emberFang','heartQuake'].includes(b.move)) {
      ctx.save();ctx.beginPath();ctx.arc(b.bounds.cx,b.bounds.cy,b.bounds.r,0,TAU);ctx.clip();
      for(const shape of shapes)drawHuntStrike(ctx,shape,b,k);
      ctx.restore();
    }
    if(b.state==='active'&&shapes.length){
      if(b.move==='vineLash')drawWhip(ctx,shapes[0],b.elapsed,k);
      if(['antlerSweep','embraceOfRoots'].includes(b.move))drawRake(ctx,shapes[0],b,k);
      if(b.move==='leafStorm')drawStorm(ctx,shapes,b,k);
      if(b.move==='bloomBurst') {
        const wave=shapes[0];
        for(let i=0;i<14;i++){
          const a=i*TAU/14+b.elapsed*2;
          flower(ctx,wave.x+Math.cos(a)*wave.r,wave.y+Math.sin(a)*wave.r,5.5*k,'#ffefb9');
        }
      }
    }
    const rush=s.tactics?.rush;
    if(rush && rush.stage==='windup'){
      const age=b.time-rush.start,a=Math.atan2(rush.to.y-rush.from.y,rush.to.x-rush.from.x);
      const color=b.form===2?'#ffba87':'#dce599';
      for(let i=1;i<=5;i++){
        const t=i/6,x=rush.from.x+(rush.to.x-rush.from.x)*t,y=rush.from.y+(rush.to.y-rush.from.y)*t;
        leaf(ctx,x,y,(6+i*.8)*k,a,color,.35+age*2);
      }
      lightArc(ctx,rush.to.x,rush.to.y,25*k,0,TAU,color,2,.75);
    }
  }


  function create() {
    let images={},flashes=[],feet=[],wake=[],lastWalk=null,lastWake=null,lastHp=null;
    const seen=new Set();
    function observe(b,events=[]) {
      flashes=flashes.filter(e=>b.time-e.time<e.life);
      wake=wake.filter(e=>b.time-e.time<.33);
      const moving=b.snapshot().tactics;
      if (['pursue','evade','retreat','rush'].includes(moving.mode) && (!lastWake || Math.hypot(b.x-lastWake.x,b.y-lastWake.y)>14)) {
        wake.push({x:b.x,y:b.y,angle:b.angle,time:b.time,phase:b.phase,hunt:b.huntLevel,rush:moving.mode==='rush'});
        lastWake={x:b.x,y:b.y};
      }
      feet=feet.filter(e=>b.time-e.time<2.2);
      for(const e of events) {
        if(seen.has(e.eventId))continue;
        seen.add(e.eventId);
        if(seen.size>800)seen.delete(seen.values().next().value);
        if(e.type==='rootDrainHeal') {flashes.push({...e,life:.52});continue;}
        if(['cancel','death'].includes(e.type)||e.type==='rebirth'&&e.stage==='start') { flashes=[];feet=[];wake=[];lastWake=null;continue; }
        if(b.state==='rebirth')continue;
        if(e.type==='move'&&e.stage==='active'&&e.move!=='siphonThicket'||['land','fireFreed','fireBound','fallStart','partBreak','regrow','sidestep','huntRush','counterStart'].includes(e.type)) {
          if(e.type==='regrow'&&e.stage==='heal'||['sidestep','huntRush'].includes(e.type)&&e.stage!=='land') continue;
          const located=['rootSnare','hoofBloom','springLeap'].includes(e.move)
            ? b.getTelegraphs().find(t=>t.move===e.move&&t.type==='circle') : null;
          flashes.push({...e,...(e.type==='huntRush'?{x:e.to.x,y:e.to.y}:{}),...(located&&e.type==='move'?{x:located.x,y:located.y}:{}),life:e.type==='fallStart'?1.2:.72,
            family:['rootBind','rootSnare','thornHedge','eternalSpring'].includes(e.move)||e.type==='fireBound'?'sap':'bloom'});
        }
      }
      if(!lastWalk) lastWalk={x:b.x,y:b.y};
      if(!b.dead && !b.lift && Math.hypot(b.x-lastWalk.x,b.y-lastWalk.y)>32) {
        const hoof=Object.keys(Motion.REST.legs)[feet.length%4],p=Motion.point(b,hoof);
        feet.push({...p,time:b.time});lastWalk={x:b.x,y:b.y};
      }
      if(feet.length>30) feet=feet.slice(-30);
      if(flashes.length>60) flashes=flashes.slice(-60);
      lastHp=b.hp;
    }
    function drawAtlas(ctx, name, frame, x, y, size) {
      const image=images[name];
      if(!ready(image)) return false;
      ctx.drawImage(image,(frame%4)*256,Math.floor(frame/4)*256,256,256,x-size/2,y-size/2,size,size);
      return true;
    }
    function draw(ctx,b) {
      const k=b.config.scale;
      ctx.save();
      for(const p of feet) {
        ctx.globalAlpha=Math.max(0,1-(b.time-p.time)/2.2)*.85;
        flower(ctx,p.x,p.y,5*k);
      }
      ctx.globalAlpha=1;
      const snapshot=b.snapshot();
      drawLiveEffects(ctx,b,snapshot);
      for (const p of wake) {
        const age=Math.min(1,(b.time-p.time)/.33),alpha=(1-age)*.68;
        const color=p.hunt===3?'#ff9d65':p.hunt?'#f17c54':p.phase===3?'#df9b59':'#a9cf7e';
        for(let i=-1;i<=1;i++){
          const a=p.angle+Math.PI+i*.52,d=(6+age*31)*k;
          leaf(ctx,p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,(p.rush?11:6)*k,a,color,alpha);
        }
      }
      for(const e of flashes) {
        const t=Math.max(0,(b.time-e.time)/e.life);
        if(t>=1)continue;
        if(e.type==='rootDrainHeal'){drawSiphonFlow(ctx,b,e,t);continue;}
        ctx.save();ctx.globalAlpha=1-t;
        const row=e.move==='rootBind'?1:e.move==='thornHedge'?2:e.move==='eternalSpring'?3:e.move==='seedVolley'?2:e.move==='leafStorm'?1:0;
        if(!drawAtlas(ctx,e.family,row*4+Math.min(3,Math.floor(t*4)),e.x,e.y,(80+180*t)*k)) {
          ctx.strokeStyle=e.family==='sap'?'#dda75f':'#f5eac3';ctx.lineWidth=3;
          ctx.beginPath();ctx.arc(e.x,e.y,(18+70*t)*k,0,TAU);ctx.stroke();
          for(let i=0;i<12;i++) {
            const a=i*TAU/12+t;
            flower(ctx,e.x+Math.cos(a)*t*94*k,e.y+Math.sin(a)*t*94*k,4*k,e.family==='sap'?'#dba35c':'#f8e8b9');
          }
        }
        if (['land','huntRush','sidestep','counterStart','fireFreed'].includes(e.type)) {
          const reach=(e.move==='springLeap'?122:e.type==='huntRush'?71:57)*k;
          lightArc(ctx,e.x,e.y,(8+reach*t),0,TAU,'#ecdfa9',3*k,1-t);
          sparks(ctx,e.x,e.y,t,reach,'#adc66c',e.move==='springLeap'?24:13);
        }
        ctx.restore();
      }
      if(b.move==='rootBind' && b.state==='windup') {
        const root=b.getTelegraphs().find(t=>t.move==='rootBind'&&t.type==='capsule');
        if(root){
          const extent=Math.max(.03,root.progress);
          ctx.lineCap='round';
          for(let i=0;i<3;i++){
            ctx.beginPath();ctx.moveTo(root.x,root.y);
            for(let u=.04;u<extent+.04;u+=.04){
              const t=Math.min(u,extent),curve=Math.sin(t*25+i*2+b.time*7)*6;
              ctx.lineTo(root.x+(root.x2-root.x)*t+curve,root.y+(root.y2-root.y)*t-curve*.45);
            }
            ctx.strokeStyle=['#3a302a','#805b42','#d9b174'][i];ctx.lineWidth=7-i*2.7;ctx.stroke();
          }
        }
      }
      if(b.phase===3 || b.state==='fall') {
        for(let i=0;i<(b.state==='fall'?20:9);i++) {
          const f=(b.time*.7+i*.618)%1,a=i*2.39996+f*2+radians(b.angle);
          ctx.save();ctx.translate(b.x+Math.cos(a)*(10+80*f)*k,b.y+Math.sin(a)*(10+80*f)*k);
          ctx.rotate(a);ctx.globalAlpha=.9*(1-f);ctx.fillStyle=b.form===2?(i%3===0?'#ffc07b':'#c96a93'):(i%3===0?'#edb35f':'#a7b86b');
          ctx.beginPath();ctx.ellipse(0,0,5*k,2.1*k,0,0,TAU);ctx.fill();ctx.restore();
        }
      }
      if (snapshot.regrow.pool>0 && snapshot.regrow.rate>0) {
        const p=Motion.point(b,'mantle');
        ctx.globalAlpha=.45+.2*Math.sin(b.time*8);ctx.fillStyle='#ffc56e';
        ctx.beginPath();ctx.ellipse(p.x+6,p.y+3,6*k,3*k,b.angle,0,TAU);ctx.fill();
      }
      if (snapshot.heartOpen&&!b.dead) {
        const h=Motion.point(b,'heart');
        ctx.globalAlpha=.85;ctx.strokeStyle='#ffdda0';ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(h.x,h.y,(15+Math.sin(b.time*8)*3)*k,0,TAU);ctx.stroke();
      }
      for (const p of snapshot.projectiles) {
        ctx.globalAlpha=1;ctx.fillStyle=b.form===2?'#ffc196':'#e0edaa';ctx.strokeStyle=b.form===2?'#682a3c':'#31412b';ctx.lineWidth=2;
        ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,TAU);ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }
    const radians=x=>Number.isFinite(x)?x:0;
    return {observe,draw,setImages(a){images=a||{};},getStats:()=>({flashes:flashes.length,footprints:feet.length,wake:wake.length,atlas:Object.values(images).filter(ready).length,lastHp})};
  }
  return {VERSION:'1.4.0',create,trace,flower,ready,drawFootRoots,drawThicket};
});


/* woodspirit_skin.js */
(function(root,factory) {
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./woodspirit_motion'),require('./woodspirit_mesh'),require('./woodspirit_vfx'));
  else (root.BIOHunter??={}).WoodSpiritSkin=factory(root.BIOHunter.WoodSpiritMotion,root.BIOHunter.WoodSpiritMesh,root.BIOHunter.WoodSpiritVFX);
})(globalThis,function(Motion,Mesh,VFX) {
  'use strict';
  const TAU=Math.PI*2;
  const disk=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,TAU);};
  function smooth(value) {
    const t=Math.max(0,Math.min(1,value));
    return t*t*(3-2*t);
  }
  function drawRebirthGround(ctx,b,scene) {
    const {cx,cy,r}=b.bounds,k=b.config.scale,{x,y}=b;
    const t=scene.phaseProgress,reveal=scene.stage==='reveal';
    const burst=reveal?smooth(t):0;
    const power=scene.stage==='collapse'?.56*smooth(t):reveal?1-burst:.56+.44*smooth(t);
    ctx.save();
    disk(ctx,cx,cy,r);ctx.clip();
    ctx.fillStyle='rgba(23,9,22,'+(.50*power)+')';
    ctx.fillRect(cx-r,cy-r,2*r,2*r);
    const reach=(96+54*power+52*burst)*k;
    const glow=ctx.createRadialGradient(x,y,3*k,x,y,reach);
    glow.addColorStop(0,'rgba(255,178,106,'+(.57*power)+')');
    glow.addColorStop(.44,'rgba(180,54,76,'+(.44*power)+')');
    glow.addColorStop(.78,'rgba(98,33,77,'+(.23*power)+')');
    glow.addColorStop(1,'rgba(89,36,79,0)');
    disk(ctx,x,y,reach);ctx.fillStyle=glow;ctx.fill();
    ctx.lineJoin='round';ctx.lineCap='round';
    for(let i=0;i<10;i++){
      const a=i*TAU/10+.37,length=(34+i%3*11+53*power+62*burst)*k;
      for(let j=0;j<2;j++){
        ctx.beginPath();ctx.moveTo(x,y);
        for(let n=1;n<=7;n++){
          const u=n/7,turn=a+(n%2?.084:-.064)*Math.sin(u*Math.PI);
          ctx.lineTo(x+Math.cos(turn)*length*u,y+Math.sin(turn)*length*u);
        }
        ctx.globalAlpha=power*(j?.80:.97);
        ctx.strokeStyle=j?(i%3?'#c5655b':'#ffbd81'):'#2c192b';ctx.lineWidth=(j?1.8:6)*k;ctx.stroke();
      }
    }
    if(reveal){
      const wave=(42+185*smooth(t*1.12))*k;
      for(let i=0;i<3;i++){
        const waveR=wave-i*16*k;
        if(waveR<12*k)continue;
        ctx.globalAlpha=(1-t)*(.72-i*.13);
        ctx.strokeStyle=i===0?'#ffce90':'#ca729e';ctx.lineWidth=(5-i)*k;
        disk(ctx,x,y,waveR);ctx.stroke();
      }
    }
    for(let i=0;i<42;i++){
      const a=i*2.399963+b.elapsed*.41;
      const dist=(23+(i*13)%58+(reveal?burst*(54+i%7*13):20*power))*k;
      const rise=reveal?Math.sin(Math.PI*burst)*(13+i%6*5)*k:0;
      ctx.globalAlpha=power*(.4+(i%4)*.15);
      ctx.fillStyle=i%6===0?'#ffdc9b':reveal?'#d980ad':scene.stage==='collapse'?'#e2db91':'#e99b70';
      ctx.beginPath();
      ctx.ellipse(x+Math.cos(a)*dist,y+Math.sin(a)*dist-rise,(2+i%4*.68)*k,(1+i%3*.36)*k,a+.8,0,TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  function drawRebirthShell(ctx,pose,scene) {
    if(scene.stage==='collapse')return;
    const t=scene.phaseProgress,reveal=scene.stage==='reveal';
    const close=reveal?1:smooth(t*1.22);
    const split=reveal?smooth(t*1.30):0;
    const visibility=reveal?1-smooth(t*1.65):smooth(t*1.6);
    ctx.save();ctx.translate(pose.x,pose.y);ctx.rotate(pose.angle);ctx.scale(pose.scale,pose.scale);
    for(const side of [-1,1]){
      ctx.save();
      ctx.translate(-7*split,side*(29*(1-close)+68*split));
      ctx.rotate(side*(.16*(1-close)+.56*split));
      ctx.globalAlpha=visibility;
      const bark=ctx.createLinearGradient(-71,0,74,side*43);
      bark.addColorStop(0,'#271522');bark.addColorStop(.48,'#673035');bark.addColorStop(1,'#362139');
      ctx.beginPath();ctx.moveTo(-91,side*3);
      ctx.bezierCurveTo(-81,side*36,-28,side*61,8,side*49);
      ctx.bezierCurveTo(49,side*55,82,side*27,95,side*3);
      ctx.lineTo(66,side*7);ctx.lineTo(38,side*1);ctx.lineTo(18,side*8);ctx.lineTo(-13,side*2);
      ctx.lineTo(-35,side*7);ctx.lineTo(-56,side*2);ctx.closePath();
      ctx.fillStyle=bark;ctx.fill();ctx.strokeStyle='#aa6c53';ctx.lineWidth=2;ctx.stroke();
      for(let i=0;i<6;i++){
        const x=-73+i*27,outer=30+17*Math.sin((i+1)*Math.PI/7);
        ctx.beginPath();ctx.moveTo(x,side*outer);
        ctx.quadraticCurveTo(x+17,side*26,x+39,side*(6+i%2*6));
        ctx.strokeStyle=i%2?'#8d4b46':'#b37556';ctx.lineWidth=2.5;ctx.stroke();
      }
      ctx.beginPath();ctx.moveTo(-89,side*4);
      for(let i=1;i<=8;i++)ctx.lineTo(-89+i*23,side*(i%2?6:2));
      ctx.strokeStyle=reveal?'#ffdbaa':'#e4a06a';ctx.lineWidth=reveal?3.8:1.5+2*t;ctx.stroke();
      ctx.restore();
    }
    if(reveal){
      ctx.globalAlpha=(1-t)*.91;
      for(let i=0;i<22;i++){
        const a=i*2.399963,d=(24+i%5*5)+split*(24+i%8*13);
        ctx.save();ctx.translate(Math.cos(a)*d,Math.sin(a)*d);ctx.rotate(a+t*3);
        ctx.fillStyle=i%4?'#c5726f':'#ffd497';
        ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(4,-3);ctx.lineTo(8,2);ctx.lineTo(-2,4);ctx.closePath();ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function drawRebornGlow(ctx,b) {
    const k=b.config.scale,t=b.time,reach=(76+6*b.huntLevel)*k;
    const aura=ctx.createRadialGradient(b.x,b.y,6*k,b.x,b.y,reach);
    aura.addColorStop(0,'rgba(129,25,61,.49)');aura.addColorStop(.52,'rgba(126,30,60,.24)');
    aura.addColorStop(1,'rgba(101,35,83,0)');
    ctx.save();disk(ctx,b.bounds.cx,b.bounds.cy,b.bounds.r);ctx.clip();
    disk(ctx,b.x,b.y,reach);ctx.fillStyle=aura;ctx.fill();
    ctx.translate(b.x,b.y);ctx.rotate(b.angle);ctx.scale(k,k);
    for(let i=0;i<6;i++){
      const a=i*TAU/6+t*.13,rad=49+(i%3)*8;
      ctx.beginPath();ctx.ellipse(0,1,rad,rad*.58,0,a,a+.74);
      ctx.strokeStyle=i%3?'#d75f75':'#ffb675';ctx.globalAlpha=.28+(i%3)*.08;ctx.lineWidth=1.7;ctx.stroke();
    }
    for(let i=0;i<19;i++){
      const u=(t*.59+i*.618)%1,a=i*2.399963,rad=24+u*58;
      ctx.globalAlpha=(1-u)*.83;
      disk(ctx,Math.cos(a)*rad,Math.sin(a)*rad*.66-u*25,1.1+i%3*.66);
      ctx.fillStyle=i%4?'#cf6083':'#ffcb8c';ctx.fill();
    }
    ctx.restore();
  }
  function makeRenderer(image) {
    let mesh=image?Mesh.makeRenderer(image):null, rebornImage=null, rebornMesh=null, env={};
    let drawnMesh=null, skin='spring';
    const effects=VFX.create();
    function fallback(ctx,b,rig) {
      ctx.translate(b.x,b.y-rig.lift);ctx.rotate(rig.angle+Math.PI/2);ctx.scale(rig.scale,rig.scale);
      ctx.fillStyle='#ceb989';ctx.strokeStyle='#303e2c';ctx.lineWidth=3;
      for(const [x,y] of [[-29,-26],[29,-26],[-26,28],[26,28]]) {
        ctx.beginPath();ctx.ellipse(x,y,9,16,0,0,TAU);ctx.fill();ctx.stroke();
      }
      ctx.fillStyle='#5f7e47';ctx.beginPath();ctx.ellipse(0,0,29,48,0,0,TAU);ctx.fill();ctx.stroke();
      ctx.fillStyle='#e1cf9e';ctx.beginPath();ctx.ellipse(0,-62,16,23,0,0,TAU);ctx.fill();ctx.stroke();
      for(const side of [-1,1]) {
        ctx.strokeStyle='#70462e';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(side*12,-55);
        ctx.quadraticCurveTo(side*45,-55,side*50,-90);ctx.stroke();
        VFX.flower(ctx,side*48,-84,7);
      }
      VFX.flower(ctx,0,-23,8);
    }
    return {
      observe:effects.observe,
      setImage(im){image=im;mesh=im?Mesh.makeRenderer(im):null;},
      setRebornImage(im){rebornImage=im;rebornMesh=im?Mesh.makeRenderer(im):null;},
      setEffectImages:effects.setImages,
      setEnvironmentImages(im){env=im||{};},
      getEnvironmentImages:()=>({...env}),
      solveRig(b){const rig=Motion.pose(b);rig.mouth=Motion.mouth(b);return rig;},
      draw(ctx,b) {
        const p=Motion.pose(b), tail=Motion.point(b,'tail');
        const scene=b.getRebirthState?.();
        const dark=b.form===2;
        const hasReborn=dark&&VFX.ready(rebornImage);
        const texture=hasReborn?rebornMesh:VFX.ready(image)?mesh:null;
        drawnMesh=texture; skin=hasReborn?'reborn':dark?'reborn-fallback':'spring';
        if (scene) drawRebirthGround(ctx,b,scene);
        if (scene?.stage==='reveal')p.lift+=Math.sin(Math.PI*scene.phaseProgress)*9*p.scale;
        if (dark&&!b.dead&&!scene&&!['devouringNight','eternalSpring'].includes(b.move))drawRebornGlow(ctx,b);
        ctx.save();
        ctx.strokeStyle=dark?'#503038':'#4c432d';ctx.lineCap='round';
        for(let i=-1;i<=1;i++) {
          const a=p.angle+Math.PI+i*.4;
          ctx.lineWidth=(2.6-Math.abs(i)*.4)*p.scale;
          ctx.beginPath();ctx.moveTo(tail.x,tail.y);
          const w=Math.sin(p.time*3+i)*6;
          ctx.quadraticCurveTo(tail.x+Math.cos(a)*10+w,tail.y+Math.sin(a)*12,
            tail.x+Math.cos(a)*23+w,tail.y+Math.sin(a)*24);ctx.stroke();
        }
        if(b.lift) {
          ctx.fillStyle='rgba(32,43,32,.18)';ctx.beginPath();ctx.ellipse(b.x,b.y,31*p.scale,24*p.scale,0,0,TAU);ctx.fill();
        }
        if(b.state==='fall'||b.dead)ctx.globalAlpha=.82;
        if(scene)ctx.globalAlpha=scene.stage==='collapse'?1-.24*scene.phaseProgress:scene.stage==='cocoon'?.76-.63*smooth(scene.phaseProgress):.55+.45*smooth(scene.phaseProgress*1.8);
        if (dark&&!hasReborn) ctx.filter='sepia(.82) hue-rotate(318deg) saturate(1.9) brightness(.58)';
        if (texture) texture.draw(ctx,p); else fallback(ctx,b,p);
        ctx.restore();
        if(scene){
          ctx.save();disk(ctx,b.bounds.cx,b.bounds.cy,b.bounds.r);ctx.clip();
          drawRebirthShell(ctx,p,scene);ctx.restore();
        }
      },
      drawEffects:effects.draw,
      getStats:()=>({mesh:drawnMesh?.getStats()||null,skin,vfx:effects.getStats()})
    };
  }
  function drawTelegraphs(ctx,b) {
    const shapes=b.getTelegraphs(),safe=shapes.filter(s=>s.safe);
    const dodge=b.snapshot().tactics?.sidestep;
    if(dodge){
      ctx.save();
      ctx.strokeStyle='#b5d2ba';ctx.lineWidth=2;ctx.setLineDash([5,4]);
      ctx.beginPath();ctx.moveTo(dodge.from.x,dodge.from.y);ctx.lineTo(dodge.to.x,dodge.to.y);ctx.stroke();
      disk(ctx,dodge.to.x,dodge.to.y,b.r*.43);ctx.stroke();
      ctx.restore();
    }
    ctx.save();disk(ctx,b.bounds.cx,b.bounds.cy,b.bounds.r);ctx.clip();
    for(const s of shapes.filter(s=>!s.safe)) {
      if(s.kind==='thorn'&&s.active)continue;
      if(s.kind==='siphonThicket'){VFX.drawThicket(ctx,s,b.time);continue;}
      ctx.save();
      VFX.trace(ctx,s);
      if(s.kind==='rootLash') {
        ctx.clip();
        for(const z of s.safeZones) {ctx.moveTo(z.x+z.r,z.y);ctx.arc(z.x,z.y,z.r,0,TAU,true);}
        ctx.fillStyle=s.active?'rgba(233,109,46,.40)':'rgba(231,147,72,.25)';
      } else if(s.move==='eternalSpring'||s.execution) {
        for(const z of safe) {ctx.moveTo(z.x+z.r,z.y);ctx.arc(z.x,z.y,z.r,0,TAU,true);}
        ctx.fillStyle=s.execution?'rgba(37,16,50,.48)':s.active?'rgba(143,89,40,.48)':'rgba(126,78,39,.34)';
      } else if (['rootShears','emberFang','heartQuake'].includes(s.move)) {
        ctx.fillStyle=s.active?'rgba(219,77,40,.31)':'rgba(226,101,63,.22)';
      } else ctx.fillStyle=s.active?'rgba(242,197,106,.34)':'rgba(253,243,204,.17)';
      ctx.fill('evenodd');ctx.strokeStyle='#332638';ctx.lineWidth=6;ctx.stroke();
      ctx.strokeStyle=s.parryable?'#9ad9f7':s.utility?'#e4bc85':['rootShears','emberFang','heartQuake'].includes(s.move)?'#ffc095':'#f6e2ac';
      ctx.lineWidth=2.2;if(s.utility)ctx.setLineDash([6,5]);ctx.stroke();
      ctx.restore();
    }
    for(const s of safe) {
      disk(ctx,s.x,s.y,s.r);ctx.fillStyle='rgba(241,187,76,.24)';ctx.fill();
      ctx.lineWidth=6;ctx.strokeStyle='#473227';ctx.stroke();
      ctx.lineWidth=3;ctx.strokeStyle='#ffdf82';ctx.stroke();
      disk(ctx,s.x,s.y,s.r-8);ctx.lineWidth=1;ctx.stroke();
    }
    ctx.restore();
  }
  function drawPlantedRoot(ctx,h,time) {
    const k=h.r/19, growth=Math.min(1,(time-h.spawn)*5), charge=h.lash&&!h.lash.active;
    const vein=['#bc6253','#e99058','#ff9fdd'][h.level-1];
    ctx.save();
    if (!h.lash) {
      disk(ctx,h.x,h.y,h.triggerRadius);
      ctx.globalAlpha=.52;ctx.strokeStyle=vein;ctx.lineWidth=1.3*k;ctx.setLineDash([4*k,5*k]);ctx.stroke();
      ctx.globalAlpha=1;
      ctx.setLineDash([]);
    }
    ctx.translate(h.x,h.y);ctx.scale(k,k);
    ctx.fillStyle='rgba(35,14,18,.68)';disk(ctx,0,1,23*growth);ctx.fill();
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+.19,ml=(18+h.level*2+i%3*6)*growth;
      ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(-9,-6);
      ctx.bezierCurveTo(9,-13,ml*.7,3,ml,-3);ctx.quadraticCurveTo(ml*.72,9,4,8);ctx.closePath();
      const bark=ctx.createLinearGradient(0,-9,12,10);bark.addColorStop(0,'#753b37');bark.addColorStop(1,'#281928');
      ctx.fillStyle=bark;ctx.fill();ctx.strokeStyle='#9f6244';ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
    }
    const tilt=Math.sin(time*4+h.x*.016)*2;
    ctx.beginPath();ctx.moveTo(-9,6);ctx.bezierCurveTo(-15,-14,-6,-27*growth,12+tilt,-31*growth);
    ctx.quadraticCurveTo(2,-20*growth,10,-6);ctx.closePath();
    ctx.fillStyle='#533039';ctx.strokeStyle='#b5734f';ctx.lineWidth=2;ctx.fill();ctx.stroke();
    disk(ctx,0,-6,7*growth);ctx.fillStyle=charge?'#ffdbad':vein;ctx.fill();
    for(let i=0;i<h.level;i++) {
      disk(ctx,(i-(h.level-1)/2)*6,-5,1.4*growth);ctx.fillStyle='#ffe4c9';ctx.fill();
    }
    ctx.strokeStyle='#211923';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-15,32);ctx.lineTo(15,32);ctx.stroke();
    ctx.strokeStyle='#ffad70';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-15,32);ctx.lineTo(-15+30*h.hp/h.maxHp,32);ctx.stroke();
    ctx.restore();
  }
  function drawHazards(ctx,b) {
    const colors={firelight:'#f6ce77',thornRim:'#503e32',thorn:'#b98753',pollen:'#dbc886',sprout:'#9db273',vine:'#6b8b58',blossom:'#f5e7b7',wave:'#fde4a9'};
    ctx.save();disk(ctx,b.bounds.cx,b.bounds.cy,b.bounds.r);ctx.clip();
    for(const h of b.getHazards()) {
      if(h.kind==='plantedRoot'){drawPlantedRoot(ctx,h,b.time);continue;}
      if(h.kind==='siphonThicket')continue;
      VFX.trace(ctx,h);
      if(h.safeZones)for(const z of h.safeZones){ctx.moveTo(z.x+z.r,z.y);ctx.arc(z.x,z.y,z.r,0,TAU,true);}
      ctx.fillStyle=colors[h.kind]||'#dae5ad';ctx.globalAlpha=h.kind==='thornRim'?.48:.23;ctx.fill('evenodd');
      ctx.globalAlpha=.7;ctx.lineWidth=2;ctx.strokeStyle=ctx.fillStyle;ctx.stroke();ctx.globalAlpha=1;
      if(h.kind==='thorn'){
        const dx=h.x2-h.x,dy=h.y2-h.y,d=Math.hypot(dx,dy)||1;
        for(let i=1;i<12;i++){
          const t=i/12,x=h.x+dx*t,y=h.y+dy*t,side=i%2?1:-1;
          ctx.beginPath();ctx.moveTo(x-dx/d*8,y-dy/d*8);ctx.lineTo(x+dy/d*side*13,y-dx/d*side*13);ctx.lineTo(x+dx/d*7,y+dy/d*7);
          ctx.closePath();ctx.fillStyle='#9b6642';ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='#492e38';ctx.stroke();
        }
      }
      if(['blossom','pollen','sprout','vine'].includes(h.kind))for(let i=0;i<8;i++) {
        const a=i*2.39996+b.time*.2,r=h.r*(.18+.78*(i/8));
        VFX.flower(ctx,h.x+Math.cos(a)*r,h.y+Math.sin(a)*r,h.kind==='pollen'?2.5:3.5,colors[h.kind]);
      }
    }
    ctx.restore();
  }
  function drawObstacles(ctx,b,renderer) {
    const sheet=renderer?.getEnvironmentImages().sealfire;
    ctx.save();
    for(const f of b.getObstacles().filter(o=>o.kind==='sealfire')) {
      const free=f.state==='free';
      if(VFX.ready(sheet))ctx.drawImage(sheet,free?256:0,0,256,256,f.x-27,f.y-27,54,54);
      else {disk(ctx,f.x,f.y,19);ctx.fillStyle=free?'#e6a64f':'#4f422f';ctx.fill();disk(ctx,f.x,f.y,9);ctx.fillStyle=free?'#fff5ad':'#929e6e';ctx.fill();}
      if(!free) {
        ctx.beginPath();ctx.arc(f.x,f.y,24,-Math.PI/2,-Math.PI/2+TAU*f.knotHp/f.knotMax);
        ctx.strokeStyle='#2a1e21';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#e8bb86';ctx.lineWidth=2.5;ctx.stroke();
        ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#161d1a';
        ctx.strokeText(String(Math.ceil(f.knotHp)),f.x,f.y+36);ctx.fillStyle='#fff3d6';ctx.fillText(String(Math.ceil(f.knotHp)),f.x,f.y+36);
      }
    }
    ctx.restore();
  }
  return {VERSION:'1.0.0',makeRenderer,drawHazards,drawTelegraphs,drawObstacles};
});


/* host_adapter.js */
(function(root,factory) {
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./woodspirit'),require('./woodspirit_skin'));
  else root.BIOHunter.createWoodSpiritAdapter=factory(root.BIOHunter.WoodSpirit,root.BIOHunter.WoodSpiritSkin);
})(globalThis,function(Core,Skin) {
  'use strict';
  return function createWoodSpiritAdapter(options={}) {
    const boss=Core.create(options),renderer=Skin.makeRenderer(options.image);
    renderer.setRebornImage(options.rebornImage);
    renderer.setEffectImages(options.effectImages);
    renderer.setEnvironmentImages(options.environmentImages);
    return {boss,renderer,
      update(dt,input){const events=boss.update(dt,input);renderer.observe(boss,events);return events;},
      draw(ctx){Skin.drawHazards(ctx,boss);Skin.drawTelegraphs(ctx,boss);Skin.drawObstacles(ctx,boss,renderer);renderer.draw(ctx,boss);renderer.drawEffects(ctx,boss);},
      ...Object.fromEntries(['takeHit','getMouth','getHurtboxes','getHitboxes','getTelegraphs','getHazards','getObstacles','interact','clearHazards','snapshot','cancelMove','resume','setEnvironment','startMove'].map(name=>[name,(...args)=>boss[name](...args)]))
    };
  };
});


/* woodspirit_audio.js */
(function(root,factory) {
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else (root.BIOHunter??={}).WoodSpiritAudio=factory();
})(globalThis,function() {
  'use strict';
  function create({volume=.09}={}) {
    let audio=null,enabled=true,paused=false;
    const voices=new Set(),seen=new Set();
    async function unlock() {
      const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Context)return false;
      audio??=new Context();
      await audio.resume();return true;
    }
    function note(hz,delay,life,type='sine',end=hz) {
      const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();
      o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+life);
      g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),t+.028);
      g.gain.exponentialRampToValueAtTime(.0001,t+life);o.connect(g).connect(audio.destination);
      voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};o.start(t);o.stop(t+life+.01);
    }
    function hush(){for(const o of voices)try{o.stop();}catch{}voices.clear();}
    function observe(b,events=[]) {
      if(!audio||!enabled||paused)return;
      for(const e of events) {
        if(seen.has(e.eventId))continue;
        seen.add(e.eventId);
        if(seen.size>800)seen.delete(seen.values().next().value);
        if(e.type==='ultimate'&&e.stage==='windup') {
          if(e.move==='devouringNight') {
            hush();[110,98,87,65].forEach((f,i)=>note(f,i*.61,.62,'triangle',f*.63));
          } else [587,784,1046,1174].forEach((f,i)=>note(f,i*.36,.55));
        }
        if(e.type==='ultimate'&&e.move==='devouringNight'&&e.stage==='release') {
          note(76,0,.52,'sawtooth',29);note(163,0,.55,'triangle',78);
        }
        if(e.type==='move'&&e.move==='rootBind'&&e.stage==='windup') [88,108,132].forEach((f,i)=>note(f,i*.21,.3,'triangle',f*.61));
        if(e.type==='fireFreed') {note(310,0,.29,'triangle',105);note(970,.04,.37,'sine',1410);}
        if(e.type==='rebirth'&&e.stage==='start') {
          hush();note(81,0,.76,'triangle',34);note(146,.11,.56,'sine',82);
        }
        if(e.type==='rebirth'&&e.stage==='cocoon') {
          note(65,0,1.15,'triangle',111);note(101,.18,.82,'sine',154);note(207,.49,.57,'triangle',287);
        }
        if(e.type==='rebirth'&&e.stage==='reveal') {
          note(68,0,.72,'sawtooth',30);note(141,.028,.92,'triangle',65);
          note(392,.14,.54,'sine',206);note(586,.27,.49,'sine',293);
        }
        if(e.type==='huntLevel'&&e.to>1) {
          note(85,0,.39,'triangle',42);note(149,.13,.46,'sine',80);
        }
        if(e.type==='move'&&e.stage==='active'&&e.move==='rootShears')note(156,0,.22,'triangle',57);
        if(e.type==='move'&&e.stage==='active'&&e.move==='emberFang')note(234,0,.25,'triangle',68);
        if(e.type==='move'&&e.stage==='active'&&e.move==='heartQuake')note(84,0,.51,'triangle',33);
        if(e.type==='rootsPlanted')note(108,0,.28,'triangle',56);
        if(e.type==='rootLash'&&e.stage==='windup')note(174,0,.31,'triangle',246);
        if(e.type==='rootLash'&&e.stage==='active')note(192,0,.22,'triangle',70);
        if(e.type==='hazardSpawn'&&e.kind==='siphonThicket'){note(123,0,.44,'triangle',65);note(167,.08,.38,'sine',91);}
        if(e.type==='rootDrainHeal')note(192,0,.24,'sine',314);
        if(e.type==='move'&&e.move==='antlerCrush'&&e.stage==='windup'){
          note(92,0,.46,'triangle',118);note(137,.42,.48,'triangle',208);note(205,.89,.39,'triangle',330);
        }
        if(e.type==='move'&&e.move==='antlerCrush'&&e.stage==='active'){
          note(126,0,.42,'triangle',47);note(208,.018,.29,'sawtooth',110);
        }
        if(e.type==='fallStart'||e.type==='death'||e.type==='cancel') hush();
      }
    }
    return {unlock,observe,hush,setPaused(v){paused=!!v;if(paused)hush();},
      setEnabled(v){enabled=!!v;if(!enabled)hush();},setVolume(v){volume=Math.max(0,Math.min(1,v));},
      getStats:()=>({unlocked:!!audio,voices:voices.size,enabled,paused}),
      async dispose(){hush();if(audio)await audio.close();audio=null;}
    };
  }
  return {VERSION:'1.0.0',create};
});
