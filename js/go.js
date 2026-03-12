(() => {
  const params = new URLSearchParams(window.location.search);
  const key = (params.get("key") || "").trim();

  const profiles = window.goProfiles || {};
  const profile = key ? profiles[key] : null;

  const goTitle = document.getElementById("goTitle");
  const goText = document.getElementById("goText");
  const goTarget = document.getElementById("goTarget");
  const goNowBtn = document.getElementById("goNowBtn");
  const goBackBtn = document.getElementById("goBackBtn");

  const STORAGE_PREFIX = "redirect_attempt_";

  function replaceTo(url) {
    try {
      window.location.replace(url);
    } catch {
      window.location.href = url;
    }
  }

  function showReady() {
    document.body.classList.add("ready");
  }

  function showError(title, text, backUrl) {
    if (goTitle) goTitle.textContent = title;
    if (goText) goText.textContent = text;
    if (goTarget) goTarget.style.display = "none";

    if (goNowBtn) {
      goNowBtn.style.display = "none";
    }

    if (goBackBtn) {
      goBackBtn.textContent = "Powróć do panelu";
      goBackBtn.href = backUrl;
      goBackBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        replaceTo(backUrl);
      });
    }

    showReady();
  }

  function generateAttempt() {
    const randomPart =
      Math.random().toString(36).slice(2) +
      Math.random().toString(36).slice(2);

    return `att_${Date.now().toString(36)}_${randomPart.slice(0, 16)}`;
  }

  function getStorageKey(attemptValue) {
    return `${STORAGE_PREFIX}${attemptValue}`;
  }

  function registerAttempt(profileKey, attempt) {
    if (!profileKey || !attempt) return false;

    const payload = {
      profile: profileKey,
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

  function isSameOriginTarget(target) {
    try {
      const resolved = new URL(target, window.location.href);
      return resolved.origin === window.location.origin;
    } catch {
      return false;
    }
  }

  async function checkTargetExists(target) {
    try {
      const resolved = new URL(target, window.location.href).toString();

      const response = await fetch(resolved, {
        method: "HEAD",
        cache: "no-store"
      });

      return response.ok;
    } catch {
      return false;
    }
  }

  async function run() {
    const fallbackBack = "../../index.html";

    if (!profile) {
      showError(
        "Nie można otworzyć tej strony",
        "Podany adres jest nieprawidłowy lub strona została usunięta.",
        fallbackBack
      );
      return;
    }

    const type = (profile.type || "direct").trim();
    const back = profile.back || fallbackBack;

    if (type === "redirect") {
      const redirectProfile = (profile.profile || "").trim();

      if (!redirectProfile) {
        showError(
          "Nie można otworzyć tej strony",
          "Ta pozycja nie została poprawnie skonfigurowana.",
          back
        );
        return;
      }

      const attempt = generateAttempt();
      const ok = registerAttempt(redirectProfile, attempt);

      if (!ok) {
        showError(
          "Nie można otworzyć tej strony",
          "Nie udało się przygotować przekierowania.",
          back
        );
        return;
      }

      const redirectUrl =
        `../redirect/index.html?profile=${encodeURIComponent(redirectProfile)}&attempt=${encodeURIComponent(attempt)}`;

      replaceTo(redirectUrl);
      return;
    }

    const target = (profile.target || "").trim();

    if (!target) {
      showError(
        "Nie można otworzyć tej strony",
        "Ta pozycja nie została poprawnie skonfigurowana.",
        back
      );
      return;
    }

    if (window.location.protocol !== "file:" && isSameOriginTarget(target)) {
      const exists = await checkTargetExists(target);

      if (!exists) {
        showError(
          "Nie można otworzyć tej strony",
          "Strona mogła zostać przeniesiona lub jest chwilowo niedostępna.",
          back
        );
        return;
      }
    }

    replaceTo(target);
  }

  run();
})();