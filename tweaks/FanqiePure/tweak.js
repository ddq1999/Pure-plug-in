// 番茄净化 Pure v1.6
// 保留原版去广告/去悬浮球/去发帖功能 + 新增7.5.1底栏结构探测（用于下一步精准隐藏底部福利与短剧）
log("FanqiePure v1.6 start");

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
    if (!pref("splash")) return orig(self);
    try { self.splashViewShowFinishedAnimation_(self.splashView()); } catch (e) {}
  });
} catch (e) { log("splash hook err", String(e)); }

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

// 5. 隐藏阅读器广告入口
for (const cn of ["SSAdReaderCommonEntranceView", "SSAdReaderCommonNewEntranceView"]) {
  try {
    hook(cn, "initWithFrame:", (self, orig, frame) => {
      const r = orig(self, frame);
      if (pref("entrance") && r) r.setHidden_(1);
      return r;
    });
  } catch (e) { log("entrance hook err", cn, String(e)); }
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
  hook("FQReaderTopView", "configInsertObjs", (self, orig) => {
    orig(self);
    if (!pref("coin")) return;
    try {
      const objs = self.insertObjs();
      if (!objs) return;
      const kept = objs.filter(o => {
        const n = String(o.class());
        return !n.includes("CoinBtn") && !n.includes("AdGoldView");
      });
      if (kept.length !== objs.length) self.setInsertObjs_(kept);
    } catch (e) {}
  });
  hook("SSReaderTopViewCoinBtnInsertObject", "getInsertViewSize", (self, orig) => {
    if (pref("coin")) return [0, 0];
    return orig(self);
  });
} catch (e) { log("coin hook err", String(e)); }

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
    orig(self);
  });
  hook("SSBookStoreNestedTabView", "showCommunityPublishView", (self, orig) => {
    if (pref("postbtn")) return;
    orig(self);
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

// 11. 底栏结构只读探测（日志前缀 [TabProbe]）
function fmtRect(v) {
  try {
    const f = v.frame();
    if (Array.isArray(f) && f.length === 4) {
      return "[" + f.map(n => Math.round(n)).join(",") + "]";
    }
  } catch (e) {}
  return "";
}

function probeTabs() {
  if (!pref("tabProbe")) return;
  try {
    const tbs = views("UITabBar") || [];
    log("[TabProbe] UITabBar count=", tbs.length);
    for (const tb of tbs) {
      try {
        const subs = tb.subviews() || [];
        const info = subs.map(s => String(s.class()) + fmtRect(s)).join(" | ");
        log("[TabProbe] TB:", String(tb.class()) + fmtRect(tb), "subs:", info);
      } catch (e) {}
    }

    const keys = ["福利", "短剧", "剧场", "书城", "书架", "分类", "我的", "听书", "赚钱"];
    const lbs = views("UILabel") || [];
    log("[TabProbe] UILabel total=", lbs.length);
    const barDumped = new Set();

    for (const lb of lbs) {
      try {
        const t = String(lb.text() || "").trim();
        if (!keys.includes(t)) continue;
        let chain = [String(lb.class()) + fmtRect(lb)];
        let cur = lb;
        for (let i = 0; i < 6; i++) {
          try { cur = cur.superview(); } catch (e) { break; }
          if (!cur) break;
          const cname = String(cur.class());
          const rect = fmtRect(cur);
          let tag = cname + rect;
          try {
            const nr = cur.nextResponder();
            if (nr) {
              const nrc = String(nr.class());
              if (nrc.includes("Controller")) tag += "(" + nrc + ")";
            }
          } catch (e) {}
          chain.push(tag);

          // 如果这层宽度接近屏幕宽且高度<=120，大概率就是底栏容器，把它的直接子视图也打印出来
          try {
            const f = cur.frame();
            if (Array.isArray(f) && f[2] >= (device.width || 320) * 0.8 && f[3] > 30 && f[3] <= 120 && !barDumped.has(cname + rect)) {
              barDumped.add(cname + rect);
              const subs = cur.subviews() || [];
              log("[TabProbe] BarSubs", cname + rect, "=>", subs.map(s => String(s.class()) + fmtRect(s)).join(" | "));
            }
          } catch (e) {}
        }
        log("[TabProbe] Label[" + t + "]:", chain.join(" -> "));
      } catch (e) {}
    }
  } catch (e) {
    log("[TabProbe] err:", String(e));
  }
}

after(3, probeTabs);
log("FanqiePure v1.6 ready");
