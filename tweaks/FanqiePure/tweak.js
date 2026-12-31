// 番茄净化 Pure v1.6.1
// 修复原版 initWithFrame: 传参报错 + 增强7.5.1底栏视图/VC结构探测
log("FanqiePure v1.6.1 start");

function block(key, clsName, sel, val) {
  try {
    if (pref(key)) always(clsName, sel, val);
  } catch (e) {
    log("block err", clsName, sel, String(e));
  }
}

// 1. 去开屏广告
block("splash", "BDASplashBaseView", "show", 0);
try {
  hook("BDASplashControllerView", "splashViewReadyToShow", (self, orig) => {
    if (!pref("splash")) return orig();
    try { self.splashViewShowFinishedAnimation_(self.splashView()); } catch (e) {}
  });
} catch (e) {}

// 2. 去阅读页广告
block("reader", "BDReaderViewController", "tryGetInsertedVC:fromPageContext:toPageContext:", 0);
block("reader", "SSAdTopViewManager", "isAdFreeByVip", 1);
block("reader", "SSAdTopViewManager", "shouldShowTopView", 0);

// 3. 去弹窗广告
block("popup", "SSAdReaderAlertManager", "isAdFreeByVip", 1);
block("popup", "SSAdReaderAlertManager", "shouldShowWithCurPageContext:targetPageContext:", 0);

// 4. 去视频贴片广告
block("video", "SSAdVideoPatchAdapterImpl", "isAdFreeByVip", 1);
block("video", "SSAdVideoPatchAdapterImpl", "showVideoPatchAdViewIfNeed", 0);

// 5. 隐藏阅读器广告入口（改用无参 orig() 修复 CGRect 报错）
for (const cn of ["SSAdReaderCommonEntranceView", "SSAdReaderCommonNewEntranceView"]) {
  try {
    hook(cn, "didMoveToWindow", (self, orig) => {
      orig();
      if (pref("entrance")) {
        try { self.setHidden_(1); } catch (e) {}
      }
    });
  } catch (e) {}
}

// 6. 隐藏赚钱悬浮挂件
block("earn", "SSWelfareGoldCoinPendantView", "showInView:topMargin:bottomMargin:horizontalMargin:originCenter:", 0);
block("earn", "SSWelfareCircleGoldCoinBoxView", "showInView:", 0);
block("earn", "SSWelfareGlobalPendantManager", "tryShowPendant", 0);
block("earn", "SSWelfareGlobalPendantManager", "addHoverView", 0);
block("earn", "SSWelfareGlobalPendantManager", "triggerKmpPendantIfNeededWithAttachView:", 0);
block("earn", "SSWelfareShortVideoPendantManager", "tryShowPendant", 0);
block("earn", "SSWelfareShortVideoPendantManager", "addHoverView", 0);

// 7. 屏蔽短剧红包弹窗
block("redpacket", "SSWelfareRedPacketPopupAdapter", "showBigRedPacketWithParams:model:flowContext:completion:", 0);
block("redpacket", "SSWelfareRedPacketPopupAdapter", "redPacketViewShow:showType:", 0);
block("redpacket", "BDUGWelfareRedPacketManager", "showBigRedPacketWithModel:showBlock:completion:", 0);

// 8. 隐藏阅读器顶部得金币按钮
try {
  hook("SSReaderTopViewCoinBtnInsertObject", "getInsertViewSize", (self, orig) => {
    if (pref("coin")) return [0, 0];
    return orig();
  });
} catch (e) {}

// 9. 短剧高清保持
block("dramaHD", "FQVShortVideoSettingManager", "canUseHistoryResolution", 1);
block("dramaHD", "FQVShortVideoSettingManager", "cleanExpiredResolutionRecords", 0);
block("dramaHD", "FQVShortVideoSettingManager", "addSeriesIdToSetForResetResolution:", 0);
block("dramaHD", "+FQVShortVideoABTestHelper", "enableResolutionGlobalHistory", 1);

