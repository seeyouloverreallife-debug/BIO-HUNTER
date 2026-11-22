# Mirefang v1.7.2 — สัญญาเชื่อมต่อ

อ้างอิงสัญญาแพ็กBrambleback/Frostที่แนบ แต่ใช้ชื่อและขอบเขตMirefangตามคำขอปัจจุบัน ไม่เรียกAIหมี ใช้14ท่าที่อนุมัติในรุ่น1.6ตามตารางHANDOFF

## โหลด

```html
<script src="mirefang.bundle.js"></script>
```

หรือเรียง mirefang.js → mirefang_skin.js → host_adapter.js ในbrowser global: BIOHunter.Mirefang, BIOHunter.MirefangSkin และ BIOHunter.createMirefangAdapter Nodeใช้require('./mirefang.js')ได้โดยไม่มีDOM

```js
const image = new Image();
image.src = 'assets/mirefang_topdown.png';
await image.decode();
const jaw = new Image();
jaw.src = 'assets/mirefang_lower_jaw-v3.png';
await jaw.decode();
const renderer = BIOHunter.MirefangSkin.makeRenderer(image, undefined, jaw);
// makeRenderer(image) ยังคงใช้ได้ โดยใช้ปากล่างแบบเรียบและหัวเดิมยกจากบานพับเป็น fallback
const boss = BIOHunter.Mirefang.create({
  id:'swamp-croc-1', x:570, y:355, angle:Math.PI, seed:1771,
  bounds:{cx:480,cy:312,r:300},
  config:{hp:1800,scale:1},
  world:{rocks:[]},
  hooks:{
    resolveMovement({from,to,radius}) { return resolveHostCircleAndRocks(from,to,radius); },
    resolveProjectile({from,to,radius}) { return resolveHostProjectile(from,to,radius); }
  }
});
```

resolveHostCircleAndRocks/resolveHostProjectileเป็นชื่อสมมติในตัวอย่าง ให้ใช้ระบบของเกมจริง `create()`ครั้งเดียวต่อมอนสเตอร์

เวลาเป็นseconds โลกเป็นpixels มุมradians angle0=ขวา PI/2=ลง -PI/2=ขึ้น ภาพPNGหันขึ้น skinหมุนให้เอง ไม่scaleซ้ำหลังconfig.scale

boundsรูปหลักคือ{cx,cy,r} มีทางรับรูปเดิม{x,y,w,h}โดยแปลงเป็นวงกลมศูนย์กลางกรอบและรัศมีmin(w,h)/2 ค่าเริ่มต้นcx480,cy312,r300

## Update / events / ผู้เล่น

```js
const events = boss.update(dt, {
  player:{id:player.id,x:player.x,y:player.y,r:14,maxHp:player.maxHp,
          alive:player.hp>0,invulnerable:player.isInvulnerable},
  world:{rocks:hostRocks}
});
for (const e of events) {
  if(e.type==='hit') hostDamagePipeline(e);
  if(e.type==='release') hostReleaseMirefangPlayer(e);
  if(e.type==='death') finishHunt(e.bossId);
}
hostApplyMirefangControl(boss.getPlayerControl());
renderer.draw(ctx,boss,{rig:false});
```

แกนไม่แก้HP/stamina/สถานะ/พิกัด/อินพุตผู้เล่น ทุกhitมีelement:'water' และtargetId,attackId,move,damage พื้นที่น้ำไม่ใช่hitและไม่ทำDOT

hitมีparryableและunblockable: กัดพุ่ง งับคู่ หาง สวน กัดขึ้นน้ำ และงับกวาดparryable=true; โคลน คลื่น ชน ม้วนparryable=false/unblockable=true สำหรับให้hostรักษากฎหลบเท่านั้น กัดแรกและท่าปกติไม่ส่งhitเมื่อsnapshot.invulnerable=true; ยกเว้นแรงบิด34หลังdeathRollจับสำเร็จแล้ว ส่งbypassInvulnerability:trueพร้อมbypassReason:confirmedGrabเพื่อให้hostไม่ข้ามdamageเพราะpost-hit iframe ดูสัญญาการจับด้านล่าง

