// Keep the two players on the simulation clock, including pauses and hit stops.
// Fighter movie linkage names -> [unlock frame, action slots blocked by ENTER_FRAME].
// Zero uses the end of the clip when it has no explicit unlock handler.
const moveClips = new Map(Object.entries({
  "Timeline_24":[24,"skill1"],
  "Timeline_241":[50,"skill1"],
  "Timeline_242":[100,"skill1"],
  "Timeline_243":[19,"skill1"],
  "_111_fla.时间监听3_31":[89,"skill1"],
  "_fla.CD_218":[91,"skill1"],
  "_fla.Timeline_13":[151,"zhao2"],
  "_fla.Timeline_9":[88,"skill1"],
  "chutian_fla.Timeline_35":[160,"skill2"],
  "dou_fla.Timeline_175":[91,"bisha"],
  "dou_fla.Timeline_38":[241,"zhao2"],
  "dou_fla.Timeline_83":[241,"zhao2"],
  "dou_fla.Timeline_94":[105,"bisha"],
  "dou_fla.u11_64":[90,"zhao1"],
  "dou_fla.u12_69":[124,"zhao1"],
  "dou_fla.u14_74":[76,"zhao1"],
  "dou_fla.u2_180":[115,"bisha"],
  "dou_fla.wu1_88":[42,"zhao3"],
  "dou_fla.wu2_12":[104,"zhao3"],
  "dou_fla.wu2_85":[104,"zhao3"],
  "erdai_fla.扉间WU招3__36":[180,"zhao3"],
  "erdai_fla.鬼鲛砍技_25":[23,"skill1"],
  "fd_fla.Timeline_32":[0,"attack"],
  "fd_fla.Timeline_36":[662,"bisha"],
  "gj_fla.鬼鲛IKI_26":[302,"bishaAIR"],
  "gj_fla.鬼鲛砍技_10":[240,"skill1"],
  "ichigo_fla.元件5_38":[0,"zhao3"],
  "jd_fla.CD_9":[501,"skill1"],
  "kai1_fla._8门凯SU特效_95":[105,"zhao2"],
  "kai1_fla.天照效果22复制2_12":[182,"zhao2"],
  "nagato_edo_fla.元件33_31":[104,"zhao3"],
  "nami_fla.招1_人物_19":[133,"zhao1"],
  "nami_fla.鼬_幻术1复制2_34":[211,"skill2"],
  "nami_fla.鼬_幻术1复制4_53":[211,"zhao2"],
  "naruto_fla.zheng_60":[72,"zhao3"],
  "naruto_sennin_fla.Timeline_17":[42,"zhao1"],
  "nlt_fla.Timeline_32":[68,"zhao3"],
  "nlt_fla.Timeline_34":[85,"zhao1"],
  "nlt_fla.Timeline_41":[120,"zhao3"],
  "nlt_fla.Timeline_48":[241,"zhao2"],
  "pain_fla.元件14_10":[0,"zhao3"],
  "pain_fla.元件14_6":[0,"skill1"],
  "pain_fla.元件14_7":[0,"skill1"],
  "pain_fla.元件15_9":[0,"zhao2"],
  "pain_fla.元件28_26":[0,"zhao2"],
  "pain_fla.元件34_22":[0,"zhao3"],
  "pain_fla.元件35_10":[0,"zhao1"],
  "pain_fla.元件9_12":[0,"zhao1"],
  "sasuke_fla.元件142_28":[90,"skill2"],
  "sasuke_fla.招2冷却_32":[200,"zhao2"],
  "sidai_jinshen_fla.i_98":[184,"zhao3"],
  "sidai_jinshen_fla.四代UCD_97":[31,"zhao1"],
  "tsobito_fla.Timeline_26":[0,"bishaUP"],
  "utakata_fla.cd_11":[331,"zhao2"],
  "yizhuo_fla.Timeline_25":[88,"skill2"],
  "yizhuo_fla.Timeline_34":[30,"zhao1"],
  "yizhuo_fla.Timeline_44":[130,"zhao2"],
  "yizhuo_fla.Timeline_45":[60,"zhao2"],
  "zhishui_fla.三代砍4猴子特效_gif_14":[0,"bisha"],
  "zly_xr_fla.仙人WU2_22":[70,"zhao3"],
  "佩恩_fla.sj12_55":[145,"skill1"],
  "佩恩_fla.sj12_56":[170,"skill1"],
  "佩恩_fla.sj1_22":[69,"skill1"],
  "佩恩_fla.wj12_29":[75,"skill2"],
  "佩恩_fla.wj12_30":[75,"skill2"],
  "佩恩_fla.神罗_69":[80,"zhao2"],
  "佩恩_fla.神罗_70":[80,"zhao2"],
  "兜_仙人模式__fla.元件14_6":[0,"skill2"],
  "六比五影会谈带土_fla.元件25_16":[189,"BishaUP"],
  "刀光佐_寡言__fla.禁用技能招3_16":[61,"zhao3"],
  "团藏_fla.团藏WII_37":[105,"bishaup"],
  "忍战我爱罗_fla.我爱罗SJ_12":[281,"skill1"],
  "忍战我爱罗_fla.我爱罗SU_10":[61,"zhao2"],
  "斗篷兜_fla.兜SUU复制_19":[85,"zhao2"],
  "无_fla.无SU001复制2_61":[13,"skill1"],
  "无_fla.无SU001复制4_64":[40,"skill2"],
  "无_fla.无U_23":[343,"skilll1"],
  "柱间_仙人模式__fla.元件17_26":[0,"skill1"],
  "柱间_仙人模式__fla.元件19_10":[0,"zhao3"],
  "柱间_仙人模式__fla.元件24_9":[0,"skill2"],
  "柱间_仙人模式__fla.元件30_14":[0,"zhao2"],
  "柱间_仙人模式__fla.元件32_16":[0,"zhao3"],
  "梓猫仙鸣_fla.cd_9":[270,"skill2"],
  "秽土迪达拉新_fla.元件17_12":[0,"zhao2"],
  "秽土迪达拉新_fla.元件21_15":[0,"zhao3"],
  "秽土迪达拉新_fla.无SU001复制2_25":[13,"zhao1","attackAIR","skillAIR"],
  "羽高_六尾人柱力__fla.元件14_7":[0,"skill2"],
  "羽高_六尾人柱力__fla.元件18_19":[0,"zhao2"],
  "赤砂之蝎2_fla.kui_16":[80,"zhao2"],
  "赤砂之蝎2_fla.元件247_196":[70,"zhao3"],
  "赤砂之蝎2_fla.元件36_16":[32,"zhao2"],
  "赤砂之蝎2_fla.元件44_18":[42,"zhao2"],
  "赤砂之蝎2_fla.元件45_19":[51,"zhao2"],
  "赤砂之蝎2_fla.元件54_107":[80,"zhao3"],
  "赤砂之蝎2_fla.元件54_64":[80,"zhao3"],
  "赤砂之蝎2_fla.砂铁11_135":[150,"zhao2"],
  "赤砂之蝎2_fla.砂铁14_140":[140,"zhao2"],
  "赤砂之蝎2_fla.砂铁36_141":[90,"zhao3"],
  "赤砂之蝎2_fla.鸣人__砍技2副本2_6":[29,"skill1"],
  "轮回眼佐助_fla.bian_111":[501,"zhao2"],
  "轮回眼佐助_fla.云_122":[1303,"bishaUP"],
  "轮回眼佐助_fla.须佐321_408":[80,"zhao1"]}));