// 10. 隐藏书城发帖按钮
block("postbtn", "+SSCommunityABTestHelper", "enableNewPostBookstoreEntranceV717", 0);
block("postbtn", "SSBookStoreConfigAdapter", "solidifyBookstorePostEntrance", 0);
try {
  hook("SSBookStoreNestedTabView", "showPublishButtonViewIfNeeded", (self, orig) => {
    if (pref("postbtn")) return;
    orig();
  });
  hook("SSBookStoreNestedTabView", "showCommunityPublishView", (self, orig) => {
    if (pref("postbtn")) return;
    orig();
  });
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
sweepPost();
after(2, sweepPost);

// 11. 增强版底栏探测：同时扫描 rootViewController 树 + 屏幕底部140pt所有视图
function cname(o) {
  try { return o ? String(o.class()) : "null"; } catch (e) { return "?"; }
}
function rectOf(v) {
  try {
    const f = v.frame();
    if (Array.isArray(f) && f.length === 4) return f.map(n => Math.round(n));
  } catch (e) {}
  return null;
}
function dumpVC(vc, depth) {
  if (!vc || depth > 4) return;
  const pad = "  ".repeat(depth);
  let title = "";
  try { const t = vc.title(); if (t) title = " title=" + String(t); } catch (e) {}
  try {
    const ti = vc.tabBarItem();
    if (ti) {
      const tt = ti.title();
      if (tt) title += " tab=" + String(tt);
    }
  } catch (e) {}
  log("[TabProbe] VC" + pad + cname(vc) + title);
  try {
    const kids = vc.childViewControllers() || [];
    for (let i = 0; i < Math.min(kids.length, 10); i++) dumpVC(kids[i], depth + 1);
  } catch (e) {}
  try {
    const pv = vc.presentedViewController();
    if (pv) { log("[TabProbe] VC" + pad + "presented:"); dumpVC(pv, depth + 1); }
  } catch (e) {}
}

function getLabelText(v) {
  try { const t = v.text(); if (t) return String(t).trim(); } catch (e) {}
  try { const t = v.currentTitle(); if (t) return String(t).trim(); } catch (e) {}
  try { const t = v.accessibilityLabel(); if (t) return String(t).trim(); } catch (e) {}
  return "";
}

function walkBottom(v, winH, absY, depth, out) {
  if (!v || depth > 10 || out.length >= 60) return;
  try { if (v.isHidden && v.isHidden()) return; } catch (e) {}
  const f = rectOf(v);
  if (!f) return;
  const ny = absY + f[1];
  const cn = cname(v);
  const txt = getLabelText(v);
  // 处于屏幕底部 140pt 区域内
  if (ny >= winH - 140 && f[2] > 0 && f[3] > 0) {
    out.push("d" + depth + " " + cn + "[" + f[0] + "," + ny + "," + f[2] + "," + f[3] + "]" + (txt ? "{" + txt.slice(0, 12) + "}" : ""));
  }
  try {
    const subs = v.subviews() || [];
    for (let i = 0; i < subs.length; i++) {
      walkBottom(subs[i], winH, ny, depth + 1, out);
    }
  } catch (e) {}
}

function probeTabs(tag) {
  if (!pref("tabProbe")) return;
  try {
    const W = device.width || 440;
    const H = device.height || 956;
    const ws = views("UIWindow") || [];
    log("[TabProbe:" + tag + "] screen=" + W + "x" + H + " windows=" + ws.length);
    for (let wi = 0; wi < ws.length; wi++) {
      const w = ws[wi];
      const wf = rectOf(w) || [0, 0, W, H];
      log("[TabProbe:" + tag + "] Win#" + wi + " " + cname(w) + JSON.stringify(wf));
      try {
        const rvc = w.rootViewController();
        if (rvc) dumpVC(rvc, 0);
      } catch (e) {}
      const lines = [];
      walkBottom(w, wf[3] || H, 0, 0, lines);
      log("[TabProbe:" + tag + "] Win#" + wi + " bottomViews=" + lines.length);
      for (let i = 0; i < lines.length; i++) {
        log("[TabProbe:" + tag + "]  " + lines[i]);
      }
    }
  } catch (e) {
    log("[TabProbe:" + tag + "] err:", String(e));
  }
}

after(4, () => probeTabs("4s"));
after(10, () => probeTabs("10s"));
log("FanqiePure v1.6.1 ready");
