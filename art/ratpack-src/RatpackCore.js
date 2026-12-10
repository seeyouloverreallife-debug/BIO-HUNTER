/* BIO Hunter — Ratpack Core v0.9.5. Offline, deterministic IIFE; no DOM or player HP mutation. */
(function(root,factory){'use strict';root.RatpackCore=factory(root.RatpackConfig);})(typeof globalThis!=='undefined'?globalThis:this,function(Config){
'use strict';
if(!Config)throw Error('RatpackConfig.js must load first');
var PI=Math.PI,TAU=PI*2,EPS=1e-9;
function clamp(v,a,b){return Math.max(a,Math.min(v,b));}
function finite(v,d){return Number.isFinite(v)?v:d;}
function hypot(x,y){return Math.hypot(x,y);}
function length(a,b){return hypot(a.x-b.x,a.y-b.y);}
function angle(a){return Math.atan2(Math.sin(a),Math.cos(a));}
function turn(a,b,s){return angle(a+clamp(angle(b-a),-s,s));}
function copy(v){return JSON.parse(JSON.stringify(v));}
function local(x,y,a){var c=Math.cos(a),s=Math.sin(a);return{x:x*c-y*s,y:x*s+y*c};}
function closest(px,py,ax,ay,bx,by){var dx=bx-ax,dy=by-ay,d=dx*dx+dy*dy,t=d<EPS?0:clamp(((px-ax)*dx+(py-ay)*dy)/d,0,1);return{x:ax+dx*t,y:ay+dy*t,t:t};}
function blocked(a,b,rocks,pad){for(var i=0;i<rocks.length;i++){var r=rocks[i],p=closest(r.x,r.y,a.x,a.y,b.x,b.y);if(p.t>.015&&p.t<.985&&hypot(r.x-p.x,r.y-p.y)<r.r+finite(pad,1.5))return true;}return false;}
function makeRng(seed){var state=(Number(seed)>>>0)||0x9e3779b9;return function(){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};}
function readWorld(w,c){w=w||{};var a=w.arena||c.arena||Config.defaults.arena,p=w.player||{},o=Array.isArray(w.obstacles)?w.obstacles:[];return{
  arena:{cx:finite(a.cx,480),cy:finite(a.cy,312),r:Math.max(80,finite(a.r,268))},
  player:{x:finite(p.x,550),y:finite(p.y,312),r:clamp(finite(p.r,14),1,120),vx:finite(p.vx,0),vy:finite(p.vy,0)},
  obstacles:o.filter(function(v){return Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.r)&&v.r>0;}).map(function(v){return{x:v.x,y:v.y,r:v.r};}),tNow:finite(w.tNow,0),opening:p.opening&&p.opening.kind==='heavy_whiff'&& (typeof p.opening.token==='string'||typeof p.opening.token==='number')&&Number.isFinite(p.opening.remaining)?{kind:'heavy_whiff',token:String(p.opening.token),remaining:Math.max(0,p.opening.remaining)}:null};}
function onArena(x,y,r,a){var dx=x-a.cx,dy=y-a.cy,d=hypot(dx,dy),max=Math.max(0,a.r-r-1);return d>max?{x:a.cx+dx/(d||1)*max,y:a.cy+dy/(d||1)*max}:{x:x,y:y};}
function circle(x,y,r,a){var p=onArena(x,y,0,a);return{type:'circle',x:p.x,y:p.y,r:Math.max(0,Math.min(r,a.r-hypot(p.x-a.cx,p.y-a.cy)-1))};}
function capsule(ax,ay,bx,by,r,a){var s=onArena(ax,ay,r,a),e=onArena(bx,by,r,a);return{type:'capsule',ax:s.x,ay:s.y,bx:e.x,by:e.y,r:r};}
function shapePoint(shape,pt){return shape.type==='circle'?{x:shape.x,y:shape.y}:closest(pt.x,pt.y,shape.ax,shape.ay,shape.bx,shape.by);}
function collision(shape,pt){var a=shapePoint(shape,pt);return hypot(a.x-pt.x,a.y-pt.y)<=shape.r+pt.r+EPS;}
function lerpShape(a,b,t){var r={type:a.type,r:a.r+(b.r-a.r)*t};if(a.type==='circle'){r.x=a.x+(b.x-a.x)*t;r.y=a.y+(b.y-a.y)*t;}else{['ax','ay','bx','by'].forEach(function(k){r[k]=a[k]+(b[k]-a[k])*t;});}return r;}
/* Exact continuous circle-vs-circle with linearly-changing radii; bounded adaptive capsule sampling. */
function sweptContact(from,to,pFrom,pTo){if(!from||!to||!pFrom||!pTo||from.type!==to.type)return{hit:false};
  if(from.type==='circle'){
    var dx=from.x-pFrom.x,dy=from.y-pFrom.y,vx=(to.x-from.x)-(pTo.x-pFrom.x),vy=(to.y-from.y)-(pTo.y-pFrom.y),r=from.r+pFrom.r,vr=(to.r-from.r)+(pTo.r-pFrom.r);
    var c=dx*dx+dy*dy-r*r;if(c<=EPS)return{hit:true,x:pFrom.x,y:pFrom.y,fraction:0};
    var a=vx*vx+vy*vy-vr*vr,b=2*(dx*vx+dy*vy-r*vr),roots=[];
    if(Math.abs(a)<1e-12){if(Math.abs(b)>1e-12)roots.push(-c/b);}else{var disc=b*b-4*a*c;if(disc>=0){var sq=Math.sqrt(disc);roots.push((-b-sq)/(2*a),(-b+sq)/(2*a));}}
    roots.sort(function(x,y){return x-y;});for(var i=0;i<roots.length;i++){var t=roots[i];if(t>=-EPS&&t<=1+EPS){t=clamp(t,0,1);var s=lerpShape(from,to,t),p={x:pFrom.x+(pTo.x-pFrom.x)*t,y:pFrom.y+(pTo.y-pFrom.y)*t,r:pFrom.r+(pTo.r-pFrom.r)*t};if(collision(s,p))return{hit:true,x:p.x,y:p.y,fraction:t};}}
    return{hit:false};
  }
  var keys=['ax','ay','bx','by'],maxMotion=hypot(pTo.x-pFrom.x,pTo.y-pFrom.y);keys.forEach(function(k){maxMotion=Math.max(maxMotion,Math.abs(to[k]-from[k]));});
  maxMotion=Math.max(maxMotion,Math.abs(to.r-from.r));var radius=Math.max(.4,Math.min(from.r,to.r,pFrom.r,pTo.r)),n=clamp(Math.ceil(maxMotion/(radius*.22)),1,4096);
  for(var j=0;j<=n;j++){var t2=j/n,sp=lerpShape(from,to,t2),pt={x:pFrom.x+(pTo.x-pFrom.x)*t2,y:pFrom.y+(pTo.y-pFrom.y)*t2,r:pFrom.r+(pTo.r-pFrom.r)*t2};if(collision(sp,pt))return{hit:true,x:pt.x,y:pt.y,fraction:t2};}
  return{hit:false};
}
function pulseOf(atk,fraction){for(var i=0;i<atk.pulseWindows.length;i++){var w=atk.pulseWindows[i];if(fraction>=w[0]-EPS&&fraction<=w[1]+EPS)return i;}return -1;}
/* Shared deterministic attack-pose sampler. The returned numbers are frame data: the
 * renderer never advances a clock and attackGeometry reads the same sweep angle. */
function motionPose(a,atk,phase,progress){
  var p=clamp(finite(progress,0),0,1),r=a.r||29,k=atk?atk.kind:'idle',angle=a.attack?a.attack.angle:a.facing;
  var gait=phase==='idle'?clamp(finite(a.visualSpeed,0)/90,0,1):.22;
  var foot=Math.sin((a.animT||0)*10.5),bodyLift=gait*Math.sin((a.animT||0)*21)*.025;
  var wind=phase==='tele'?Math.sin(p*PI*.5):0,release=phase==='recover'?(1-p):0;
  var windows=atk&&atk.pulseWindows||[],pulse=0,idx=-1;
  if(phase==='act')for(var h=0;h<windows.length;h++){
    var w=windows[h],q=(p-w[0])/(w[1]-w[0]);if(q>=0&&q<=1){pulse=Math.max(pulse,Math.sin(q*PI));idx=h;}}
  var bite=k==='bite'||k==='minibite'||k==='double'||k==='triple'||k==='combo'||k==='pincer'||k==='flank';
  var tail=k==='tail'||k==='spin'||k==='razor';
  var charge=k==='dash'||k==='minidash'||k==='burrow';
  var heavy=k==='slam'||k==='spore'||k==='wave'||k==='roar'||k==='vomit';
  var strikeAngle=angle;
  if(k==='triple')strikeAngle+=p<.33?-.23:p<.67?.18:-.08;
  else if(k==='double')strikeAngle+=p<.45?-.17:.17;
  else if(k==='combo')strikeAngle+=p<.47?-.55:.55;
  else if(k==='pincer')strikeAngle+=p<.5?-.34:.34;
  else if(k==='flank')strikeAngle+=(a.attack?a.attack.side:1)*.55;
  else if(k==='tail')strikeAngle+=PI-1.18+p*2.36;
  else if(k==='spin')strikeAngle+=PI-1.8+p*TAU*1.45;
  else if(k==='razor')strikeAngle+=PI-.72+(p*3%1)*1.44;
  var anticipation=(bite?.18:tail?.23:charge?.28:heavy?.25:.1)*wind;
  var thrust=phase==='act'?pulse*(bite?.27:charge?.18:heavy?.16:.07):0;
  var headYaw=bite?angleDifference(strikeAngle,angle):0;
  var tailLocal=angleDifference(strikeAngle,angle);
  var swingAmount=tail&&phase==='act'?Math.max(.28,pulse):0;
  var jaw=k==='vomit'?(phase==='tele'?.22+.48*wind:phase==='act'?.92:.18):(bite?(phase==='tele'?.14+.35*wind:phase==='act'?.22+.72*pulse:.06):.02);
  var braced=(wind+(phase==='act'&&charge?.8:0));
  var lunge=phase==='act'?pulse*3.4:0;
  var pose={version:1,mode:phase,id:atk?atk.id:null,pulse:idx,pulseStrength:pulse,
    body:{x:-r*anticipation+r*thrust*.12,y:r*bodyLift,tilt:(bite?headYaw*.13:0),sx:1+thrust*.09,sy:1-anticipation*.23},
    head:{x:r*(.12*thrust-.05*wind),y:r*(bite?headYaw*.23:0),rotation:headYaw*.68,jaw:jaw},
    feet:{frontLeft:-.13*foot*gait-.40*braced-.32*thrust,frontRight:.13*foot*gait+.40*braced+.32*thrust,
      rearLeft:.18*foot*gait-.17*braced,rearRight:-.18*foot*gait+.17*braced,reach:lunge},
    tail:{angle:tailLocal,reach:tail&&phase==='act'?atk.reach:r*2.52,striking:!!(tail&&phase==='act'),intensity:swingAmount},
    strike:{angle:strikeAngle,localAngle:angleDifference(strikeAngle,a.facing),reach:atk?atk.reach:0,active:phase==='act'&&idx>=0,type:k},
    recovery:release,crouch:anticipation,burrow:charge&&k==='burrow',impact:heavy&&phase==='act'?pulse:0};
  return pose;
}
function angleDifference(x,y){return Math.atan2(Math.sin(x-y),Math.cos(x-y));}
function makeActor(id,role,v,c,x,y,facing){var alpha=role==='alpha',r=alpha?c.alphaRadius:c.minionRadius,hp=alpha?v.alphaHp:v.minionHp;return{
  id:id,role:role,x:x,y:y,r:r,facing:facing,hp:hp,maxHp:hp,
  parts:{horn:hp*Config.zones.horn.partRatio,flank:hp*Config.zones.flank.partRatio,hind:hp*Config.zones.hind.partRatio},broken:{horn:false,flank:false,hind:false},
  mode:'idle',visualSpeed:0,attack:null,seq:0,cooldown:alpha?.55:1.10,animT:0,flash:0,hitRegistry:{},lastHitAt:-1e9,assistParent:null,assistChild:null,
  intent:'hold',tacticalRole:role==='alpha'?'pressure':role,stuckTime:0,navigation:{rock:-1,side:role==='flanker'?-1:1,angle:0},feint:null,evolution:{stage:0,stageId:'latent',lastFeintSeq:-3},diseases:{horn:null,flank:null,hind:null},statuses:{undying:false,soul_seal:false},revival:{count:0,stage:null,remaining:0,duration:0}};}
function hurtActor(a){if(a.mode==='dead'||a.mode==='captured'||(a.attack&&a.attack.id==='R10'&&a.attack.elapsed>=Config.attacks.R10.tele&&a.attack.elapsed<Config.attacks.R10.tele+Config.attacks.R10.act*0.68))return[];return Object.keys(Config.zones).map(function(z){var q=Config.zones[z].hurtbox,p=local(q.x*a.r,q.y*a.r,a.facing);return{entityId:a.id,zone:z,x:a.x+p.x,y:a.y+p.y,r:a.r*q.r,partHp:Math.max(0,a.parts[z]),broken:a.broken[z]};});}
function diseaseActor(a){return Object.keys(Config.zones).map(function(z){var q=Config.zones[z].anchor,p=local(q.x*a.r,q.y*a.r,a.facing);return{entityId:a.id,zone:z,x:a.x+p.x,y:a.y+p.y,disease:a.diseases[z]};});}
function attackGeometry(a,atk,progress,arena){var theta=a.attack?a.attack.angle:a.facing,p=clamp(progress,0,1),kind=atk.kind,r=a.r,cx=a.x,cy=a.y,pose=motionPose(a,atk,'act',p);
  function bar(s,e,rad,ang){ang=ang===undefined?theta:ang;return capsule(cx+Math.cos(ang)*s,cy+Math.sin(ang)*s,cx+Math.cos(ang)*e,cy+Math.sin(ang)*e,rad,arena);}
  if(kind==='triple')return[bar(r*.42,atk.reach,13,pose.strike.angle)];
  if(kind==='pincer')return[bar(r*.42,atk.reach,15,pose.strike.angle)];
  if(kind==='burrow')return[circle(cx,cy,p<.68?0:(r+6)*clamp((p-.68)/.10,0,1),arena)];
  if(kind==='razor')return[bar(r*.18,atk.reach,13,pose.strike.angle)];
  if(kind==='spore')return[circle(cx,cy,22+(atk.reach-22)*clamp((p-.24)/.46,0,1),arena)];
  if(kind==='slam')return[circle(cx,cy,20+(atk.reach-20)*clamp((p-.2)/.48,0,1),arena)];
  if(kind==='vomit')return[];
  if(kind==='bite')return[bar(r*.55,atk.reach,12)];if(kind==='minibite')return[bar(r*.4,atk.reach,10)];
  if(kind==='dash'||kind==='minidash')return[circle(cx,cy,r+5,arena)];
  if(kind==='flank')return[bar(r*.5,atk.reach,12,pose.strike.angle)];
  if(kind==='double')return[bar(r*.48,atk.reach,12,pose.strike.angle)];
  if(kind==='combo')return[bar(r*.4,atk.reach,14,pose.strike.angle)];
  if(kind==='tail')return[bar(r*.15,atk.reach,11,pose.strike.angle)];
  if(kind==='spin')return[bar(r*.2,atk.reach,11,pose.strike.angle)];
  if(kind==='wave')return[circle(cx,cy,22+(atk.reach-22)*clamp((p-.26)/.5,0,1),arena)];
  if(kind==='roar')return[circle(cx,cy,20+(atk.reach-20)*clamp((p-.2)/.6,0,1),arena)];
  if(kind==='triple'||kind==='pincer')return{type:'cone',x:actor.x,y:actor.y,r:atk.reach,angle:a,spread:kind==='pincer'?.62:.48};
  if(kind==='toxin')return[-.36,0,.36].map(function(ang){return bar(18,atk.reach,15,theta+ang);});
  return[];
}
function telegraphFor(actor,atk,arena){var a=actor.attack.angle,kind=atk.kind,origin={x:actor.x,y:actor.y};
  if(kind==='vomit'){var landing=actor.attack.vomitLanding;return{type:'circle',x:landing.x,y:landing.y,r:landing.valid?landing.r:0,valid:landing.valid};}
  if(kind==='burrow'&&actor.attack.burrow){var path=actor.attack.burrow;return{type:'burrow',ax:path.sx,ay:path.sy,bx:path.ex,by:path.ey,width:actor.r*.46,landingRadius:actor.r+8,blocked:path.blocked};}
  if(kind==='wave'||kind==='roar'||kind==='spore'||kind==='slam')return{type:'circle',x:actor.x,y:actor.y,r:Math.min(atk.reach,arena.r-length(origin,{x:arena.cx,y:arena.cy})-1)};
  if(kind==='tail'||kind==='spin'||kind==='razor')return{type:'arc',x:actor.x,y:actor.y,r:atk.reach,start:a+PI-1.8,end:a+PI+1.8};
  if(kind==='triple'||kind==='pincer')return{type:'cone',x:actor.x,y:actor.y,r:atk.reach,angle:a,spread:kind==='pincer'?.62:.48};
  if(kind==='toxin')return{type:'cone',x:actor.x,y:actor.y,r:atk.reach,angle:a,spread:.57};
  var extra={double:55,flank:65,combo:53,minibite:15,minidash:56,burrow:0};var dir=a+(kind==='flank'?actor.attack.side*.65:0),far=onArena(actor.x+Math.cos(dir)*(atk.reach+(extra[kind]||0)),actor.y+Math.sin(dir)*(atk.reach+(extra[kind]||0)),18,arena);
  return{type:'lane',ax:actor.x,ay:actor.y,bx:far.x,by:far.y,width:(kind==='dash'||kind==='burrow')?actor.r+8:19};
}
function createInstance(opts){opts=opts||{};var cfg=Object.assign({},Config.defaults,opts.config||{}),v=Config.variants[opts.variant||'normal'];if(!v)throw Error('Unknown Ratpack variant: '+opts.variant);
  cfg.arena=Object.assign({},Config.defaults.arena,cfg.arena||{});cfg.maxSubstep=clamp(finite(cfg.maxSubstep,.008),.002,.012);
  var random=makeRng(opts.seed===undefined?1:opts.seed),a0=cfg.arena,
      actors=[makeActor('alpha','alpha',v,cfg,a0.cx-80,a0.cy,0),makeActor('minion1','flanker',v,cfg,a0.cx-128,a0.cy-75,.1),makeActor('minion2','interceptor',v,cfg,a0.cx-128,a0.cy+75,-.1)],
      clock=0,last=null,worldLast=readWorld(null,cfg),lastEvents=[],phaseLast=1,reportedFormation='full_pack',
      packState={formation:'full_pack',woundedId:null,protectorId:null,graveTargetId:null,graveDefenderId:null,packEchoActive:false,lastCounter:null,counterCount:0},counterTokens=[],pendingEvents=[];
  // Stable IDs: existing minion1/minion2 unchanged; Normal gains minion3.
  if(v.id==='normal'&&cfg.actorCap>=4)actors.push(makeActor('minion3','flanker',v,cfg,a0.cx-174,a0.cy,0));
  var pools=[],poolSerial=0;
  actors.forEach(function(a){a.statuses.undying=v.id==='zombie'&&cfg.undyingZombie!==false;});
  function getActor(id){for(var k=0;k<actors.length;k++)if(actors[k].id===(id||'alpha'))return actors[k];return null;}
  function evolutionEnabled(a){return a.statuses.undying&&cfg.undyingEvolution!==false&&(v.id==='zombie'||cfg.evolveGrantedUndying===true);}
  function updateEvolution(a){var stage=evolutionEnabled(a)?Math.min(4,a.revival.count):0;a.evolution.stage=stage;a.evolution.stageId=Config.evolutionStages[stage].id;}
  function living(a){return a.mode!=='dead'&&a.mode!=='captured'&&a.mode!=='downed'&&a.mode!=='reanimating'&&a.hp>0;}
  // Reusable status contract. Statuses change monster state; player status/HP stay entirely host-owned.
  function downActor(a){
    if(a.assistChild)interruptOne(getActor(a.assistChild),false);
    releaseLink(a);a.attack=null;a.feint=null;a.hitRegistry={};a.lastHitAt=-1e9;
    a.hp=0;a.mode='downed';a.cooldown=1e9;a.intent='await_reanimation';
    var delay=a.role==='alpha'?cfg.reviveDownTimeAlpha:cfg.reviveDownTimeMinion;
    a.revival.stage='downed';a.revival.remaining=Math.max(.15,finite(delay,3));a.revival.duration=a.revival.remaining;
    pendingEvents.push({type:'undying_downed',entityId:a.id,at:clock,reviveNumber:a.revival.count+1,sealWindow:a.revival.remaining+Math.max(.45,finite(cfg.reviveWindup,1.05))});
  }
  function finalDeath(a,reason){
    if(a.assistChild)interruptOne(getActor(a.assistChild),false);
    releaseLink(a);a.attack=null;a.feint=null;a.hitRegistry={};a.hp=0;a.mode='dead';a.cooldown=1e9;a.intent='dead';
    a.revival.stage=null;a.revival.remaining=0;a.revival.duration=0;
    pendingEvents.push({type:'permanent_death',entityId:a.id,at:clock,reason:reason||'ordinary'});
  }
  function updateRevival(a,ds,at,events,w){
    if(a.mode!=='downed'&&a.mode!=='reanimating')return;
    var left=ds;
    while(left>EPS&&(a.mode==='downed'||a.mode==='reanimating')){
      var used=Math.min(left,a.revival.remaining);a.revival.remaining=Math.max(0,a.revival.remaining-used);left-=used;
      if(a.revival.remaining>EPS)break;
      if(a.statuses.soul_seal||!a.statuses.undying){finalDeath(a,'sealed');break;}
      if(a.mode==='downed'){
        a.mode='reanimating';a.revival.stage='reanimating';a.revival.remaining=Math.max(.45,finite(cfg.reviveWindup,1.05));a.revival.duration=a.revival.remaining;
        events.push({type:'revive_telegraph',entityId:a.id,at:at+ds-left,remaining:a.revival.remaining});
      }else{
        a.revival.count++;a.revival.stage=null;a.revival.remaining=0;a.revival.duration=0;
        var ratio=a.role==='alpha'?cfg.reviveHpFractionAlpha:cfg.reviveHpFractionMinion;
        a.hp=Math.max(1,Math.round(a.maxHp*clamp(finite(ratio,.36),.05,1)));
        var previousStage=a.evolution.stage;updateEvolution(a);
        a.mode='idle';a.intent='resurrected';a.cooldown=1.0;a.flash=.24;repairPosition(a,w);
        if(a.evolution.stage!==previousStage)events.push({type:'mutation_stage_change',entityId:a.id,at:at+ds-left,stage:a.evolution.stage,stageId:a.evolution.stageId,count:a.revival.count});
        if(a.evolution.stage>=3&&cfg.packEcho!==false)events.push({type:'pack_rally',entityId:a.id,at:at+ds-left,stage:a.evolution.stage});
        events.push({type:'resurrected',entityId:a.id,at:at+ds-left,count:a.revival.count,hp:a.hp,maxHp:a.maxHp,mutationStage:a.evolution.stage});
      }
    }
  }
  function setStatus(id,status,value){
    var a=getActor(id);if(!a||(status!=='undying'&&status!=='soul_seal'))return false;
    var enabled=value!==false;
    if(status==='soul_seal'){
      // Host MUST validate range/line-of-sight and the player's seal action before calling.
      if(!enabled||a.mode!=='downed'&&a.mode!=='reanimating'||a.statuses.soul_seal)return false;
      a.statuses.soul_seal=true;finalDeath(a,'soul_seal');updateTactics(worldLast);return true;
    }
    a.statuses.undying=enabled;updateEvolution(a);
    if(!enabled&&(a.mode==='downed'||a.mode==='reanimating'))finalDeath(a,'undying_removed');
    updateTactics(worldLast);return true;
  }
  function phase(){var a=actors[0];return a.hp/a.maxHp<=.33?3:a.hp/a.maxHp<=.66?2:1;}
  function freeMinions(){return actors.filter(function(a){return a.role!=='alpha'&&living(a)&&a.mode==='idle'&&!a.assistParent&&a.tacticalRole!=='retreat';});}
  function allowed(a,id,force){var atk=Config.attacks[id];if(!atk||!living(a))return false;
    if(a.role!=='alpha')return id==='M01'||id==='M02';
    if(id==='T13'&&(v.id!=='toxin'||cfg.toxinVomit===false))return false;
    if(id==='M01'||id==='M02'||(id==='N08'||id==='T08'||id==='Z08'||id==='N12'||id==='T12'||id==='Z12')&&id!==(id.endsWith('12')?v.finisher:v.signature))return false;
    if(!force&&atk.phase>phase())return false;
    if(!force&&cfg.advancedAttacks===false&&(id==='R09'||id==='R10'||id==='R11'||id==='N12'||id==='T12'||id==='Z12'))return false;
    if(atk.requiresMinion&&(!cfg.packCoordination||freeMinions().length<1))return false;
    return true;
  }
  // Attack route is committed ONCE at telegraph creation, from current geometry (not predicted contact).
  // Rock/arena checks use the full body radius. If the map changes during execution,
  // the actual substep movement still blocks against current obstacles.
  function burrowRoute(a,w,atk){var dx=Math.cos(a.facing),dy=Math.sin(a.facing),p=w.player;
    var projection=(p.x-a.x)*dx+(p.y-a.y)*dy,target=clamp(projection,48,atk.reach),step=Math.max(1,finite(cfg.burrowPathSpacing,3));
    var ex=a.x,ey=a.y,travel=0,blockedBy=null;
    for(var d=step;d<=target+step/2;d+=step){var dst=Math.min(target,d),nx=a.x+dx*dst,ny=a.y+dy*dst;
      if(hypot(nx-w.arena.cx,ny-w.arena.cy)+a.r>w.arena.r-1){blockedBy='rim';break;}
      var rock=false;for(var j=0;j<w.obstacles.length;j++)if(hypot(nx-w.obstacles[j].x,ny-w.obstacles[j].y)<a.r+w.obstacles[j].r+1){rock=true;break;}
      if(rock){blockedBy='rock';break;}ex=nx;ey=ny;travel=dst;
    }
    return{sx:a.x,sy:a.y,ex:ex,ey:ey,angle:a.facing,travel:travel,blocked:!!blockedBy,blockedBy:blockedBy,progress:0,emerged:false};
  }
  // Lock the landing during telegraph, never recalculate a safe area after warning.
  // The projectile cannot place a pool behind a solid rock or beyond the ring.
  function computeVomitLanding(a,w,atk){
    var dx=w.player.x-a.x,dy=w.player.y-a.y,dist=hypot(dx,dy),ang=dist>EPS?Math.atan2(dy,dx):a.facing;
    var radius=clamp(finite(cfg.toxinPoolRadius,34),12,52),limit=Math.min(atk.reach,Math.max(40,dist));
    var result={x:a.x,y:a.y,r:radius,valid:false};
    for(var d=Math.max(a.r+radius+3,42);d<=limit+EPS;d+=2){
      var travel=Math.min(d,limit),x=a.x+Math.cos(ang)*travel,y=a.y+Math.sin(ang)*travel;
      if(hypot(x-w.arena.cx,y-w.arena.cy)+radius>w.arena.r-2)break;
      if(blocked({x:a.x,y:a.y},{x:x,y:y},w.obstacles,1.5))break;
      var ok=true;for(var q=0;q<w.obstacles.length;q++)if(hypot(x-w.obstacles[q].x,y-w.obstacles[q].y)<radius+w.obstacles[q].r+2){ok=false;break;}
      if(!ok)break;result={x:x,y:y,r:radius,valid:true};
      if(travel>=limit-EPS)break;
    }
    return result;
  }
  function spawnPool(a,atk,events,at,w){
    var p=a.attack.vomitLanding;
    // Dynamic obstacles may invalidate the telegraphed landing; do not retarget.
    if(!p||!p.valid||hypot(p.x-w.arena.cx,p.y-w.arena.cy)+p.r>w.arena.r-1||
       w.obstacles.some(function(o){return hypot(o.x-p.x,o.y-p.y)<o.r+p.r+2;})||
       blocked({x:a.x,y:a.y},p,w.obstacles,1.5)){
      events.push({type:'toxin_pool_fizzled',entityId:a.id,attackId:atk.id,at:at});return;
    }
    var cap=clamp(Math.floor(finite(cfg.toxinPoolCap,2)),1,8);
    while(pools.length>=cap){var gone=pools.shift();events.push({type:'toxin_pool_expired',poolId:gone.id,reason:'cap',at:at});}
    var duration=clamp(finite(cfg.toxinPoolDuration,4.5),1,15),delay=clamp(finite(cfg.toxinPoolFirstTick,.35),.16,.8);
    var pool={id:'toxin_pool_'+(++poolSerial),sourceId:a.id,attackId:atk.id,sequence:a.attack.seq,
      x:p.x,y:p.y,r:p.r,createdAt:at,expiresAt:at+duration,nextTick:at+delay,
      tickGap:clamp(finite(cfg.toxinPoolTick,.90),.45,2),damageBase:atk.damage,status:'toxin',ticks:0};
    pools.push(pool);events.push({type:'toxin_pool_spawn',poolId:pool.id,entityId:a.id,x:p.x,y:p.y,r:p.r,at:at,expiresAt:pool.expiresAt});
  }
  function advancePools(start,end,w,hits,events){
    for(var j=pools.length-1;j>=0;j--){var pool=pools[j];
      while(pool.nextTick<=end+EPS&&pool.nextTick<=pool.expiresAt+EPS){
        var tick=pool.nextTick;pool.nextTick+=pool.tickGap;pool.ticks++;
        // Contact at the actual pulse time, not a predicted future path or a synthetic safe-zone check.
        var elapsed=tick-clock,x=w.player.x+w.player.vx*elapsed,y=w.player.y+w.player.vy*elapsed;
        var center={x:pool.x,y:pool.y},contact={x:x,y:y};
        if(hypot(x-pool.x,y-pool.y)<=pool.r+w.player.r+EPS&&
           hypot(x-w.arena.cx,y-w.arena.cy)<=w.arena.r-w.player.r+EPS&&
           !blocked(center,contact,w.obstacles,1.5)){
          hits.push({sourceId:pool.sourceId,targetId:'player',attackId:pool.attackId,sequence:pool.sequence,
            poolId:pool.id,pulse:pool.ticks-1,damageBase:pool.damageBase,damageMultiplier:v.damageMultiplier,
            parryable:false,status:pool.status,contact:contact,at:tick});
        }
      }
      if(pool.expiresAt<=end+EPS){pools.splice(j,1);events.push({type:'toxin_pool_expired',poolId:pool.id,reason:'duration',at:pool.expiresAt});}
    }
  }
  function start(a,id,force,context){if(!a||!allowed(a,id,force))return false;if(a.attack)releaseLink(a);
    var atk=Config.attacks[id];a.seq++;a.attack={id:id,elapsed:0,angle:a.facing,seq:a.seq,side:random()<.5?-1:1,assistStarted:false,context:context||'standard'};if(id==='R10')a.attack.burrow=burrowRoute(a,worldLast,atk);if(id==='T13')a.attack.vomitLanding=computeVomitLanding(a,worldLast,atk);a.mode='tele';a.feint=null;a.hitRegistry={};a.lastHitAt=-1e9;a.cooldown=0;a.intent='attack';return true;}
  function beginFeint(a,id){if(v.id!=='zombie'||a.role!=='alpha'||a.evolution.stage<2||!cfg.undyingEvolution||id!=='R03'||a.seq-a.evolution.lastFeintSeq<Math.max(1,Math.floor(finite(cfg.zombieFeintAttackSpacing,3))))return false;
    a.feint={elapsed:0,duration:Math.max(.45,finite(cfg.zombieFeintDuration,.58)),followUp:id,angle:a.facing};a.evolution.lastFeintSeq=a.seq;a.mode='feint';a.intent='false_lunge';a.cooldown=0;return true;}
  function releaseLink(a){if(a.assistParent){var parent=getActor(a.assistParent);if(parent&&parent.assistChild===a.id)parent.assistChild=null;a.assistParent=null;}
    if(a.assistChild){var child=getActor(a.assistChild);if(child&&child.assistParent===a.id)child.assistParent=null;a.assistChild=null;}}
  function endAttack(a){releaseLink(a);a.mode='idle';a.attack=null;a.hitRegistry={};a.intent='opening';a.cooldown=(a.role==='alpha'?cfg.startAttackCooldown:cfg.minionCooldown)*(a.tacticalRole==='grave_guard'?clamp(finite(cfg.graveGuardCooldownFactor,.82),.6,1):1);}
  function interruptOne(a,cascade){if(!a)return;if(a.mode==='reanimating'){a.mode='downed';a.revival.stage='downed';a.revival.remaining=Math.max(.15,finite(cfg.reviveInterruptDelay,2.25));a.revival.duration=a.revival.remaining;a.intent='revive_interrupted';pendingEvents.push({type:'revive_interrupted',entityId:a.id,at:clock});return;}if(!living(a))return;if(cascade&&a.assistChild){var child=getActor(a.assistChild);if(child&&living(child)&&child.assistParent===a.id){interruptOne(child,false);}}
    releaseLink(a);a.attack=null;a.feint=null;a.hitRegistry={};a.lastHitAt=-1e9;a.mode='idle';a.cooldown=.48;a.intent='interrupted';}
  function inside(actor,w){var p=onArena(actor.x,actor.y,actor.r,w.arena);actor.x=p.x;actor.y=p.y;}
  function clearPosition(a,x,y,w,ignorePack){if(length({x:x,y:y},{x:w.arena.cx,y:w.arena.cy})+a.r>w.arena.r-1+EPS)return false;
    for(var j=0;j<w.obstacles.length;j++){var o=w.obstacles[j];if(hypot(x-o.x,y-o.y)<a.r+o.r+1-EPS)return false;}
    if(!ignorePack&&cfg.packSeparation!==0)for(var z=0;z<actors.length;z++){var b=actors[z];if(b!==a&&living(b)&&hypot(x-b.x,y-b.y)<a.r+b.r+finite(cfg.packSeparation,3)-EPS)return false;}return true;
  }
  function repairPosition(a,w){inside(a,w);for(var iter=0;iter<8;iter++){var pushed=false;
      for(var j=0;j<w.obstacles.length;j++){var o=w.obstacles[j],dx=a.x-o.x,dy=a.y-o.y,d=hypot(dx,dy),min=a.r+o.r+1;if(d+EPS<min){var theta=d>EPS?Math.atan2(dy,dx):a.facing;a.x=o.x+Math.cos(theta)*min;a.y=o.y+Math.sin(theta)*min;pushed=true;}}
      if(cfg.packSeparation!==0)for(var z=0;z<actors.length;z++){var b=actors[z];if(b===a||!living(b))continue;var vx=a.x-b.x,vy=a.y-b.y,di=hypot(vx,vy),gap=a.r+b.r+finite(cfg.packSeparation,3);if(di+EPS<gap){var an=di>EPS?Math.atan2(vy,vx):(z%2?PI/2:-PI/2);a.x=b.x+Math.cos(an)*gap;a.y=b.y+Math.sin(an)*gap;pushed=true;}}
      inside(a,w);if(!pushed)break;
    }
  }
  function move(a,dx,dy,w,events,noSlide,eventTime,ignorePack){var steps=Math.max(1,Math.ceil(hypot(dx,dy)/4)),sx=dx/steps,sy=dy/steps,hit=false;
    for(var j=0;j<steps;j++){
      var nx=a.x+sx,ny=a.y+sy,valid=clearPosition(a,nx,ny,w,ignorePack);
      if(!valid){hit=true;if(!noSlide){if(clearPosition(a,a.x+sx,a.y,w,ignorePack)){nx=a.x+sx;ny=a.y;}else if(clearPosition(a,a.x,a.y+sy,w,ignorePack)){nx=a.x;ny=a.y+sy;}else break;}else break;}
      a.x=nx;a.y=ny;
    }
    if(hit&&events)events.push({type:'obstacle_contact',entityId:a.id,at:finite(eventTime,clock)});return hit;
  }
  // Purely geometric pack coordination.  Tactical roles never replace stable entity IDs/roles.
  function updateTactics(w){
    var alive=actors.filter(function(a){return a.role!=='alpha'&&living(a);}),wounded=null,other=null;
    if(cfg.adaptivePack===false){
      packState.formation=alive.length>=2?'full_pack':alive.length===1?'duo':'solo';
      packState.woundedId=null;packState.protectorId=null;
      actors[0].tacticalRole=alive.length?'pressure':'solo_pressure';
      alive.forEach(function(a){a.tacticalRole=alive.length===1?'harrier':a.role;});
      actors.forEach(function(a){if(!living(a))a.tacticalRole='out';});return;
    }
    alive.forEach(function(a){if(a.hp/a.maxHp<=clamp(finite(cfg.woundedThreshold,.42),.1,.85)&&(!wounded||a.hp/a.maxHp<wounded.hp/wounded.maxHp))wounded=a;});
    if(wounded)other=alive.find(function(a){return a!==wounded;})||null;
    packState.formation=alive.length===0?'solo':alive.length===1?'duo':wounded?'shield_wounded':'full_pack';
    packState.woundedId=wounded?wounded.id:null;packState.protectorId=wounded&&other?other.id:null;
    actors[0].tacticalRole=wounded&&length(w.player,wounded)<finite(cfg.protectorThreatRange,148)?'guardian':alive.length?'pressure':'solo_pressure';
    alive.forEach(function(a){a.tacticalRole=wounded&&a===wounded?'retreat':wounded&&a===other?'screen':alive.length===1?'harrier':a.role;});
    actors.forEach(function(a){if(!living(a))a.tacticalRole='out';});
    packState.graveTargetId=null;packState.graveDefenderId=null;packState.packEchoActive=v.id==='zombie'&&cfg.packEcho!==false&&actors.some(function(a){return living(a)&&a.evolution.stage>=3;});
    if(cfg.graveGuard!==false){
      var corpses=actors.filter(function(a){return (a.mode==='downed'||a.mode==='reanimating')&&a.statuses.undying&&!a.statuses.soul_seal&&length(a,w.player)<=Math.max(70,finite(cfg.graveGuardRange,165));});
      corpses.sort(function(a,b){return length(a,w.player)-length(b,w.player)||a.id.localeCompare(b.id);});
      var corpse=corpses[0];
      if(corpse){
        var defenders=actors.filter(function(a){return living(a)&&a!==corpse;});
        defenders.sort(function(a,b){return length(a,corpse)-length(b,corpse)||a.id.localeCompare(b.id);});
        var guard=defenders[0];if(guard){packState.graveTargetId=corpse.id;packState.graveDefenderId=guard.id;guard.tacticalRole='grave_guard';packState.formation='grave_guard';}
      }
    }
  }
  function distActorPlayer(a,p){return hypot(a.x-p.x,a.y-p.y);}
  function flankGoal(a,w){if(a.tacticalRole==='grave_guard'&&packState.graveTargetId){var corpse=getActor(packState.graveTargetId),ang=Math.atan2(w.player.y-corpse.y,w.player.x-corpse.x);return onArena(corpse.x+Math.cos(ang)*48,corpse.y+Math.sin(ang)*48,a.r+3,w.arena);}
    var p=w.player,lead=actors[0],head=Math.atan2(p.y-lead.y,p.x-lead.x),side=a.id==='minion1'?-1:a.id==='minion3'?-1:1;
    var role=a.tacticalRole;
    if(role==='retreat'){
      // An injured minion moves away from the player instead of instantly despawning or healing.
      var away=Math.atan2(a.y-p.y,a.x-p.x);
      var gap=distActorPlayer(a,p);return onArena(p.x+Math.cos(away)*Math.max(125,gap+32),p.y+Math.sin(away)*Math.max(125,gap+32),a.r+3,w.arena);
    }
    if(role==='screen'&&packState.woundedId){
      var patient=getActor(packState.woundedId),toPlayer=Math.atan2(p.y-patient.y,p.x-patient.x);
      return onArena(patient.x+Math.cos(toPlayer)*39,patient.y+Math.sin(toPlayer)*39,a.r+3,w.arena);
    }
    var orbit=head+(a.id==='minion3'?PI:side*(role==='harrier'?1.72:role==='flanker'?1.35:2.04)),distance=role==='harrier'?55:role==='flanker'?54:61;
    return onArena(p.x+Math.cos(orbit)*distance,p.y+Math.sin(orbit)*distance,a.r+3,w.arena);
  }
  function alphaGoal(a,w){if(a.tacticalRole==='grave_guard'&&packState.graveTargetId){var corpse=getActor(packState.graveTargetId),ang=Math.atan2(w.player.y-corpse.y,w.player.x-corpse.x);return onArena(corpse.x+Math.cos(ang)*53,corpse.y+Math.sin(ang)*53,a.r+2,w.arena);}
    if(a.tacticalRole==='guardian'&&packState.woundedId){
      var patient=getActor(packState.woundedId),angleToPlayer=Math.atan2(w.player.y-patient.y,w.player.x-patient.x);
      return onArena(patient.x+Math.cos(angleToPlayer)*49,patient.y+Math.sin(angleToPlayer)*49,a.r+2,w.arena);
    }return{x:w.player.x,y:w.player.y};
  }
  // Reactive punish ONLY after the host explicitly confirms a missed heavy swing.
  // No inferred whiff, no predicted contact, no special instant hit.
  function reactToWhiff(w,events,at){var o=w.opening;
    if(!cfg.aiEnabled||!cfg.counterOnWhiff||!o||o.remaining<finite(cfg.counterMinRemaining,.24)||counterTokens.indexOf(o.token)!==-1)return;
    var candidates=actors.filter(function(a){return living(a)&&!a.attack&&a.cooldown<=finite(cfg.counterReadyCooldown,.95)&&length(a,w.player)<=(a.role==='alpha'?finite(cfg.counterMaxRange,132):85);});
    candidates.sort(function(a,b){var da=length(a,w.player),db=length(b,w.player);return (da<=58?0:1)-(db<=58?0:1)||(a.role==='alpha'?0:1)-(b.role==='alpha'?0:1)||da-db;});
    for(var j=0;j<candidates.length;j++){var a=candidates[j],d=length(a,w.player),id=a.role==='alpha'?(d<=58?'R01':'R03'):(d<=49?'M01':'M02');
      if(a.role!=='alpha'&&actors.some(function(b){return b!==a&&b.role!=='alpha'&&b.attack;}))continue;
      var toward=Math.atan2(w.player.y-a.y,w.player.x-a.x);a.facing=toward;
      if(start(a,id,false,'counter')){
        counterTokens.push(o.token);if(counterTokens.length>48)counterTokens.shift();
        a.intent='counter';packState.counterCount++;packState.lastCounter={token:o.token,entityId:a.id,attackId:id,at:at};
        events.push({type:'counter_start',reason:'confirmed_heavy_whiff',token:o.token,entityId:a.id,attackId:id,at:at});return;
      }
    }
  }
  function steerTarget(a,goal,w){if(cfg.obstacleSteering===false)return goal;
    var memory=a.navigation, nearest=null,nearestDist=1e9;
    for(var k=0;k<w.obstacles.length;k++){
      var o=w.obstacles[k],p=closest(o.x,o.y,a.x,a.y,goal.x,goal.y),d=hypot(o.x-p.x,o.y-p.y),safe=o.r+a.r+finite(cfg.obstacleClearance,10)+5;
      if(p.t>.01&&p.t<.99&&d<safe){var near=hypot(a.x-o.x,a.y-o.y);
        if(near<nearestDist){nearest={index:k,rock:o,safe:safe};nearestDist=near;}}
    }
    if(!nearest){memory.rock=-1;return goal;}
    var i=nearest.index,rock=nearest.rock,radius=nearest.safe,theta=Math.atan2(a.y-rock.y,a.x-rock.x);
    // Preserve a detour side while passing the same rock; avoids left/right jitter.
    if(memory.rock!==i){memory.rock=i;memory.side=a.role==='flanker'?-1:1;memory.angle=theta;}
    var side=memory.side;
    // Tangent-like walking target on an obstacle's ring. Advance angle until LOS is clear.
    var waypoint=onArena(rock.x+Math.cos(theta+side*.54)*radius,rock.y+Math.sin(theta+side*.54)*radius,a.r,w.arena);
    waypoint.detour=true;return waypoint;
  }
  function chase(a,dt,w){var p=w.player,goal=a.role==='alpha'?alphaGoal(a,w):flankGoal(a,w);
    // Do not stand inside the player's center after a committed charge: make room for the next tell.
    // Uses current geometry only (never future player position or guessed hit state).
    if(a.role==='alpha'&&a.tacticalRole!=='guardian'&&distActorPlayer(a,p)<45){
      var retreatAngle=distActorPlayer(a,p)>EPS?Math.atan2(a.y-p.y,a.x-p.x):a.facing+PI;
      goal=onArena(p.x+Math.cos(retreatAngle)*64,p.y+Math.sin(retreatAngle)*64,a.r+2,w.arena);
    }
    var desired=steerTarget(a,goal,w),dx=desired.x-a.x,dy=desired.y-a.y,d=hypot(dx,dy),look=Math.atan2(p.y-a.y,p.x-a.x),speed=v.speed*(a.role==='alpha'?1:a.tacticalRole==='retreat'?.95:1.20),stop=desired.detour?3:(a.tacticalRole==='guardian'||a.tacticalRole==='grave_guard')?14:a.role==='alpha'?57:11;
    if(a.role==='alpha'&&distActorPlayer(a,p)<45)stop=5;
    a.facing=turn(a.facing,look,v.turn*dt);a.intent=desired.detour?'navigate':a.tacticalRole;
    if(d>stop){var travel=Math.min(speed*dt,d-stop),oldX=a.x,oldY=a.y;move(a,dx/d*travel,dy/d*travel,w,null,false);var actual=hypot(a.x-oldX,a.y-oldY);a.stuckTime=actual<travel*.2?a.stuckTime+dt:0;}
    else a.stuckTime=0;
  }
  function choose(a,w){var d=length(a,w.player);if(a.role!=='alpha'){
      if(a.assistParent||d>(a.tacticalRole==='grave_guard'?95:82))return null;
      if(a.tacticalRole==='retreat'&&d>38)return null;
      var attacking=actors.filter(function(b){return b.role!=='alpha'&&b.attack;}).length;
      if(attacking>=cfg.minionAttackConcurrency)return null;
      return a.tacticalRole==='grave_guard'?'M02':(packState.packEchoActive&&actors[0].attack&&random()<.66?'M02':d>51?'M02':random()<.75?'M01':'M02');
    }
    if(d>122)return null;
    var options=[];
    if(d<58)options.push('R01','R02','R04');
    else if(d<83)options.push('R01','R02','R03','R04');
    else options.push('R03','R04');
    if(a.tacticalRole==='guardian'&&d<82)options.push('R01','R02');
    if(a.tacticalRole==='grave_guard'&&d<105)options.push('R03','R03');
    if(v.id==='zombie'&&cfg.undyingEvolution!==false&&a.evolution.stage>=2&&d>38&&d<116)options.push('R03','R03','R03');
    if(phase()>=2){if(v.id==='toxin'&&cfg.toxinVomit!==false&&d<=122&&pools.length<cfg.toxinPoolCap)options.push('T13','T13','T13');if(cfg.advancedAttacks!==false&&d<72)options.push('R09');if(d>52)options.push('R05');if(d<100)options.push(v.signature);if(allowed(a,'R06',false)&&d<99){options.push('R06');if(packState.packEchoActive)options.push('R06','R06');}}
    if(phase()===3){
      if(length(a,{x:w.arena.cx,y:w.arena.cy})<w.arena.r-110)options.push('R07');
      if(cfg.advancedAttacks!==false){
        if(d>44&&d<122)options.push('R10','R10');
        if(d<97&&allowed(a,'R11',false)){options.push('R11');if(packState.packEchoActive)options.push('R11','R11');}
        if(d<108&&length(a,{x:w.arena.cx,y:w.arena.cy})<w.arena.r-114)options.push(v.finisher,v.finisher,v.finisher);
      }
    }
    return options[Math.floor(random()*options.length)];
  }
  function arrangeAssist(a,events,t){if(!a.attack||a.attack.id!=='R06'&&a.attack.id!=='R11'||a.attack.assistStarted||a.attack.elapsed<(a.attack.id==='R11'?.42:.30)-EPS)return;
    a.attack.assistStarted=true;var possible=freeMinions();if(!possible.length)return;
    // A dedicated helper joins the visible R06 telegraph, starts an actual M02 with its own HP/hitboxes.
    var helper=possible[Math.floor(random()*possible.length)];helper.facing=Math.atan2(worldLast.player.y-helper.y,worldLast.player.x-helper.x);
    if(start(helper,'M02',true)){helper.assistParent=a.id;a.assistChild=helper.id;helper.intent='assist';events.push({type:'assist_start',entityId:helper.id,parentId:a.id,attackId:'M02',parentAttack:a.attack.id,at:t});}
  }
  function actMovement(a,atk,dt,w,events,t){var speed={dash:320,minidash:200,double:100,minibite:90,flank:130,combo:75,burrow:260,pincer:62,triple:45}[atk.kind]||0;if(!speed||a.attack.dashStopped)return;
    var an=a.attack.angle+(atk.kind==='flank'?a.attack.side*.65:0),hit=move(a,Math.cos(an)*speed*dt,Math.sin(an)*speed*dt,w,events,atk.kind==='dash'||atk.kind==='minidash'||atk.kind==='burrow',t);
    if(hit&&(atk.kind==='dash'||atk.kind==='minidash'||atk.kind==='burrow')){a.attack.dashStopped=true;events.push({type:'dash_stopped',entityId:a.id,attackId:atk.id,at:t});}
  }
  // Burrow uses a locked geometric route, then attacks ONLY in the surfaced pulse.
  // No phantom contact during travel; 1st-party swept frames remain the source of truth.
  function moveBurrow(a,atk,p1,p2,w,events,at){var path=a.attack.burrow;if(!path)return;
    var rise=clamp(finite(cfg.burrowSurfacingFraction,.68),.60,.68),old=clamp(p1/rise,0,1),next=clamp(p2/rise,0,1);
    if(next>old+EPS&&!a.attack.dashStopped){
      var tx=path.sx+(path.ex-path.sx)*next,ty=path.sy+(path.ey-path.sy)*next;
      var collided=move(a,tx-a.x,ty-a.y,w,events,true,at,true);
      if(collided){a.attack.dashStopped=true;path.ex=a.x;path.ey=a.y;path.travel=hypot(path.ex-path.sx,path.ey-path.sy);path.blocked=true;path.blockedBy='dynamic_obstacle';
        events.push({type:'burrow_route_blocked',entityId:a.id,attackId:atk.id,at:at});}
    }
    path.progress=next;
    if(p1<rise-EPS&&p2>=rise-EPS&&!path.emerged){path.emerged=true;
      events.push({type:'burrow_emerge',entityId:a.id,attackId:atk.id,x:a.x,y:a.y,at:at-(p2-rise)*atk.act});}
  }
  function step(dt,raw){if(!Number.isFinite(dt)||dt<0||dt>10)throw Error('dt must be finite seconds 0..10');var w=readWorld(raw,cfg),hits=[],boxes=[],events=pendingEvents.splice(0),frameStart=clock,consumed=0;worldLast=w;
    actors.forEach(function(a){if(living(a)&&!(a.attack&&a.attack.id==='R10'&&a.attack.elapsed>=Config.attacks.R10.tele&&a.attack.elapsed<Config.attacks.R10.tele+Config.attacks.R10.act*.68))repairPosition(a,w);});
    updateTactics(w);
    if(packState.formation!==reportedFormation){events.push({type:'formation_change',formation:packState.formation,woundedId:packState.woundedId,at:frameStart});reportedFormation=packState.formation;}
    reactToWhiff(w,events,frameStart);
    while(consumed<dt-EPS){var ds=Math.min(cfg.maxSubstep,dt-consumed),sliceStart=consumed,end=consumed+ds;
      updateTactics(w);
      for(var k=0;k<actors.length;k++){
        var a=actors[k];if(a.mode==='downed'||a.mode==='reanimating'){updateRevival(a,ds,frameStart+sliceStart,events,w);continue;}if(!living(a))continue;a.animT+=ds;a.flash=Math.max(0,a.flash-ds);
        if(a.feint){a.feint.elapsed+=ds;
          if(a.feint.elapsed+EPS>=a.feint.duration){var follow=a.feint.followUp;a.feint=null;a.mode='idle';if(start(a,follow,false,'post_feint'))events.push({type:'attack_start',entityId:a.id,attackId:follow,at:frameStart+end,context:'post_feint'});else{a.cooldown=.4;a.intent='feint_cancelled';}}continue;}
        if(!a.attack){a.cooldown=Math.max(0,a.cooldown-ds);if(cfg.aiEnabled){var motionOldX=a.x,motionOldY=a.y;chase(a,ds,w);a.visualSpeed=hypot(a.x-motionOldX,a.y-motionOldY)/ds;if(a.cooldown<=EPS){var choice=choose(a,w);if(choice){if(beginFeint(a,choice)){events.push({type:'feint_start',entityId:a.id,attackId:choice,at:frameStart+end,duration:a.feint.duration});}else if(startAttackInternal(a,choice,false))events.push({type:'attack_start',entityId:a.id,attackId:choice,at:frameStart+end});}}}else a.visualSpeed=0;continue;}
        a.visualSpeed=0;var atk=Config.attacks[a.attack.id],act=a.attack,prev=act.elapsed,finish=prev+ds,tel=atk.tele,actEnd=tel+atk.act,recEnd=actEnd+atk.recover;
        if(a.mode==='tele'&&finish>=tel-EPS){a.mode='act';events.push({type:'attack_phase',entityId:a.id,attackId:atk.id,phase:'act',at:frameStart+sliceStart+Math.max(0,tel-prev)});}
        var activeStart=Math.max(prev,tel),activeEnd=Math.min(finish,actEnd);
        if(activeEnd>activeStart+EPS){var p1=(activeStart-tel)/atk.act,p2=(activeEnd-tel)/atk.act,gs=attackGeometry(a,atk,p1,w.arena);
          var oldX=a.x,oldY=a.y,activeWorldFrom=sliceStart+(activeStart-prev),activeWorldTo=sliceStart+(activeEnd-prev);
          if(atk.kind==='burrow')moveBurrow(a,atk,p1,p2,w,events,frameStart+activeWorldTo);else actMovement(a,atk,activeEnd-activeStart,w,events,frameStart+activeWorldTo);
          if(atk.kind==='vomit'&&!act.poolSpawned&&p1<=.50+EPS&&p2>=.50-EPS){act.poolSpawned=true;spawnPool(a,atk,events,frameStart+sliceStart+Math.max(0,tel+atk.act*.5-prev),w);}
          var ge=attackGeometry(a,atk,p2,w.arena),pulse=pulseOf(atk,(p1+p2)/2),fromPlayer={x:w.player.x+w.player.vx*activeWorldFrom,y:w.player.y+w.player.vy*activeWorldFrom,r:w.player.r},toPlayer={x:w.player.x+w.player.vx*activeWorldTo,y:w.player.y+w.player.vy*activeWorldTo,r:w.player.r};
          if(pulse>=0)for(var h=0;h<ge.length;h++){
            var from=gs[h],to=ge[h];boxes.push({entityId:a.id,attackId:atk.id,sequence:act.seq,pulse:pulse,strikeAngleFrom:motionPose(a,atk,'act',p1).strike.angle,strikeAngleTo:motionPose(a,atk,'act',p2).strike.angle,damageBase:atk.damage,damageMultiplier:v.damageMultiplier,parryable:atk.parry,status:atk.status||null,from:from,to:to,activeFrom:frameStart+activeWorldFrom,activeTo:frameStart+activeWorldTo});
            var key=act.seq+':'+pulse;if(a.hitRegistry[key])continue;
            var contact=sweptContact(from,to,fromPlayer,toPlayer);
            if(contact.hit){var at=frameStart+activeWorldFrom+contact.fraction*(activeWorldTo-activeWorldFrom),source={x:oldX+(a.x-oldX)*contact.fraction,y:oldY+(a.y-oldY)*contact.fraction};
              if(at-a.lastHitAt>=atk.minHitGap-EPS&&!blocked(source,{x:contact.x,y:contact.y},w.obstacles,1.5)&&hypot(contact.x-w.arena.cx,contact.y-w.arena.cy)<=w.arena.r-toPlayer.r+1){
                a.hitRegistry[key]=true;a.lastHitAt=at;hits.push({sourceId:a.id,targetId:'player',attackId:atk.id,sequence:act.seq,pulse:pulse,strikeAngleFrom:motionPose(a,atk,'act',p1).strike.angle,strikeAngleTo:motionPose(a,atk,'act',p2).strike.angle,damageBase:atk.damage,damageMultiplier:v.damageMultiplier,parryable:atk.parry,status:atk.status||null,contact:{x:contact.x,y:contact.y},at:at});
              }
            }
          }
        }
        act.elapsed=finish;
        if(a.mode==='act'&&finish>=actEnd-EPS){a.mode='recover';a.intent='opening';events.push({type:'attack_phase',entityId:a.id,attackId:atk.id,phase:'recover',at:frameStart+sliceStart+Math.max(0,actEnd-prev)});}
        if(finish>=recEnd-EPS){events.push({type:'attack_end',entityId:a.id,attackId:atk.id,at:frameStart+sliceStart+Math.max(0,recEnd-prev)});endAttack(a);}
      }
      arrangeAssist(actors[0],events,frameStart+end);
      advancePools(frameStart+sliceStart,frameStart+end,w,hits,events);
      consumed=end;
    }
    clock+=dt;updateTactics(w);var ph=phase();if(ph!==phaseLast){events.push({type:'phase_change',phase:ph,at:clock});phaseLast=ph;}
    lastEvents=events;last=Object.assign({},snapshot(),{hazardHitboxes:copy(pools.map(function(p){return{poolId:p.id,sourceId:p.sourceId,attackId:p.attackId,type:'circle',x:p.x,y:p.y,r:p.r,damageBase:p.damageBase,status:p.status,parryable:false};})),attackHitboxes:copy(boxes),hits:copy(hits),events:copy(events),dt:dt});return copy(last);
  }
  function startAttackInternal(a,id,force){return start(a,id,force);}
  function snapshot(){var ents=actors.map(function(a){var atk=a.attack?Config.attacks[a.attack.id]:null,t=a.attack?a.attack.elapsed:0,ph=atk?(t<atk.tele?'tele':t<atk.tele+atk.act?'act':'recover'):'idle',pr=atk?(ph==='tele'?t/atk.tele:ph==='act'?(t-atk.tele)/atk.act:(t-atk.tele-atk.act)/atk.recover):0;
      return{id:a.id,role:a.role,x:a.x,y:a.y,r:a.r,facing:a.facing,hp:a.hp,maxHp:a.maxHp,mode:a.mode,intent:a.intent,burrow:a.attack&&a.attack.burrow?{stage:t<atk.tele?'windup':t<atk.tele+atk.act*.68?'submerged':t<atk.tele+atk.act?'emerging':'surfaced',progress:a.attack.burrow.progress,emerged:a.attack.burrow.emerged,start:{x:a.attack.burrow.sx,y:a.attack.burrow.sy},landing:{x:a.attack.burrow.ex,y:a.attack.burrow.ey},blocked:a.attack.burrow.blocked,blockedBy:a.attack.burrow.blockedBy}:null,feint:a.feint?{elapsed:a.feint.elapsed,duration:a.feint.duration,progress:clamp(a.feint.elapsed/a.feint.duration,0,1),followUp:a.feint.followUp,angle:a.feint.angle}:null,evolution:{enabled:evolutionEnabled(a),stage:a.evolution.stage,stageId:a.evolution.stageId,reviveCount:a.revival.count},assistParent:a.assistParent,assistChild:a.assistChild,animT:a.animT,visualSpeed:a.visualSpeed,flash:a.flash,tacticalRole:a.tacticalRole,broken:copy(a.broken),statuses:copy(a.statuses),revival:{count:a.revival.count,stage:a.revival.stage,remaining:a.revival.remaining,duration:a.revival.duration,progress:a.revival.duration>0?clamp(1-a.revival.remaining/a.revival.duration,0,1):0},hurtboxes:hurtActor(a),injectionPoints:diseaseActor(a),pose:motionPose(a,atk,ph,pr),attack:atk?{id:atk.id,name:atk.name,phase:ph,phaseProgress:clamp(pr,0,1),progress:clamp(t/(atk.tele+atk.act+atk.recover),0,1),elapsed:t,tele:atk.tele,act:atk.act,recover:atk.recover,parryable:atk.parry,angle:a.attack.angle,sequence:a.attack.seq,context:a.attack.context,vomitLanding:a.attack.vomitLanding?copy(a.attack.vomitLanding):null}:null};
    });
    var telegraphs=[];actors.forEach(function(a){if(a.mode==='feint'&&a.feint){var f=a.feint,reach=Config.attacks[f.followUp].reach,to=onArena(a.x+Math.cos(f.angle)*reach,a.y+Math.sin(f.angle)*reach,a.r+8,worldLast.arena);telegraphs.push({entityId:a.id,type:'feint',attackId:f.followUp,remaining:Math.max(0,f.duration-f.elapsed),geometry:{type:'lane',ax:a.x,ay:a.y,bx:to.x,by:to.y,width:a.r+8}});}
      if(a.mode==='tele'&&a.attack){var atk=Config.attacks[a.attack.id];telegraphs.push({entityId:a.id,attackId:atk.id,remaining:Math.max(0,atk.tele-a.attack.elapsed),geometry:telegraphFor(a,atk,worldLast.arena)});}});
    return{version:Config.version,variant:v.id,time:clock,pools:pools.map(function(p){return{id:p.id,sourceId:p.sourceId,attackId:p.attackId,x:p.x,y:p.y,r:p.r,createdAt:p.createdAt,expiresAt:p.expiresAt,remaining:Math.max(0,p.expiresAt-clock),nextTick:p.nextTick,damageBase:p.damageBase,status:p.status};}),phase:phase(),position:{x:actors[0].x,y:actors[0].y,facing:actors[0].facing},mode:actors[0].mode,attack:ents[0].attack,arena:copy(worldLast.arena),obstacles:copy(worldLast.obstacles),coordination:{livingMinions:actors.filter(function(a){return a.role!=='alpha'&&living(a);}).length,activeMinionAttacks:actors.filter(function(a){return a.role!=='alpha'&&a.attack!==null;}).length,helperId:actors[0].assistChild,formation:packState.formation,woundedId:packState.woundedId,protectorId:packState.protectorId,graveTargetId:packState.graveTargetId,graveDefenderId:packState.graveDefenderId,packEchoActive:packState.packEchoActive,counterCount:packState.counterCount,lastCounter:copy(packState.lastCounter)},sealTargets:ents.filter(function(e){return e.mode==='downed'||e.mode==='reanimating';}).map(function(e){var h=e.injectionPoints.find(function(p){return p.zone==='horn';});return{entityId:e.id,zone:'horn',x:h.x,y:h.y,r:e.r*.54,state:e.mode,remaining:e.revival.remaining};}),encounterResolved:actors.every(function(a){return a.mode==='dead'||a.mode==='captured';}),revivalTelegraphs:ents.filter(function(e){return e.mode==='reanimating';}).map(function(e){return{entityId:e.id,type:'reanimation',x:e.x,y:e.y,r:e.r+10,remaining:e.revival.remaining,progress:e.revival.progress};}),entities:ents,hurtboxes:ents.flatMap(function(e){return e.hurtboxes;}),injectionPoints:ents.flatMap(function(e){return e.injectionPoints;}),telegraphs:telegraphs};
  }
  function applyDamage(id,amount,zone){var a=getActor(id);if(!a||!living(a)||!Number.isFinite(amount)||amount<=0)return{applied:0};var damage=Math.max(0,amount);a.flash=.16;a.hp=Math.max(0,a.hp-damage);
    if(zone&&Object.prototype.hasOwnProperty.call(a.parts,zone)){a.parts[zone]=Math.max(0,a.parts[zone]-damage);if(cfg.applyPartBreak&&a.parts[zone]<=0)a.broken[zone]=true;}
    if(a.hp<=0){if(a.statuses.undying&&!a.statuses.soul_seal)downActor(a);else finalDeath(a,'ordinary');}
    updateTactics(worldLast);var ph=phase();return{entityId:a.id,applied:damage,hp:a.hp,maxHp:a.maxHp,broken:copy(a.broken),dead:a.mode==='dead',downed:a.mode==='downed',willRevive:a.mode==='downed'||a.mode==='reanimating',phase:ph};
  }
  function capture(id){var a=getActor(id);if(!a||!living(a))return false;if(a.assistChild)interruptOne(getActor(a.assistChild),false);releaseLink(a);a.mode='captured';a.attack=null;a.feint=null;a.hitRegistry={};a.cooldown=1e9;a.intent='captured';updateTactics(worldLast);return true;}
  function setDisease(id,zone,disease){var a=getActor(id);if(!a||!Config.zones[zone])return false;a.diseases[zone]=disease||null;return true;}
  function setPose(id,x,y,facing){var a=getActor(id);if(!a||![x,y,facing].every(Number.isFinite))return false;var p=onArena(x,y,a.r,worldLast.arena);a.x=p.x;a.y=p.y;a.facing=angle(facing);return true;}
  function beginAttack(id,entityId){return startAttackInternal(getActor(entityId||'alpha'),id,true);}
  function interrupt(at,entityId){if(entityId){interruptOne(getActor(entityId),true);}else actors.forEach(function(a){interruptOne(a,true);});lastEvents=[{type:'interrupted',entityId:entityId||'all',at:Number.isFinite(at)?at:clock}];last=Object.assign({},snapshot(),{attackHitboxes:[],hits:[],events:copy(lastEvents),dt:0});return copy(snapshot());}
  return{step:step,beginAttack:beginAttack,interrupt:interrupt,snapshot:function(){return copy(snapshot());},getLastFrame:function(){return copy(last||snapshot());},applyDamage:applyDamage,capture:capture,setDisease:setDisease,setPose:setPose,setStatus:setStatus,hurtboxes:function(){return copy(actors.flatMap(hurtActor));},get clock(){return clock;}};
}
return{version:Config.version,createInstance:createInstance,hurtboxes:function(instance){return instance.hurtboxes();},sweptContact:sweptContact,collision:collision,lineBlocked:blocked};
});
