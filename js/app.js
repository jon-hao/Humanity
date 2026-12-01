(function () {
  const els = {
    login: document.getElementById("loginView"),
    app: document.getElementById("appView"),
    fav: document.getElementById("favView"),
    loginForm: document.getElementById("loginForm"),
    loginBtn: document.getElementById("loginBtn"),
    loginErr: document.getElementById("loginErr"),
    email: document.getElementById("email"),
    password: document.getElementById("password"),
    q: document.getElementById("q"),
    searchClear: document.getElementById("searchClear"),
    sourceSelect: document.getElementById("sourceSelect"),
    searchForm: document.getElementById("searchForm"),
    results: document.getElementById("results"),
    status: document.getElementById("status"),
    pager: document.getElementById("pager"),
    pagePrev: document.getElementById("pagePrev"),
    pageNext: document.getElementById("pageNext"),
    pageLabel: document.getElementById("pageLabel"),
    profileBtn: document.getElementById("profileBtn"),
    backBtn: document.getElementById("backBtn"),
    favList: document.getElementById("favList"),
    actorList: document.getElementById("actorList"),
    addActorBtn: document.getElementById("addActorBtn"),
    favManageBtn: document.getElementById("favManageBtn"),
    favManageBar: document.getElementById("favManageBar"),
    favDeleteSelected: document.getElementById("favDeleteSelected"),
    favManageDone: document.getElementById("favManageDone"),
    actorModal: document.getElementById("actorModal"),
    actorModalClose: document.getElementById("actorModalClose"),
    actorSearchInput: document.getElementById("actorSearchInput"),
    actorSearchResults: document.getElementById("actorSearchResults"),
    actorAddTyped: document.getElementById("actorAddTyped"),
    logoutBtn: document.getElementById("logoutBtn"),
    appScroll: document.getElementById("appScroll"),
    favScroll: document.getElementById("favScroll"),
    ptrApp: document.getElementById("ptrApp"),
    ptrFav: document.getElementById("ptrFav"),
    loginLang: document.getElementById("loginLangSelect"),
    lang: document.getElementById("langSelect"),
    themeBtn: document.getElementById("themeBtn"),
    loginThemeBtn: document.getElementById("loginThemeBtn"),
    showPwdForm: document.getElementById("showPwdForm"),
    pwdForm: document.getElementById("pwdForm"),
    pwdEmail: document.getElementById("pwdEmail"),
    pwdCurrent: document.getElementById("pwdCurrent"),
    pwdNew: document.getElementById("pwdNew"),
    pwdConfirm: document.getElementById("pwdConfirm"),
    pwdSave: document.getElementById("pwdSave"),
    pwdErr: document.getElementById("pwdErr"),
    backToLogin: document.getElementById("backToLogin"),
    playModal: document.getElementById("playModal"),
    playFrame: document.getElementById("playFrame"),
  };

  let sourceCtl = null;
  let loginLangCtl = null;
  let langCtl = null;
  let loggingIn = false;
  let page = 1;
  let hasMore = false;
  let lastQuery = "";
  let feedLoaded = false;
  let syncingUrl = false;
  let sourceOptions = [];
  const PLAY_STORE_PREFIX = "humanity-play:";
  const SOURCE_STORE_KEY = "humanity-sources";
  let favManage = false;
  let favActorsCache = [];
  let favVideosCache = [];
  let actorSearchTimer = null;
  let actorSearchQuery = "";

  function readCachedSources() {
    try {
      const raw = localStorage.getItem(SOURCE_STORE_KEY);
      if (!raw) return null;
      return String(raw).trim() || null;
    } catch (_) {
      return null;
    }
  }

  function writeCachedSources(val) {
    try {
      const channels = sourceOptions
        .map((o) => o.value)
        .filter((v) => v && v !== "all");
      if (!channels.length) return;
      let s = Array.isArray(val)
        ? val.filter((x) => x && x !== "all" && channels.includes(x)).join(",")
        : String(val || "");
      if (!s || s === "all") s = channels.join(",");
      else {
        const parts = s
          .split(/[,+|]/)
          .map((x) => x.trim())
          .filter((x) => channels.includes(x));
        s = parts.length ? parts.join(",") : channels.join(",");
      }
      localStorage.setItem(SOURCE_STORE_KEY, s);
    } catch (_) {}
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function langOptions() {
    return [
      { value: "zh", label: "简体中文" },
      { value: "zh-TW", label: "繁體中文" },
      { value: "en", label: "English" },
    ];
  }

  function applyTheme() {
    const theme = window.HumanityState.theme || "dark";
    document.documentElement.setAttribute("data-theme", theme);
    const title =
      theme === "dark" ? window.ht("themeLight") : window.ht("themeDark");
    [els.themeBtn, els.loginThemeBtn].forEach((btn) => {
      if (!btn) return;
      btn.title = title;
      btn.setAttribute("aria-label", title);
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#f2eee8" : "#0c0f14");
  }

  function toggleTheme() {
    window.HumanityState.theme =
      window.HumanityState.theme === "dark" ? "light" : "dark";
    localStorage.setItem("humanity-theme", window.HumanityState.theme);
    applyTheme();
  }

  function applyLang() {
    const lang = window.HumanityState.lang || "zh";
    document.documentElement.lang =
      lang === "zh-TW" ? "zh-TW" : lang === "en" ? "en" : "zh-CN";
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      node.textContent = window.ht(node.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
      node.placeholder = window.ht(node.getAttribute("data-i18n-placeholder"));
    });
    if (els.q) els.q.placeholder = window.ht("search");
    if (els.searchClear) {
      const label = window.ht("clearSearch");
      els.searchClear.title = label;
      els.searchClear.setAttribute("aria-label", label);
    }
    if (els.profileBtn) {
      els.profileBtn.title = window.ht("profile");
      els.profileBtn.setAttribute("aria-label", window.ht("profile"));
    }
    if (els.backBtn) {
      els.backBtn.title = window.ht("back");
      els.backBtn.setAttribute("aria-label", window.ht("back"));
    }
    if (loginLangCtl) loginLangCtl.refresh(langOptions(), lang);
    if (langCtl) langCtl.refresh(langOptions(), lang);
    applyTheme();
    updatePager();
  }

  function setLang(v) {
    window.HumanityState.lang = v || "zh";
    localStorage.setItem("humanity-lang", window.HumanityState.lang);
    applyLang();
  }

  function wirePwdToggles(root) {
    (root || document).querySelectorAll("[data-pwd-toggle]").forEach((btn) => {
      if (btn.dataset.wired) return;
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => {
        const wrap = btn.closest(".pwd-wrap");
        const input = wrap && wrap.querySelector("input");
        if (!input) return;
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        const eyeShow = btn.querySelector(".pwd-eye-show");
        const eyeHide = btn.querySelector(".pwd-eye-hide");
        if (eyeShow) eyeShow.hidden = show;
        if (eyeHide) eyeHide.hidden = !show;
        btn.setAttribute(
          "aria-label",
          show ? window.ht("hidePassword") : window.ht("showPassword")
        );
      });
    });
  }

  function showLoginCard() {
    if (els.loginForm) els.loginForm.hidden = false;
    if (els.pwdForm) els.pwdForm.hidden = true;
    if (els.pwdErr) els.pwdErr.textContent = "";
  }

  function showPwdCard() {
    if (els.loginForm) els.loginForm.hidden = true;
    if (els.pwdForm) els.pwdForm.hidden = false;
    if (els.loginErr) els.loginErr.textContent = "";
    if (els.pwdEmail && els.email && !els.pwdEmail.value) {
      els.pwdEmail.value = els.email.value;
    }
  }

  function sourceValue() {
    return (
      (sourceCtl && sourceCtl.value) ||
      (els.sourceSelect && els.sourceSelect.dataset.value) ||
      "all"
    );
  }

  function sourceValues() {
    if (sourceCtl && Array.isArray(sourceCtl.values)) return sourceCtl.values;
    const raw = sourceValue();
    if (!raw || raw === "all") return ["all"];
    return String(raw)
      .split(/[,+|]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function show(view) {
    const map = { login: els.login, app: els.app, fav: els.fav };
    Object.keys(map).forEach((k) => {
      const el = map[k];
      if (!el) return;
      const on = k === view;
      el.hidden = !on;
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-hidden", on ? "false" : "true");
    });
  }

  function readRoute() {
    const sp = new URLSearchParams(location.search);
    const q = (sp.get("query") || sp.get("q") || "").trim();
    const pg = Math.max(1, Number(sp.get("page")) || 1);
    const source = (sp.get("source") || "").trim().toLowerCase();
    return { q, page: pg, source };
  }

  function writeRoute(q, pg, replace) {
    const sp = new URLSearchParams();
    const query = String(q || "").trim();
    const pageNo = Math.max(1, Number(pg) || 1);
    if (query) sp.set("query", query);
    if (pageNo > 1) sp.set("page", String(pageNo));
    const src = sourceValue();
    if (src && src !== "all") sp.set("source", src);
    const qs = sp.toString();
    const next = location.pathname + (qs ? "?" + qs : "") + location.hash;
    const cur = location.pathname + location.search + location.hash;
    if (next === cur) return;
    syncingUrl = true;
    if (replace) history.replaceState(null, "", next);
    else history.pushState(null, "", next);
    syncingUrl = false;
  }

  function stashPlay(item) {
    const payload = JSON.stringify({
      id: item.id,
      page: item.url || null,
      embed: item.embed || null,
      source: item.source || null,
      title: item.title || null,
      poster: item.thumb || null,
      preview: item.preview || null,
      duration: item.duration || null,
      quality: item.quality || null,
      at: Date.now(),
    });
    // 新标签页读不到 sessionStorage，必须用 localStorage
    try {
      localStorage.setItem(PLAY_STORE_PREFIX + item.id, payload);
    } catch (_) {}
    try {
      sessionStorage.setItem(PLAY_STORE_PREFIX + item.id, payload);
    } catch (_) {}
  }

  function captureSafeArea() {
    try {
      const probe = document.createElement("div");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText =
        "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;" +
        "padding-top:env(safe-area-inset-top);" +
        "padding-right:env(safe-area-inset-right);" +
        "padding-bottom:env(safe-area-inset-bottom);" +
        "padding-left:env(safe-area-inset-left);";
      document.body.appendChild(probe);
      const cs = getComputedStyle(probe);
      const insets = {
        top: parseFloat(cs.paddingTop) || 0,
        right: parseFloat(cs.paddingRight) || 0,
        bottom: parseFloat(cs.paddingBottom) || 0,
        left: parseFloat(cs.paddingLeft) || 0,
      };
      probe.remove();
      // 移动端状态栏高度兜底：env 偶发为 0 时按钮仍会被裁切
      const narrow = Math.min(window.innerWidth, window.innerHeight) <= 900;
      if (narrow) {
        insets.top = Math.max(insets.top, 54);
        insets.bottom = Math.max(insets.bottom, 28);
        insets.left = Math.max(insets.left, 16);
        insets.right = Math.max(insets.right, 16);
      }
      localStorage.setItem("humanity-safe-area", JSON.stringify(insets));
      return insets;
    } catch (_) {
      return null;
    }
  }

  function playerUrl(item) {
    stashPlay(item);
    const sa = captureSafeArea() || { top: 54, right: 16, bottom: 28, left: 16 };
    const u = new URL("player.html", location.href);
    u.searchParams.set("v", "42");
    u.searchParams.set(
      "sa",
      [sa.top, sa.right, sa.bottom, sa.left]
        .map((n) => String(Math.round(Number(n) || 0)))
        .join(",")
    );
    if (item.id) u.searchParams.set("id", item.id);
    if (item.title) u.searchParams.set("title", item.title);
    return u.href;
  }

  function isCompactMobile() {
    const short = Math.min(window.innerWidth || 0, window.innerHeight || 0);
    return short > 0 && short <= 900;
  }

  async function lockPlayLandscape() {
    if (!isCompactMobile()) return false;
    const target = els.playModal || document.documentElement;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (target.requestFullscreen) {
          await target.requestFullscreen({ navigationUI: "hide" });
        } else if (target.webkitRequestFullscreen) {
          target.webkitRequestFullscreen();
        }
      }
    } catch (_) {}
    try {
      const orient = screen.orientation;
      if (orient && typeof orient.lock === "function") {
        await orient.lock("landscape");
        document.documentElement.dataset.playOrient = "locked";
        return true;
      }
    } catch (_) {}
    document.documentElement.dataset.playOrient = "pending";
    return false;
  }

  async function unlockPlayLandscape() {
    try {
      if (screen.orientation && typeof screen.orientation.unlock === "function") {
        screen.orientation.unlock();
      }
    } catch (_) {}
    delete document.documentElement.dataset.playOrient;
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (
        document.webkitFullscreenElement &&
        document.webkitExitFullscreen
      ) {
        document.webkitExitFullscreen();
      }
    } catch (_) {}
  }

  async function openPlayModal(item) {
    if (!els.playModal || !els.playFrame) {
      window.open(playerUrl(item), "_blank", "noopener");
      return;
    }
    const href = playerUrl(item);
    els.playFrame.src = href;
    els.playModal.hidden = false;
    els.playModal.classList.add("is-open");
    els.playModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("play-open");
    // 用户点击进播放：在手势栈内请求系统横屏（Android 等有效；iOS 无 lock API）
    await lockPlayLandscape();
  }

  function closePlayModal() {
    if (!els.playModal) return;
    unlockPlayLandscape();
    els.playModal.classList.remove("is-open");
    els.playModal.hidden = true;
    els.playModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("play-open");
    if (els.playFrame) {
      try {
        els.playFrame.src = "about:blank";
      } catch (_) {
        els.playFrame.removeAttribute("src");
      }
    }
  }

  function actorAvatarHtml(thumb, name) {
    if (thumb) {
      return `<img class="actor-avatar" src="${escapeHtml(thumb)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />`;
    }
    const ch = String(name || "?").trim().charAt(0).toUpperCase() || "?";
    return `<span class="actor-avatar placeholder" aria-hidden="true">${escapeHtml(ch)}</span>`;
  }

  function cardHtml(item, opts) {
    const thumb = item.thumb || "";
    const preview = item.preview || thumb;
    const saved = opts && opts.saved;
    const manage = opts && opts.manage;
    const channel = item.sourceLabel || item.source || "";
    const duration = item.duration ? String(item.duration) : "";
    const quality = item.quality ? String(item.quality) : "";
    const manageBits = manage
      ? `<span class="drag-handle" data-drag-handle aria-label="${escapeHtml(
          window.ht("dragHandle")
        )}">⋮⋮</span><input type="checkbox" class="fav-check" data-fav-select aria-label="select" />`
      : "";
    return `<article class="card${manage ? " fav-manage" : ""}" data-id="${escapeHtml(item.id)}">
      ${manageBits}
      <button type="button" class="thumb-btn" data-open data-thumb="${escapeHtml(
        thumb
      )}" data-preview="${escapeHtml(preview)}">
        <img src="${escapeHtml(thumb)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fallback />
        <span class="src-tag">${escapeHtml(channel)}</span>
        ${
          quality
            ? `<span class="quality-badge">${escapeHtml(quality)}</span>`
            : ""
        }
        ${
          duration
            ? `<span class="duration-badge">${escapeHtml(duration)}</span>`
            : ""
        }
      </button>
      <div class="card-body">
        <h3 class="title">${escapeHtml(item.title || "")}</h3>
        <div class="card-actions">
          ${
            manage
              ? ""
              : `<button type="button" class="btn ${saved ? "danger" : ""}" data-fav>${
                  saved ? window.ht("unsave") : window.ht("save")
                }</button>`
          }
          <button type="button" class="btn ghost btn-open" data-open-tab title="${escapeHtml(
            window.ht("openWindow")
          )}" aria-label="${escapeHtml(window.ht("openWindow"))}">↗</button>
        </div>
      </div>
    </article>`;
  }

  function wireThumbFallback(root) {
    root.querySelectorAll("img[data-fallback]").forEach((img) => {
      if (img.dataset.fbWired) return;
      img.dataset.fbWired = "1";
      const btn = img.closest(".thumb-btn");
      const primary = img.getAttribute("src") || "";
      const preview = (btn && btn.getAttribute("data-preview")) || "";
      const queue = [];
      const seen = new Set();
      function pushAlt(u) {
        const s = String(u || "").trim();
        if (!s || seen.has(s) || s === primary) return;
        seen.add(s);
        queue.push(s);
      }
      if (/THUMBNUM/i.test(primary)) {
        ["16", "9", "8", "1", "15", "5"].forEach((n) =>
          pushAlt(primary.replace(/THUMBNUM/gi, n))
        );
      }
      // ei.phncdn 帧号：... )0.jpg → 试其它帧
      const frame = primary.match(/^(.*\))(\d+)(\.jpe?g)(\?[^#]*)?(#.*)?$/i);
      if (frame) {
        [1, 8, 9, 16, 5, 0].forEach((n) => {
          if (String(n) === frame[2]) return;
          pushAlt(
            frame[1] + n + frame[3] + (frame[4] || "") + (frame[5] || "")
          );
        });
      }
      // 仅当预览是静态图时才可作封面兜底（不要用 webm）
      if (/\.(jpe?g|png|webp)(\?|#|$)/i.test(preview)) pushAlt(preview);
      // 切勿去掉 ?hash=&validto= 等签名参数，否则 CDN 直接 403

      let primaryRetries = 0;
      if (!primary) {
        img.classList.add("thumb-broken");
        if (btn) btn.classList.add("no-thumb");
        return;
      }

      img.addEventListener("error", function onErr() {
        const cur = img.getAttribute("src") || "";
        if (cur === primary && primaryRetries < 1) {
          primaryRetries += 1;
          img.removeAttribute("src");
          requestAnimationFrame(() => {
            img.src = primary;
          });
          return;
        }
        if (queue.length) {
          img.src = queue.shift();
          return;
        }
        img.removeEventListener("error", onErr);
        img.removeAttribute("src");
        img.classList.add("thumb-broken");
        if (btn) btn.classList.add("no-thumb");
      });
    });
  }

  function pageLabelText(pg) {
    const unit = window.ht("pageUnit");
    const p = Math.max(1, Number(pg) || 1);
    const prefix = window.ht("page") + " " + p;
    return unit ? prefix + " " + unit : prefix;
  }

  function updatePager() {
    if (!els.pager) return;
    const showPager = feedLoaded && (page > 1 || hasMore);
    els.pager.hidden = !showPager;
    if (els.pageLabel) {
      els.pageLabel.textContent = pageLabelText(page);
    }
    if (els.pagePrev) els.pagePrev.disabled = page <= 1;
    if (els.pageNext) els.pageNext.disabled = !hasMore;
  }

  function wireCards(root, items, mode) {
    const byId = Object.fromEntries(items.map((i) => [i.id, i]));
    root.querySelectorAll(".card").forEach((card) => {
      const item = byId[card.dataset.id];
      if (!item) return;
      card.querySelectorAll("[data-open]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          openPlayModal(item);
        });
      });
      const tabBtn = card.querySelector("[data-open-tab]");
      if (tabBtn) {
        tabBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          window.open(playerUrl(item), "_blank", "noopener");
        });
      }
      const favBtn = card.querySelector("[data-fav]");
      if (favBtn) {
        favBtn.addEventListener("click", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          try {
            if (mode === "fav") {
              await window.HumanityAPI.removeFavorite(item.id);
              card.remove();
            } else if (favBtn.classList.contains("danger")) {
              await window.HumanityAPI.removeFavorite(item.id);
              favBtn.classList.remove("danger");
              favBtn.textContent = window.ht("save");
            } else {
              await window.HumanityAPI.addFavorite(item);
              favBtn.classList.add("danger");
              favBtn.textContent = window.ht("unsave");
            }
          } catch (err) {
            alert(String(err.message || err));
            if (err.code === 401) boot();
          }
        });
      }
    });
    wireThumbFallback(root);
    window.HumanityPreview.bind(root);
  }

  async function runSearch(ev, opts) {
    if (ev) ev.preventDefault();
    const o = opts || {};
    if (o.q != null && els.q) els.q.value = String(o.q);
    syncSearchClear();
    const q = els.q.value.trim();
    const reset = o.reset !== false;
    const fromUrl = o.fromUrl;
    if (reset) page = 1;
    lastQuery = q;
    feedLoaded = true;
    if (!fromUrl) writeRoute(q, page, !!o.replaceUrl);
    els.status.textContent = "…";
    els.results.innerHTML = '<div class="skel"></div>'.repeat(8);
    updatePager();
    try {
      const d = await window.HumanityAPI.search(q, sourceValue(), page);
      const items = (d && d.items) || [];
      hasMore = !!(d && d.hasMore);
      if (!items.length) {
        const errBits =
          d && d.errors
            ? Object.entries(d.errors)
                .map(([k, v]) => k + ": " + v)
                .join(" · ")
            : "";
        els.results.innerHTML =
          '<div class="empty">—</div>' +
          (errBits
            ? "<div class='empty tiny'>" + escapeHtml(errBits) + "</div>"
            : "");
        els.status.textContent = "";
        updatePager();
        return;
      }
      const modeLabel = q ? "" : window.ht("recommended") + " · ";
      els.status.textContent =
        modeLabel +
        items.length +
        " " +
        window.ht("results") +
        " · " +
        pageLabelText(page) +
        (d.errors ? window.ht("partial") : "");
      els.results.innerHTML = items.map((i) => cardHtml(i)).join("");
      wireCards(els.results, items, "search");
      updatePager();
      if (els.appScroll) els.appScroll.scrollTop = 0;
    } catch (err) {
      els.results.innerHTML =
        '<div class="empty">' + escapeHtml(err.message || err) + "</div>";
      els.status.textContent = "";
      hasMore = false;
      updatePager();
      if (err.code === 401) boot();
    }
  }

  function renderActors(actors) {
    if (!els.actorList) return;
    const list = Array.isArray(actors) ? actors : [];
    favActorsCache = list;
    if (!list.length) {
      els.actorList.innerHTML =
        '<div class="empty actor-empty">' +
        escapeHtml(window.ht("noActors")) +
        "</div>";
      return;
    }
    els.actorList.innerHTML = list
      .map((a) => {
        const name = a.name || "";
        const drag = favManage
          ? `<button type="button" class="drag-handle" data-drag-handle aria-label="${escapeHtml(
              window.ht("dragHandle")
            )}">⋮⋮</button><input type="checkbox" class="fav-check" data-fav-select />`
          : "";
        const removeBtn = favManage
          ? ""
          : `<button type="button" class="actor-remove" data-actor-remove aria-label="${escapeHtml(
              window.ht("unsave")
            )}">×</button>`;
        return `<div class="actor-chip${favManage ? " fav-manage" : ""}" data-id="${escapeHtml(
          a.id || name
        )}" data-name="${escapeHtml(name)}">
            ${drag}
            ${actorAvatarHtml(a.thumb, name)}
            <button type="button" class="actor-name" data-actor-search>${escapeHtml(name)}</button>
            ${removeBtn}
          </div>`;
      })
      .join("");
  if (!favManage) {
      els.actorList.querySelectorAll("[data-actor-search]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const chip = btn.closest(".actor-chip");
          const name = (chip && chip.getAttribute("data-name")) || btn.textContent;
          searchActor(name);
        });
      });
      els.actorList.querySelectorAll("[data-actor-remove]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const chip = btn.closest(".actor-chip");
          const name = chip && chip.getAttribute("data-name");
          if (!name) return;
          try {
            await window.HumanityAPI.removeActor(name);
            await openFavorites();
          } catch (err) {
            alert(String(err.message || err));
            if (err.code === 401) boot();
          }
        });
      });
    } else {
      wireReorderList(els.actorList, ".actor-chip", "actors");
    }
  }

  function renderFavVideos(items) {
    favVideosCache = Array.isArray(items) ? items : [];
    if (!items.length) {
      els.favList.innerHTML =
        '<div class="empty">' + escapeHtml(window.ht("noFavorites")) + "</div>";
      return;
    }
    els.favList.innerHTML = items
      .map((i) => cardHtml(i, { saved: true, manage: favManage }))
      .join("");
    wireCards(els.favList, items, "fav");
    if (favManage) wireReorderList(els.favList, ".card", "videos");
  }

  function setFavManage(on) {
    favManage = !!on;
    if (els.fav) els.fav.classList.toggle("fav-managing", favManage);
    if (els.favManageBar) els.favManageBar.hidden = !favManage;
    if (els.favManageBtn) els.favManageBtn.classList.toggle("is-on", favManage);
    if (favManage && els.ptrFav) {
      els.ptrFav.hidden = true;
      els.ptrFav.style.setProperty("--ptr-y", "0px");
    }
    renderActors(favActorsCache);
    renderFavVideos(favVideosCache);
  }

  function selectedFavNodes(root, sel) {
    return [...root.querySelectorAll(sel)].filter((el) => {
      const cb = el.querySelector("[data-fav-select]");
      return cb && cb.checked;
    });
  }

  function wireReorderList(root, itemSel, kind) {
    if (!root) return;
    let dragEl = null;
    let placeholder = null;
    let offsetX = 0;
    let offsetY = 0;
    let pointerId = null;
    let saving = false;

    function itemKey(node) {
      return kind === "actors"
        ? node.getAttribute("data-name")
        : node.getAttribute("data-id");
    }

    function clearDragStyles(el) {
      if (!el) return;
      el.classList.remove("is-dragging");
      el.style.position = "";
      el.style.left = "";
      el.style.top = "";
      el.style.width = "";
      el.style.height = "";
      el.style.zIndex = "";
      el.style.transform = "";
      el.style.margin = "";
      el.style.pointerEvents = "";
    }

    function movePlaceholder(clientX, clientY) {
      if (!placeholder) return;
      const others = [...root.querySelectorAll(itemSel)].filter(
        (c) => c !== dragEl && c !== placeholder
      );
      let over = null;
      for (const c of others) {
        const r = c.getBoundingClientRect();
        if (
          clientX >= r.left &&
          clientX <= r.right &&
          clientY >= r.top &&
          clientY <= r.bottom
        ) {
          over = c;
          break;
        }
      }
      if (!over) return;

      const r = over.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const bandX = Math.max(12, r.width * 0.2);
      const bandY = Math.max(12, r.height * 0.2);

      let side = null;
      if (clientX < cx - bandX) side = "before";
      else if (clientX > cx + bandX) side = "after";
      else if (clientY < cy - bandY) side = "before";
      else if (clientY > cy + bandY) side = "after";
      else return;

      if (side === "before") {
        if (placeholder.nextElementSibling !== over) {
          root.insertBefore(placeholder, over);
        }
      } else if (over.nextElementSibling !== placeholder) {
        if (over.nextElementSibling) {
          root.insertBefore(placeholder, over.nextElementSibling);
        } else {
          root.appendChild(placeholder);
        }
      }
    }

    async function persistOrder() {
      const ids = [...root.querySelectorAll(itemSel)]
        .filter((n) => n !== placeholder)
        .map(itemKey)
        .filter(Boolean);
      if (!ids.length || saving) return;
      saving = true;
      try {
        await window.HumanityAPI.reorderFavorites(kind, ids);
        if (kind === "actors") {
          const map = Object.fromEntries(
            favActorsCache.map((a) => [a.id || a.name, a])
          );
          favActorsCache = ids
            .map((id) => map[id] || map[actorSk(id)])
            .filter(Boolean);
        } else {
          const map = Object.fromEntries(favVideosCache.map((v) => [v.id, v]));
          favVideosCache = ids.map((id) => map[id]).filter(Boolean);
        }
      } catch (err) {
        alert(String(err.message || err));
        if (err.code === 401) boot();
        await openFavorites();
      } finally {
        saving = false;
      }
    }

    function commitDrag() {
      if (!dragEl) return;
      if (placeholder) {
        root.insertBefore(dragEl, placeholder);
        placeholder.remove();
        placeholder = null;
      }
      clearDragStyles(dragEl);
      dragEl = null;
      pointerId = null;
      persistOrder();
    }

    function cancelDrag() {
      if (!dragEl) return;
      if (placeholder) {
        root.insertBefore(dragEl, placeholder);
        placeholder.remove();
        placeholder = null;
      }
      clearDragStyles(dragEl);
      dragEl = null;
      pointerId = null;
    }

    root.querySelectorAll(itemSel).forEach((el) => {
      const handle = el.querySelector("[data-drag-handle]");
      if (!handle || handle.dataset.dragWired) return;
      handle.dataset.dragWired = "1";
      handle.setAttribute("draggable", "false");

      handle.addEventListener(
        "touchstart",
        (e) => {
          e.preventDefault();
          e.stopPropagation();
        },
        { passive: false }
      );

      handle.addEventListener("pointerdown", (e) => {
        if (!favManage || dragEl) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = el.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        pointerId = e.pointerId;
        dragEl = el;

        placeholder = el.cloneNode(true);
        placeholder.classList.add("is-drag-placeholder");
        placeholder.removeAttribute("data-id");
        placeholder.removeAttribute("data-name");
        placeholder.style.height = rect.height + "px";
        placeholder.style.width = rect.width + "px";
        root.insertBefore(placeholder, el);

        el.classList.add("is-dragging");
        el.style.position = "fixed";
        el.style.left = rect.left + "px";
        el.style.top = rect.top + "px";
        el.style.width = rect.width + "px";
        el.style.height = rect.height + "px";
        el.style.zIndex = "80";
        el.style.margin = "0";
        el.style.transform = "scale(1.03)";
        el.style.pointerEvents = "none";
        document.body.appendChild(el);

        try {
          handle.setPointerCapture(e.pointerId);
        } catch (_) {}
      });

      handle.addEventListener("pointermove", (e) => {
        if (!dragEl || pointerId !== e.pointerId) return;
        e.preventDefault();
        dragEl.style.left = e.clientX - offsetX + "px";
        dragEl.style.top = e.clientY - offsetY + "px";
        movePlaceholder(e.clientX, e.clientY);
      });

      handle.addEventListener("pointerup", (e) => {
        if (!dragEl || (pointerId != null && e.pointerId !== pointerId)) return;
        try {
          if (handle.hasPointerCapture && handle.hasPointerCapture(e.pointerId)) {
            handle.releasePointerCapture(e.pointerId);
          }
        } catch (_) {}
        commitDrag();
      });

      handle.addEventListener("pointercancel", () => {
        cancelDrag();
      });
    });
  }

  function actorSk(name) {
    return String(name || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function closeActorModal() {
    if (!els.actorModal) return;
    els.actorModal.hidden = true;
    els.actorModal.setAttribute("aria-hidden", "true");
    if (els.actorSearchInput) els.actorSearchInput.value = "";
    if (els.actorSearchResults) els.actorSearchResults.innerHTML = "";
    if (els.actorAddTyped) els.actorAddTyped.hidden = true;
    actorSearchQuery = "";
    if (actorSearchTimer) {
      clearTimeout(actorSearchTimer);
      actorSearchTimer = null;
    }
  }

  function openActorModal() {
    if (!els.actorModal) return;
    els.actorModal.hidden = false;
    els.actorModal.setAttribute("aria-hidden", "false");
    if (els.actorSearchInput) {
      els.actorSearchInput.value = "";
      els.actorSearchInput.focus();
    }
    if (els.actorSearchResults) els.actorSearchResults.innerHTML = "";
    if (els.actorAddTyped) els.actorAddTyped.hidden = true;
    actorSearchQuery = "";
  }

  async function runActorSearch(q) {
    const query = String(q || "").trim();
    actorSearchQuery = query;
    if (!els.actorSearchResults) return;
    if (!query) {
      els.actorSearchResults.innerHTML = "";
      if (els.actorAddTyped) els.actorAddTyped.hidden = true;
      return;
    }
    els.actorSearchResults.innerHTML = '<div class="empty tiny">…</div>';
    try {
      const d = await window.HumanityAPI.searchActors(query);
      if (query !== actorSearchQuery) return;
      const hits = (d && d.actors) || [];
      if (!hits.length) {
        els.actorSearchResults.innerHTML =
          '<div class="empty tiny">—</div>';
      } else {
        els.actorSearchResults.innerHTML = hits
          .map(
            (h) =>
              `<button type="button" class="actor-search-hit" data-name="${escapeHtml(
                h.name || ""
              )}" data-thumb="${escapeHtml(h.thumb || "")}">
              ${actorAvatarHtml(h.thumb, h.name)}
              <span>${escapeHtml(h.name || "")}</span>
            </button>`
          )
          .join("");
        els.actorSearchResults.querySelectorAll(".actor-search-hit").forEach((btn) => {
          btn.addEventListener("click", () => pickActorFromSearch(btn));
        });
      }
      if (els.actorAddTyped) {
        els.actorAddTyped.hidden = false;
        els.actorAddTyped.textContent =
          window.ht("addAsTyped") + ': "' + query + '"';
      }
    } catch (err) {
      if (query !== actorSearchQuery) return;
      els.actorSearchResults.innerHTML =
        '<div class="empty tiny">' + escapeHtml(err.message || err) + "</div>";
      if (els.actorAddTyped) {
        els.actorAddTyped.hidden = false;
        els.actorAddTyped.textContent =
          window.ht("addAsTyped") + ': "' + query + '"';
      }
      if (err.code === 401) boot();
    }
  }

  async function pickActorFromSearch(node) {
    const name = (node && node.getAttribute("data-name")) || "";
    const thumb = (node && node.getAttribute("data-thumb")) || "";
    if (!name) return;
    try {
      await window.HumanityAPI.addActor(name, thumb || undefined);
      closeActorModal();
      await openFavorites();
    } catch (err) {
      alert(String(err.message || err));
      if (err.code === 401) boot();
    }
  }

  function searchActor(name) {
    const q = String(name || "").trim();
    if (!q) return;
    show("app");
    closeActorModal();
    els.q.value = q;
    page = 1;
    runSearch(null, { reset: true });
  }

  async function openFavorites() {
    show("fav");
    closeActorModal();
    if (els.actorList) {
      els.actorList.innerHTML = '<div class="skel actor-skel"></div>';
    }
    els.favList.innerHTML = '<div class="skel"></div>'.repeat(4);
    try {
      const d = await window.HumanityAPI.listFavorites();
      const items = (d && d.items) || [];
      const actors = (d && d.actors) || [];
      renderActors(actors);
      renderFavVideos(items);
    } catch (err) {
      if (els.actorList) {
        els.actorList.innerHTML =
          '<div class="empty">' + escapeHtml(err.message || err) + "</div>";
      }
      els.favList.innerHTML =
        '<div class="empty">' + escapeHtml(err.message || err) + "</div>";
      if (err.code === 401) boot();
    }
  }

  function wirePullToRefresh(pane, indicator, onRefresh, opts) {
    if (!pane || !indicator) return;
    let startY = 0;
    let pulling = false;
    let refreshing = false;
    const blocked = () =>
      !!(opts && typeof opts.isBlocked === "function" && opts.isBlocked());

    pane.addEventListener(
      "touchstart",
      (e) => {
        if (blocked() || pane.scrollTop > 0 || refreshing) return;
        startY = e.touches[0].clientY;
        pulling = true;
      },
      { passive: true }
    );

    pane.addEventListener(
      "touchmove",
      (e) => {
        if (!pulling || refreshing || blocked()) return;
        const target = e.target;
        if (
          target &&
          (target.id === "q" ||
            (target.closest &&
              (target.closest("#q") ||
                target.closest(".search-bar input") ||
                target.closest("[data-drag-handle]"))))
        ) {
          return;
        }
        const dy = e.touches[0].clientY - startY;
        if (dy > 12 && pane.scrollTop <= 0) {
          indicator.hidden = false;
          indicator.textContent =
            dy > 70 ? window.ht("releaseRefresh") : window.ht("pullRefresh");
          indicator.style.setProperty("--ptr-y", Math.min(56, dy * 0.35) + "px");
          if (dy > 70 && e.cancelable) e.preventDefault();
        }
      },
      { passive: false }
    );

    pane.addEventListener(
      "touchend",
      async (e) => {
        if (!pulling) return;
        pulling = false;
        const dy =
          (e.changedTouches[0] && e.changedTouches[0].clientY) - startY;
        indicator.style.setProperty("--ptr-y", "0px");
        if (blocked()) {
          indicator.hidden = true;
          return;
        }
        if (dy > 70 && pane.scrollTop <= 0 && !refreshing) {
          refreshing = true;
          indicator.hidden = false;
          indicator.textContent = window.ht("refreshing");
          try {
            await onRefresh();
          } finally {
            refreshing = false;
            indicator.hidden = true;
          }
        } else {
          indicator.hidden = true;
        }
      },
      { passive: true }
    );
  }

  function syncSearchClear() {
    if (!els.searchClear || !els.q) return;
    els.searchClear.hidden = !String(els.q.value || "").length;
  }

  function setLoginLoading(on) {
    loggingIn = !!on;
    if (!els.loginBtn) return;
    els.loginBtn.disabled = !!on;
    els.loginBtn.classList.toggle("is-loading", !!on);
    els.loginBtn.setAttribute("aria-busy", on ? "true" : "false");
  }

  function onSourceChange() {
    writeCachedSources(
      sourceCtl && sourceCtl.values ? sourceCtl.values : sourceValue()
    );
    page = 1;
    runSearch(null, { reset: true });
  }

  function resolveInitialSources(preferred) {
    const channels = sourceOptions
      .map((o) => o.value)
      .filter((v) => v && v !== "all");
    if (preferred && preferred !== "all") {
      const parts = String(preferred)
        .split(/[,+|]/)
        .map((s) => s.trim())
        .filter((s) => channels.includes(s));
      if (parts.length) return parts.join(",");
    }
    const cached = readCachedSources();
    if (cached) {
      const parts = String(cached)
        .split(/[,+|]/)
        .map((s) => s.trim())
        .filter((s) => channels.includes(s));
      if (parts.length) return parts.join(",");
    }
    return channels.join(",");
  }

  function mountSources(options, selected) {
    sourceOptions = (
      Array.isArray(options) && options.length ? options : []
    )
      .map((o) => ({
        value: String(o.value),
        label: String(o.label || o.value),
      }))
      .filter((o) => o.value && o.value !== "all");
    const initial = resolveInitialSources(selected);
    writeCachedSources(initial);
    if (!els.sourceSelect) return;
    if (sourceCtl && typeof sourceCtl.refresh === "function") {
      sourceCtl.refresh(sourceOptions, initial);
      return;
    }
    sourceCtl = window.HumanitySelect.mount(
      els.sourceSelect,
      sourceOptions,
      initial,
      onSourceChange,
      { multi: true }
    );
  }

  async function loadSources(preferred) {
    const d = await window.HumanityAPI.meta();
    mountSources(
      (d && d.sources) || sourceOptions,
      preferred || readCachedSources() || sourceValue()
    );
  }

  async function onLogin(ev) {
    ev.preventDefault();
    if (loggingIn) return;
    els.loginErr.textContent = "";
    setLoginLoading(true);
    try {
      await window.HumanityAPI.login(
        els.email.value.trim(),
        els.password.value
      );
      show("app");
      const route = readRoute();
      await loadSources(route.source);
      page = route.page || 1;
      await runSearch(null, {
        q: route.q || "",
        reset: false,
        fromUrl: true,
        replaceUrl: true,
      });
    } catch (err) {
      els.loginErr.textContent = String(err.message || err);
    } finally {
      setLoginLoading(false);
    }
  }

  async function boot() {
    applyTheme();
    applyLang();
    captureSafeArea();
    const route = readRoute();
    mountSources(sourceOptions, route.source || readCachedSources());
    if (window.HumanityAPI.getToken()) {
      show("app");
      const sess = await window.HumanityAPI.check();
      if (!sess) {
        show("login");
        return;
      }
      try {
        await loadSources(route.source || readCachedSources());
      } catch (err) {
        if (err && err.code === 401) {
          show("login");
          return;
        }
      }
      page = route.page || 1;
      await runSearch(null, {
        q: route.q || "",
        reset: false,
        fromUrl: true,
        replaceUrl: true,
      });
      return;
    }
    show("login");
  }

  if (els.loginLang) {
    loginLangCtl = window.HumanitySelect.mount(
      els.loginLang,
      langOptions(),
      window.HumanityState.lang,
      setLang
    );
  }
  if (els.lang) {
    langCtl = window.HumanitySelect.mount(
      els.lang,
      langOptions(),
      window.HumanityState.lang,
      setLang
    );
  }

  wirePwdToggles(document);
  showLoginCard();

  if (els.showPwdForm) {
    els.showPwdForm.addEventListener("click", showPwdCard);
  }
  if (els.backToLogin) {
    els.backToLogin.addEventListener("click", showLoginCard);
  }
  if (els.pwdForm) {
    els.pwdForm.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!els.pwdSave) return;
      els.pwdErr.textContent = "";
      const email = els.pwdEmail.value.trim();
      const cur = els.pwdCurrent.value;
      const next = els.pwdNew.value;
      const conf = els.pwdConfirm.value;
      if (next.length < 8) {
        els.pwdErr.textContent = window.ht("passwordTooShort");
        return;
      }
      if (next !== conf) {
        els.pwdErr.textContent = window.ht("passwordMismatch");
        return;
      }
      els.pwdSave.disabled = true;
      try {
        await window.HumanityAPI.changePassword(email, cur, next);
        els.pwdErr.textContent = window.ht("passwordChanged");
        els.pwdCurrent.value = "";
        els.pwdNew.value = "";
        els.pwdConfirm.value = "";
        if (els.email) els.email.value = email;
        setTimeout(showLoginCard, 800);
      } catch (err) {
        els.pwdErr.textContent = String(err.message || err);
      } finally {
        els.pwdSave.disabled = false;
      }
    });
  }

  els.loginForm.addEventListener("submit", onLogin);
  els.searchForm.addEventListener("submit", (e) =>
    runSearch(e, { reset: true })
  );
  if (els.q) {
    els.q.addEventListener("input", syncSearchClear);
    syncSearchClear();
  }
  if (els.searchClear) {
    els.searchClear.addEventListener("click", async () => {
      if (!els.q) return;
      els.q.value = "";
      syncSearchClear();
      await runSearch(null, { reset: true, q: "" });
      try {
        els.q.focus({ preventScroll: true });
      } catch (_) {
        els.q.focus();
      }
    });
  }
  if (els.profileBtn) {
    els.profileBtn.addEventListener("click", openFavorites);
  }
  els.backBtn.addEventListener("click", () => show("app"));
  if (els.logoutBtn) {
    els.logoutBtn.addEventListener("click", async () => {
      await window.HumanityAPI.logout();
      showLoginCard();
      show("login");
    });
  }
  if (els.themeBtn) els.themeBtn.addEventListener("click", toggleTheme);
  if (els.loginThemeBtn) els.loginThemeBtn.addEventListener("click", toggleTheme);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (els.actorModal && !els.actorModal.hidden) closeActorModal();
      else closePlayModal();
    }
  });
  window.addEventListener("message", (e) => {
    const data = e && e.data;
    if (!data || !data.type) return;
    if (data.type === "humanity-play-close") closePlayModal();
    if (data.type === "humanity-play-lock-landscape") lockPlayLandscape();
  });

  if (els.addActorBtn) {
    els.addActorBtn.addEventListener("click", openActorModal);
  }
  if (els.actorModalClose) {
    els.actorModalClose.addEventListener("click", closeActorModal);
  }
  if (els.actorModal) {
    els.actorModal.addEventListener("click", (e) => {
      if (e.target === els.actorModal) closeActorModal();
    });
  }
  if (els.actorSearchInput) {
    els.actorSearchInput.addEventListener("input", () => {
      const q = els.actorSearchInput.value.trim();
      if (actorSearchTimer) clearTimeout(actorSearchTimer);
      actorSearchTimer = setTimeout(() => runActorSearch(q), 300);
    });
  }
  if (els.actorAddTyped) {
    els.actorAddTyped.addEventListener("click", async () => {
      const name = els.actorSearchInput
        ? els.actorSearchInput.value.trim()
        : actorSearchQuery;
      if (!name) return;
      try {
        await window.HumanityAPI.addActor(name);
        closeActorModal();
        await openFavorites();
      } catch (err) {
        alert(String(err.message || err));
        if (err.code === 401) boot();
      }
    });
  }
  if (els.favManageBtn) {
    els.favManageBtn.addEventListener("click", () => {
      setFavManage(!favManage);
    });
  }
  if (els.favManageDone) {
    els.favManageDone.addEventListener("click", () => setFavManage(false));
  }
  if (els.favDeleteSelected) {
    els.favDeleteSelected.addEventListener("click", async () => {
      const actorNodes = selectedFavNodes(els.actorList, ".actor-chip");
      const videoNodes = selectedFavNodes(els.favList, ".card");
      const actorNames = actorNodes
        .map((n) => n.getAttribute("data-name"))
        .filter(Boolean);
      const videoIds = videoNodes
        .map((n) => n.getAttribute("data-id"))
        .filter(Boolean);
      if (!actorNames.length && !videoIds.length) return;
      try {
        if (actorNames.length) {
          await window.HumanityAPI.batchRemoveFavorites("actors", actorNames);
        }
        if (videoIds.length) {
          await window.HumanityAPI.batchRemoveFavorites("videos", videoIds);
        }
        await openFavorites();
      } catch (err) {
        alert(String(err.message || err));
        if (err.code === 401) boot();
      }
    });
  }

  if (els.pagePrev) {
    els.pagePrev.addEventListener("click", () => {
      if (page <= 1) return;
      page -= 1;
      runSearch(null, { reset: false });
    });
  }
  if (els.pageNext) {
    els.pageNext.addEventListener("click", () => {
      if (!hasMore) return;
      page += 1;
      runSearch(null, { reset: false });
    });
  }

  window.addEventListener("popstate", () => {
    if (syncingUrl) return;
    if (!window.HumanityAPI.getToken()) return;
    const route = readRoute();
    if (route.source && sourceCtl) sourceCtl.setValue(route.source);
    page = route.page || 1;
    runSearch(null, { q: route.q || "", reset: false, fromUrl: true });
  });

  // 勿在 focus 时切换 readonly：部分 iOS / 横屏 WebView 会因此不弹键盘
  // 触摸结束后确保聚焦，帮助唤起系统键盘
  if (els.q) {
    els.q.addEventListener(
      "touchend",
      () => {
        if (document.activeElement !== els.q) {
          try {
            els.q.focus({ preventScroll: true });
          } catch (_) {
            els.q.focus();
          }
        }
      },
      { passive: true }
    );
  }

  wirePullToRefresh(els.appScroll, els.ptrApp, async () => {
    if (feedLoaded) await runSearch(null, { reset: false, replaceUrl: true });
  });
  wirePullToRefresh(
    els.favScroll,
    els.ptrFav,
    async () => {
      await openFavorites();
    },
    { isBlocked: () => favManage }
  );

  updatePager();
  boot();
})();