attackIdหนึ่งต่อจังหวะและเป้าหมาย งับคู่มีสองID แกนdedupหลายcapsuleของหางให้หนึ่งฮิต อย่าลดHPซ้ำจากgetHitboxesและevents หากเลือกhooks.onEventแทนreturn eventsให้ใช้ทางเดียว adapterไม่ผูกonEventจึงforwardผ่านeventsครั้งเดียว

knockbackของพุ่งชนเป็น{x,y}ข้อมูลผลัก24หน่วยตามแนวพุ่ง Hostเป็นผู้ตัดสินใจใช้หลังรับฮิต deathRollไม่ผลักแยก แต่ใช้สัญญาgetPlayerControl/releaseดังด้านล่าง แกนไม่เขียนตำแหน่งplayerโดยตรง

fixedStepบังคับ1/120 รับdt.004–.25ในaccumulator update(0)drainเฉพาะeventsไม่เดินเวลา เฟรมยาวเกิน.25จำลองสูงสุด.25เพื่อไม่catch-upไม่จำกัด ค่าปรับในDEFAULTS:hp,scale,speed,staggerLimit,maxFrame; fixedStepต้องยังเป็น1/120

## ส่งฮิตที่ยืนยันแล้ว

```js
const shapes = boss.getHurtboxes();
// [{type:'circle',x,y,r,part:'body'|'head'|'tail'|'crystalBack'|'crystalTail'}, ...]
boss.takeHit({id:swingId,damage:confirmedDamage,stagger:postureDamage,
  part:confirmedPart,kind:'melee',source:{id:player.id,x:player.x,y:player.y}});
```

หนึ่งswingที่แตะหลายรูปเลือกpartเดียวส่งครั้งเดียว จำ512IDล่าสุด takeHitเชื่อhostที่ยืนยันแล้ว แม้ตอนนั้นดำน้ำหรือกำลังก้าวสวนก็ไม่ย้อนฮิตคืน Hostต้องใช้getHurtboxesล่าสุดซึ่งว่างจริงตอนอยู่ใต้น้ำก่อนยืนยันการโจมตีทั่วไป

kindรองรับmelee/rangedสำหรับจองสวนหลัง sourceเป็นตำแหน่งผู้โจมตีตอนโดน ไม่ใช่จุดกระทบ ถ้าไม่ส่งkind/sourceยังรับdamageแต่ไม่เดาการสวน ฮิตทำให้stagger/partBreak/deathไม่จองสวน และคิวไม่โอนไปplayerIDอื่น

ส่วนผลึกใช้damageดิบที่ส่งมาลดความทนทานและลดHPบอสครั้งเดียว หลังส่วนแรกแตกแกนคูณดาเมจรับ1.2แล้ว; อย่าคูณซ้ำในhost ส่วนที่สองไม่ทบเป็น1.44 ฮิตที่ทำให้ส่วนแรกแตกยังใช้ตัวคูณก่อนแตก

เหตุการณ์จากtakeHitค้างในqueueจนupdateรอบถัดไป ใช้update(0)drainได้ deathมีครั้งเดียว HPหมดไม่เข้าสู่เฟสลับ

## น้ำและโคลน

```js
const zones = boss.getWaterZones();
// water: circle/capsule + id,kind:'water',active,level,playerSpeed:.75,monsterSpeed:1.2
// mud: circle + id,kind:'mud',active:true,level:1,until,playerSpeed:.8,monsterSpeed:1
const status = boss.getWaterStatus(player);
// {wet,playerSpeed,monsterSpeed,zoneIds}
```

getWaterZonesเป็นสำเนาใหม่ให้hostวาดน้ำตามสนามของตัวเอง ตรวจพื้นที่ด้วยshapeหรือAPI.contains(shape,{x,y,r:0})เพื่อใช้เกณฑ์จุดศูนย์กลางตรงกับgetWaterStatus

Hostคูณความเร็วเดินผู้เล่นด้วยstatus.playerSpeedครั้งเดียว ไม่ลดความเร็วดอดจ์ตามเดโมที่อนุมัติ เลือกค่าช้าที่สุดเมื่อแอ่ง/โคลนซ้อน; น้ำไม่ทำdamageหรือสถานะอื่นเอง

