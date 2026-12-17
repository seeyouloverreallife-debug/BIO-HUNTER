// Offline play. Each deployment owns only the caches under its registration scope.
importScripts('art/offline-packs.js');
importScripts('art/weapon-form-icons.js');
const VERSION = 'bh-18.10.696-cove-sail';
const CACHE_PREFIX = 'bio-hunter:' + self.registration.scope + ':';
const CACHE_NAME = CACHE_PREFIX + VERSION;
const INSTALL_CONCURRENCY = 3; /* v627: เดิม 8 แย่งเน็ตกับภาพบนจอ · ลงทะเบียนหลังหน้าโหลดปิด + เครื่องว่าง */
const REUSABLE_MEDIA = /\.(?:webp|png|jpg|jpeg|ogg|mp3|wav|mp4)$/i;
async function precacheResilient(cache, urls) {
  if (!cache || typeof cache.match !== 'function' || typeof cache.put !== 'function' || typeof caches.keys !== 'function') {
    return cache.addAll(urls);
  }
  const prevKeys = (await caches.keys()).filter(k => k.startsWith(CACHE_PREFIX + 'bh-') && k !== CACHE_NAME);
  const prevCaches = await Promise.all(prevKeys.map(k => caches.open(k)));
  let next = 0, failure = null;
  async function fetchWithRetry(url) {
    let lastErr;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (res.ok && res.status !== 206) return res;
        lastErr = new Error('HTTP ' + res.status + ' for ' + url);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  }
  async function worker() {
    while (!failure && next < urls.length) {
      const raw = urls[next++];
      const abs = new URL(raw, self.registration.scope).href;
      try {
        if (await cache.match(abs)) continue;
        let reused = null;
        if (REUSABLE_MEDIA.test(raw) && !raw.startsWith('icons/') && prevCaches.length) {
          for (const prev of prevCaches) {
            const hit = await prev.match(abs);
            if (hit && hit.ok && hit.status === 200) { reused = hit; break; }
          }
        }
        const response = reused ? reused.clone() : await fetchWithRetry(abs);
        await cache.put(abs, response);
      } catch (err) {
        failure = err;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(INSTALL_CONCURRENCY, urls.length) }, worker));
  if (failure) throw failure;
}
const PACKAGE_KEYS = Object.keys(OFFLINE_PACKS);
/* v627: ชุด extras ("ดาวน์โหลดทั้งเกม") เป็นส่วนเสริม ไฟล์ในนั้นยังต้องเข้าแคชหลักตามรายการเดิม ห้ามตัดออก */
const OPTIONAL_ASSETS = new Set(PACKAGE_KEYS.filter(id => id !== 'extras').flatMap(id => OFFLINE_PACKS[id].files));
const PACK_READY = new URL('__bh_region_ready__', self.registration.scope).href;
const ACTIVE_DOWNLOADS = new Set();
function packCacheName(id) { return CACHE_PREFIX + 'region:' + id + ':' + OFFLINE_PACKS[id].revision; }
const ELEMENT_GUIDE_IMAGES = ['dark', 'disease', 'earth', 'fire', 'light', 'lightning', 'normal', 'plant', 'venom', 'water']
  .map(element => 'art/visual/el_' + element + '.webp')
  .concat('art/visual/el_ice.png', 'art/visual/el_wind.png', 'art/visual/m_prshard.webp');
const ROTHORN_SHADE_AUDIO = ['arrival', 'gather', 'veil', 'whisper', 'warning', 'rush', 'antler', 'stomp', 'phase', 'down']
  .map(cue => 'audio/boss_sfx/rothornshade/' + cue + '.wav');
const HUNT_RECORDING_ASSETS = ['brush', 'stone', 'ice', 'ashfang_intro', 'umbralmaw_phase']
  .map(cue => 'audio/hunt/' + cue + '.wav');
const ROTHORN_SHADE_WEAPONS = ['lance', 'blades', 'staff', 'maul']
  .map(weapon => 'art/visual/wup_' + weapon + '_rs1.webp');
const INVENTORY_ART = ['lance_th1', 'platemaul_th1', 'lance_ft1', 'platemaul_ft1', 'staff_ft1']
  .map(id => 'art/visual/wup_' + id + '.webp')
  .concat(['tundrahorn', 'floetusk'].flatMap(set => ['head', 'chest', 'arms', 'legs']
    .map(slot => 'art/visual/arm_' + set + '_' + slot + '.webp')))
  .concat(['shadehorn', 'shadehide', 'shadeheart', 'essence'].map(id => 'art/visual/m_' + id + '.webp'))
  .concat('art/visual/up_antidote.webp');
const LESSON_IMAGES = [
  'art/guide/lesson_voltlynx.webp',
  'art/guide/lesson_prismarch.jpg',
  'art/guide/lesson_prismarch_wilds.jpg',
  'art/guide/guide_field.jpg', 'art/guide/lesson_field_touch.jpg', 'art/guide/guide_fight.jpg',
  'art/guide/lesson_evidence.jpg', 'art/guide/lesson_chain.jpg', 'art/guide/lesson_mire.jpg',
  'art/guide/lesson_lab.jpg', 'art/guide/lesson_garden.jpg', 'art/guide/lesson_pen.jpg', 'art/guide/lesson_companion.jpg', 'art/guide/lesson_scout.jpg',
];
const ACHIEVEMENT_IMAGES = ['forge', 'rehab', 'mealStreak', 'brew', 'armor', 'meals', 'wins', 'eva', 'pim']
  .map(id => 'art/achievement/' + id + '.jpg');
