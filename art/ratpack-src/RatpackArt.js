/* Ratpack v0.9.4 - SNAPSHOT-DRIVEN ANIMATION TRANSITIONS. Snapshot-only deterministic canvas painter.
 * Render pipeline: silhouette -> tail -> paws -> layered fur -> distinguishing
 * anatomy -> articulated head -> hit-linked strike accents -> status VFX.
 * No imports, browser globals, external assets, timers, mutation, or RNG.
 */
(function(root,factory){'use strict';root.RatpackArt=factory(root.RatpackConfig);})(typeof globalThis!=='undefined'?globalThis:this,function(C){
'use strict';
if(!C)throw Error('RatpackArt requires RatpackConfig');
var TAU=Math.PI*2;
function clamp(a,b,c){return Math.max(b,Math.min(c,a));}
function ell(c,x,y,rx,ry,rot,paint){c.fillStyle=paint;c.beginPath();c.ellipse(x,y,Math.max(.001,rx),Math.max(.001,ry),rot||0,0,TAU);c.fill();}
function path(c,p,paint,width){c.beginPath();c.moveTo(p[0],p[1]);for(var i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.strokeStyle=paint;c.stroke();}
function bez(c,a,b,d,e,f,g,h,i,paint,width){c.beginPath();c.moveTo(a,b);c.bezierCurveTo(d,e,f,g,h,i);c.strokeStyle=paint;c.lineWidth=width;c.lineCap='round';c.stroke();}
function gradient(c,x1,y1,x2,y2,a,b,d){var g=c.createLinearGradient(x1,y1,x2,y2);g.addColorStop(0,a);g.addColorStop(.48,b);g.addColorStop(1,d);return g;}
function fillPath(c,pts,paint){c.beginPath();c.moveTo(pts[0],pts[1]);for(var k=2;k<pts.length;k+=2)c.lineTo(pts[k],pts[k+1]);c.closePath();c.fillStyle=paint;c.fill();}
function getArt(v){
 if(v==='toxin')return{top:'#91a58a',shade:'#293a34',deep:'#435349',tuft:'#bdc9a0',belly:'#d4d0ae',pale:'#eff6cf',ears:'#a98291',inner:'#e2abb2',tail:'#bd8d90',tip:'#f2c3a9',eyes:'#e6fc84',claws:'#e3dbc5',mark:'#a1ec70',ridges:'#637e4e'};
 if(v==='zombie')return{top:'#acaa9f',shade:'#343937',deep:'#575e5a',tuft:'#ddd7c2',belly:'#d7b9ac',pale:'#f1e4c4',ears:'#8e777d',inner:'#bb8b94',tail:'#988687',tip:'#d8c3ac',eyes:'#b8fba8',claws:'#dfdcc9',mark:'#88e4a7',ridges:'#737f76'};
 return{top:'#c3a78a',shade:'#4d332c',deep:'#7b5a4b',tuft:'#edd3aa',belly:'#e1c7a7',pale:'#fff0d5',ears:'#a97472',inner:'#e2a9a2',tail:'#b98783',tip:'#f4c2ab',eyes:'#181811',claws:'#f1dec4',mark:'#e3b46a',ridges:'#9a6f50'};
}
// All secondary motions come from the immutable snapshot. No timers or RNG here.
// Combat windups / active contacts damp these cosmetic motions to keep tells readable.
function secondary(e){
 var t=e.animT||0,p=e.pose||{},busy=e.attack&&e.attack.phase;
 var down=['dead','captured','downed','reanimating'].indexOf(e.mode)>=0;
 var speed=clamp(e.visualSpeed||0,0,180)/180;
 var k=down?0:busy?busy==='act'?.10:.24:Math.max(.20,1-speed*.68);
 var breath=Math.sin(t*2.85+(e.role==='alpha'?.3:1.1))*k;
 var sniff=Math.sin(t*8.7)*Math.sin(t*2.1)*k;
 var twitch=Math.pow(Math.max(0,Math.sin(t*3.1+.52)),12)*k;
 return {breath:breath,sniff:sniff,twitch:twitch,tail:Math.sin(t*2.1+1.2)*k,blink:(!busy&&!down&&Math.pow(Math.max(0,Math.sin(t*.77+2.1)),28)>.58)?1:0,
  down:down,activity:k,pressure:clamp(speed+.22*(busy==='tele'?1:0),0,1)};
}
// Distinct species locomotion is cosmetic only. Art reads the current frame,
// never infers an attack or writes to Core. During tele/act all gait adjustments
// are suppressed to preserve the exact combat pose and strike direction.
function inspectMotion(e,variant){
 var v=variant||e.variant||'normal',t=Number.isFinite(e.animT)?e.animT:0,attack=e.attack,
     phase=attack&&attack.phase,mode=e.mode||'idle',wound=e.broken||{},
     down=mode==='dead'||mode==='captured'||mode==='downed',
     reviving=mode==='reanimating',speed=clamp(e.visualSpeed||0,0,180),
     traveling=(mode==='idle'||mode==='chase')?clamp(speed/90,0,1):0;
 // Attack windups and active frames must never bend the authored weapon/pose.
 var allowance=(phase==='act'||phase==='tele'||phase==='recover'||e.burrow||e.feint||down)?0:1;
 if(reviving)allowance=v==='zombie'?.36:0;
 var wounded=!!(wound.hind||wound.flank||wound.horn||e.phase3),limp=wound.hind?1:wounded?.35:0;
 var freq=v==='normal'?12.6:v==='toxin'?8.1:6.6,cycle=t*freq,
     left=Math.sin(cycle),right=Math.sin(cycle+Math.PI),pulse=Math.sin(t*2.1),
     spasm=Math.pow(Math.max(0,Math.sin(t*5.3+1.4)),15);
 var m={variant:v,travel:traveling*allowance,breathe:0,torsoX:0,torsoY:0,torsoYaw:0,
     headX:0,headY:0,headYaw:0,earLeft:0,earRight:0,tailDrag:0,jawSlack:0,
     frontLeft:0,frontRight:0,rearLeft:0,rearRight:0,frontReach:0,
     spasm:0,glandPulse:0,limp:limp,down:down,reviving:reviving};
 if(v==='normal'){
  // Strong alternating shoulder action, quick head checks, ears pricked forward.
  m.torsoY=allowance*(.016*Math.sin(cycle*2)*traveling+.007*pulse);
  m.torsoYaw=allowance*.021*left*traveling;
  m.headYaw=allowance*(.045*Math.sin(t*2.4)+.018*left*traveling);
  m.headX=allowance*.030*Math.sin(t*2.4);
  m.earLeft=allowance*(-.075+.027*Math.sin(t*3.1));
  m.earRight=allowance*(.068-.026*Math.sin(t*3.3));
  m.frontLeft=allowance*traveling*.102*left;
  m.frontRight=allowance*traveling*.102*right;
  m.rearLeft=allowance*traveling*.080*right*(1-limp*.4);
  m.rearRight=allowance*traveling*.080*left*(1-limp*.4);
  m.frontReach=allowance*traveling*.027*Math.abs(left);
 }else if(v==='toxin'){
  // Fluid-filled back swings slowly sideways; rear paw takes a shorter step.
  m.torsoY=allowance*(.040*Math.sin(cycle*.5)*traveling+.015*pulse);
  m.torsoYaw=allowance*(.043*Math.sin(cycle*.5)*traveling+.018*pulse);
  m.headY=allowance*.035*Math.sin(cycle*.5+1.1);
  m.headYaw=allowance*(.034*Math.sin(t*3.4)+.019*spasm);
  m.earLeft=allowance*(.028*Math.sin(t*2.3));
  m.earRight=allowance*(-.048+.044*spasm);
  m.frontLeft=allowance*traveling*.078*left;
  m.frontRight=allowance*traveling*.070*right;
  m.rearLeft=allowance*traveling*.028*Math.max(0,right)*(1-limp*.4);
  m.rearRight=allowance*traveling*.060*left;
  m.tailDrag=allowance*.06;
  m.jawSlack=allowance*(.045+.022*spasm);
  m.spasm=allowance*spasm;
  m.glandPulse=.5+.5*Math.sin(t*3.1+.9);
 }else{
  // Delayed left hind leg, stiff torso and broken neck movement. Mutation may
  // modify how visible the stagger is but never magnify actual combat damage.
  var level=clamp((e.evolution&&e.evolution.stage)||0,0,4),jerk=Math.pow(Math.max(0,Math.sin(t*4.9+.6)),18);
  m.torsoY=allowance*(.022*Math.sin(cycle*.62)*traveling+.014*jerk);
  m.torsoYaw=allowance*(.036*Math.sin(cycle*.72)*traveling+.039*jerk);
  m.headYaw=allowance*(.035*Math.sin(t*1.9)+(.050+.008*level)*jerk);
  m.headY=allowance*(.025*Math.sin(t*1.7)+.014*jerk);
  m.earLeft=allowance*(-.11+.030*jerk);
  m.earRight=allowance*(.070-.020*Math.sin(t*1.7));
  m.frontLeft=allowance*traveling*.085*left;
  m.frontRight=allowance*traveling*.068*right;
  m.rearLeft=allowance*traveling*.021*Math.max(0,Math.sin(cycle-.95))*(1-limp*.50);
  m.rearRight=allowance*traveling*.078*left;
  m.tailDrag=allowance*.085;
  m.jawSlack=allowance*(.085+.033*jerk);
  m.spasm=allowance*jerk;
  m.glandPulse=0;
 }
 // Wounds remain legible in any species, but do not displace the hit zones.
 if(limp){m.rearLeft*=1-limp*.33;m.torsoYaw+=allowance*.014*limp*Math.sin(cycle*.7);}
 return m;
}
// Anatomy is a COSMETIC read-only layer. Combat pose, hurtboxes and position
// still belong exclusively to RatpackCore. visualState is optional host art-only
// intent (threat/stagger/collapse); it cannot cause any attack or damage.
function inspectAnatomy(e,variant){
 var v=variant||e.variant||'normal',attack=e.attack&&e.attack.phase,
     down=['dead','captured','downed'].indexOf(e.mode)>=0,
     reviving=e.mode==='reanimating',state=down?'collapse':(e.mode==='stunned'||e.mode==='stagger')?'stagger':(!attack&&e.visualState)||'neutral',
     tt=Number.isFinite(e.visualT)?e.visualT:(Number.isFinite(e.animT)?e.animT:0),
     q=clamp(Number.isFinite(e.visualProgress)?e.visualProgress:1,0,1),
     speed=clamp(e.visualSpeed||0,0,160)/160,
     wound=e.broken||{},injured=!!(wound.hind||wound.flank||e.phase3),
     active=attack==='act'||attack==='tele'||attack==='recover'||!!e.burrow||!!e.feint,
     allow=active?0:1,
     threat=(state==='threat'&&!active)?q:0,
     stagger=(state==='stagger'&&!active)?q:0,
     collapse=down||state==='collapse'?Math.max(q,down?1:0):0,
     gait=(e.mode==='chase'||e.mode==='idle')?speed:0,
     left=Math.sin(tt*(v==='normal'?11.8:v==='toxin'?7.3:5.8)),
     breathing=(Math.sin(tt*(v==='normal'?2.7:v==='toxin'?2.05:1.3)));
 // All offsets below are measured in body radii and clamped inside the drawn
 // silhouette. No offset ever enters collision or injection coordinates.
 var m={state:state,threat:threat,stagger:stagger,collapse:collapse,
   shoulderRoll:allow*gait*.032*left,
   scapulaLeft:allow*gait*.09*Math.max(0,left),
   scapulaRight:allow*gait*.09*Math.max(0,-left),
   hipRoll:allow*gait*.036*Math.sin(tt*6.4),
   ribExpansion:allow*.022*breathing,
   neckFlex:0,furLift:0,frontBrace:0,rearDrag:0,
   headDrop:0,bodySquash:1,torsoWobble:0,legSplay:0,
   tailTension:0,blinkPressure:0};
 if(v==='normal'){
  m.furLift=threat*.75;
  m.frontBrace=threat*.32;
  m.neckFlex=threat*.05;
  m.tailTension=threat*.34;
  m.shoulderRoll+=allow*.018*Math.sin(tt*2.3)*threat;
 }else if(v==='toxin'){
  m.ribExpansion+=allow*.010*Math.sin(tt*3.1);
  m.torsoWobble=allow*.045*Math.sin(tt*2.4)*(1-.55*threat);
  m.frontBrace=threat*.18;
  m.neckFlex=-threat*.055;
  m.furLift=threat*.22;
  m.rearDrag=allow*(.08+.08*(injured?1:0));
  m.tailTension=threat*.14;
 }else{
  var sp=Math.pow(Math.max(0,Math.sin(tt*4.8+.63)),17);
  m.torsoWobble=allow*.042*sp;
  m.neckFlex=-.03*allow+.095*threat;
  m.furLift=.11+.38*threat;
  m.rearDrag=allow*(.18+.12*(injured?1:0));
  m.frontBrace=threat*.26;
  m.tailTension=threat*.48;
  m.blinkPressure=.22;
 }
 m.neckFlex+=-stagger*.22;
 m.legSplay=stagger*.38+collapse*.58;
 m.headDrop=stagger*.25+collapse*.33;
 m.rearDrag+=stagger*.15+collapse*.40;
 m.bodySquash=clamp(1-stagger*.12-collapse*.25,.70,1);
 m.shoulderRoll+=stagger*.10*Math.sin(tt*8.5);
 m.hipRoll+=stagger*.15;
 m.torsoWobble+=stagger*.08;
 m.furLift*=1-collapse;
 return m;
}
function drawLimb(c,r,x,y,front,side,skin,style,an){
 // Rounded humerus/femur -> elbow/knee -> metapodial -> paw. Endpoints belong
 // to the *painting*, not the actor collider.
 var sg=side<0?-1:1;
 var shoulderX=front?.23:-.56, shoulderY=sg*(front?.45:.39),
     wristX=x/r, wristY=y/r,
     kneeX=(shoulderX+wristX)*.52-(front?.085:-.055)+an.frontBrace*(front?.07:0),
     kneeY=sg*(front?.79:.86)+an.legSplay*sg*.18;
 path(c,[r*shoulderX,r*shoulderY,r*kneeX,r*kneeY,r*wristX,r*wristY],skin.shade,Math.max(2,r*(front?.22:.24)));
 path(c,[r*shoulderX-r*.045,r*shoulderY-r*.05,r*kneeX-r*.06,r*kneeY-r*.07,r*wristX-r*.025,r*wristY-r*.03],skin.deep,Math.max(1,r*.10));
 ell(c,r*kneeX,r*kneeY,r*.15,r*.16,front?.22:-.23,skin.top);
 ell(c,r*kneeX-r*.033,r*kneeY-r*.041,r*.072,r*.082,0,'rgba(245,219,186,.18)');
}
function anatomyPlanes(c,r,e,v,skin,an,detail){
 // Shoulder blades, pelvic girdle, rib cage and soft neck: their motion is
 // readable at 28px without expanding the collision silhouette.
 c.save();
 ell(c,r*.17,-r*.34,r*(.28+an.scapulaLeft*.45),r*.31,-.35,
   gradient(c,-r*.04,-r*.72,r*.41,-r*.01,skin.tuft,skin.top,skin.deep));
 ell(c,r*.18,r*.31,r*(.30+an.scapulaRight*.45),r*.27,.29,
   'rgba(42,27,25,.17)');
 ell(c,-r*.61,-r*.19,r*.29,r*.38,.15,'rgba(255,237,209,.105)');
 ell(c,-r*.64,r*.27,r*.24,r*.28,-.2,'rgba(30,26,22,.20)');
 // Curving rib shadows follow the torso axis and tighten during collapse.
 for(var i=0;i<3;i++){
  var x=-r*.32+i*r*.19;
  bez(c,x,-r*.27,x+r*.055,-r*.15,x+r*.07,r*.19,x+r*.045,r*.28,
   i===0?'rgba(23,20,18,.27)':'rgba(15,23,20,.17)',Math.max(.7,r*.026));
 }
 // Tendons visually bridge head to shoulders; no changes to attack reach.
 bez(c,r*.18,-r*.41,r*.30,-r*.33,r*.39,-r*.23,r*.51,-r*.13,
   'rgba(253,222,192,.24)',Math.max(.8,r*.065));
 bez(c,r*.18,r*.42,r*.34,r*.36,r*.42,r*.26,r*.52,r*.17,
   'rgba(25,20,19,.23)',Math.max(.8,r*.075));
 if(an.threat>.01){
  // Arched back and raised guard hair are *not* warning geometry.
  c.globalAlpha*=.35+.35*an.threat;
  for(var j=0;j<9;j++){
   var xx=-r*.71+j*r*.16,yy=-r*(.57+.045*Math.sin(j*1.7));
   path(c,[xx,yy,xx-r*.055,yy-r*(.12+.09*an.furLift)],skin.tuft,Math.max(.8,r*.033));
  }
 }
 if(an.stagger>.01){
  ell(c,-r*.20,r*.46,r*.45,r*.14,.2,'rgba(67,35,37,'+(.08+.10*an.stagger)+')');
 }
 if(an.collapse>.01){
  ell(c,-r*.41,r*.32,r*.40,r*.17,-.10,'rgba(40,25,24,'+(.10+.12*an.collapse)+')');
 }
 c.restore();
}
function dorsalQuills(c,r,v,m,skin,detail){
 // Silhouette ornaments keyed to the family: recognizable at normal gameplay scale.
 if(!detail)return;
 c.save();c.lineCap='round';
 if(v==='normal'){
  for(var j=0;j<10;j++){
   var x=-r*.75+j*r*.15,y=-r*(.65+.06*Math.sin(j*2.8));
   var sway=m.breath*r*.013;
   path(c,[x,y,x+r*.085,y-r*(.16+(j%3)*.035)+sway],j%2?skin.ridges:skin.tuft,Math.max(.85,r*.050));
  }
 }else if(v==='toxin'){
  for(var i=0;i<7;i++){
   var px=-r*.68+i*r*.21,py=-r*.61+(i%2)*r*.035,glow=.42+.18*m.breath;
   bez(c,px,py,px+r*.05,py-r*.12,px+r*.13,py-r*.21,px+r*.16,py-r*.24,'rgba(154,237,120,'+glow+')',Math.max(1,r*.052));
  }
 }else{
  for(var n=0;n<8;n++){
   var ax=-r*.76+n*r*.19,ay=-r*(.58+.025*(n%3));
   path(c,[ax,ay,ax+r*.08,ay-r*(.07+(n%2)*.05)],n%3?'#9aa99b':'#d1c7b3',Math.max(1,r*.054));
  }
 }
 c.restore();
}
function livingSurface(c,r,e,v,m,skin,detail,style){
 // Shoulder / rib movement breathes through already-rendered color planes.
 // Highlights are subtle; telegraph colors remain exclusively the combat system's.
 var k=clamp(m.breath,-1,1);
 c.save();
 ell(c,-r*.18,-r*.34,r*.54,r*.10,-.10,'rgba(255,244,204,'+(.055+.02*k)+')');
 if(v==='normal'){
  // Hard bony ridgeline, rough side guard fur, and a recognizable amber nape.
  for(var i=0;i<6;i++){
   var x=-r*.49+i*r*.21;
   path(c,[x,r*.44,x-r*.06,r*.54+(i%2)*r*.03],i%2?'#93664d':'#d5a779',Math.max(.8,r*.055));
  }
  path(c,[r*.14,-r*.29,r*.33,-r*.33,r*.45,-r*.20],'rgba(255,228,174,.45)',Math.max(1,r*.045));
 }else if(v==='toxin'){
  var glow=.60+.28*style.glandPulse;
  // Animated vascular lines connect the raised fluid reservoirs.
  for(var b=0;b<3;b++){
   var bx=-r*.58+b*r*.29;
   bez(c,bx,-r*.12,bx+r*.12,r*.01,bx+r*.13,r*.20,bx+r*.30,r*.34,
      'rgba(175,250,114,'+(.35*glow)+')',Math.max(1,r*.052));
  }
  ell(c,-r*.11,r*.32,r*.085,r*.067,0,'rgba(195,255,116,'+(.26*glow)+')');
  if(detail){ell(c,-r*.27,-r*.28,r*(.085+.018*style.glandPulse),r*.060,0,'rgba(192,255,153,'+(.16+.23*style.glandPulse)+')');}
 }else{
  // Sinew below fractured hide and stitch-like pale bone fragments.
  ell(c,-r*.57,-r*.02,r*.15,r*.28,.18,'rgba(75,37,39,.58)');
  for(var q=0;q<4;q++){
   var xx=-r*.64+q*r*.11;
   path(c,[xx,-r*.13,xx+r*.12,-r*.04],q%2?'#b5bba6':'#cfaa96',Math.max(.7,r*.031));
  }
 }
 c.restore();
}
function affectFace(c,r,e,v,m){
 if(m.down){
   // Eyelid layer communicates that this corpse is not currently attacking.
   for(var d=-1;d<=1;d+=2){
     path(c,[r*.61,d*r*.24,r*.82,d*r*.25],'rgba(41,35,31,.85)',Math.max(1.2,r*.055));
   }
 }
 if(m.blink&&!m.down){
   for(var side=-1;side<=1;side+=2){
    path(c,[r*.61,side*r*.245,r*.83,side*r*.245],'#38332b',Math.max(1.1,r*.065));
   }
 }
 if(v==='zombie'){
  // One collapsed, asymmetric eye socket; thicker on high mutation stages.
  var stage=(e.evolution&&e.evolution.stage)||0;
  ell(c,r*.76,r*.256,r*(.10+stage*.008),r*.026,-.25,'rgba(63,45,47,.75)');
 }
}
function roundedEar(c,x,y,r,angle,skin,variant){
 c.save();c.translate(x,y);c.rotate(angle);ell(c,1.3,1.8,r*.52,r*.68,0,'rgba(10,12,9,.30)');
 ell(c,0,0,r*.59,r*.70,0,skin.ears);ell(c,-r*.08,-r*.1,r*.40,r*.49,-.24,skin.inner);
 ell(c,-r*.17,-r*.24,r*.20,r*.23,0,'rgba(255,213,205,.40)');
 if(variant==='zombie'){path(c,[-r*.3,r*.07,r*.03,r*.26,r*.29,r*.02],'#5f4c55',Math.max(1,r*.055));}
 c.restore();
}
function drawPaw(c,r,x,y,angle,p,front,skin){
 c.save();c.translate(x,y);c.rotate(angle);
 var px=front?.08*r:-.10*r,spread=front?.34:.39;
 ell(c,-r*.02,0,r*.28,r*.37,-.13,skin.shade);
 ell(c,px,-r*.03,r*.27,r*.32,.16,gradient(c,-r*.25,-r*.31,r*.25,r*.27,skin.top,skin.deep,skin.shade));
 for(var t=-1;t<=1;t++){
   var y0=t*r*spread*.62,x0=px+r*(.14+(1-Math.abs(t))*.055);
   ell(c,x0,y0,r*.13,r*.085,.11,skin.deep);
   bez(c,x0+r*.055,y0-r*.028,x0+r*.10,y0-r*.07,x0+r*.13,y0-r*.016,x0+r*.16,y0+r*.005,skin.claws,Math.max(.8,r*.037));
 }
 c.restore();
}
function drawTail(c,r,t,pose,skin,v,detail){
 var tail=pose.tail||{},move=Math.sin(t*2.1+1.2)*r*.17+(pose.crouch?.17*r:0),sx=-r*.78,ex,ey;
 if(tail.striking){ex=Math.cos(tail.angle)*tail.reach;ey=Math.sin(tail.angle)*tail.reach;}
 else{ex=-r*2.47;ey=r*.19+move;}
 var c1x=tail.striking?-r*1.12:-r*1.33,c1y=tail.striking?ey*.11:move*.7;
 var c2x=tail.striking?ex*.72:-r*1.83,c2y=tail.striking?ey*.86:r*.64+move;
 bez(c,sx+1.5,2.8,c1x,c1y+2.8,c2x,c2y+2.8,ex,ey+2.8,'rgba(9,11,10,.32)',r*.23);
 bez(c,sx,0,c1x,c1y,c2x,c2y,ex,ey,skin.shade,r*.24);
 bez(c,sx,0,c1x,c1y,c2x,c2y,ex,ey,skin.tail,r*.172);
 bez(c,sx,-r*.038,c1x,c1y-r*.03,c2x,c2y-r*.02,ex,ey,skin.tip,r*.052);
 if(detail){ // anatomical tail banding follows a fixed Bezier, not random noise
  for(var j=1;j<11;j++){
    var u=j/12,w=1-u,px=w*w*w*sx+3*w*w*u*c1x+3*w*u*u*c2x+u*u*u*ex;
    var py=3*w*w*u*c1y+3*w*u*u*c2y+u*u*u*ey;
    var dx=3*w*w*(c1x-sx)+6*w*u*(c2x-c1x)+3*u*u*(ex-c2x),dy=3*w*w*c1y+6*w*u*(c2y-c1y)+3*u*u*(ey-c2y),den=Math.hypot(dx,dy)||1;
    var nx=-dy/den,ny=dx/den,rr=r*(.103-u*.055);
    path(c,[px-nx*rr,py-ny*rr,px+nx*rr,py+ny*rr],'rgba(93,50,56,.37)',Math.max(.7,r*.028));
  }
 }
}
function furOutline(c,r,t,skin,v){
 var back=skin.deep;
 // Small tufted silhouette above the body; stays within actor art footprint.
 var verts=[];
 for(var i=0;i<=14;i++){
  var theta=Math.PI*.61+(Math.PI*1.78)*(i/14),x=-r*.13+Math.cos(theta)*r*.92,y=Math.sin(theta)*r*.79;
  verts.push(x,y);
 }
 c.save();c.lineJoin='round';c.strokeStyle=back;c.lineWidth=r*.07;
 c.beginPath();c.moveTo(verts[0],verts[1]);for(var j=2;j<verts.length;j+=2)c.lineTo(verts[j],verts[j+1]);c.stroke();
 c.restore();
}
function coat(c,r,t,skin,v,role,detail){
 // Shaded shoulder / rump planes, anatomically directional, readable at 1x.
 ell(c,-r*.16,r*.10,r*.94,r*.79,-.025,skin.shade);
 ell(c,-r*.17,-r*.05,r*.88,r*.77,-.045,gradient(c,-r*.48,-r*.85,r*.22,r*.75,skin.top,skin.deep,skin.shade));
 ell(c,-r*.06,-r*.27,r*.63,r*.42,-.18,'rgba(255,232,200,.085)');
 ell(c,-r*.61,r*.30,r*.31,r*.28,-.20,skin.deep);
 ell(c,r*.19,-r*.15,r*.36,r*.42,-.15,'rgba(244,225,193,.14)');
 // Directional hair hatch and interleaved dorsal tufts, always deterministic.
 var count=detail?(role==='alpha'?22:14):7;
 for(var k=0;k<count;k++){
  var x=-r*.78+(k%11)*r*.142,row=(k/11)|0;
  var y=-r*.23+row*r*.36+Math.sin(k*2.3)*r*.14;
  var shape=1-Math.pow((x+r*.10)/(r*.94),2)-Math.pow((y+r*.05)/(r*.75),2);
  if(shape<.07)continue;
  bez(c,x,y,x+r*.10,y-r*.05,x+r*.18,y-r*.055,x+r*.23,y-r*.03,k%3?'rgba(30,18,12,.26)':'rgba(255,227,191,.28)',Math.max(.70,r*.022));
 }
 if(v==='normal'){
  // Amber spine and irregular dorsal streaks: different from toxin/zombie.
  for(var a=0;a<5;a++){
   var bx=-r*.54+a*r*.235,by=-r*.28+Math.sin(a*1.4)*r*.06;
   bez(c,bx,by,bx+r*.09,by-r*.12,bx+r*.13,by-r*.06,bx+r*.22,by-r*.16,skin.ridges,r*.075);
   ell(c,bx+r*.16,by-r*.15,r*.042,r*.055,-.2,skin.mark);
  }
  if(role==='alpha')path(c,[-r*.54,r*.18,-r*.43,r*.05,-r*.35,r*.21,-r*.17,r*.12],skin.mark,r*.046);
 }else if(v==='toxin'){
  // Enlarged toxin reservoirs on upper dorsal surface. Luminous center and membrane.
  for(var n=0;n<4;n++){
   var x0=-r*.64+n*r*.31,y0=-r*.28+Math.cos(n*1.8)*r*.13,sz=r*(n===1?.17:.135);
   ell(c,x0+1,y0+1,sz*1.23,sz*.90,0,skin.shade);
   ell(c,x0,y0,sz,sz*.78,0,'#456846');
   ell(c,x0-r*.025,y0-r*.022,sz*.73,sz*.57,0,gradient(c,x0-sz,y0-sz,x0+sz,y0+sz,'#e3ffb1','#9eec63','#5c9d48'));
   ell(c,x0-sz*.35,y0-sz*.28,sz*.20,sz*.16,0,'#f1ffcf');
  }
  bez(c,-r*.64,r*.16,-r*.28,r*.07,r*.04,r*.39,r*.31,r*.16,'#5d9a57',r*.09);
  if(detail)for(var sp=0;sp<3;sp++){
   ell(c,-r*.52+sp*r*.42,r*.43,r*.055,r*.045,0,'#d6ff8d');
  }
 }else{
  // Zombie split skin and pale rib ridges; intensity follows evolution snapshot elsewhere.
  ell(c,-r*.30,-r*.17,r*.30,r*.27,.2,skin.deep);
  for(var rib=0;rib<4;rib++){
   var xr=-r*.48+rib*r*.17;
   bez(c,xr,-r*.25,xr+r*.03,-r*.11,xr+r*.09,r*.13,xr+r*.13,r*.17,rib%2?'#c4c1ad':'#a6aa9b',Math.max(1.2,r*.07));
  }
  path(c,[-r*.66,r*.27,-r*.47,r*.15,-r*.31,r*.30,-r*.15,r*.23],'#422d30',Math.max(1.4,r*.07));
  path(c,[-r*.54,r*.30,-r*.42,r*.19,-r*.27,r*.34],'#cf8374',Math.max(.8,r*.034));
  if(detail){for(var sk=0;sk<3;sk++){
   ell(c,-r*.4+sk*r*.21,r*.47,r*.055,r*.045,0,'#5d7770');
  }}
 }
}
function earsAndHead(c,r,pose,skin,v,role,detail,m,e,style,an){
 var h=pose.head||{},hx=h.x||0,hy=h.y||0,hr=h.rotation||0;
 // Ears attached behind articulated skull, so they travel with bites.
 c.save();c.translate(hx+style.headX*r-an.headDrop*r*.10,hy+style.headY*r+an.headDrop*r*.12);c.rotate(hr+style.headYaw+an.neckFlex);
 roundedEar(c,r*.41,-r*.60,r*.49,-.36-m.twitch*.19+style.earLeft,skin,v);
 roundedEar(c,r*.40,r*.59,r*.50,.30+m.twitch*.12+style.earRight,skin,v);
 ell(c,r*.54,r*.06,r*.54,r*.50,0,skin.shade);
 // Pronounced jaw adductors and cheek pads make the skull feel weight-bearing.
 ell(c,r*.48,-r*.22,r*.27,r*.19,-.28,'rgba(255,228,190,.16)');
 ell(c,r*.51,r*.25,r*.25,r*.17,.20,'rgba(44,29,25,.22)');
 ell(c,r*.58,-r*.04,r*.53,r*.48,-.12,gradient(c,r*.36,-r*.52,r*.97,r*.50,skin.tuft,skin.top,skin.deep));
 // Heavy eyebrow ridges and projecting muzzle form a rat, not a round face.
 ell(c,r*.83,-r*.12,r*.35,r*.28,.10,skin.deep);
 ell(c,r*.83,r*.13,r*.35,r*.27,-.10,skin.deep);
 ell(c,r*.87,-r*.12,r*.29,r*.225,.10,skin.belly);
 ell(c,r*.87,r*.13,r*.29,r*.225,-.10,skin.belly);
 // Tapered nose bridge; pointed pink snout at +X.
 fillPath(c,[r*.75,-r*.19,r*1.21,-r*.105,r*1.31,0,r*1.21,r*.11,r*.74,r*.20],gradient(c,r*.67,-r*.2,r*1.34,r*.20,skin.tuft,skin.belly,skin.deep));
 ell(c,r*1.29,0,r*.125,r*.091,0,skin.ears);
 ell(c,r*1.29,-r*.034,r*.067,r*.037,-.15,skin.tip);
 // Eye sockets, irises, catchlights. Zombie: asymmetric pale cataract + sickly glow.
 var eyeColor=v==='normal'?'#211c15':(v==='toxin'?'#ecfb91':'#9ff3a0');
 for(var z=-1;z<=1;z+=2){
  var ey=z*r*.245,ex=r*.73;
  ell(c,ex,ey,r*.14,r*.105,-z*.28,skin.shade);
  ell(c,ex+r*.013,ey-r*.008,r*.105,r*.088,-z*.28,eyeColor);
  ell(c,ex+r*.046,ey,r*.044,r*.060,-z*.28,v==='normal'?'#15170f':'#243b30');
  ell(c,ex-r*.016,ey-r*.042,r*.028,r*.027,0,'#ffffea');
  bez(c,ex-r*.155,ey-z*r*.070,ex-r*.055,ey-z*r*.126,ex+r*.10,ey-z*r*.10,ex+r*.18,ey-z*r*.035,skin.shade,Math.max(.8,r*.065));
 }
 var jaw=clamp(Math.max(h.jaw||0,style.jawSlack,an.threat*.39),0,1.5);
 if(jaw>.08){
  ell(c,r*1.10,0,r*.225,r*(.07+jaw*.14),0,'#3a2222');
  ell(c,r*1.09,r*.018,r*.12,r*.045,0,'#a75561');
  path(c,[r*1.01,-jaw*r*.112,r*1.23,-jaw*r*.115,r*1.19,-jaw*r*.026],skin.claws,Math.max(1,r*.050));
  path(c,[r*1.01,jaw*r*.108,r*1.23,jaw*r*.10,r*1.19,jaw*r*.023],skin.claws,Math.max(1,r*.050));
 }else{
  bez(c,r*1.13,-r*.04,r*1.17,0,r*1.17,0,r*1.13,r*.045,'#5a3533',Math.max(.8,r*.031));
  // Short exposed incisors for clear identification at game scale.
  fillPath(c,[r*1.18,r*.018,r*1.27,r*.037,r*1.25,r*.10,r*1.19,r*.07],skin.claws);
 }
 // Whiskers are fine, taper-like colored lines on both sides, including a follicle.
 for(var n=0;n<3;n++)for(var dir=-1;dir<=1;dir+=2){
  var yy=dir*(r*.09+n*r*.06);
  bez(c,r*1.02,yy,r*1.17,dir*r*(.25+n*.06)+m.sniff*r*.04,r*1.42,dir*r*(.38+n*.105)+m.sniff*r*.08,r*(1.61-n*.08),dir*r*(.49+n*.12)+m.sniff*r*.10,n===0?'rgba(255,237,211,.74)':'rgba(210,193,165,.59)',Math.max(.55,r*.021));
 }
 affectFace(c,r,e,v,m);
 if(an.threat>.1&&!e.attack){
  // Snarl / cheek tension only while not executing a combat attack.
  bez(c,r*.56,-r*.36,r*.73,-r*.41,r*.94,-r*.27,r*1.04,-r*.17,skin.shade,Math.max(1,r*.066));
  ell(c,r*.67,-r*.26,r*.09,r*.04,-.27,'rgba(24,13,14,.30)');
 }
 if(v==='toxin'){
  ell(c,r*.47,-r*.45,r*.12,r*.10,0,'#5d945a');ell(c,r*.47,-r*.45,r*.066,r*.055,0,'#dcffa3');
 } else if(v==='zombie'){
  path(c,[r*.50,r*.08,r*.68,r*.15,r*.81,r*.09],'#744345',r*.057);
  if(detail)path(c,[r*.78,-r*.05,r*.90,-r*.02,r*.96,r*.03],'#6a484b',r*.039);
 }
 c.restore();
}
function drawFurSpikes(c,r,skin,v,detail){
 if(!detail)return;
 c.save();c.strokeStyle=skin.tuft;c.lineWidth=Math.max(1,r*.027);c.lineCap='round';
 for(var j=0;j<10;j++){
  var x=-r*.74+j*r*.155,y=-r*(.57+.07*Math.sin(j*2));
  c.beginPath();c.moveTo(x,y);c.lineTo(x+r*.06,y-r*.07);c.stroke();
 }
 c.restore();
}
function mutationMarkings(c,r,e,skin){
 if(e.variant!=='zombie')return;
 var stage=(e.evolution&&e.evolution.enabled)?e.evolution.stage:0;
 if(stage<1)return;
 for(var sc=0;sc<Math.min(stage,4);sc++){
  var xx=-r*.67+sc*r*.25;
  path(c,[xx,r*.22,xx+r*.10,r*.37,xx+r*.22,r*.22],sc>=2?'#bfd8b3':'#daaaa2',Math.max(1.2,r*.05));
 }
 if(stage>=2){
  ell(c,-r*.46,-r*.34,r*.15,r*.09,.18,'rgba(130,237,167,.38)');
  ell(c,-r*.48,-r*.36,r*.075,r*.043,0,'#c1f6ac');
 }
 if(stage>=4){
  for(var p=0;p<4;p++){
   var a=.85+p*.57;
   bez(c,-r*.08,r*.12,Math.cos(a)*r*.66,Math.sin(a)*r*.64,Math.cos(a)*r*.86,Math.sin(a)*r*.82,Math.cos(a)*r*.96,Math.sin(a)*r*.92,'rgba(181,235,192,.42)',Math.max(.8,r*.036));
  }
 }
}
function addWounds(c,r,e,v,skin){
 var b=e.broken||{};
 if(b.horn){path(c,[r*.60,-r*.33,r*.73,-r*.04,r*.93,r*.09],'#5d292b',Math.max(1.3,r*.07));path(c,[r*.65,-r*.24,r*.80,-r*.04],'#e3a5a0',Math.max(.7,r*.025));}
 if(b.flank){ell(c,-r*.17,r*.57,r*.25,r*.13,-.25,'#663b3a');path(c,[-r*.37,r*.56,-r*.12,r*.58,r*.04,r*.43],'#d28d79',Math.max(1,r*.05));}
 if(b.hind){path(c,[-r*.83,r*.49,-r*.64,r*.65,-r*.51,r*.60],'#6b3035',Math.max(1,r*.065));}
 if(e.phase3){
  ell(c,-r*.13,r*.19,r*.74,r*.60,0,'rgba(114,25,27,.15)');
  path(c,[-r*.36,-r*.30,-r*.19,-r*.20,-r*.06,-r*.29],'#652d2d',Math.max(.9,r*.052));
  path(c,[-r*.58,r*.42,-r*.44,r*.29,-r*.31,r*.40],'#d78e85',Math.max(.8,r*.032));
 }
}
function strikeAccent(c,r,e,pose,skin){
 if(!pose.strike||!pose.strike.active)return;
 var s=pose.strike,intensity=clamp(pose.pulseStrength||.2,0,1);
 if(['bite','minibite','double','triple','combo','pincer','flank'].indexOf(s.type)>=0){
  c.save();c.rotate(s.localAngle||0);c.globalAlpha*=.20+intensity*.55;
  path(c,[r*1.08,-r*.25,r*1.35,-r*.36,s.reach,-r*.17],skin.claws,1.3+intensity*1.5);
  path(c,[r*1.08,r*.25,r*1.35,r*.36,s.reach,r*.17],skin.claws,1.3+intensity*1.5);
  c.restore();
 }
}
function eliteFx(c,r,e,v){
 var at=e.attack;if(!at||at.phase!=='act')return;
 var id=at.id,q=at.phaseProgress||0;
 c.save();
 if(id==='R10'){
  c.globalAlpha*=.44; c.strokeStyle='#deb48b';c.lineWidth=3;c.beginPath();c.arc(-r*.12,0,r*(.76+.34*q),0,TAU);c.stroke();
  ell(c,-r*.60,-r*.54,r*.25,r*.17,0,'#b99b78');ell(c,-r*.60,r*.54,r*.25,r*.17,0,'#ae8b68');
 }else if(id==='N12'){
  c.globalAlpha*=.42;c.strokeStyle='#efc99c';c.lineWidth=2.5;c.beginPath();c.arc(-r*.12,0,r*1.31,Math.PI*.38,Math.PI*1.56);c.stroke();
 }else if(id==='T12'||id==='Z12'){
  var to=id==='T12',rad=22+((to?98:92)-22)*clamp((q-(to?.24:.2))/(to?.46:.48),0,1);
  c.globalAlpha*=.42;c.strokeStyle=to?'#b2ff73':'#b892a3';c.lineWidth=3.2;c.beginPath();c.arc(0,0,rad,0,TAU);c.stroke();
 }
 c.restore();
}

// Optional RENDER-ONLY adapter: previous/core snapshots stay immutable; draw()
// remains stateless. Host calls transition.decorate(coreSnapshot) before Art.draw.
// The adapter NEVER interpolates world coordinates, attack geometry, authored
// strike/jaw/head/feet pose, telegraphs or any combat-authoritative field.
function createTransitionLayer(options){
 options=options||{};
 var durations={locomotion:.19,threat:.30,stagger:.12,collapse:.34,recovery:.24};
 Object.keys(durations).forEach(function(k){if(Number.isFinite(options[k]))durations[k]=clamp(options[k],.001,2);});
 var records=Object.create(null),lastTime=null;
 function ease(x){x=clamp(x,0,1);return x*x*(3-2*x);}
 function blend(a,b,x){var out={};Object.keys(b).forEach(function(key){
   var v=b[key],p=a&&a[key];out[key]=typeof v==='number'&&Number.isFinite(p)?p+(v-p)*x:v;
 });return out;}
 function identity(e){return [e.mode||'idle',e.visualState||'neutral',e.attack?(e.attack.id+':'+e.attack.phase):'none',e.burrow?e.burrow.stage:'-',e.feint?'feint':'-'].join('|');}
 function transitionDuration(e){if(['dead','captured','downed','reanimating'].indexOf(e.mode)>=0)return durations.collapse;
  if(e.mode==='stunned'||e.mode==='stagger'||e.visualState==='stagger')return durations.stagger;
  if(e.visualState==='threat')return durations.threat;
  if(e.attack)return .001; // critical: no interpolation during attack, especially tele/act
  if(e.mode==='recover')return durations.recovery;
  return durations.locomotion;}
 function decorate(snap,dt){
  if(!snap||!Array.isArray(snap.entities))return snap;
  var time=Number.isFinite(snap.time)?snap.time:null;
  var delta=Number.isFinite(dt)?Math.max(0,dt):(time!==null&&lastTime!==null?Math.max(0,time-lastTime):0);
  delta=Math.min(delta,.5); // supports replay, frame step and dt up to .12; no Date.now
  if(time!==null)lastTime=time;
  var seen=Object.create(null),next=snap.entities.map(function(e){
   var id=String(e.id),v=snap.variant||e.variant||'normal';seen[id]=true;
   var motion=inspectMotion(e,v),anatomy=inspectAnatomy(e,v),key=identity(e),s=records[id];
   if(!s){s={key:key,elapsed:0,duration:0,displayM:motion,displayA:anatomy,fromM:motion,fromA:anatomy};records[id]=s;}
   var entering=s.key!==key;
   if(entering){s.fromM=s.displayM;s.fromA=s.displayA;s.key=key;s.duration=transitionDuration(e);s.elapsed=Math.min(s.duration,delta);}
   else if(s.duration>0){s.elapsed=Math.min(s.duration,s.elapsed+delta);}
   var lock=!!(e.attack&&e.attack.phase)||!!e.burrow||!!e.feint;
   var fraction=lock?1:(s.duration?ease(s.elapsed/s.duration):1);
   var bm=blend(s.fromM,motion,fraction),ba=blend(s.fromA,anatomy,fraction);
   if(lock){bm=motion;ba=anatomy;s.duration=0;}
   s.displayM=bm;s.displayA=ba;
   var out={};for(var k in e)if(Object.prototype.hasOwnProperty.call(e,k))out[k]=e[k];
   out.visualBlend={motion:bm,anatomy:ba,weight:fraction,transitioning:!lock&&fraction<1,
    fromKey:entering?'previous':s.key,toKey:key};
   return out;
  });
  Object.keys(records).forEach(function(id){if(!seen[id])delete records[id];});
  var view={};for(var p in snap)if(Object.prototype.hasOwnProperty.call(snap,p))view[p]=snap[p];view.entities=next;
  return view;
 }
 return {decorate:decorate,reset:function(){records=Object.create(null);lastTime=null;},
  inspect:function(id){var s=records[String(id)];return s?{state:s.key,elapsed:s.elapsed,duration:s.duration,transitioning:s.duration>s.elapsed}:null;}};
}

/* BIO Hunter host patch: optional sprite painter for the articulated body (host sets it via setSprite; returns true when it drew legs/body/head). */
var _sprite=null;function setSprite(fn){_sprite=typeof fn==='function'?fn:null;}
function drawRat(ctx,entity,v,quality){
 var r=entity.r||29,skin=getArt(v),pose=entity.pose||{},body=pose.body||{},feet=pose.feet||{};
 var t=entity.animT||0,detail=quality!=='low',m=secondary(entity),style=(entity.visualBlend&&entity.visualBlend.motion)||inspectMotion(entity,v),an=(entity.visualBlend&&entity.visualBlend.anatomy)||inspectAnatomy(entity,v),idle=entity.mode==='idle',dead=['dead','captured','downed','reanimating'].indexOf(entity.mode)>=0;
 ctx.save();ctx.translate(entity.x,entity.y);ctx.rotate(entity.facing||0);
 // Deterministic burrow render: no attack geometry emitted from this painter.
 if(entity.burrow){var b=entity.burrow;
  if(b.stage==='windup'){ctx.translate(-r*.12,0);ctx.scale(1,.90);}
  if(b.stage==='submerged'){ctx.globalAlpha*=.18;ctx.scale(.5,.38);}
  if(b.stage==='emerging'){var p=clamp(((entity.attack?entity.attack.phaseProgress:0)-.68)/.12,.18,1);ctx.globalAlpha*=p;ctx.scale(.6+.4*p,.6+.4*p);}
 }
 if(dead){var fall=clamp(an.collapse,0,1);ctx.rotate((-.28-an.collapse*.09)*fall);ctx.globalAlpha*=1-(1-(entity.mode==='downed'?.69:.78))*fall;}
 // Low collapse lowers the body visually only, never changes world position.
 if(an.collapse>0){ctx.translate(-r*.055*an.collapse,r*.15*an.collapse);ctx.scale(1-an.collapse*.06,1-an.collapse*.11);}
 // Shadow anchors body to scene; no fake shadow attacking outside hitbox.
 ell(ctx,-r*.04,r*.32+m.breath*r*.018,r*1.10,r*.55,-.07,'rgba(3,10,8,.35)');
 // Tail extends behind body and is anatomically banded in the enhanced painter.
 var _sp=_sprite?_sprite(ctx,entity,v,r,style,an,m,pose,body,feet,t):false;if(!_sp){
 ctx.save();ctx.translate(0,style.tailDrag*r);drawTail(ctx,r,t,pose,skin,v,detail);ctx.restore();
 // Four separate articulated legs, with claws and contrasting wrist planes.
 // Hind first, forelegs last: joints are attached to shoulders and hips.
 // During authored combat tele/act, offsets remain exactly as the old painter.
 var l1x=-r*.59+style.rearLeft*r-r*an.rearDrag*.12,l2x=-r*.59+style.rearRight*r;
 var f1x=r*.35+style.frontLeft*r+r*an.frontBrace*.13,f2x=r*.35+style.frontRight*r+r*an.frontBrace*.13;
 var sy=r*an.legSplay*.22;
 drawLimb(ctx,r,l1x,-r*.65-sy,false,-1,skin,style,an);
 drawLimb(ctx,r,l2x,r*.69+sy,false,1,skin,style,an);
 drawLimb(ctx,r,f1x,-r*.65-sy,true,-1,skin,style,an);
 drawLimb(ctx,r,f2x,r*.68+sy,true,1,skin,style,an);
 drawPaw(ctx,r,l1x,-r*.65-sy,feet.rearLeft||0,pose,false,skin);
 drawPaw(ctx,r,l2x,r*.69+sy,feet.rearRight||0,pose,false,skin);
 drawPaw(ctx,r,f1x,-r*.65-sy,feet.frontLeft||0,pose,true,skin);
 drawPaw(ctx,r,f2x,r*.68+sy,feet.frontRight||0,pose,true,skin);
 ctx.save();ctx.translate((body.x||0)+style.torsoX*r,(body.y||0)+style.torsoY*r);ctx.rotate((body.tilt||0)+style.torsoYaw+an.hipRoll*.25+an.torsoWobble);ctx.scale((body.sx||1)*(1+m.breath*.012)*an.bodySquash,(body.sy||1)*(1+m.breath*.019)*(1+an.ribExpansion));
 furOutline(ctx,r,t,skin,v);coat(ctx,r,t,skin,v,entity.role,detail);
 anatomyPlanes(ctx,r,entity,v,skin,an,detail);
 livingSurface(ctx,r,entity,v,m,skin,detail,style);drawFurSpikes(ctx,r,skin,v,detail);
 dorsalQuills(ctx,r,v,m,skin,detail);mutationMarkings(ctx,r,entity,skin);addWounds(ctx,r,entity,v,skin);
 ctx.restore();
 earsAndHead(ctx,r,pose,skin,v,entity.role,detail,m,entity,style,an);}
 strikeAccent(ctx,r,entity,pose,skin);
 eliteFx(ctx,r,entity,v);
 if(entity.feint){ctx.save();ctx.strokeStyle='rgba(101,209,245,.82)';ctx.lineWidth=2;ctx.setLineDash([3,5]);ctx.beginPath();ctx.arc(0,0,r*1.25,-Math.PI/2,-Math.PI/2+TAU*(entity.feint.progress||0));ctx.stroke();ctx.setLineDash([]);ctx.restore();}
 if(entity.attack&&entity.attack.phase==='tele'){
  var tell=entity.attack,pr=clamp(tell.phaseProgress||0,0,1),tox=v==='toxin';
  ctx.strokeStyle=tox?'rgba(171,239,111,.85)':'rgba(255,180,98,.84)';ctx.lineWidth=2.4;
  ctx.beginPath();ctx.arc(0,0,r*1.20,-Math.PI/2,-Math.PI/2+TAU*pr);ctx.stroke();
  if(['R10','R11','T12','Z12'].indexOf(tell.id)>=0){
   ctx.save();ctx.setLineDash([4,5]);ctx.strokeStyle=tox?'rgba(154,226,99,.7)':'rgba(250,203,133,.74)';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.arc(0,0,r*1.33,0,TAU);ctx.stroke();ctx.restore();
  }
 }
 // Transparent flash silhouette reflects existing hit flash only.
 if(entity.flash>0){ctx.save();ctx.globalAlpha*=clamp(entity.flash*2.6,0,.68);ell(ctx,-r*.04,0,r*.90,r*.74,0,'#fff0d4');ctx.restore();}
 ctx.restore();
}
function drawToxinPools(ctx,snapshot){
 var pools=snapshot.pools||[],now=snapshot.time||0;
 pools.forEach(function(p){
  var pulse=.5+.5*Math.sin((now-p.createdAt)*6.8),fade=clamp(p.remaining/.65,0,1),r=p.r;
  ctx.save();ctx.translate(p.x,p.y);ctx.globalAlpha=fade;
  var halo=ctx.createRadialGradient(0,0,4,0,0,r+6);
  halo.addColorStop(0,'rgba(85,204,54,.82)');halo.addColorStop(.72,'rgba(68,170,35,.67)');halo.addColorStop(1,'rgba(40,98,35,0)');
  ctx.fillStyle=halo;ctx.beginPath();ctx.arc(0,0,r+6,0,TAU);ctx.fill();
  ctx.strokeStyle='rgba(173,241,87,'+(.48+.3*pulse)+')';ctx.lineWidth=1.8;
  ctx.beginPath();for(var n=0;n<=20;n++){var ang=TAU*n/20,rr=r*(.91+.042*Math.sin(n*2.5+p.createdAt));
    if(n===0)ctx.moveTo(Math.cos(ang)*rr,Math.sin(ang)*rr);else ctx.lineTo(Math.cos(ang)*rr,Math.sin(ang)*rr);}ctx.closePath();ctx.stroke();
  for(var k=0;k<5;k++){var theta=k*2.39996+p.createdAt*.6,dist=r*(.2+.12*(k%3)),bubble=2.5+(k%3)*1.7+pulse*.8;
    ctx.fillStyle=k%2?'rgba(208,243,134,.57)':'rgba(27,88,24,.65)';
    ctx.beginPath();ctx.arc(Math.cos(theta)*dist,Math.sin(theta)*dist,bubble,0,TAU);ctx.fill();}
  ctx.restore();
 });
}
function drawTelegraphs(ctx,snapshot){
 var list=snapshot.telegraphs||[];ctx.save();for(var i=0;i<list.length;i++){
  var t=list[i],g=t.geometry;if(!g)continue;
  var sp=t.attackId==='T08'||t.attackId==='T12'||t.attackId==='T13';
  var clr=t.type==='feint'?'rgba(95,210,244,.84)':sp?'rgba(165,246,109,.80)':'rgba(255,165,93,.83)';
  var wash=t.type==='feint'?'rgba(66,177,216,.12)':sp?'rgba(114,230,99,.17)':'rgba(232,108,47,.19)';
  ctx.strokeStyle=clr;ctx.fillStyle=wash;ctx.lineWidth=2;
  if(g.type==='burrow'){
   ctx.save();ctx.strokeStyle=wash;ctx.lineWidth=g.width*2.3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(g.ax,g.ay);ctx.lineTo(g.bx,g.by);ctx.stroke();
   ctx.setLineDash([6,5]);ctx.strokeStyle=clr;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(g.ax,g.ay);ctx.lineTo(g.bx,g.by);ctx.stroke();ctx.setLineDash([]);
   ctx.beginPath();ctx.arc(g.bx,g.by,g.landingRadius,0,TAU);ctx.fill();ctx.stroke();ctx.restore();
  }else if(g.type==='circle'){ctx.beginPath();ctx.arc(g.x,g.y,g.r,0,TAU);ctx.fill();ctx.stroke();}
  else if(g.type==='arc'){ctx.beginPath();ctx.arc(g.x,g.y,g.r,g.start,g.end);ctx.stroke();ctx.beginPath();ctx.arc(g.x,g.y,g.r-13,g.start,g.end);ctx.stroke();}
  else if(g.type==='cone'){ctx.beginPath();ctx.moveTo(g.x,g.y);ctx.arc(g.x,g.y,g.r,g.angle-g.spread,g.angle+g.spread);ctx.closePath();ctx.fill();ctx.stroke();}
  else if(g.type==='lane'){ctx.save();ctx.lineCap='round';ctx.lineWidth=g.width*2;ctx.strokeStyle=wash;ctx.beginPath();ctx.moveTo(g.ax,g.ay);ctx.lineTo(g.bx,g.by);ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle=clr;ctx.beginPath();ctx.moveTo(g.ax,g.ay);ctx.lineTo(g.bx,g.by);ctx.stroke();ctx.restore();}
 }ctx.restore();
}
function draw(ctx,snapshot,opts){
 opts=opts||{};if(!ctx||!snapshot||!Array.isArray(snapshot.entities))return;
 ctx.save();drawToxinPools(ctx,snapshot);if(opts.telegraphs!==false)drawTelegraphs(ctx,snapshot);
 var co=snapshot.coordination||{},find=function(id){return snapshot.entities.find(function(e){return e.id===id;});};
 if(co.helperId){var leader=find('alpha'),partner=find(co.helperId);if(leader&&partner&&leader.attack&&partner.attack){ctx.save();ctx.strokeStyle='rgba(236,208,145,.45)';ctx.setLineDash([5,7]);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(leader.x,leader.y);ctx.lineTo(partner.x,partner.y);ctx.stroke();ctx.restore();}}
 if(co.graveTargetId&&co.graveDefenderId){var corpse=find(co.graveTargetId),defender=find(co.graveDefenderId);if(corpse&&defender){ctx.save();ctx.strokeStyle='rgba(170,228,186,.7)';ctx.lineWidth=2;ctx.setLineDash([3,6]);ctx.beginPath();ctx.arc(corpse.x,corpse.y,corpse.r+11,0,TAU);ctx.stroke();ctx.beginPath();ctx.moveTo(corpse.x,corpse.y);ctx.lineTo(defender.x,defender.y);ctx.stroke();ctx.restore();}}
 if(co.formation==='shield_wounded'){var patient=find(co.woundedId),guard=find(co.protectorId);if(patient&&guard&&patient.hp>0){ctx.save();ctx.strokeStyle='rgba(150,205,235,.56)';ctx.lineWidth=1.6;ctx.setLineDash([4,6]);ctx.beginPath();ctx.arc(patient.x,patient.y,patient.r+9,0,TAU);ctx.stroke();ctx.beginPath();ctx.moveTo(guard.x,guard.y);ctx.lineTo(patient.x,patient.y);ctx.stroke();ctx.restore();}}
 if(co.lastCounter&&snapshot.time-co.lastCounter.at<.75){var counter=find(co.lastCounter.entityId);if(counter&&counter.hp>0){ctx.save();ctx.strokeStyle='rgba(238,224,148,.80)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(counter.x,counter.y,counter.r+11,0,TAU);ctx.stroke();ctx.restore();}}
 (snapshot.entities||[]).forEach(function(e){if(!e.burrow)return;var b=e.burrow;
  if(b.stage==='submerged'||b.stage==='emerging'){
   var dx=b.landing.x-b.start.x,dy=b.landing.y-b.start.y,n=Math.floor(Math.hypot(dx,dy)/12),p=clamp(b.progress,0,1);
   ctx.save();for(var j=0;j<=n;j++){var t=(j+.5)/(n+1);if(t>p)break;var xx=b.start.x+dx*t,yy=b.start.y+dy*t;
     ell(ctx,xx,yy,3+(j%3),1.8+(j%2),j*.8,'rgba(181,148,99,.46)');
   }ctx.strokeStyle='rgba(224,192,128,.42)';ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(e.x,e.y,e.r*(b.stage==='emerging'?1.10:.68),0,TAU);ctx.stroke();ctx.restore();
  }
 });
 var list=snapshot.entities.slice().sort(function(a,b){return a.y-b.y;});
 list.forEach(function(e){var copy={};for(var k in e)if(Object.prototype.hasOwnProperty.call(e,k))copy[k]=e[k];
  copy.variant=snapshot.variant;copy.phase3=e.id==='alpha'&&snapshot.phase===3;
  drawRat(ctx,copy,snapshot.variant,opts.quality||'high');
  if(snapshot.variant==='toxin'&&e.attack&&e.attack.id==='T13'&&e.attack.phase==='act'){
    var dest=(snapshot.telegraphs||[]).find(function(t){return t.entityId===e.id&&t.attackId==='T13';});
    // Snapshot attack does not carry private landing; animate a small front-mouth spray,
    // while the exact committed landing and pool are supplied by Core telegraph/pools.
    var f=(e.attack.phaseProgress||0),startX=e.x+Math.cos(e.attack.angle)*e.r*.83,startY=e.y+Math.sin(e.attack.angle)*e.r*.83;
    ctx.save();ctx.lineCap='round';ctx.strokeStyle='rgba(139,239,75,.72)';ctx.lineWidth=4+2*Math.sin(f*Math.PI);
    ctx.beginPath();ctx.moveTo(startX,startY);ctx.lineTo(startX+Math.cos(e.attack.angle)*(12+f*15),startY+Math.sin(e.attack.angle)*(12+f*15));ctx.stroke();
    ctx.restore();
  }
  if(e.mode==='downed'||e.mode==='reanimating'){
   ctx.save();ctx.setLineDash([3,5]);ctx.strokeStyle='rgba(178,239,163,.72)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y,e.r+6,0,TAU);ctx.stroke();ctx.restore();
  }
 });
 (snapshot.revivalTelegraphs||[]).forEach(function(r){ctx.save();ctx.strokeStyle='rgba(146,246,159,.82)';ctx.fillStyle='rgba(108,206,127,.12)';ctx.lineWidth=2.5;
  ctx.beginPath();ctx.arc(r.x,r.y,r.r,0,TAU);ctx.fill();ctx.stroke();ctx.strokeStyle='#e0ffd4';ctx.lineWidth=3.2;
  ctx.beginPath();ctx.arc(r.x,r.y,r.r+5,-Math.PI/2,-Math.PI/2+TAU*(r.progress||0));ctx.stroke();ctx.restore();});
 ctx.restore();
}
function drawQuestIcon(ctx,variant,size){
 size=size||128;var v=getArt(variant),s=size/128;
 ctx.save();ctx.clearRect(0,0,size,size);ctx.scale(s,s);
 var bg=variant==='normal'?['#624939','#1c2826']:variant==='toxin'?['#3d654f','#162a26']:['#536660','#1a2429'];
 ctx.fillStyle=gradient(ctx,0,0,128,128,bg[0],bg[0],bg[1]);ctx.fillRect(0,0,128,128);
 // Cutout framed trophy portrait: independent of gameplay and no text/fonts.
 ell(ctx,66,74,65,58,-.20,'rgba(5,12,11,.28)');
 for(var m=0;m<7;m++){
  ell(ctx,(m*37+14)%128,98+(m%3)*7,17+(m%2)*5,6,.2,'rgba(151,144,104,.14)');
 }
 ctx.save();ctx.beginPath();ctx.arc(64,64,57,0,TAU);if(ctx.clip)ctx.clip();
 // Big portrait, oriented diagonally upward with intentionally cropped tail.
 drawRat(ctx,{x:60,y:64,r:35,facing:-.54,animT:1.35,mode:'idle',variant:variant,role:'alpha',broken:{},phase3:false},variant,'high');
 ctx.restore();
 ctx.strokeStyle=variant==='toxin'?'#b6d58c':variant==='zombie'?'#b3c5b9':'#ddbd86';ctx.lineWidth=3;
 ctx.beginPath();ctx.arc(64,64,57,0,TAU);ctx.stroke();
 ctx.strokeStyle='rgba(255,237,194,.33)';ctx.lineWidth=1;
 ctx.beginPath();ctx.arc(64,64,52,0,TAU);ctx.stroke();
 // Variant emblem in upper-left, independent from quest icon layout.
 ell(ctx,18,18,11,11,0,'rgba(17,33,27,.76)');
 if(variant==='toxin'){
  ell(ctx,18,18,5,7,0,'#a5f38d');ell(ctx,17,16,2,3,0,'#e1ffb2');
 }else if(variant==='zombie'){
  path(ctx,[13,20,18,12,23,20,18,25,13,20],'#b4e4b8',2.1);
 }else{
  path(ctx,[13,13,21,13,17,19,23,21,16,24,12,19,13,13],'#f0d19a',2);
 }
 ctx.restore();
}
return {version:C.version,styleVersion:'0.9.5',draw:draw,drawTelegraphs:drawTelegraphs,drawQuestIcon:drawQuestIcon,setSprite:setSprite,inspectMotion:inspectMotion,inspectAnatomy:inspectAnatomy,createTransitionLayer:createTransitionLayer};
});