monsterSpeedเป็นข้อมูลสำหรับHUD/ภาพ แกนคูณความเร็วMirefangให้แล้ว ไม่ให้hostคูณตำแหน่งหรือความเร็วบอสซ้ำ น้ำลง85% น้ำขึ้นในน้ำ120% พื้นแห้งระหว่างน้ำขึ้น100%

levelสำหรับความเข้มภาพขณะเตือนขึ้น/ลง activeเป็นฟิสิกส์ น้ำเริ่มactiveเมื่อเตือนน้ำขึ้น1.5sจบ และยังactiveตลอดเตือนน้ำลงจนจบ1.5s เกณฑ์นี้จงใจแยกจากการfadeภาพเพื่อไม่ให้collisionเปลี่ยนทุกเฟรม

น้ำ3วงและแคปซูล2เส้นสร้างจากseed/รัศมีสนามแล้วคงที่ ไม่ใช้worldน้ำจากhostทับกลไกบอส; worldในรุ่นนี้รับrocksสำหรับชน hostวาดfloorเอง

snapshot().tide:stage low/rise/high/fall,elapsed,phase(เฟสที่ล็อกไว้ของรอบ),cycle เมื่อHPเปลี่ยนเฟสไม่ย่นรอบน้ำเก่า สัดส่วนใหม่เริ่มรอบถัดไป

## ชนกับสนามและสิ่งกีดขวาง

resolveMovement({bossId,from,to,radius})→{x,y,hit?,wallId?} คืนตำแหน่งจริงที่ไม่ทะลุผนัง แกนclampขอบวงกลมชดเชยr55×scaleเสมอ หากไม่ส่งhook มีfallbackswept-circleกับworld.rocksเพื่อทดสอบเดี่ยว

resolveProjectile({bossId,from,to,radius})→{hit:true,t} โดยt0..1 หรือ{x,y,hit:true}; หากมีแค่hit:trueถือว่าชนปลายsegment ถ้าไม่ส่งhookใช้rocksและขอบสนาม โคลนชนหินแตกเป็นวงช้าตรงจุดชน ไม่ทะลุกำแพงไปทำdamageด้านหลัง

world.rocksรับ{id,x,y,r,active} กรองตำแหน่งผิด/removed/destroyedออก คัดลอกไม่แก้worldของhost ไม่มีการลบหรือใช้วัตถุแมพ

## ภาพ / rig / telegraph

renderer.draw(ctx,boss,{rig:false})วาดตัว,ผลึก,โคลน,คลื่นและรอยน้ำใต้น้ำ ไม่วาดพื้นสนามหรือแอ่งหลัก Skin.drawTelegraphs(ctx,boss)เป็นhelperวาดgeometryเตือน ถ้าเกมวาดเองอ่านgetTelegraphs:circle/capsule/sector+move,locked,progress

getHitboxesให้รูปที่กำลังลงมือรวมprojectileเพื่อdebug/inspection Damageจริงส่งเป็นeventsไปแล้ว sourceภาพหัวหันขึ้น skinแปลงเป็นangleโลก Nodeของpose/rigอยู่ในAPI.solveRig(boss)ใช้ร่วมกับmouth/tail hitboxes หางสามท่อนยาว34/32/30×scaleคงที่ ไม่ยืดชิ้นส่วนเพื่อหาเป้าหมาย

ร่างที่ผลึกหางแตกพับข้อหางเข้าหาตัว ลดระยะกวาดอย่างน้อยประมาณ25%; ส่วนหลังแตกmaskเอาผลึกออกและคลื่นแคบลง30% ไม่จำเป็นมีPNGใหม่ sourceเดียว1.79MBถูกแยก/cacheครั้งเดียวตอนmakeRenderer

กล้องเดโมจัดกลาง(480,312)ด้วยtransformให้วงr300ทั้งหมดเข้าจอรวมส่วนy612 ห้ามเปลี่ยนworld coordsหรือส่งพิกัดหน้าจอเข้าupdate