globalThis.createCooldownHud = function createCooldownHud(doc, local=false) {
  const layer = doc.createElement("div");
  layer.className = "cooldowns";
  doc.body.append(layer);
  const sides = [1, 2].map(player => {
    const panel = doc.createElement("section");
    panel.setAttribute("aria-label", "Hồi chiêu " + player + "P");
    layer.append(panel);
    return { panel, entries: new Map(), clips: new Map(), tick: 0, last: "" };
  });
  function labelFor(key,side) {
    const [hit,skill,superKey] = local && side===sides[1] ? ["Num1","Num4","Num5"] : ["J","U","I"];
    const labels = new Map(Object.entries({
      skill1:"↓ + "+hit, skill2:"↑ + "+hit, skillair:"Nhảy + "+skill,
      jumpskill:"Nhảy + "+skill, attackair:"Nhảy + "+hit, attack:hit,
      zhao1:skill, zhao2:"↓ + "+skill, zhao3:"↑ + "+skill,
      bisha:superKey, bishaair:"Nhảy + "+superKey, bishaup:"↑ + "+superKey,
      bishasuper:"↓ + "+superKey
    }));
    return labels.get(key) ?? key;
  }
  const normalize = key => key.toLowerCase().replaceAll("_","").replace("skilll1","skill1");
  function clip(line) {
    const match=/^CDOK ([12]) (.+) (\d+) (\d+)$/.exec(line);
    if (!match) return;
    const name=match[2].replace("::",".");
    const spec=moveClips.get(name);
    if (!spec) return;
    const side=sides[Number(match[1])-1];
    const end=spec[0] || Number(match[4]);
    const remaining=end-Number(match[3]);
    if (remaining<=0) side.clips.delete(name);
    else side.clips.set(name,{remaining,seen:side.tick,spec});
    side.last="";
  }
  function show(side,key,ticks,rate) {
    let value=side.entries.get(key);
    if (!value) {
      const badge=doc.createElement("span");
      badge.textContent=key===null ? "Trợ thủ" : labelFor(key,side);
      value=doc.createElement("b");
      badge.append(value);
      side.panel.append(badge);
      side.entries.set(key,value);
    }
    const text=(Math.ceil(ticks*10/rate)/10).toFixed(1)+"s";
    if (value.textContent!==text) value.textContent=text;
  }
  function update(line) {
    if (line.startsWith("CDOK ")) return clip(line);
    const match=/^fzqi ([12]) (\S+) (\S+) (\{.*\})$/.exec(line);
    if (!match) return;
    const side=sides[Number(match[1])-1];
    const charge=Number(match[2]), rate=Number(match[3]);
    side.tick++;
    if ((side.last===line && !side.clips.size) || !Number.isFinite(rate) || rate<=0 || !Number.isFinite(charge)) return;
    let timers;
    try { timers=match[4]==="{}" ? null : JSON.parse(match[4]); } catch { return; }
    side.last=line;
    const active=new Map();
    if (timers) for(const [key,ticks] of Object.entries(timers)) {
      if (Number.isFinite(ticks) && ticks>0) active.set(normalize(key),ticks);
    }
    for(const [name,item] of side.clips) {
      if (side.tick-item.seen>2) { side.clips.delete(name); continue; }
      for(const action of item.spec.slice(1)) {
        const key=normalize(action);
        active.set(key,Math.max(active.get(key) || 0,item.remaining));
      }
    }
    // FighterMain.renderFzQi adds 0.2 per simulation tick up to 100.
    const assist=Math.ceil((100-Math.max(0,charge))*5-1e-7);
    if (assist>0) show(side,null,assist,rate);
    for (const [key,ticks] of active) show(side,key,ticks,rate);
    for (const [key,node] of side.entries) {
      if (key===null ? assist>0 : active.has(key)) continue;
      node.parentElement.remove();
      side.entries.delete(key);
    }
  }
  function clear() {
    for (const side of sides) {
      side.last="";
      side.panel.replaceChildren();
      side.entries.clear();
      side.clips.clear();
    }
  }
  return { update, clear };
};