const SEAL_JOURNAL_IMAGES = [
  'story_c01', 'story_c02', 'story_c03', 'story_c05', 'story_c07', 'story_c08', 'story_c09', 'story_c10', 'story_c11',
  'scene_diseaselord_chained', 'scene_diseaselord_freed', 'story_prologue_5', 'story_c17', 'story_c15',
  'ending_woodspirit_cycle', 'ending_woodspirit_seal', 'story_evidence_samples', 'story_evidence_seal_mark',
  'story_eva_listens_rain', 'story_village_lantern_night', 'story_pen_cycle_returns', 'story_storm_shelter_before',
  'story_evidence_venrana_book', 'story_legend_wolf_tracks', 'story_legend_boar_tusk', 'story_legend_stag_song', 'story_prism_reflector',
  'story_investigation_table', 'story_eva_scarf_pool', 'story_eva_water_reveal', 'story_prism_hall_approach',
  'story_eva_retreat', 'result_umbralmaw_before_choice', 'story_dawn_to_seal', 'story_watch_pen_return',
  'story_watch_gate_return', 'story_seal_next_watch', 'story_storm_return', 'story_mirefang_drag', 'story_mirefang_samples'
].map(name => 'art/scene/' + name + '.webp');
const CORE = ['./', 'index.html', 'audio/bgm_title_village.mp3', 'audio/bgm_forest_start.ogg', 'audio/adaptive/audio_manifest.json', 'audio/weapon/spear__swing__01.ogg', 'audio/weapon/spear__swing__02.ogg', 'audio/weapon/spear__swing__03.ogg', 'audio/weapon/spear__hit_flesh__01.ogg', 'audio/weapon/spear__hit_flesh__02.ogg', 'audio/weapon/spear__hit_flesh__03.ogg', 'audio/weapon/spear__hit_armor__01.ogg', 'audio/weapon/spear__hit_armor__02.ogg', 'audio/weapon/spear__hit_armor__03.ogg', 'audio/weapon/spear__charge_release__01.ogg', 'audio/weapon/spear__charge_release__02.ogg', 'audio/weapon/spear__charge_release__03.ogg', 'audio/weapon/pruning_blades__swing__01.ogg', 'audio/weapon/pruning_blades__swing__02.ogg', 'audio/weapon/pruning_blades__swing__03.ogg', 'audio/weapon/pruning_blades__hit_flesh__01.ogg', 'audio/weapon/pruning_blades__hit_flesh__02.ogg', 'audio/weapon/pruning_blades__hit_flesh__03.ogg', 'audio/weapon/pruning_blades__hit_armor__01.ogg', 'audio/weapon/pruning_blades__hit_armor__02.ogg', 'audio/weapon/pruning_blades__hit_armor__03.ogg', 'audio/weapon/pruning_blades__combo_finisher__01.ogg', 'audio/weapon/pruning_blades__combo_finisher__02.ogg', 'audio/weapon/pruning_blades__combo_finisher__03.ogg', 'audio/weapon/warren_fangs__swing__01.ogg', 'audio/weapon/warren_fangs__swing__02.ogg', 'audio/weapon/warren_fangs__swing__03.ogg', 'audio/weapon/warren_fangs__hit_flesh__01.ogg', 'audio/weapon/warren_fangs__hit_flesh__02.ogg', 'audio/weapon/warren_fangs__hit_flesh__03.ogg', 'audio/weapon/warren_fangs__hit_armor__01.ogg', 'audio/weapon/warren_fangs__hit_armor__02.ogg', 'audio/weapon/warren_fangs__hit_armor__03.ogg', 'audio/weapon/warren_fangs__bleed_cut__01.ogg', 'audio/weapon/warren_fangs__bleed_cut__02.ogg', 'audio/weapon/warren_fangs__bleed_cut__03.ogg', 'audio/weapon/heavy_blade__swing__01.ogg', 'audio/weapon/heavy_blade__swing__02.ogg', 'audio/weapon/heavy_blade__swing__03.ogg', 'audio/weapon/heavy_blade__hit_flesh__01.ogg', 'audio/weapon/heavy_blade__hit_flesh__02.ogg', 'audio/weapon/heavy_blade__hit_flesh__03.ogg', 'audio/weapon/heavy_blade__hit_armor__01.ogg', 'audio/weapon/heavy_blade__hit_armor__02.ogg', 'audio/weapon/heavy_blade__hit_armor__03.ogg', 'audio/weapon/heavy_blade__ground_slam__01.ogg', 'audio/weapon/heavy_blade__ground_slam__02.ogg', 'audio/weapon/heavy_blade__ground_slam__03.ogg', 'audio/weapon/heavy_blade__drag__01.ogg', 'audio/weapon/heavy_blade__drag__02.ogg', 'audio/weapon/heavy_blade__drag__03.ogg', 'audio/weapon/spear_guard__block__01.ogg', 'audio/weapon/spear_guard__block__02.ogg', 'audio/weapon/spear_guard__block__03.ogg', 'audio/weapon/spear_guard__perfect_block__01.ogg', 'audio/weapon/spear_guard__perfect_block__02.ogg', 'audio/weapon/spear_guard__perfect_block__03.ogg', 'audio/weapon/spear_guard__counter__01.ogg', 'audio/weapon/spear_guard__counter__02.ogg', 'audio/weapon/spear_guard__counter__03.ogg', 'audio/weapon/spear_guard__guard_lower__01.ogg', 'audio/weapon/spear_guard__guard_lower__02.ogg', 'audio/weapon/spear_guard__guard_lower__03.ogg', 'audio/gun/hunter_gun__hit_flesh__01.ogg', 'audio/gun/hunter_gun__hit_flesh__02.ogg', 'audio/gun/hunter_gun__hit_flesh__03.ogg', 'audio/gun/hunter_gun__hit_armor__01.ogg', 'audio/gun/hunter_gun__hit_armor__02.ogg', 'audio/gun/hunter_gun__hit_armor__03.ogg', 'audio/gun/hunter_gun__shot__01.ogg', 'audio/gun/hunter_gun__shot__02.ogg', 'audio/gun/hunter_gun__shot__03.ogg', 'audio/gun/hunter_gun__shot_piercing__01.ogg', 'audio/gun/hunter_gun__shot_piercing__02.ogg', 'audio/gun/hunter_gun__shot_piercing__03.ogg', 'audio/gun/hunter_gun__shot_scatter__01.ogg', 'audio/gun/hunter_gun__shot_scatter__02.ogg', 'audio/gun/hunter_gun__shot_scatter__03.ogg', 'audio/gun/hunter_gun__shot_rapid__01.ogg', 'audio/gun/hunter_gun__shot_rapid__02.ogg', 'audio/gun/hunter_gun__shot_rapid__03.ogg', 'audio/gun/hunter_gun__shot_ember__01.ogg', 'audio/gun/hunter_gun__shot_ember__02.ogg', 'audio/gun/hunter_gun__shot_ember__03.ogg', 'audio/gun/hunter_gun__reload__01.ogg', 'audio/gun/hunter_gun__reload__02.ogg', 'audio/gun/hunter_gun__reload__03.ogg', 'audio/gun/hunter_gun__chamber__01.ogg', 'audio/gun/hunter_gun__chamber__02.ogg', 'audio/gun/hunter_gun__chamber__03.ogg', 'audio/gun/hunter_gun__ammo_switch__01.ogg', 'audio/gun/hunter_gun__ammo_switch__02.ogg', 'audio/gun/hunter_gun__ammo_switch__03.ogg', 'audio/gun/hunter_gun__dry_fire__01.ogg', 'audio/gun/hunter_gun__dry_fire__02.ogg', 'audio/gun/hunter_gun__dry_fire__03.ogg', 'art/companion/idle_breathe_east.webp', 'art/companion/idle_breathe_north.webp', 'art/companion/idle_breathe_south.webp', 'art/companion/idle_breathe_west.webp', 'art/companion/idle_hair_flick_east.webp', 'art/companion/idle_hair_flick_north.webp', 'art/companion/idle_hair_flick_south.webp', 'art/companion/idle_hair_flick_west.webp', 'art/companion/idle_snack_east.webp', 'art/companion/idle_snack_north.webp', 'art/companion/idle_snack_south.webp', 'art/companion/idle_snack_west.webp', 'art/companion/walk_armed_east.webp', 'art/companion/walk_armed_north.webp', 'art/companion/walk_armed_south.webp', 'art/companion/eva_body_stand.webp', 'art/companion/eva_body_hip.webp', 'art/companion/eva_expr_0.webp', 'art/companion/eva_expr_1.webp', 'art/companion/eva_expr_2.webp', 'art/companion/eva_expr_3.webp', 'art/companion/eva_expr_4.webp', 'art/companion/eva_expr_5.webp', 'art/companion/eva_face.webp', 'art/companion/downed_east.webp', 'art/companion/downed_north.webp', 'art/companion/downed_south.webp', 'art/companion/downed_west.webp', 'art/companion/hurt_east.webp', 'art/companion/hurt_north.webp', 'art/companion/hurt_south.webp', 'art/companion/hurt_west.webp', 'art/companion/attack_east.webp', 'art/companion/attack_north.webp', 'art/companion/attack_south.webp', 'art/companion/attack_west.webp', 'art/companion/barrier_cast_east.webp', 'art/companion/barrier_cast_north.webp', 'art/companion/barrier_cast_south.webp', 'art/companion/barrier_cast_west.webp', 'art/companion/buff_attack_throw_east.webp', 'art/companion/buff_attack_throw_north.webp', 'art/companion/buff_attack_throw_south.webp', 'art/companion/buff_attack_throw_west.webp', 'art/companion/buff_defense_throw_east.webp', 'art/companion/buff_defense_throw_north.webp', 'art/companion/buff_defense_throw_south.webp', 'art/companion/buff_defense_throw_west.webp', 'art/companion/buff_speed_throw_east.webp', 'art/companion/buff_speed_throw_north.webp', 'art/companion/buff_speed_throw_south.webp', 'art/companion/buff_speed_throw_west.webp', 'art/companion/dash_attack_east.webp', 'art/companion/dash_attack_north.webp', 'art/companion/dash_attack_south.webp', 'art/companion/dash_attack_west.webp', 'art/companion/heal_cast_east.webp', 'art/companion/heal_cast_north.webp', 'art/companion/heal_cast_south.webp', 'art/companion/heal_cast_west.webp', 'art/companion/heal_throw_east.webp', 'art/companion/heal_throw_north.webp', 'art/companion/heal_throw_south.webp', 'art/companion/heal_throw_west.webp', 'art/companion/taunt_east.webp', 'art/companion/taunt_north.webp', 'art/companion/taunt_south.webp', 'art/companion/taunt_west.webp', 'art/companion/guard_east.webp', 'art/companion/guard_north.webp', 'art/companion/guard_south.webp', 'art/companion/guard_west.webp', 'art/companion/ready_east.webp', 'art/companion/ready_north.webp', 'art/companion/ready_south.webp', 'art/companion/ready_west.webp', 'art/companion/walk_armed_west.webp', 'audio/boss/forest_stag_enraged.ogg', 'audio/boss/forest_stag_normal.ogg', 'audio/boss/forest_stag_stinger.ogg', 'audio/boss/insect_queen_enraged.ogg', 'audio/boss/insect_queen_normal.ogg', 'audio/boss/insect_queen_stinger.ogg', 'audio/boss/moon_wolf_enraged.ogg', 'audio/boss/moon_wolf_normal.ogg', 'audio/boss/moon_wolf_stinger.ogg', 'audio/boss/mossplate_enraged.ogg', 'audio/boss/mossplate_normal.ogg', 'audio/boss/mossplate_stinger.ogg', 'audio/boss/warren_rabbit_enraged.ogg', 'audio/boss/warren_rabbit_normal.ogg', 'audio/boss/warren_rabbit_stinger.ogg', 'audio/boss/wild_boar_enraged.ogg', 'audio/boss/wild_boar_normal.ogg', 'audio/boss/wild_boar_stinger.ogg', 'audio/boss/apex_enraged.ogg', 'audio/boss/apex_normal.ogg', 'audio/boss/apex_stinger.ogg', 'audio/boss/naka_enraged.ogg', 'audio/boss/naka_normal.ogg', 'audio/boss/naka_stinger.ogg', 'audio/boss/victory_full.ogg', 'audio/boss/victory_short.ogg', 'audio/adaptive/BH_dense_forest_bed.ogg', 'audio/adaptive/BH_dense_forest_fauna.ogg', 'audio/adaptive/BH_dense_forest_tension.ogg', 'audio/adaptive/BH_dense_forest_alert.ogg', 'audio/adaptive/BH_dense_forest_MUSIC_LOOP.ogg', 'art/art.js', 'art/mossplate.js', 'art/ui.js', 'art/visual.lazy.js', 'art/naka-runtime.js', 'art/naka-attack-v34.js', 'art/naka-ground-v35.js', 'art/naka-wrap-v37.js', 'art/naka-pursuit-v38.js', 'art/naka-motion-v39.js', 'art/naka-reapproach-v40.js', 'art/naka-continuous-v41.js', 'art/naka-arsenal-v42.js', 'art/naka-riposte-v43.js', 'art/naka-hunt-v44.js', 'art/naka-guard-v47.js', 'art/naka-tactics-v48.js', 'art/naka-pressure-v49.js', 'art/naka-followthrough-v50.js', 'art/naka-art.js', 'art/ratpack.js', 'art/scene/scene_trio.webp', 'art/scene/scene_pen.webp', 'art/scene/scene_camp.webp', 'art/scene/scene_forge.webp', 'art/scene/scene_armor.webp', 'art/scene/scene_armor2.webp', 'art/scene/scene_village.webp', 'art/scene/scene_lab.webp', 'art/scene/scene_shop.webp', 'art/scene/scene_spirit_lift.webp', 'art/scene/story_cure1.webp', 'art/scene/logo.webp', 'art/cragclaw/CragclawConfig.js', 'art/cragclaw/CragclawCore.js', 'art/cragclaw/CragclawArt.js', 'art/cragclaw/CragclawCombat.js', 'art/cragclaw/ApexCragclawConfig.js', 'art/cragclaw/ApexCragclawCore.js', 'art/cragclaw/ApexCragclawArt.js', 'art/cragclaw/ApexCragclawCombat.js', 'art/cragclaw/CragclawDuoPack.js', 'art/loomveil/LoomveilCore.js', 'art/loomveil/LoomveilArt.js', 'art/loomveil/LoomveilArena.js', 'art/loomveil/LoomveilSFX.js', 'art/loomveil/loomveil-body.webp', 'art/loomveil/loomveil-leg.webp', 'art/loomveil/loomveil_nest_2048.webp', 'art/loomveil/web_strand_silver.webp', 'art/loomveil/web_strand_gold.webp', 'art/loomveil/web_anchor.webp', 'art/loomveil/spiderling_sheet.webp', 'art/kilnback/KilnbackCore.js', 'art/kilnback/KilnbackArt.js', 'art/kilnback/KilnbackArena.js', 'art/kilnback/KilnbackSFX.js', 'art/kilnback/KilnbackEncounter.js', 'art/moth-rig/moth-rig.js', 'art/ruinbound/pack-mind.js', 'art/ruinbound/ruinbound-core.js', 'art/ruinbound/code-rig.js', 'art/ruinbound/foot-plant.js', 'art/ruinbound/ruinbound-creature-art.js', 'art/ruinbound/threat-view.js', 'art/ruinbound/rb_khor_full.webp', 'art/ruinbound/rb_sira_full.webp', 'art/ruinbound/rb_vey_full.webp', 'art/ruinbound/arena_ruin_yard.webp', 'art/ruinbound/sprite-alignments.json', 'art/visual/lair_moth_mutant.webp', 'art/visual/lair_sovereign.webp', 'art/visual/fx_vw_gale.webp', 'art/visual/fx_vw_scythe.webp', 'art/visual/fx_vw_feather.webp', 'art/veilwing/veilwing-sim.js', 'art/veilwing/veilwing_topdown.webp', 'art/veilwing/arena_veil_glade.webp', 'art/hollowantler/arena_seal_grove.webp', 'art/terraclaw/arena_terra_pit.webp', 'art/mirefang/arena_mire_shore.webp', 'art/thicketfox/arena_fox_thicket.webp', 'art/veilwing/veilwing_wings_broken.webp', 'art/frost/bear-rig.js', 'art/frost/bear-skin.js', 'art/frost/frost-sovereign.js', 'art/frost/ice-status.js', 'art/frost/frost-renderer.js', 'art/frost/frost-sovereign.webp', 'art/frost/ice-spire.webp', 'art/frost/ico_frostbear.webp', 'art/visual/el_ice.png', 'art/brambleback/brambleback.bundle.js', 'art/brambleback/brambleback_topdown.webp', 'art/brambleback/ico_brambleback.webp', 'art/mirefang/mirefang.bundle.js', 'art/mirefang/mirefang_topdown.webp', 'art/mirefang/mirefang_lower_jaw-v3.webp', 'art/terraclaw/terraclaw.bundle.js', 'art/thicketfox/thicketfox.bundle.js', 'art/hollowantler/hollowantler.bundle.js', 'art/stormtalon/stormtalon.bundle.js', 'art/stormtalon/stormtalon_topdown.webp', 'art/stormtalon/arena_storm_ridge.webp', 'art/emberscale/emberscale.bundle.js', 'art/emberscale/emberscale_topdown.webp', 'art/emberscale/arena_cinder_basin.webp', 'art/hollowantler/hollowantler_topdown.webp', 'art/thicketfox/thicketfox_topdown.webp', 'art/terraclaw/terraclaw-painted-v1.webp', 'art/terraclaw/terraclaw-fx-atlas-v2.webp', 'art/moth-rig/game-adapter.js', 'art/moth-rig/rigs/moth-rig-pack.json', 'art/kilnback/kilnback-body.webp', 'art/kilnback/kilnback-leg.webp', 'art/kilnback/kilnback-tail.webp', 'art/kilnback/ash_kiln_yard_2048.webp', 'art/kilnback/arena_ash_kiln_yard.webp','art/kilnback/ravager-body.webp', 'art/kilnback/ravager-leg.webp', 'art/kilnback/ravager-tail.webp', 'art/cragclaw/cragclaw_quest_icon.png', 'art/cragclaw/apex_cragclaw_quest_icon.png', 'art/cragclaw/cragclaw_pristine_transparent.png', 'art/cragclaw/apex_cragclaw_pristine_transparent.png', 'art/visual/wardenm_lance.webp', 'art/visual/wardenm_blades.webp', 'art/visual/wardenm_fangs.webp', 'art/visual/wardenm_maul.webp', 'art/visual/wardenm_platemaul.webp', 'art/visual/wardenm_coilwhip.webp', 'art/visual/wardenm_staff.webp', 'art/visual/wardenw_lance.webp', 'art/visual/wardenw_blades.webp', 'art/visual/wardenw_fangs.webp', 'art/visual/wardenw_maul.webp', 'art/visual/wardenw_platemaul.webp', 'art/visual/wardenw_coilwhip.webp', 'art/visual/wardenw_staff.webp', 'art/visual/warden_edge_lance.webp', 'art/visual/warden_edge_blades.webp', 'art/visual/warden_edge_fangs.webp', 'art/visual/warden_edge_coilwhip.webp', 'art/visual/warden_edge_platemaul.webp', 'art/visual/warden_sig_lance.webp', 'art/visual/warden_sig_platemaul.webp', 'art/visual/warden_sig_blades.webp', 'art/visual/warden_sig_fangs.webp', 'art/visual/warden_sig_coilwhip.webp', 'art/visual/warden_sig_maul.webp', 'art/visual/warden_sig_staff.webp', 'art/visual/fld_bush_a.webp', 'art/visual/fld_bush_b.webp', 'art/visual/fld_bush_c.webp', 'art/visual/fld_campfire.webp', 'art/visual/fld_tent.webp', 'art/visual/fld_tree_a.webp', 'art/visual/fld_tree_b.webp', 'art/visual/fld_tree_c.webp', 'art/visual/fx_fire.webp', 'art/visual/vil3_base_dirt_a.webp', 'art/visual/vil3_base_dirt_b.webp', 'art/visual/vil3_base_shadow.webp', 'art/visual/vil3_base_stone.webp', 'art/visual/vil3_banner_bad.webp', 'art/visual/vil3_banner_good.webp', 'art/visual/vil3_barrel.webp', 'art/visual/vil3_camp_tent_a.webp', 'art/visual/vil3_camp_tent_b.webp', 'art/visual/vil3_campfire_big.webp', 'art/visual/vil3_cliff_left.webp', 'art/visual/vil3_clothesline.webp', 'art/visual/vil3_crates.webp', 'art/visual/vil3_fence_h.webp', 'art/visual/vil3_fence_v.webp', 'art/visual/vil3_flowers_a.webp', 'art/visual/vil3_flowers_b.webp', 'art/visual/vil3_flowers_c.webp', 'art/visual/vil3_garden_plot.webp', 'art/visual/vil3_garden_plot_bloom.webp', 'art/visual/vil3_beacon_off.webp', 'art/visual/vil3_beacon_on.webp', 'art/visual/vil3_beacon_glow.webp', 'art/visual/vil3_beacon_relight.webp', 'art/visual/vil3_beacon_mark_1.webp', 'art/visual/vil3_beacon_mark_2.webp', 'art/visual/vil3_beacon_mark_3.webp', 'art/visual/vil3_beacon_mark_4.webp', 'art/visual/vil3_beacon_mark_5.webp', 'art/visual/vil3_beacon_mark_6.webp', 'art/visual/vil3_beacon_mark_7.webp', 'art/visual/vil3_ground_tile.webp', 'art/visual/vil3_haystack.webp', 'art/visual/vil3_lamp.webp', 'art/visual/vil3_path_edge.webp', 'art/visual/vil3_path_tile.webp', 'art/visual/vil3_signpost.webp', 'art/visual/vil3_spore_patch.webp', 'art/visual/vil3_stump_log.webp', 'art/visual/vil3_treeline_bottom.webp', 'art/visual/vil3_treeline_top.webp', 'art/visual/vil3_vines_wall.webp', 'art/visual/vil3_well.webp', 'art/visual/fx_impact.webp', 'art/visual/fx_spore.webp', 'art/visual/rock_a.webp', 'art/visual/rock_b.webp', 'art/visual/rock_c.webp', 'art/visual/rock_d.webp', 'art/visual/warden_sheet.webp', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'];

const DISEASELORD_ASSETS = ["art/diseaselord/arena_under_seal.webp", "art/visual/arm_diseaselord_arms.webp", "art/visual/arm_diseaselord_chest.webp", "art/visual/arm_diseaselord_head.webp", "art/visual/arm_diseaselord_legs.webp", "art/diseaselord/boss_diseaselord.webp", "art/diseaselord/diseaselord_chain.png", "art/diseaselord/diseaselord_pylon.webp", "art/diseaselord/diseaselord_topdown.webp", "art/diseaselord/diseaselord_vfx_bloom.webp", "art/diseaselord/diseaselord_vfx_crystal.webp", "art/visual/ico_diseaselord.webp", "art/scene/intro_diseaselord_right.webp", "art/visual/lair_diseaselord.webp", "art/visual/m_dlantler.webp", "art/visual/m_dlchain.webp", "art/visual/m_dlpetal.webp", "art/visual/m_dlseed.webp", "art/visual/m_dlspore.webp", "art/scene/result_diseaselord_right.webp", "art/scene/scene_diseaselord_freed.webp", "art/visual/wup_coilwhip_dl1.webp", "art/visual/wup_fangs_dl1.webp", "art/visual/wup_maul_dl1.webp", "art/diseaselord/diseaselord.bundle.js"];
const SHOP_SCENE_ASSETS = ['art/scene/shop_pim_01.jpg', 'art/scene/shop_pim_02.jpg', 'art/scene/shop_pim_03.jpg', 'art/scene/shop_pim_04.jpg', 'art/scene/shop_pim_05.jpg'];
SHOP_SCENE_ASSETS.push('art/scene/pim_bond_02_01.jpg', 'art/scene/pim_bond_03_01.jpg', 'art/scene/pim_bond_04_01.jpg', 'art/scene/pim_bond_05_01.jpg', 'art/scene/pim_bond_05_02.jpg', 'art/scene/pim_bond_05_03.jpg', 'art/scene/pim_bond_05_04.jpg', 'art/scene/pim_bond_05_05.jpg');
const KEEPER_SCENE_ASSETS = ['art/scene/story_cure1.webp', 'art/scene/kaew_bond_02_01.jpg', 'art/scene/kaew_bond_03_01.jpg', 'art/scene/kaew_bond_03_02.jpg', 'art/scene/kaew_bond_04_01.jpg', 'art/scene/kaew_bond_05_01.jpg', 'art/scene/kaew_bond_05_02.jpg', 'art/scene/kaew_bond_05_03.jpg', 'art/scene/kaew_bond_05_04.jpg', 'art/scene/kaew_bond_05_05.jpg', 'art/scene/kaew_bond_05_06.jpg'];
KEEPER_SCENE_ASSETS.push('art/scene/kaew_bond_04_wide_01.jpg', 'art/scene/kaew_bond_04_wide_02.jpg', 'art/scene/kaew_bond_04_wide_03.jpg', 'art/scene/kaew_bond_04_new_04.jpg', 'art/scene/kaew_bond_04_new_05.jpg', 'art/scene/kaew_bond_04_new_06.jpg', 'art/scene/kaew_bond_04_new_07.jpg', 'art/scene/kaew_bond_04_new_08.jpg', 'art/scene/kaew_bond_03_fill_01.jpg', 'art/scene/kaew_bond_03_fill_02.jpg', 'art/scene/kaew_extra_01.jpg', 'art/scene/kaew_extra_02.jpg', 'art/scene/kaew_extra_03.jpg', 'art/scene/kaew_extra_04.jpg', 'art/scene/kaew_extra_05.jpg');
const RELATION_SCENE_ASSETS = ["art/scene/eva_extra_01.jpg", "art/scene/noi_extra_01.jpg", "art/scene/noi_extra_02.jpg", "art/scene/bond_extra_workshop.jpg", "art/scene/pim_extra_01.jpg", "art/scene/pim_extra_02.jpg", "art/scene/ren_extra_01.jpg", "art/scene/cook_extra_01.jpg", "art/scene/cook_bond_04_02.jpg", "art/scene/cook_bond_03_02.jpg", "art/scene/noi_bond_04_02.jpg", "art/scene/noi_bond_04_03.jpg", "art/scene/noi_bond_04_04.jpg"];
RELATION_SCENE_ASSETS.push(
  ...KEEPER_SCENE_ASSETS.filter(src => src.startsWith('art/scene/kaew_extra_')),
  ...['pim', 'bran', 'noi', 'eva', 'mira', 'cook', 'ren', 'kaew'].map(name => 'art/scene/' + name + '_extra_open.jpg')
);
const COMBAT_RUNTIMES = ["art/art.js", "art/ui.js", "art/visual.lazy.js", "art/mossplate.js", "art/naka-runtime.js", "art/naka-attack-v34.js", "art/naka-ground-v35.js", "art/naka-wrap-v37.js", "art/naka-pursuit-v38.js", "art/naka-motion-v39.js", "art/naka-reapproach-v40.js", "art/naka-continuous-v41.js", "art/naka-arsenal-v42.js", "art/naka-riposte-v43.js", "art/naka-hunt-v44.js", "art/naka-guard-v47.js", "art/naka-tactics-v48.js", "art/naka-pressure-v49.js", "art/naka-followthrough-v50.js", "art/naka-art.js", "art/ratpack.js", "art/cragclaw/CragclawConfig.js", "art/cragclaw/CragclawCore.js", "art/cragclaw/CragclawArt.js", "art/cragclaw/CragclawCombat.js", "art/cragclaw/ApexCragclawConfig.js", "art/cragclaw/ApexCragclawCore.js", "art/cragclaw/ApexCragclawArt.js", "art/cragclaw/ApexCragclawCombat.js", "art/cragclaw/CragclawDuoPack.js", "art/loomveil/LoomveilCore.js", "art/loomveil/LoomveilArt.js", "art/loomveil/LoomveilArena.js", "art/loomveil/LoomveilSFX.js", "art/kilnback/KilnbackCore.js", "art/kilnback/KilnbackArt.js", "art/kilnback/KilnbackArena.js", "art/kilnback/KilnbackSFX.js", "art/kilnback/KilnbackEncounter.js", "art/moth-rig/moth-rig.js", "art/moth-rig/game-adapter.js", "art/ruinbound/pack-mind.js", "art/ruinbound/ruinbound-core.js", "art/ruinbound/code-rig.js", "art/ruinbound/foot-plant.js", "art/ruinbound/ruinbound-creature-art.js", "art/ruinbound/threat-view.js", "art/veilwing/veilwing-sim.js", "art/frost/bear-rig.js", "art/frost/bear-skin.js", "art/frost/frost-sovereign.js", "art/frost/ice-status.js", "art/frost/frost-renderer.js", "art/brambleback/brambleback.bundle.js", "art/mirefang/mirefang.bundle.js", "art/terraclaw/terraclaw.bundle.js", "art/thicketfox/thicketfox.bundle.js", "art/hollowantler/hollowantler.bundle.js", "art/stormtalon/stormtalon.bundle.js", "art/emberscale/emberscale.bundle.js", "art/umbralmaw/umbralmaw.bundle.js", "art/solmane/solmane.bundle.js", "art/solmane/solmane_audio.js", "art/venrana/venrana.bundle.js", "art/rimegale/rimegale.bundle.js", "art/lumibloom/lumibloom.bundle.js", "art/gloomvulture/gloomvulture.bundle.js", "art/duskflitter/duskflitter.bundle.js", "art/frostotter/frostotter.bundle.js", "art/mirewhisker/mirewhisker.bundle.js", "art/tundrahorn/tundrahorn.bundle.js", "art/floetusk/floetusk.bundle.js", "art/woodspirit/woodspirit.bundle.js", "art/aurscarab/aurscarab.bundle.js", "art/aurscarab/aurscarab_audio.js", "art/diseaselord/diseaselord.bundle.js"];
const PRISMARCH_ASSETS = ['art/scene/intro_prismarch.webp', 'art/scene/result_prismarch.webp', 'art/visual/boss_prismarch.webp', 'art/visual/ico_prismarch.webp', 'art/visual/prismarch_battle.webp', 'art/visual/prismarch_crystal.webp', 'art/scene/prismarch_hall.webp', 'art/scene/prismarch_wilds.webp', 'art/scene/scene_lab.webp',
  'art/visual/m_prplate.webp', 'art/visual/m_prshard.webp', 'art/visual/m_prring.webp', 'art/visual/m_prcore.webp', 'art/visual/m_prcrown.webp',
  'art/visual/wup_lance_pr1.webp', 'art/visual/wup_blades_pr1.webp', 'art/visual/wup_staff_pr1.webp',
  'art/visual/wup_maul_pr1.webp', 'art/visual/wup_fangs_pr1.webp', 'art/visual/wup_platemaul_pr1.webp', 'art/visual/wup_coilwhip_pr1.webp',
  'art/visual/arm_prismarch_head.webp', 'art/visual/arm_prismarch_chest.webp', 'art/visual/arm_prismarch_arms.webp', 'art/visual/arm_prismarch_legs.webp'];
const PAINTED_ART_542 = [
  'glassfang', 'ironpact', 'overclock', 'bloodoath', 'parryshock', 'steadypoise',
  'partfeast', 'alchemsurge', 'synctether', 'finisherpulse', 'fieldward', 'unshaken',
  'honeblade', 'shellcracker', 'tranqmaster', 'alchembind'
].map(id => 'art/visual/card_' + id + '.webp').concat(
  ['dizzy', 'dizzystun', 'plateabsorb', 'whiptip', 'arcaneecho', 'salvesurge', 'unshaken']
    .map(id => 'art/visual/st_' + id + '.webp'),
  'art/visual/gm_mastery.webp',
  ['cinderplate', 'frostfox', 'voltbram', 'venommire', 'solargale', 'abyssveil', 'coralcrag', 'tempestflit', 'verdantkiln', 'plaguebloom', 'magmabear', 'astraltundra']
    .flatMap(id => [
      'art/visual/ico_sub_' + id + '.webp',
      'art/visual/m_sub_' + id + '_c.webp',
      'art/visual/m_sub_' + id + '_r.webp',
      'art/visual/arm_sub_' + id + '_head.webp',
      'art/visual/arm_sub_' + id + '_chest.webp',
      'art/visual/arm_sub_' + id + '_arms.webp',
      'art/visual/arm_sub_' + id + '_legs.webp'
    ]),
  [
    'platemaul_sub_cinder', 'lance_sub_cinder', 'blades_sub_frost', 'maul_sub_frost',
    'platemaul_sub_volt', 'maul_sub_volt', 'lance_sub_venom', 'fangs_sub_venom',
    'staff_sub_solar', 'blades_sub_solar', 'coilwhip_sub_abyss', 'fangs_sub_abyss',
    'platemaul_sub_coral', 'coilwhip_sub_coral', 'blades_sub_tempest', 'fangs_sub_tempest',
    'lance_sub_verdant', 'maul_sub_verdant', 'staff_sub_plague', 'coilwhip_sub_plague',
    'platemaul_sub_magma', 'fangs_sub_magma', 'lance_sub_astral', 'staff_sub_astral'
  ].map(id => 'art/visual/wup_' + id + '.webp'),
  ['ironwill', 'alchemcoat', 'bondpulse'].map(id => 'art/visual/sk_' + id + '.webp'),
  ['st_gilded', 'st_webbed', 'mst_stun', 'mst_gilded', 'mst_shock', 'card_el_lightning'].map(id => 'art/visual/' + id + '.webp'),
  ['greeting', 'laughing', 'thinking', 'explaining', 'surprised', 'concerned', 'shy', 'pouting'].map(e => 'art/visual/port_mali_' + e + '.webp'),
  ['voltlynx', 'stormquill', 'fulgaray', 'rothornshade', 'prismarch', 'aurscarab', 'umbralmaw'].map(id => 'art/visual/ally_' + id + '.webp'),
  ['trader', 'smith', 'armorer', 'doc', 'keeper', 'cook', 'captain', 'elder', 'mali', 'dao', 'kid'].map(id => 'art/visual/ks_' + id + '.webp'),
  ['common', 'rare', 'epic', 'legendary'].map(id => 'art/visual/tal_' + id + '.webp'),
  ['npc_mali_garden', 'npc_bran_forge', 'npc_mira_sew', 'npc_cook_stir', 'npc_kaew_tend'].map(id => 'art/visual/' + id + '.webp'),
  ['mali_garden', 'mali_tea', 'elder_lantern', 'elder_dawn', 'kid_pen', 'kid_training'].map(id => 'art/scene/scene_bond_' + id + '.webp')
);
const ARENA_HAZARD_ART = ['mire', 'sap', 'thorn', 'shard', 'ember'].flatMap(type =>
  (type === 'sap' ? ['a', 'b'] : ['a', 'b', 'c']).map(variant => 'art/visual/haz_' + type + '_' + variant + '.webp'));
const ARENA_PROP_ART = ['prop_hunt_lure_pillar', 'prop_hunt_cleansing_spring', 'prop_hunt_elemental_vent',
  'prop_blight_root_anchor', 'prop_blight_root_pustule', 'prop_root_abyss_body', 'ico_blight_root_abyss']
  .map(key => 'art/visual/' + key + '.webp');
const ROOT_ABYSS_ASSETS = ['art/root-abyss/arena.webp', 'art/scene/intro_root_abyss.webp']
  .concat(['creak', 'lash', 'slam', 'eruption'].map(cue => 'audio/boss_sfx/root_abyss/' + cue + '.ogg'),
    ['head', 'chest', 'arms', 'legs'].map(slot => 'art/visual/arm_root_abyss_' + slot + '.webp'),
    'art/visual/m_abyssbark.webp', 'art/visual/m_abyssheart.webp');
const BOSS_GROUND_ART = [
  'gb_web_mat_a', 'gb_web_mat_b', 'gb_web_pool', 'gb_resin_pool_a', 'gb_resin_pool_b',
  'gb_naka_snare_a', 'gb_naka_snare_b', 'gb_naka_geyser', 'gb_hare_hole_a', 'gb_hare_hole_b',
  'gb_rm_snare', 'gb_rm_thorns', 'gb_rm_spore', 'gb_rm_root_strip', 'gb_rat_toxin_a', 'gb_rat_toxin_b',
  'gb_toxfire', 'gb_prism_scorch', 'gb_moth_dust', 'gb_ice_frozen',
  ...['plant', 'water', 'wind', 'disease', 'dark', 'earth', 'fire', 'ice', 'light', 'venom'].map(element => 'fx_mut_patch_' + element)
].map(key => 'art/visual/' + key + '.webp');
self.addEventListener('install', e => {
  const commonScenes = ['loading_pim', 'loading_village', 'loading_armory', 'loading_kitchen', 'loading_eva', 'loading_keeper',
    'event_beach_day', 'event_beach_dusk', 'map_warm_cove', 'cove_eva_skip', 'cove_noi_pool', 'cove_noi_reef', 'cove_noi_grass', 'cove_pim_bar',
    'cove_grill', 'cove_grill_food', 'cove_grill_plate',
    'cove_race', 'cove_racers', 'cove_lanterns', 'cove_sand', 'cove_castle', 'cove_lagoon', 'cove_sail', 'cove_islands',
    'result_capture', 'result_eliminate', 'result_treat_full', 'result_treat_fail', 'result_defeat'].map(name => 'art/scene/' + name + '.webp');
  const shared = CORE.concat(DISEASELORD_ASSETS, PRISMARCH_ASSETS, HUNT_RECORDING_ASSETS, PAINTED_ART_542, ARENA_HAZARD_ART, ARENA_PROP_ART, ROOT_ABYSS_ASSETS, BOSS_GROUND_ART, 'art/weapon-form-icons.js', Object.values(BH_WEAPON_FORM_ICONS)).filter(url => url !== './' && !OPTIONAL_ASSETS.has(url));
  const required = [...new Set(shared.concat(COMBAT_RUNTIMES, RELATION_SCENE_ASSETS, LESSON_IMAGES, SEAL_JOURNAL_IMAGES, ELEMENT_GUIDE_IMAGES, ROTHORN_SHADE_AUDIO, ROTHORN_SHADE_WEAPONS, commonScenes, OFFLINE_PEN_ASSETS, OFFLINE_HUD_ASSETS, INVENTORY_ART, ACHIEVEMENT_IMAGES,
      'art/scene/emblem_bio_hunter.webp', 'art/scene/emblem_mark.webp',
      'audio/ambience/warm_cove_surf.ogg',
      ...['boat', 'net', 'picnic', 'shells'].map(name => 'art/visual/prop_warm_cove_' + name + '.webp'),
      ...['ren', 'eva', 'noi', 'kaew', 'mira', 'bran', 'pim', 'cook', 'mali', 'dao', 'ta', 'kid']
        .map(name => 'art/visual/prop_warm_cove_npc_' + name + '.webp'),
      'art/visual/port_mali.webp',
      'art/visual/npc_dao.webp', 'art/scene/scene_dao_arrival.webp', ...['greeting', 'presenting', 'thinking', 'laughing', 'wink', 'surprised', 'concerned', 'pouting'].map(e => 'art/visual/port_dao_' + e + '.webp'), /* v565 ดาวเหนือ */
      ...['1_1','1_2','1_3','2_1','2_2','2_3','3_1','3_2','3_3','4_1','4_2','4_3','5_1','5_2','5_3','ex_1','ex_2'].map(k => 'art/scene/dao_bond_' + k + '.webp'), /* v567 ฉากสัมพันธ์ดาวเหนือ 17 ภาพ */
      'art/scene/story_eva_home.webp', 'art/scene/story_woodspirit_release.webp', 'art/scene/story_storm_shelter.webp',
      'art/visual/vil3_warden_lantern_tower.webp', 'art/visual/m_rainmoss.webp', 'art/visual/m_stormslate.webp', 'art/visual/m_stormglass.webp',
      'art/scene/storm_highlands.webp', 'art/voltlynx/arena_volt_ridge.webp', 'art/rothornshade/arena_shade_glade.webp',
      'art/voltlynx/combat.webp', 'art/visual/boss_voltlynx.webp', 'art/scene/intro_voltlynx.webp', 'art/scene/result_voltlynx.webp',
      'art/rothornshade/combat.webp', 'art/visual/boss_rothornshade.webp', 'art/scene/intro_rothornshade.webp', 'art/scene/result_rothornshade.webp'))];
  e.waitUntil(caches.open(CACHE_NAME).then(cache => precacheResilient(cache, required)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  const keep = new Set([CACHE_NAME, ...PACKAGE_KEYS.map(packCacheName)]);
  e.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(CACHE_PREFIX) && !keep.has(key))
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

const PACKS_BY_URL = new Map();
for (const id of PACKAGE_KEYS) {
  for (const file of OFFLINE_PACKS[id].files) {
    const url = new URL(file, self.registration.scope).href;
    if (!PACKS_BY_URL.has(url)) PACKS_BY_URL.set(url, []);
    PACKS_BY_URL.get(url).push(packCacheName(id));
  }
}

async function packStatus() {
  const keys = new Set(await caches.keys());
  return Promise.all(PACKAGE_KEYS.map(async id => {
    const pack = OFFLINE_PACKS[id], key = packCacheName(id);
    const ready = keys.has(key) && !!(await caches.match(PACK_READY, { cacheName: key }));
    return { id, bytes: pack.bytes, ready, partial: keys.has(key) && !ready };
  }));
}
async function saveRegion(id, port) {
  const { files } = OFFLINE_PACKS[id];
  const cache = await caches.open(packCacheName(id));
  let next = 0, completed = 0, failure;
  async function worker() {
    while (!failure && next < files.length) {
      const url = new URL(files[next++], self.registration.scope);
      try {
        /* v627: ไฟล์ที่อยู่ในแคชหลักของเวอร์ชันนี้แล้ว (ชุด extras ทับกับ CORE) ไม่ต้องโหลด/เก็บซ้ำ */
        if (!await cache.match(url.href) && !await caches.match(url.href, { cacheName: CACHE_NAME })) {
          const response = await fetch(url, { cache: 'no-cache' });
          if (!response.ok || response.status === 206) throw new Error('Asset unavailable');
          await cache.put(url.href, response);
        }
        completed++;
        if (completed % 5 === 0 || completed === files.length) port.postMessage({ progress: completed, total: files.length });
      } catch (error) { failure = error; }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  if (failure) throw failure;
  await cache.put(PACK_READY, new Response('ready'));
}
self.addEventListener('message', e => {
  const { action, id } = e.data || {};
  const port = e.ports[0];
  if (!port || !['region-status', 'region-download', 'region-remove'].includes(action)) return;
  e.waitUntil((async () => {
    const write = action !== 'region-status';
    try {
      if (write) {
        if (!Object.hasOwn(OFFLINE_PACKS, id) || ACTIVE_DOWNLOADS.has(id)) {
          port.postMessage({ ok: false, busy: ACTIVE_DOWNLOADS.has(id) });
          return;
        }
        ACTIVE_DOWNLOADS.add(id);
        try {
          if (action === 'region-download') await saveRegion(id, port);
          else await caches.delete(packCacheName(id));
        } finally { ACTIVE_DOWNLOADS.delete(id); }
      }
      port.postMessage({ ok: true, packs: await packStatus() });
    } catch (_) {
      port.postMessage({ ok: false });
    } finally { port.close(); }
  })());
});

async function cached(request) {
  try {
    const hit = await caches.match(request, { cacheName: CACHE_NAME });
    if (hit) return hit;
    for (const cacheName of PACKS_BY_URL.get(request.url) || []) {
      const local = await caches.match(request, { cacheName });
      if (local) return local;
    }
  } catch (_) { /* an unavailable cache should fall through to the network */ }
}
async function store(request, response) {
  if (!response.ok) return;
  // Cache writes finish within respondWith's lifetime. Quota failures still serve the network response.
  try { await (await caches.open(CACHE_NAME)).put(request, response.clone()); } catch (error) {}
}
async function navigation(request) {
  let response;
  try {
    response = await fetch(request);
    if (response.ok) { await store(request, response); return response; }
  } catch (error) {}
  return (await cached(request)) || (await cached('index.html')) || response || Response.error();
}
async function asset(request) {
  const hit = await cached(request);
  if (hit) {
    const range = request.headers.get('range');
    if (range) return mediaRange(hit, range);
    return hit;
  }
  const response = await fetch(request);
  await store(request, response);
  return response;
}
async function mediaRange(response, header) {
  const range = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!range || (!range[1] && !range[2])) return response;
  const content = await response.arrayBuffer(), size = content.byteLength;
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (end < start || start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  const headers = new Headers(response.headers);
  headers.delete('Content-Encoding');
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  return new Response(content.slice(start, end + 1), { status: 206, headers });
}
self.addEventListener('fetch', e => {
  const request = e.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(request.mode === 'navigate' ? navigation(request) : asset(request));
});