## จบฉาก / getter

cancelMove('sceneExit')releaseทันทีถ้าจับอยู่ และsurfaceทันทีถ้ามีการซ่อน ล้างท่า/projectile/โคลน คิวสวนและช่องน้ำลง แล้วระงับupdateและgetWaterZonesคืน[] instanceนั้น การเข้าไฟต์ใหม่ควรcreateใหม่ ไม่ใช้snapshotเป็นsave serialization

stagger/partBreakยกเลิกท่าและสิ่งอันตรายของท่า แต่รอบน้ำยังเดิน deathทำsurfaceถ้าจำเป็นก่อนdead/death เป้าหมายหายหรือตาย/เปลี่ยนIDระหว่างท่ายกเลิก ไม่ย้ายการโจมตีไปอีกตัว

snapshot/getHurtboxes/getHitboxes/getTelegraphs/getWaterZonesเป็นสำเนา ไม่มีSet/arrayภายในที่แก้stateได้ MethodเสริมสำหรับlabคือstartMove(id,player,force),isSubmerged,setEnvironment,getWaterStatus ไม่เปลี่ยนสัญญาหลัก Forceยังไม่ข้ามเงื่อนไขน้ำของsubmergeหรือเพดานdeathRoll

## Adapter

```js
const controller = BIOHunter.createMirefangAdapter({
  id:'mire-1',world,
  onDamage:e=>hostDamagePipeline(e),
  onBossEvent:e=>hostBossEffects(e), // รวม release: ต้องใช้พิกัดสุดท้าย/ปลด input
  onPlayerControl:c=>hostApplyMirefangControl(c),
  resolveMovement,resolveProjectile
});
controller.update(dt,playerSnapshot,world);
controller.takeHit(confirmedHit);
controller.dispose();
```

ชื่อcallbackเป็นตัวอย่าง AdapterมีgetSnapshot/getWaterZones/getWaterStatus/getHurtboxes/getHitboxes/getTelegraphs/getPlayerControl, startMove,cancelMove,dispose ไม่มีregistry/เควส/เซฟในโค้ดนี้

eventsหลัก:hit,phase,partBreak,stagger,death,tideRise,tideFall,submerge,surface ทุกeventมีbossId,time เหตุการณ์น้ำมีตำแหน่งและzones/zoneId เหตุการณ์ประกอบambush,grab,release,move,lock,attack,secondWindup,state,opening,mudSpit,mudImpact,wallImpact,damaged,cancelสำหรับเอฟเฟกต์/QA

## การจับด้วยปาก / รุ่น1.1

deathRoll เริ่มกัดหนึ่งครั้ง14ดาเมจ ถ้ากัดโดนและ snapshot.invulnerable=false จะส่งgrab และให้ getPlayerControl คืนสำเนา:

```js
{
  targetId:'hunter', controlId:'boss-id:grab:sequence', kind:'grabbed',
  x:mouthX, y:mouthY, height:0, angle:Math.PI, roll:0, locked:true
}
// ไม่ได้จับอยู่ = null; height/angle/roll มีไว้ให้โฮสต์วาดท่าผู้เล่น
```

โฮสต์ใช้ตำแหน่งนี้หลังboss.update/ประมวลผลevents ทุกเฟรม ล็อกเดิน/หลบ/โจมตี/ยา ล้างปุ่มที่ค้าง ยกเลิกการโจมตี/การรักษาที่ค้าง และใช้มุม/ความสูง/rollกับrendererผู้เล่น อย่าชนลำตัวMirefangซ้ำจนดีดผู้เล่นออกจากปาก แกนตรวจขอบ/หินของsocketด้วยresolveMovement({from,to,radius:player.r})อีกครั้งเพื่อไม่พาผู้เล่นทะลุกำแพง หากsocketติดจะrelease ทันที

ตัวอย่างฟังก์ชันสำหรับโฮสต์สมมติ (field ฝั่งผู้เล่นต้องเทียบกับเกมจริง; ตัวอย่างทำงานจริงดู demo.js:applyControl/receive/updatePlayer):

