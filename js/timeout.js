(() => {
  document.body.classList.remove("ready");

  const STORAGE_PREFIX = "redirect_attempt_";

  function getStorageKey(attemptValue) {
    return `${STORAGE_PREFIX}${attemptValue}`;
  }

  function getTimeoutViewKey(profileKey, attempt, reason) {
    return `timeout_view_${profileKey || "none"}_${attempt || "none"}_${reason || "none"}`;
  }

  function removeAttemptState(attemptValue) {
    if (!attemptValue) return;
    try {
      sessionStorage.removeItem(getStorageKey(attemptValue));
    } catch {}
  }

  function registerAttempt(profile, attempt) {
    if (!profile || !attempt) return false;

    const payload = {
      profile,
      attempt,
      issuedAt: Date.now(),
      unlocked: false,
      unlockedAt: null,
      used: false,
      usedAt: null,
      expired: false,
      expiredAt: null,
      source: "panel"
    };

    try {
      sessionStorage.setItem(getStorageKey(attempt), JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function generateAttempt() {
    const randomPart =
      Math.random().toString(36).slice(2) +
      Math.random().toString(36).slice(2);

    return `att_${Date.now().toString(36)}_${randomPart.slice(0, 16)}`;
  }

  function hidePage() {
    document.body.classList.remove("ready");
  }

  function replaceTo(url) {
    hidePage();
    try {
      window.location.replace(url);
    } catch {
      window.location.href = url;
    }
  }

  function getNavigationType() {
    try {
      const navEntries = performance.getEntriesByType("navigation");
      if (navEntries && navEntries.length) {
        return navEntries[0].type || "";
      }

      if (performance.navigation) {
        if (performance.navigation.type === 1) return "reload";
        if (performance.navigation.type === 2) return "back_forward";
      }
    } catch {}

    return "";
  }

  window.addEventListener("pagehide", () => {
    hidePage();
  });

  window.addEventListener("beforeunload", () => {
    hidePage();
  });

  document.addEventListener("selectstart", (e) => {
    e.preventDefault();
  }, true);

  document.addEventListener("copy", (e) => {
    e.preventDefault();
  }, true);

  document.addEventListener("cut", (e) => {
    e.preventDefault();
  }, true);

  document.addEventListener("dragstart", (e) => {
    e.preventDefault();
  }, true);

  document.querySelectorAll(".badge").forEach((badge) => {
    const dot = badge.querySelector(".badge-dot");
    if (!dot) return;

    let active = false;
    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;

    const scale = 1.15;
    const radius = 20;
    const padding = 2;
    const smooth = 0.18;

    dot.addEventListener("mouseenter", () => {
      active = true;
    });

    badge.addEventListener("mouseleave", () => {
      active = false;
      targetX = 0;
      targetY = 0;
    });

    badge.addEventListener("mousemove", (e) => {
      if (!active) return;

      const rect = badge.getBoundingClientRect();
      const halfBadge = rect.width / 2;
      const halfDot = (dot.offsetWidth * scale) / 2;
      const max = halfBadge - halfDot - padding;

      const mx = e.clientX - (rect.left + halfBadge);
      const my = e.clientY - (rect.top + halfBadge);

      let vx = currentX - mx;
      let vy = currentY - my;
      const dist = Math.hypot(vx, vy) || 0.001;

      if (dist > radius) {
        targetX = 0;
        targetY = 0;
        return;
      }

      vx /= dist;
      vy /= dist;

      const force = (1 - dist / radius) * max;
      targetX = vx * force;
      targetY = vy * force;
    });

    const animate = () => {
      currentX += (targetX - currentX) * smooth;
      currentY += (targetY - currentY) * smooth;

      dot.style.transform =
        `translate(calc(-50% + ${currentX}px), calc(-50% + ${currentY}px)) scale(${active ? scale : 1})`;

      requestAnimationFrame(animate);
    };

    animate();
  });

  document.querySelectorAll(".btn").forEach((el) => {
    const clear = () => {
      clearTimeout(el.__pressT);
      el.classList.remove("pressing");
    };

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      clearTimeout(el.__pressT);
      el.classList.add("pressing");
      try { el.setPointerCapture(e.pointerId); } catch {}
    });

    el.addEventListener("pointerup", () => {
      clearTimeout(el.__pressT);
      el.__pressT = setTimeout(() => el.classList.remove("pressing"), 75);
    });

    el.addEventListener("pointercancel", clear);
    el.addEventListener("lostpointercapture", clear);
    el.addEventListener("pointerleave", clear, { passive:true });
  });

  const params = new URLSearchParams(window.location.search);

  const profileKey = (params.get("profile") || "").trim();
  const attempt = (params.get("attempt") || "").trim();
  const reason = (params.get("reason") || "").trim();
  const backParam = (params.get("back") || "").trim();

  const profiles = window.redirectProfiles || {};
  const profile = profileKey ? profiles[profileKey] : null;

  const retryBtn = document.getElementById("retryBtn");
  const backBtn = document.getElementById("backBtn");
  const timeoutSubtitle = document.getElementById("timeoutSubtitle");
  const timeoutTitle = document.getElementById("timeoutTitle");
  const timeoutMessage = document.getElementById("timeoutMessage");

  const backUrl = backParam || (profile && profile.back) || "../../";
  const hasValidContext = Boolean(reason && (backParam || (profile && profile.back)));

  if (!hasValidContext) {
    replaceTo(backUrl);
    return;
  }

  const navType = getNavigationType();
  if (navType === "reload" || navType === "back_forward") {
    replaceTo(backUrl);
    return;
  }

  const timeoutViewKey = getTimeoutViewKey(profileKey, attempt, reason);

  try {
    if (sessionStorage.getItem(timeoutViewKey)) {
      replaceTo(backUrl);
      return;
    }
    sessionStorage.setItem(timeoutViewKey, "1");
  } catch {}

  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      replaceTo(backUrl);
      return;
    }

    const type = getNavigationType();
    if (type === "reload" || type === "back_forward") {
      replaceTo(backUrl);
    }
  });

  try {
    history.replaceState({ timeoutGuard: true }, "", window.location.href);
    history.pushState({ timeoutTrap: true }, "", window.location.href);
  } catch {}

  window.addEventListener("popstate", () => {
    replaceTo(backUrl);
  });

  document.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();

    if ((e.ctrlKey || e.metaKey) && key === "r") {
      e.preventDefault();
      replaceTo(backUrl);
    }

    if (e.key === "F5") {
      e.preventDefault();
      replaceTo(backUrl);
    }
  }, true);

  if (timeoutSubtitle && timeoutTitle && timeoutMessage) {
    if (reason === "expired") {
      timeoutSubtitle.textContent = "Przekroczono limit czasu";
      timeoutTitle.textContent = "Czas tej próby już minął";
      timeoutMessage.textContent =
        "Nie wykonano przejścia w wymaganym czasie. Aby kontynuować, rozpocznij nową próbę.";
    } else if (
      reason === "navigation" ||
      reason === "reload" ||
      reason === "back" ||
      reason === "bfcache"
    ) {
      timeoutSubtitle.textContent = "Przekierowanie zostało przerwane";
      timeoutTitle.textContent = "Strona została otwarta ponownie";
      timeoutMessage.textContent =
        "Strona przekierowania została odświeżona albo otwarta ponownie z historii przeglądarki. Aby kontynuować, rozpocznij nową próbę.";
    } else if (reason === "used") {
      timeoutSubtitle.textContent = "Ta próba została już wykorzystana";
      timeoutTitle.textContent = "Ten link nie może zostać użyty ponownie";
      timeoutMessage.textContent =
        "Ta próba przekierowania została już zakończona. Aby przejść ponownie, rozpocznij nową próbę.";
    } else if (reason === "invalid" || reason === "state") {
      timeoutSubtitle.textContent = "Nieprawidłowe przekierowanie";
      timeoutTitle.textContent = "Nie udało się potwierdzić tej próby";
      timeoutMessage.textContent =
        "Link przekierowania jest nieprawidłowy, niekompletny albo nie został wygenerowany przez panel. Aby kontynuować, rozpocznij nową próbę.";
    } else {
      timeoutSubtitle.textContent = "Przerwane przekierowanie";
      timeoutTitle.textContent = "Nie udało się ukończyć przekierowania";
      timeoutMessage.textContent =
        "Ta próba przekierowania nie została ukończona. Możesz spróbować ponownie albo wrócić do panelu.";
    }
  }

  if (backBtn) {
    backBtn.href = backUrl;
    backBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      replaceTo(backUrl);
    });
  }

  if (retryBtn) {
    if (!profileKey || !profile) {
      retryBtn.href = backUrl;
      retryBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        replaceTo(backUrl);
      });
    } else {
      retryBtn.href = `../redirect/index.html?profile=${encodeURIComponent(profileKey)}`;

      retryBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        removeAttemptState(attempt);

        const newAttempt = generateAttempt();
        const ok = registerAttempt(profileKey, newAttempt);

        if (!ok) {
          replaceTo(backUrl);
          return;
        }

        const retryUrl = `../redirect/index.html?profile=${encodeURIComponent(profileKey)}&attempt=${encodeURIComponent(newAttempt)}`;
        replaceTo(retryUrl);
      });
    }
  }

  document.body.classList.add("ready");
})();