// 番茄净化 Pure v1.7.1
// 适配番茄小说 7.5.1：完整去广告/去挂件/去发帖 + 隐藏底部福利与短剧居中重排（提速版，挂载即生效）
log("FanqiePure v1.7.1 start");

const switches = {};
function addAlways(key, clsName, sel, val) {
  try {
    const plain = clsName.startsWith("+") ? clsName.slice(1) : clsName;
    if (!cls(plain)) return;
    const turn = always(clsName, sel, val);
    if (typeof turn === "function") {
      if (!switches[key]) switches[key] = [];
      switches[key].push(turn);
    }
  } catch (e) {
    log("always err", clsName, sel, String(e));
  }
}

function syncSwitches() {
  for (const key in switches) {
    const on = !!pref(key);
    for (const turn of switches[key]) {
      try { turn(on); } catch (e) {}
    }
  }
}

// 1. 去开屏广告
addAlways("splash", "BDASplashBaseView", "show", 0);
try {
  if (cls("BDASplashControllerView")) {
    hook("BDASplashControllerView", "splashViewReadyToShow", (self, orig) => {
      if (!pref("splash")) return orig();
      try { self.splashViewShowFinishedAnimation_(self.splashView()); } catch (e) {}
    });
  }
} catch (e) {}

// 2. 去阅读页广告
addAlways("reader", "BDReaderViewController", "tryGetInsertedVC:fromPageContext:toPageContext:", 0);

// 3. 去弹窗广告
addAlways("popup", "SSAdReaderAlertManager", "isAdFreeByVip", 1);
addAlways("popup", "SSAdReaderAlertManager", "shouldShowWithCurPageContext:targetPageContext:", 0);

// 4. 去视频贴片广告
addAlways("video", "SSAdVideoPatchAdapterImpl", "isAdFreeByVip", 1);
addAlways("video", "SSAdVideoPatchAdapterImpl", "showVideoPatchAdViewIfNeed", 0);

// 5. 隐藏阅读器广告入口
for (const cn of ["SSAdReaderCommonEntranceView", "SSAdReaderCommonNewEntranceView"]) {
  try {
    if (cls(cn)) {
      hook(cn, "didMoveToWindow", (self, orig) => {
        orig();
        if (pref("entrance")) {
          try { self.setHidden_(1); } catch (e) {}
        }
      });
    }
  } catch (e) {}
}

// 6. 隐藏赚钱悬浮挂件
addAlways("earn", "SSWelfareGoldCoinPendantView", "showInView:topMargin:bottomMargin:horizontalMargin:originCenter:", 0);
addAlways("earn", "SSWelfareCircleGoldCoinBoxView", "showInView:", 0);
addAlways("earn", "SSWelfareGlobalPendantManager", "tryShowPendant", 0);
addAlways("earn", "SSWelfareGlobalPendantManager", "addHoverView", 0);
addAlways("earn", "SSWelfareGlobalPendantManager", "triggerKmpPendantIfNeededWithAttachView:", 0);
addAlways("earn", "SSWelfareShortVideoPendantManager", "tryShowPendant", 0);
addAlways("earn", "SSWelfareShortVideoPendantManager", "addHoverView", 0);

// 7. 屏蔽短剧红包弹窗
addAlways("redpacket", "SSWelfareRedPacketPopupAdapter", "showBigRedPacketWithParams:model:flowContext:completion:", 0);
addAlways("redpacket", "SSWelfareRedPacketPopupAdapter", "redPacketViewShow:showType:", 0);
addAlways("redpacket", "BDUGWelfareRedPacketManager", "showBigRedPacketWithModel:showBlock:completion:", 0);

// 8. 隐藏阅读器顶部得金币按钮
try {
  if (cls("SSReaderTopViewCoinBtnInsertObject")) {
    hook("SSReaderTopViewCoinBtnInsertObject", "getInsertViewSize", (self, orig) => {
      if (pref("coin")) return [0, 0];
      return orig();
    });
  }
} catch (e) {}

// 9. 短剧高清保持
addAlways("dramaHD", "FQVShortVideoSettingManager", "canUseHistoryResolution", 1);
addAlways("dramaHD", "FQVShortVideoSettingManager", "cleanExpiredResolutionRecords", 0);
addAlways("dramaHD", "FQVShortVideoSettingManager", "addSeriesIdToSetForResetResolution:", 0);
addAlways("dramaHD", "+FQVShortVideoABTestHelper", "enableResolutionGlobalHistory", 1);