```js
function hostApplyMirefangControl(control) {
  if(control?.targetId===player.id && player.hp>0) {
    if(!player.mireControlId) clearHeldActions();
    player.mireControlId=control.controlId;
    player.inputLocked=true;
    player.x=control.x; player.y=control.y;
    player.renderHeight=control.height;
    player.renderAngle=control.angle;
    player.renderRoll=control.roll;
    cancelPlayerQueuedActions();
  } else if(player.mireControlId) {
    player.mireControlId=null;
    player.inputLocked=false;
    player.renderHeight=0; player.renderRoll=0;
    clearHeldActions();
  }
}
function hostReleaseMirefangPlayer(e) {
  if(e.targetId!==player.id) return;
  // ต้องใช้แม้ control ยังไม่เคยถูกapply: จับและปล่อยอาจอยู่ใน updateเดียว
  player.x=e.x; player.y=e.y;
  player.mireControlId=null; player.inputLocked=false;
  player.renderHeight=0; player.renderRoll=0;
  player.invulnerabilityRemaining=Math.max(
    player.invulnerabilityRemaining||0, e.invulnerability||0);
  clearHeldActions();
}
```

`release` มี targetId,controlId,x,y,height:0,reason,invulnerability:.70 ปล่อยธรรมชาติ1.15sหลังจับ หรือก่อนหน้านั้นเมื่อcancel/stagger/partBreak/death/targetหาย/เปลี่ยนID/ท่าฝึกถูกแทน/socketติด ไม่ส่งแรงบิดหลังrelease ไม่มีสถานะจับค้างในแกน ใช้eventแม้getPlayerControlในเฟรมเดียวกันคืนnull

แรงบิดหนึ่งครั้ง34ดาเมจที่.65sหลังจับมี attackIdแยกและ `grapple:true,bypassInvulnerability:true,bypassReason:'confirmedGrab',controlId` โฮสต์ยังเป็นผู้ใช้สูตรเกราะ/ธาตุและหักHPเอง แต่ไม่ทิ้งhitนี้เพราะi-frameจากกัดแรก การข้ามi-frameจำกัดผู้ที่จับสำเร็จเท่านั้น กัดแรกไม่ข้าม/ไม่ปัด/ไม่การ์ด; ท่ากัดปกติและsubmergeBiteยังปัดและหลบได้แบบเดิม

getHitboxes แสดงเฉพาะปากช่วงจับ ไม่มีวงdamageทั้งตัวระหว่างหมุน ไม่ต้องตรวจ hitbox ซ้ำเพื่อหัก34กับคนอื่น กัดพลาดจะไม่จับ/ไม่สร้างแรงบิด

Adapter เรียก optional `onPlayerControl(controlOrNull)` หลังforward events ทุกupdate/cancelMove/dispose ให้ใช้ฟังก์ชันapplyด้านบน และให้ onBossEvent รับreleaseเสมอ ไม่เปิดทั้งcallbackกับวนreturn eventsเพื่อหักHPสองครั้ง

หากโฮสต์มีสถานะต้านจับพิเศษ/ฉากคั่น ให้ส่งinvulnerableตอนกัดหรือcancelMoveตามกติกานั้น หากผู้เล่นตายจากhitแรก ให้cancelMoveและdrain update(0)ก่อนออกฉาก (เดโมทำไว้) การเข้าไฟต์ใหม่create instanceใหม่

## ข้อมูลซุ่มน้ำตื้น

snapshot().ambush = {elapsed,duration,zoneId} หรือnull และ snapshot().ambushStrike ระบุว่าท่าdeathRollเริ่มจากน้ำ AIซุ่มเฉพาะเมื่อไม่manual น้ำactive อยู่ในแอ่งและยังมีเวลาพอ เหตุการณ์ambushมีx,y,zoneId,durationสำหรับเสียง/รอยน้ำ การซุ่มไม่ลบhurtbox/ไม่ทำdamage ไม่ใช่submerge: อย่าให้invulnerabilityเพราะภาพลำตัวจาง อ่าน docs/CROCODILE_BEHAVIOR_TH.md สำหรับตารางเวลา/แหล่งอ้างอิง


