# Mirefang v1.7.2 — จระเข้เขี้ยวหนองเน่า

รุ่น1.7แก้การรับฮิตตอนซ่อนในน้ำ เพิ่มสวนจากการฟันจริงด้วยกัด/งับกวาด/ฟาดหาง เลือกท่าให้เข้ากับระยะประชิด หันก่อนว่ายและตรวจทางดำอ้อมหิน รุ่น1.7.2เปลี่ยนหัวบนเป็น mesh มีปริมาตร/ฟัน/ขอบปาก/เงา และแก้คอหดระหว่างเตรียมกัด ดู docs/JAW_VOLUME_TH.md อ่าน docs/PREDATOR_REFINEMENT_TH.md; ยังใช้14ท่าเดิมและพัฒนาเป็นแพ็กบอสแยก

แพ็กมอนสเตอร์ธาตุน้ำ ★3 แบบเดี่ยวสำหรับ Bio-Hunter: Warden Protocol มี 3 เฟส วงจรน้ำ16วินาที ท่า14ท่าที่อนุมัติ และผลึกหลัง/โคนหางตีแตกได้ สร้างตามขอบเขต docs/APPROVED_DESIGN_TH.md

รุ่น 1.1 เพิ่มการซุ่มนิ่งในน้ำตื้น และ Death Roll แบบงับติดปาก–ลาก–หมุน–ปล่อย ดูรายละเอียด/แหล่งพฤติกรรมใน **docs/CROCODILE_BEHAVIOR_TH.md**

รุ่น1.2เพิ่ม **หนองมืด + ตะเกียงติดตัว + ดวงตาที่ผิวน้ำ** ในเฟสII–III ช่วงน้ำขึ้น ดู **docs/DARK_MARSH_TH.md**; เมนูมีปุ่มลองฉากมืดสองแบบ

รุ่น1.3เพิ่ม **ดวงตาลอยตาม → หยุดซุ่ม → โจมตี** และเสียงน้ำ/เสียงเตือนซ้าย–ขวาแบบoffline ปรับหรือปิดเสียงในเมนู ดู **docs/STALKING_AUDIO_TH.md**

รุ่น1.4เพิ่ม **คืนไล่ล่า** เป็นค่าเริ่มต้น: เร่งเข้าประชิด/ตัดข้าง/ดำอ้อม/เสียงหัวใจตามระยะ อ่าน **docs/NIGHT_HUNT_TH.md** เมนูมี **คืนไล่ล่า · วิ่งให้พ้นเขี้ยว**

รุ่น1.5.1คงพฤติกรรม **อ่านทางวิ่ง/เปลี่ยนฝั่งหลังกัดพลาด** ของบอส ดู **docs/ADAPTIVE_HUNT_TH.md**

ขอบเขตชุดนี้: บอสแยกและฉากตรวจพฤติกรรม/rigสำหรับนักพัฒนา เพื่อเชื่อมเกมภายหลัง

รุ่น1.6เพิ่ม **งับกวาด/กระแสดึง/หางระเบิดน้ำ/กระโจนถล่มตลิ่ง** และ **ULT:เขี้ยวกลืนจันทร์** ตามแบบอนุมัติ อ่าน **docs/PROPOSED_MOVES_ULTIMATE_TH.md**; เมนูตรวจบอสมีครบ14ท่า

## เปิดเล่น

ดับเบิลคลิก **Mirefang_Demo.html** เล่นแบบofflineได้ทันที เมนูมุมขวาบนมีเลือกเฟส ตรวจทั้ง14ท่า ทดลองผลึกแตก และเปิดจุดชน/rig

**Mirefang_Rig_Studio.html** เปิดห้องฝึกพร้อมเปิดrig เหมาะตรวจการหมุนกราม/หางสามท่อนและเปรียบเทียบส่วนผลึกก่อน/หลังแตก

WASD/ลูกศรเดิน · J ฟัน · K ฟันหนัก · Space หลบ · L ค้างป้องกัน · R ใช้ยา · P/Escape เมนู โทรศัพท์ใช้จอยซ้ายและปุ่มโปร่งแสงขวา

## ส่งให้ผู้เชื่อมเกม

ส่งทั้งโฟลเดอร์นี้ แล้วอ่าน **HANDOFF_MIREFANG_TH.md** และ **INTEGRATION_TH.md** ก่อน

ไฟล์hostคือ mirefang.js, mirefang_skin.js, host_adapter.js และ assets/mirefang_topdown.png + assets/mirefang_lower_jaw-v3.png หรือใช้ mirefang.bundle.js ซึ่งรวมcore/skin/adapterและoptional audioแต่ไม่ฝังภาพ ให้hostวาดพื้นสนาม/น้ำเองจากgetWaterZones()

ไม่มีการแก้เกมหลัก ลงทะเบียนเควส เซฟ ไอเทม หรือสร้างPWA/APK/ZIP ชุดนี้เป็นdevelopment source

## Build และตรวจ

ต้องมีNode.js; buildไม่ใช้packageอื่นและไม่เรียกเครือข่าย

