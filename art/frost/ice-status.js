/* Host-side reusable status. Apply only AFTER the host accepts a hit (iframe/guard).
 * The threshold-crossing hit uses normal damage; later hits while frozen gain 30%. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.BIOHunter=root.BIOHunter||{};root.BIOHunter.IceStatus=api;}})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const CONFIG=Object.freeze({threshold:100,duration:1.5,damageMultiplier:1.3,decay:5,grace:4});
function ensure(p){for(const k of ['chill','freeze','freezeGrace'])if(!Number.isFinite(p[k])||p[k]<0)p[k]=0;return p;}
function frozen(p){return !!p&&Number.isFinite(p.freeze)&&p.freeze>0;}
function applyHit(p,hit={}){ensure(p);const wasFrozen=frozen(p),base=Number.isFinite(hit.damage)?Math.max(0,hit.damage):0,multiplier=wasFrozen&&!hit.trueDamage&&!hit.ignoreFrozenBonus?CONFIG.damageMultiplier:1,damage=base*multiplier;let started=false,added=0;
 if(hit.element==='ice'&&!wasFrozen&&Number.isFinite(hit.chill)&&hit.chill>0){const old=p.chill;p.chill=Math.min(p.freezeGrace>0?99:CONFIG.threshold,p.chill+hit.chill);added=p.chill-old;if(p.chill>=CONFIG.threshold&&p.freezeGrace<=0){started=true;p.freeze=CONFIG.duration;p.freezeGrace=CONFIG.grace;p.guard=false;p.dodge=0;p.heal=0;p.heavy=null;}}
 return {damage,multiplier,started,added};
}
function tick(p,dt){ensure(p);if(!Number.isFinite(dt)||dt<=0)return false;const was=frozen(p);p.freezeGrace=Math.max(0,p.freezeGrace-dt);p.freeze=Math.max(0,p.freeze-dt);if(was){if(p.freeze<=1e-8){p.freeze=0;p.chill=0;return true;}}else p.chill=Math.max(0,p.chill-CONFIG.decay*dt);return false;}
function snapshot(p){ensure(p);return {name:'แข็ง',active:frozen(p),remaining:p.freeze,ice:p.chill,threshold:CONFIG.threshold,damageMultiplier:frozen(p)?CONFIG.damageMultiplier:1};}
return {version:'1.0.0',CONFIG,applyHit,tick,frozen,snapshot};
});