## หนองมืด / รุ่น1.2

เพิ่ม getAtmosphere(player),getVisibility() และ events darknessStart/darknessEnd; ชื่อ API เดิมและเจ้าของ damage/control คงเดิม โฮสต์อ่านข้อมูลแล้ววาด post-process พร้อมตะเกียง world position จากนั้นวาดเฉพาะตา emissive อีก pass อ่าน **docs/DARK_MARSH_TH.md** สำหรับ code ลำดับ render และขอบเขตการมองเห็น

Skin เพิ่ม drawDarkness(ctx,atmosphere,visibleWorldRect),drawEyes(ctx,boss) และ renderer.draw(...,{eyes:false}) เพื่อแยกตาไปวาดหลังความมืด เดโมเป็นตัวอย่างใช้งานจริง โฮสต์ต้องเพิ่ม render pass นี้ก่อนHUDจึงเห็นช่วงมืด; แกนไม่แตะ DOM/พื้นสนามหรือระบบแสงของเกมหลักเอง


## ลอยตามและเสียง / รุ่น1.3

เพิ่ม events stalk/stalkEnd และ snapshot().stalk ใน AI ช่วงหนองมืดเท่านั้น ใช้ท่าเดิมหลังหยุดซุ่มอย่างน้อย.65s ไม่มี API damage/control ใหม่ อ่าน docs/STALKING_AUDIO_TH.md

Optional module mirefang_audio.js (global BIOHunter.MirefangAudio) รวมใน browser bundle แล้ว เปิด AudioContext จาก user gesture เท่านั้น ส่ง atmosphere/paused/source/listener/events จากโฮสต์ จัดการ mute/volume/pause/dispose ตามตัวอย่างในเอกสาร ไม่มีการสร้างเสียงใน core หรือเปลี่ยนดาเมจจากเสียง


## คืนไล่ล่า / รุ่น1.4

ค่าเริ่มต้น config.nightHunt:true เพิ่มการเร่งเข้าประชิด/ตัดข้างในapproach และเส้นทางอ้อมของsubmergeBiteที่AIกลางคืนเลือก; config.nightHunt:falseใช้ลอยตามรุ่น1.3ได้ สัญญาท่า/ช่องพัก/ดาเมจเดิมคงเดิม อ่าน docs/NIGHT_HUNT_TH.md

snapshotเพิ่มhunt/huntStrike/huntDive; getAtmosphere(player).hunt={active,stage,pressure}สำหรับเสียง/ภาพ events nightHuntStart/nightHuntStage/nightHuntCommit/nightHuntEnd/huntStroke เป็นข้อมูลเท่านั้น ไม่หักHP โฮสต์ส่งatmosphereและeventsให้optionalเสียงเหมือนเดิมจึงได้heartbeat/เสียงน้ำตามระยะ ไม่มีDOM/AudioContextในแกน


## อ่านทางหนี / รุ่น1.5

config.adaptiveHunt:trueเป็นค่าเริ่มต้น อ่านpast player positionsเพื่อเลือกgoalระหว่างapproachเท่านั้น ไม่ทำนายhitboxหลังlock เพิ่มsnapshot.tracking,hunt.intercept,pendingFlankและevents huntIntercept/huntMiss/huntReposition/huntRepositionEnd; ทั้งหมดไม่ใช่hit อ่าน docs/ADAPTIVE_HUNT_TH.md

ขอบเขตชุดพัฒนาเป็นบอสแยกพร้อมhostทดลองสำหรับตรวจท่า/rig เมื่อน้ำถอยหรือความมืดหมดไม่มีการจบฉากอัตโนมัติด้วยเกณฑ์เวลา จบบอสด้วยdeath eventจริงตามสัญญาเดิม


## ท่าใหม่และ Ultimate / รุ่น1.6

เพิ่ม5 IDที่ผู้ใช้อนุมัติ: jawRake,undertowDrag,ruptureWake,bankBreacher,moonlessMaw รวม14ท่า NEW_MOVESเป็นรายชื่อสำหรับlab/reference ชื่อAPIหลักเดิมคงเดิม