// 10. 隐藏书城发帖按钮
addAlways("postbtn", "+SSCommunityABTestHelper", "enableNewPostBookstoreEntranceV717", 0);
addAlways("postbtn", "SSBookStoreConfigAdapter", "solidifyBookstorePostEntrance", 0);
try {
  if (cls("SSBookStoreNestedTabView")) {
    hook("SSBookStoreNestedTabView", "showPublishButtonViewIfNeeded", (self, orig) => {
      if (pref("postbtn")) return;
      orig();
    });
    hook("SSBookStoreNestedTabView", "showCommunityPublishView", (self, orig) => {
      if (pref("postbtn")) return;
      orig();
    });
  }
} catch (e) {}

function sweepPost() {
  if (!pref("postbtn")) return;
  for (const cn of ["SSCommunityPublishButton", "SSCTCommunityPublishButton", "SSCommunityPublishGuideView"]) {
    try {
      const vs = views(cn) || [];
      for (const v of vs) {
        try { v.setHidden_(1); v.removeFromSuperview(); } catch (e) {}
      }
    } catch (e) {}
  }
}

// 11. 隐藏底部「福利」与「短剧」Tab（自动重新均分剩余按钮，不留空白）+ 隐藏左下角“继续观看”短剧浮窗
let cachedTabMeta = null;

function findTabBarVC(vc, depth) {
  if (!vc || depth > 5) return null;
  try {
    const cn = String(vc.class());
    if (cn === "SSTabBarController" || cn.includes("TabBarController")) return vc;
    const kids = vc.childViewControllers() || [];
    for (let i = 0; i < kids.length; i++) {
      const found = findTabBarVC(kids[i], depth + 1);
      if (found) return found;
    }
  } catch (e) {}
  return null;
}

function loadTabMeta() {
  if (cachedTabMeta && cachedTabMeta.length) return cachedTabMeta;
  try {
    const ws = views("UIWindow") || [];
    for (let wi = 0; wi < ws.length; wi++) {
      const rvc = ws[wi].rootViewController();
      const tbc = findTabBarVC(rvc, 0);
      if (!tbc) continue;
      const kids = tbc.childViewControllers() || [];
      if (!kids.length) continue;
      const meta = [];
      for (let i = 0; i < kids.length; i++) {
        const c = kids[i];
        let vcClass = "";
        let title = "";
        try { vcClass = String(c.class()); } catch (e) {}
        try {
          const ti = c.tabBarItem();
          if (ti && ti.title()) title = String(ti.title());
        } catch (e) {}
        const isWelfare = title.includes("福利") || title.includes("赚钱") || vcClass.includes("Welfare");
        const isDrama = title.includes("短剧") || title.includes("剧场") || vcClass.includes("VideoSeries") || vcClass.includes("ShortVideo");
        meta.push({ idx: i, title, vcClass, isWelfare, isDrama });
      }
      cachedTabMeta = meta;
      log("TabMeta:", meta.map(m => m.idx + ":" + (m.title || m.vcClass)).join(", "));
      return cachedTabMeta;
    }
  } catch (e) {}
  return null;
}

function collectTabButtons(root) {
  const result = [];
  let container = null;
  function walk(v, d) {
    if (!v || d > 3) return;
    try {
      const subs = v.subviews() || [];
      for (let i = 0; i < subs.length; i++) {
        const s = subs[i];
        const cn = String(s.class());
        if (cn === "SSTabBarTextButton" || cn.includes("TabBarTextButton")) {
          result.push(s);
          if (!container) container = v;
        } else {
          walk(s, d + 1);
        }
      }
    } catch (e) {}
  }
  walk(root, 0);
  return { buttons: result, container };
}

