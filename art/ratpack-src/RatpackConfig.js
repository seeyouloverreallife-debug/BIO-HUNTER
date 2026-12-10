/* Bio-Hunter Ratpack Config v0.9 - IIFE, script tag, offline */
(function(root, factory) { 'use strict'; root.RatpackConfig = factory(); })(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  var attacks = {
    R01:{id:'R01', name:'กัดฉับ', tele:0.50, act:0.18, recover:0.42, damage:13, hits:1, minHitGap:0, parry:true, phase:1, kind:'bite', reach:43, pulseWindows:[[0,1]]},
    R02:{id:'R02', name:'กวาดหาง', tele:0.64, act:0.30, recover:0.52, damage:16, hits:1, minHitGap:0, parry:true, phase:1, kind:'tail', reach:51, pulseWindows:[[0,1]]},
    R03:{id:'R03', name:'พุ่งทะลวง', tele:0.82, act:0.32, recover:0.80, damage:24, hits:1, minHitGap:0, parry:true, phase:1, kind:'dash', reach:105, pulseWindows:[[0,1]], opening:0.80},
    R04:{id:'R04', name:'กระโจนคู่', tele:0.65, act:0.55, recover:0.68, damage:15, hits:2, minHitGap:0.26, parry:true, phase:1, kind:'double', reach:46, pulseWindows:[[0.03,0.31],[0.57,0.92]]},
    R05:{id:'R05', name:'วิ่งอ้อมกัด', tele:0.95, act:0.50, recover:0.72, damage:18, hits:1, minHitGap:0, parry:true, phase:2, kind:'flank', reach:51, pulseWindows:[[0.15,0.95]]},
    R06:{id:'R06', name:'ฝูงรุมประสาน', tele:1.05, act:0.70, recover:0.92, damage:15, hits:2, minHitGap:0.33, parry:true, phase:2, kind:'combo', reach:48, pulseWindows:[[0.02,0.39],[0.54,0.97]], opening:0.92, requiresMinion:true},
    R07:{id:'R07', name:'คลื่นโพรงถล่ม', tele:1.10, act:0.82, recover:1.10, damage:29, hits:1, minHitGap:0, parry:false, phase:3, kind:'wave', reach:88, pulseWindows:[[0.35,0.91]], opening:1.10},
    N08:{id:'N08', name:'หางกังหัน', tele:0.85, act:0.75, recover:0.85, damage:14, hits:2, minHitGap:0.35, parry:true, phase:2, kind:'spin', reach:53, pulseWindows:[[0.04,0.39],[0.58,0.98]], opening:0.85},
    T08:{id:'T08', name:'พ่นกรวยพิษ', tele:0.90, act:0.95, recover:0.80, damage:12, hits:2, minHitGap:0.45, parry:false, phase:2, kind:'toxin', reach:82, pulseWindows:[[0.10,0.43],[0.60,0.96]], status:'toxin', opening:0.80},
    Z08:{id:'Z08', name:'คำรามเน่า', tele:0.95, act:0.75, recover:0.92, damage:20, hits:1, minHitGap:0, parry:false, phase:2, kind:'roar', reach:73, pulseWindows:[[0.28,0.90]], opening:0.92},
    R09:{id:'R09', name:'กรามฉีกสามจังหวะ', tele:0.74, act:0.96, recover:0.92, damage:13, hits:3, minHitGap:0.25, parry:true, phase:2, kind:'triple', reach:53, pulseWindows:[[0.04,0.23],[0.40,0.58],[0.76,0.95]], opening:0.92},
    R10:{id:'R10', name:'มุดดินพุ่งเสย', tele:1.16, act:0.53, recover:1.15, damage:32, hits:1, minHitGap:0, parry:true, phase:3, kind:'burrow', reach:164, pulseWindows:[[0.70,0.96]], opening:1.15},
    R11:{id:'R11', name:'ปิดทางวงล้อม', tele:1.18, act:0.96, recover:1.18, damage:21, hits:2, minHitGap:0.39, parry:true, phase:3, kind:'pincer', reach:58, pulseWindows:[[0.08,0.36],[0.64,0.92]], opening:1.18, requiresMinion:true},
    N12:{id:'N12', name:'พายุหางคม', tele:1.10, act:1.13, recover:1.22, damage:12, hits:3, minHitGap:0.32, parry:true, phase:3, kind:'razor', reach:64, pulseWindows:[[0.05,0.25],[0.37,0.57],[0.73,0.94]], opening:1.22},
    T12:{id:'T12', name:'ระเบิดฝุ่นพิษ', tele:1.22, act:1.00, recover:1.18, damage:22, hits:1, minHitGap:0, parry:false, phase:3, kind:'spore', reach:98, pulseWindows:[[0.26,0.83]], status:'toxin', opening:1.18},
    Z12:{id:'Z12', name:'ทุบพื้นซาก', tele:1.25, act:0.88, recover:1.26, damage:35, hits:1, minHitGap:0, parry:false, phase:3, kind:'slam', reach:92, pulseWindows:[[0.24,0.83]], opening:1.26},
    M01:{id:'M01', name:'กระโจนกัด', tele:0.50, act:0.16, recover:0.65, damage:10, hits:1, minHitGap:0, parry:true, phase:1, kind:'minibite', reach:31, pulseWindows:[[0,1]]},
    M02:{id:'M02', name:'พุ่งตัดหน้า', tele:0.75, act:0.28, recover:0.90, damage:12, hits:1, minHitGap:0, parry:true, phase:1, kind:'minidash', reach:58, pulseWindows:[[0,1]], opening:0.90},
    // v0.9.5: persistent toxic-vomit pool (source attack does not directly hit player).
    T13:{id:'T13', name:'สำรอกบ่อพิษ', tele:1.05, act:0.34, recover:0.96, damage:6, hits:5, minHitGap:0.90, parry:false, phase:2, kind:'vomit', reach:114, pulseWindows:[], status:'toxin', opening:0.96},
  };
  var variants = {
    normal:{minionCount:3,id:'normal', name:'หนูเขี้ยวหิน', desc:'หนูใต้ดินที่ล่าเป็นฝูง ประสานการกัดและฟาดหาง', alphaHp:1480, minionHp:310, speed:100, turn:3.6, damageMultiplier:1, signature:'N08',finisher:'N12', palette:{fur:'#8e7160',light:'#bca18b',belly:'#d9bbaa',ear:'#bf8d8b',mark:'#d19d5b',eye:'#241c17'}},
    toxin:{minionCount:2,id:'toxin', name:'หนูต่อมพิษ', desc:'หนูในโพรงชื้นที่มีต่อมพิษเรืองแสงตามแนวหลัง', alphaHp:1550, minionHp:330, speed:94, turn:3.2, damageMultiplier:1, signature:'T08',finisher:'T12', palette:{fur:'#687b61',light:'#a4b18b',belly:'#b8c29c',ear:'#a28686',mark:'#9bd45b',eye:'#e4f398'}},
    zombie:{minionCount:2,id:'zombie', name:'หนูซากคืนชีพ', desc:'ฝูงซากหนูดื้อดึงที่ก้าวผิดจังหวะแต่โจมตีรุนแรง', alphaHp:1700, minionHp:360, speed:82, turn:2.8, damageMultiplier:1, signature:'Z08',finisher:'Z12', palette:{fur:'#7a7a70',light:'#b2ad9e',belly:'#c8baaf',ear:'#9c8182',mark:'#c77c6c',eye:'#d0e8bf'}}
  };
  var zones = {
    horn:{name:'โคนหัว/คริสตัลอักเสบ', anchor:{x:0.63,y:0}, hurtbox:{x:0.68,y:0,r:0.54}, partRatio:0.29},
    flank:{name:'สีข้าง/แผลติดเชื้อ', anchor:{x:-0.07,y:0.62}, hurtbox:{x:-0.05,y:0,r:0.75}, partRatio:0.49},
    hind:{name:'สะโพกและขาหลัง/ข้ออักเสบ', anchor:{x:-0.70,y:-0.24}, hurtbox:{x:-0.73,y:0,r:0.54}, partRatio:0.37}
  };
  var evolutionStages = [{level:0,id:'latent',name:'คืนชีพเริ่มต้น'},{level:1,id:'scarred',name:'รอยแผลคืนชีพ'},{level:2,id:'deceptive',name:'พุ่งหลอก'},{level:3,id:'coordinated',name:'เสียงเรียกฝูง'},{level:4,id:'apex',name:'ร่างกลายพันธุ์ขั้นสูง'}];
  var statuses = {undying:{id:'undying',name:'กายคืนชีพ',description:'เมื่อ HP ถึงศูนย์เข้าสถานะ downed แล้วฟื้นได้ซ้ำโดยไม่จำกัดครั้ง จนกว่าจะถูก soul_seal'},soul_seal:{id:'soul_seal',name:'ผนึกวิญญาณ',description:'ท่าปิดจังหวะจากโฮสต์สำหรับร่างที่ downed หรือ reanimating เท่านั้น บล็อกการคืนชีพถาวร'}};
  var defaults = {aiEnabled:true, alphaRadius:29, minionRadius:22, actorCap:4, toxinVomit:true, toxinPoolRadius:34, toxinPoolDuration:4.50, toxinPoolFirstTick:0.35, toxinPoolTick:0.90, toxinPoolCap:2, arena:{cx:480,cy:312,r:268}, maxSubstep:0.008, minionAttackConcurrency:1, startAttackCooldown:0.85, minionCooldown:1.35, applyPartBreak:true, packSeparation:3, obstacleClearance:10, obstacleSteering:true, packCoordination:true, adaptivePack:true, woundedThreshold:0.42, protectorThreatRange:148, counterOnWhiff:true, counterMaxRange:132, counterReadyCooldown:0.95, counterMinRemaining:0.24, advancedAttacks:true, undyingZombie:true, reviveDownTimeAlpha:4.0, reviveDownTimeMinion:3.0, reviveWindup:1.05, reviveHpFractionAlpha:0.33, reviveHpFractionMinion:0.42, reviveInterruptDelay:2.25, undyingEvolution:true, evolveGrantedUndying:false, graveGuard:true, graveGuardRange:165, graveGuardCooldownFactor:0.82, zombieFeintDuration:0.58, zombieFeintAttackSpacing:3, packEcho:true, burrowSurfacingFraction:0.68, burrowPathSpacing:3};
  return {version:'0.9.5', name:'Ratpack', attacks:attacks, variants:variants, zones:zones, statuses:statuses, evolutionStages:evolutionStages, defaults:defaults};
});