undertowDragส่งhitพร้อมknockbackเข้าหาปากสูงสุด28หน่วย: โฮสต์เป็นผู้ใช้resolver/guard/status ไม่ย้ายplayerในแกน ruptureWakeส่งterrain:trueได้ไม่เกิน2ฮิต ห่างอย่างน้อย.35s; จุดปะทุเว้นหิน/ขอบ/จุดศูนย์กลางที่แห้ง bankBreacherส่งhit34เฉพาะตอนตก ไม่ให้โฮสต์คำนวณdamageจากภาพบินซ้ำ

moonlessMawส่งคลื่น10ด้วยterrain:true/parryable:false และเขี้ยว45ด้วยparryable:true/unblockable:false แยกattackId ทุกฮิตเคารพiframe ไม่มีการจับล็อก/true damageเพิ่ม ให้hostอ่านparryableจากแต่ละhit ไม่ใช้ค่าเดียวจากMOVES.moonlessMawตัดสินทุกจังหวะ

getTelegraphsมีroleและsafe:true/damaging:falseสำหรับช่องปลอดภัยของUltimate ใช้วาดสีแยก ไม่ใช้เป็นพื้นที่damage ท่านี้ใช้sectorรัศมี2เท่าสนามแทนครึ่งระนาบสองด้าน ให้clipภาพtelegraphกับboundsวงสนาม; Skin.drawTelegraphsทำไว้แล้ว ช่องปลอดภัยคือทางผ่านกลางสนามออกสองด้าน กว้างใช้งาน110×scaleสำหรับศูนย์กลางผู้เล่นรัศมีที่ส่งตอนเริ่มท่า

Ultimateดำช่วงA.50–2.20 getHurtboxes=[]และตาหาย รับconfirmed takeHitตามสัญญาเดิมเสมอ ช่วงA1.20–2.20แสดงแนวกัดล็อก1sก่อนพุ่ง ไม่มีhomingหลังล็อก ชาร์จถูกstagger/partBreakจะส่งstagger.duration=3; ใช้สิทธิ์แล้วแม้ถูกขัด

snapshotเพิ่มultimateUsesและattackPlan (สำเนาลึก): pointsของruptureWake,jumpของbankBreacher,safeAngle/gap/waveEnabled/strikeของUltimate เป็นข้อมูลdebug/ภาพ ไม่ใช้เป็นsave รูปdangerชั่วคราวถูกล้างทันทีเมื่อcancel/interrupt/death ไม่มีเปลี่ยนรอบน้ำ/ความมืดหรือจบฉากตามเวลา

Eventsภาพ/เสียงเพิ่ม ultimateCharge,ultimateWave,ultimateLock,waterBurst,breachLand; นอกนั้นใช้submerge/surface/lock/attack/hitเดิม องค์ประกอบที่ไม่ใช่hitห้ามหักHP ข้อมูลเวลา/ภาพ/ผลึกและผลรันจริงอยู่HANDOFFและdocs/PROPOSED_MOVES_ULTIMATE_TH.md


## การซ่อนตัวและท่าสวน v1.7

เรียก `getHurtboxes()` ก่อนยืนยันฮิตทุกครั้ง: คืน `[]` ทั้งตอนดำน้ำและตอนซ่อนเห็นแค่ตา (รวมซุ่มกลางวัน) เมื่อโผล่โจมตี/พัก/เสียหลักจะรับฮิตตามปกติ `takeHit` ยังรับเฉพาะฮิตที่โฮสต์ยืนยันแล้ว จึงไม่ปฏิเสธฮิตย้อนหลังตามภาพซ่อนตัว ห้ามใช้วงชนเดินหรือ snapshot HP แทน hurtbox สำหรับการโจมตี

เพื่อให้สวนการฟันที่พลาดขณะซ่อน เรียก API เสริม `boss.notifyAttack({id, kind:'melee', source:{id,x,y}, reach:100, angle})` เมื่อการฟันเกิดจริง (ตัวอย่างใน demo.js) ไม่ส่งจากปุ่มที่ค้างหรือเจตนาโจมตีในอนาคต ส่งก่อน query hurtbox ได้ เมธอดนี้ไม่หัก HP ไม่เคลื่อนผู้เล่น แค่เข้าคิวท่าสวนเมื่อใกล้/หันเข้าหาบอส/อยู่สถานะ approach; คืน `{accepted,move?}` จากนั้น update จะเริ่ม windup เต็มระยะ และ event `counter {move,x,y,targetId}`. Adapter มี `notifyAttack` forwarding เหมือนกัน