let inLayout = false;
function relayoutTabBar(tb) {
  if (!tb || inLayout) return;
  inLayout = true;
  try {
    const meta = loadTabMeta();
    const { buttons, container } = collectTabButtons(tb);
    if (!buttons.length) return;

    const items = buttons.map((btn, i) => {
      let tag = 0;
      try { tag = Number(btn.tag()) || 0; } catch (e) {}
      let f = [0, 0, 85, 40];
      try {
        const fr = btn.frame();
        if (Array.isArray(fr) && fr.length === 4) f = fr;
      } catch (e) {}
      return { btn, tag, fallbackIdx: i, frame: f };
    });
    const hasTags = items.every(it => it.tag >= 1000 && it.tag < 1020);
    if (hasTags) {
      items.sort((a, b) => a.tag - b.tag);
    } else {
      items.sort((a, b) => a.frame[0] - b.frame[0]);
    }

    const hideWelfare = !!pref("hideWelfare");
    const hideDrama = !!pref("hideDrama");

    const visible = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const idx = hasTags ? (it.tag - 1000) : i;
      const m = (meta && meta[idx]) ? meta[idx] : null;
      const shouldHide = !!(m && ((hideWelfare && m.isWelfare) || (hideDrama && m.isDrama)));
      try {
        it.btn.setHidden_(shouldHide ? 1 : 0);
        it.btn.setUserInteractionEnabled_(shouldHide ? 0 : 1);
      } catch (e) {}
      if (!shouldHide) visible.push(it);
    }

    if (!visible.length) return;

    let barW = device.width || 440;
    try {
      const cf = (container || tb).frame();
      if (Array.isArray(cf) && cf[2] > 100) barW = cf[2];
    } catch (e) {}

    const slotW = barW / visible.length;
    for (let k = 0; k < visible.length; k++) {
      const it = visible[k];
      const f = it.frame;
      const btnW = f[2] > 10 ? f[2] : 85;
      const targetX = k * slotW + (slotW - btnW) / 2;
      if (Math.abs(f[0] - targetX) > 0.5) {
        try { it.btn.setFrame_([targetX, f[1], f[2], f[3]]); } catch (e) {}
      }
    }
  } catch (e) {
    log("relayoutTabBar err:", String(e));
  } finally {
    inLayout = false;
  }
}

function sweepDramaFloat() {
  const hide = !!pref("hideDrama");
  try {
    const vs = views("SSShortVideoPlayIndicatorView") || [];
    for (const v of vs) {
      try { v.setHidden_(hide ? 1 : 0); } catch (e) {}
    }
  } catch (e) {}
}

function applyAllTabBars() {
  try {
    const tbs = views("SSTabBar") || [];
    for (let i = 0; i < tbs.length; i++) relayoutTabBar(tbs[i]);
  } catch (e) {}
  sweepDramaFloat();
}

// 提速：Hook SSTabBar 挂载与布局 + SSTabBarTextButton 加入父视图时立即触发，不再苦等定时扫描
try {
  if (cls("SSTabBar")) {
    hook("SSTabBar", "didMoveToWindow", (self, orig) => {
      orig();
      relayoutTabBar(self);
      after(0.02, () => relayoutTabBar(self));
    });
    hook("SSTabBar", "layoutSubviews", (self, orig) => {
      orig();
      relayoutTabBar(self);
      after(0.02, () => relayoutTabBar(self));
    });
  }
} catch (e) { log("SSTabBar hook err:", String(e)); }

let pendingBtnRelayout = false;
try {
  if (cls("SSTabBarTextButton")) {
    hook("SSTabBarTextButton", "didMoveToSuperview", (self, orig) => {
      orig();
      if (!pendingBtnRelayout) {
        pendingBtnRelayout = true;
        after(0.02, () => {
          pendingBtnRelayout = false;
          applyAllTabBars();
        });
      }
    });
  }
} catch (e) {}

try {
  if (cls("SSShortVideoPlayIndicatorView")) {
    hook("SSShortVideoPlayIndicatorView", "didMoveToWindow", (self, orig) => {
      orig();
      if (pref("hideDrama")) {
        try { self.setHidden_(1); } catch (e) {}
      }
    });
  }
} catch (e) {}

syncSwitches();
sweepPost();
applyAllTabBars();
after(0.1, applyAllTabBars);
after(0.3, () => { sweepPost(); applyAllTabBars(); });
after(0.8, applyAllTabBars);
after(2.0, () => { sweepPost(); applyAllTabBars(); });

onPrefs(() => {
  syncSwitches();
  sweepPost();
  applyAllTabBars();
});

log("FanqiePure v1.7.1 ready");