```powershell
node build.cjs
node tests/core.cjs
node tests/new-moves.cjs
node tests/crocodile.cjs
node tests/darkness.cjs
node tests/stalking.cjs
node tests/night-hunt.cjs
node tests/hunt-tactics.cjs
node tests/contracts.cjs
node tests/interrupt-grid.cjs
node tests/dodge-bot.cjs
node tests/browser.cjs
node tests/night-browser.cjs
node tests/stalking-browser.cjs
node tests/night-hunt-browser.cjs
node tests/new-moves-browser.cjs
node tests/poses.cjs
node tests/summarize.cjs
```

Browser/pose testsใช้Playwright+Chromium/Edge ค่าเริ่มต้นในเครื่องนี้ใช้Playwrightที่มากับCodex และEdge หากเครื่องอื่นติดตั้งplaywrightและChromiumของPlaywrightได้ สคริปต์พยายามโหลดplaywrightของโปรเจกต์ก่อนแล้วจึงfallbackไปที่runtimeของCodex ตั้ง MIREFANG_BROWSER เป็นpathเบราว์เซอร์ได้

HTML/bundle/JSONเป็นไฟล์ที่buildจากsource อย่าแก้HTMLที่buildแล้วแทนsource

## ผลรันล่าสุด

| ชุด | ผล |
|---|---|
| 9ท่าเดิม / timing / deterministic / น้ำ / ส่วนแตก | 245/245 PASS |
| 4ท่าใหม่ + Ultimate / timing / dt / parts / budget | 80/80 PASS |
| ภาพท่าใหม่/Ultimate55/lock/ขัด/หางแตกในbrowser | PASS3ขนาด |
| ซุ่ม / กัดจับ / ลาก / หมุน / ปล่อย | 43/43 PASS |
| หนองมืด / แสง / ตาหาย / รอบน้ำ / cleanup | 31/31 PASS |
| ภาพกลางคืนจริง: eyes-only / pixel แสง / ดำน้ำ / เตือนใกล้ตัว | PASS ทั้ง3ขนาด |
| ลอยตาม / ลำดับซุ่ม / น้ำ / ขัด / dt / seed | 20/20 PASS |
| เสียงสังเคราะห์จริง / pan / mute / volume / pause / cleanup | PASS3ขนาด + PCMจากWeb Audio |
| คืนไล่ล่า / route / lock / ขัด / scale / dt / seed | 27/27 PASS |
| คืนไล่ล่าในbrowser / heartbeatจริง | PASS3ขนาด |
| อ่านทาง/แก้ทาง/คิวหลังพลาด/cleanup | 22/22 PASS |
| Host และ geometry contracts | 13/13 PASS |
| Interrupt/cancelที่จุดสำคัญก่อน/หลังล็อกและactive | 3,114/3,114 PASS |
| บอทตอบสนองหลังเตือน.15s | 12,400/12,400 หลบสำเร็จ; ต่ำสุดรายกลุ่ม100% |
| Edge offlineจริง | PASS desktop1440×900 / มือถือจำลอง740×360,480×320 |
| Rig Studio / ภาพ | PASS; PNG1024×1536,RGBA,1,787,938bytes,alphaมุม0 |

รายงานจริงอยู่ในqa/*-report.json ภาพรวม17จังหวะอยู่qa/pose-sheet.png ผลบอทใช้ผู้เล่นจำลองตามค่าที่ระบุในHANDOFF ไม่ใช่ผลทดสอบความสนุกกับผู้เล่นหรือการถือมือถือจริง

## โครงไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| mirefang.js | DOM-free UMD: AI,เวลา,น้ำ,ชน,partBreak,pose/rig |
| mirefang_skin.js | แบ่งภาพ/cache/maskและวาดชิ้นส่วน; runtimeไม่ต้องสร้างcanvas |
| mirefang_audio.js | optional Web Audio synthesis,เสียงหนอง/pan/เตือน,ใช้ในโฮสต์ |
| host_adapter.js | ตัวอย่างส่งhitให้onDamageทางเดียวและeventอื่นให้onBossEvent |
| mirefang.rig.json / mirefang.config.json | ข้อมูลอ้างอิงที่export; ไม่ใช่ตัวloaderปรับเกมอัตโนมัติ |
| assets/mirefang_lower_jaw-v3.png / LOWER_JAW_ART_PROMPT.md | ปากล่างมุมบนและprompt; หัวบนใช้ภาพเดิมยกที่บานพับ |
| assets/ART_PROMPT.md | promptจริงและที่มาของภาพจากbuilt-in image_gen |
| demo.js / demo.template.html / style.css | โฮสต์ทดลอง:ผู้เล่น,การปัด/หลบ,UI,กล้อง,ภาพgeometryน้ำ |
| tests / qa | สคริปต์และหลักฐานรันจริง |

ขนาดสนามโลกศูนย์(480,312),r300 การวาดเดโมเลื่อน/สเกลให้วงกลมส่วนล่างที่เกินcanvas600เล็กน้อยแสดงครบ

หลักฐานล่าสุด: qa/summary.json; ทดสอบการซ่อน/สวนใหม่ node tests/predator.cjs และ node tests/predator-browser.cjs; ภาพงับจริง qa/bite-sequence-v1.7.2.png

ภาพเคลื่อนไหวอ้า–งับรุ่น1.7.2: qa/jaw-motion-v1.7.2.gif (ช้า, จากruntimeจริง) สร้างซ้ำด้วย node tests/jaw-motion.cjs; รายละเอียด docs/JAW_VOLUME_TH.md