ด้านหน้าเลือก snapLunge/doubleSnap, ด้านข้าง jawRake, ด้านหลัง tailSweep/rearCounter ใช้ท่าเดิมและคูลดาวน์เดิม ระยะพัก/เปิดช่องไม่ถูกตัด; เว้นการตอบโต้ขั้นต่ำ 3s และจำ ID ไม่เกิน128รายการ ไม่สวนระหว่างดำน้ำที่ commit แล้ว เมื่อสวนจะเผยร่างตั้งแต่เริ่มเตือนเพื่อให้โต้กลับได้

Skin เพิ่มอาร์กิวเมนต์ที่3 optional `jawImage` (อาร์กิวเมนต์ที่2ยังเป็น canvasFactory เดิม) ภาพใหม่เป็นพื้นปากล่างมุมบนชิ้นเดียว วางชั้นล่างแล้วใช้หัวต้นฉบับเป็นผิวบน mesh ขากรรไกรแข็ง ยก0–44องศาที่บานพับหลัง มีความหนา ฟันแยก และ perspective ความกว้างจริงคงเดิม ส่วนขนาดฉายภาพเปลี่ยนตามperspective ไม่มีการสลับ/ผสมภาพทั้งหัว ขากรรไกรไม่หมุนออกด้านข้าง ต้องส่ง PNG ใหม่พร้อมภาพหลักเมื่อเลือกใช้ ดู assets/LOWER_JAW_ART_PROMPT.md และ mirefang.rig.json


รุ่น1.7.1ยกเลิกการใช้ atlas 3เฟรมรุ่น1.7 สำหรับโฮสต์ที่ยังส่ง atlas แนวนอนเดิม renderer จะใช้ fallback โดยไม่ตีความ atlas เป็นปากล่าง ให้เปลี่ยนไฟล์อาร์กิวเมนต์ที่3เป็น mirefang_lower_jaw-v3.png; `renderer.jawMode` คือ volume-texture หรือ volume-fallback ส่วน `jawAtlas` คืนfalse

`MirefangSkin.solveJawProjection(jaw)` เป็นข้อมูลฉายภาพสำหรับ QA/ปรับ skin: opening, pitch, hinge, lowerTip, upperTip, upperScaleY, lowerScaleY, widthScale ทั้งหมดเป็นพิกัด local ของหัว (แกนYลบคือด้านหน้าปากเมื่อภาพหันขึ้น) lowerTip อยู่เดิม; upperTip ถอยใกล้โคนหัวเมื่อยก ไม่มีผลกับ timing/AI/hitbox


รุ่น1.7.2: `projectUpperJaw(projection,forward,lateral,depth=0)` ส่งพิกัดฉายภาพของจุดบนขากรรไกรที่มีความหนา ไม่ใช่การ scaleY ภาพทั้งหัว `solveJawProjection` เพิ่ม rise/boneLength และพิกัด upperTip.z; upperScaleY เป็นอัตราความยาวฉายภาพเพื่อการอ่านข้อมูล ไม่ได้ใช้ย่อ bitmap อีกแล้ว `renderer.upperSurface` ระบุ contourSource/triangles/thickness; contour มาจาก alpha โดยอ่านเพียงครั้งเดียวตอนสร้าง renderer (มี mask fallback สำหรับภาพข้าม origin ที่อ่านไม่ได้)

ท่าเตรียมกัด snapLunge/doubleSnap/rearCounter/submergeBite เปลี่ยนคอจากดึงกลับ10เป็นเชิดไปหน้า2หน่วย ให้ท่าอ้าไม่ดึงหัวหดเข้าลำตัว ส่วน timing/ดาเมจ/เปิดช่องไม่เปลี่ยน
