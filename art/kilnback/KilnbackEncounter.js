/* Optional host bridge. The host can keep native HP through queryHit/onHostHit. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../game/art/kilnback/KilnbackCore.js'),root);else root.KilnbackEncounter=factory(root.KilnbackCore,root);})(typeof globalThis!=='undefined'?globalThis:this,function(Core,root){'use strict';
 function create(opts){opts=opts||{};var core=Core.create(opts),art=opts.art||root.KilnbackArt,scene=opts.scene||root.KilnbackArena;
  function emit(events){if(opts.onEvent)events.forEach(opts.onEvent);}
  function step(dt,player,env){env=env||{};if(Number.isFinite(env.bossHp))core.hp=env.bossHp;core.step(dt,{player:player,slow:env.slow,arena:env.arena,obstacles:env.obstacles,fireZones:env.fireZones,burnables:env.burnables});
   if(opts.hurtPlayer){var contacts=core.contacts.slice();for(var i=0;i<contacts.length;i++){var outcome=opts.hurtPlayer(contacts[i]);if(outcome==='parried'){core.interrupt(1.25,'host_parry');break;}}}
   if(opts.hurtWorld)core.burnContacts.forEach(opts.hurtWorld);emit(core.events);return core;
  }
  function onHostHit(target,actualDamage,currentHp,action){if(!target||!(actualDamage>0)||!Number.isFinite(currentHp)||core.dead)return false;var n=core.events.length,counter=core.canHammerCounter(action,target);core.hp=Math.max(0,currentHp);if(target.part!=='body')core.damagePart(target.part,actualDamage*.85);if(core.hp<=0)core.defeat();else{if(counter)core.counterSpin();core.receiveChargeDamage(action,actualDamage);core.receiveFireHit(action,actualDamage);core.recordMeleePressure(action,actualDamage);}emit(core.events.slice(n));return true;}
  function strike(action,baseDamage){var n=core.events.length,result=core.hit(action,baseDamage);emit(core.events.slice(n));return result;}
  function interrupt(seconds,reason){var n=core.events.length;core.interrupt(seconds,reason);emit(core.events.slice(n));}
  return{core:core,step:step,queryHit:function(a){return core.strikeTarget(a);},onHostHit:onHostHit,strike:strike,notifyAttack:function(a){var n=core.events.length,result=core.notifyPlayerAttack(a);emit(core.events.slice(n));return result;},interrupt:interrupt,
   drawWorld:function(ctx,options){if(scene)scene.ambient(ctx,core,options||{});if(art)art.world(ctx,core,options||{});},drawBody:function(ctx,options){if(art)art.draw(ctx,core,options||{});},paintBackground:function(ctx,options){if(scene)scene.paint(ctx,core.arena,options||{});},dispose:function(){var n=core.events.length;core.defeat();emit(core.events.slice(n));}};
 }
 return{VERSION:'1.8.0',create:create};
});
