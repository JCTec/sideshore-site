"use strict";
// Google Analytics for sideshore.org (the website only; the app has no analytics).
//
// Nothing is requested from Google and no cookie is set until the visitor chooses Allow.
// The choice is kept in localStorage and can be changed with any [data-analytics-choices] button.
(() => {
  const MEASUREMENT_ID = "G-SPVD5K3952";
  const KEY = "analytics-choice"; // "granted" or "denied"

  const readChoice = () => {
    try { return localStorage.getItem(KEY); } catch { return null; }
  };
  const saveChoice = (choice) => {
    try { localStorage.setItem(KEY, choice); } catch { /* Private mode: ask again next visit. */ }
  };

  let loaded = false;
  function gtag() { window.dataLayer.push(arguments); }

  function start() {
    window[`ga-disable-${MEASUREMENT_ID}`] = false;
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    gtag("js", new Date());
    gtag("config", MEASUREMENT_ID, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
    document.head.append(script);
  }

  function stop() {
    window[`ga-disable-${MEASUREMENT_ID}`] = true;
    const bare = location.hostname.replace(/^www\./, "");
    for (const cookie of document.cookie.split("; ")) {
      const name = cookie.split("=")[0];
      if (!/^_ga(_|$)/.test(name)) continue;
      for (const domain of ["", `; domain=${location.hostname}`, `; domain=.${bare}`]) {
        document.cookie = `${name}=; max-age=0; path=/${domain}`;
      }
    }
  }

  // Which App Store button people press, and where on the page it is.
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-store]");
    if (!link || readChoice() !== "granted" || !loaded) return;
    const place = link.closest(".top") ? "top" : link.closest(".hero") ? "hero" : "final";
    gtag("event", "app_store_click", { store: link.dataset.store, placement: place });
  });

  let banner = null;
  function closeBanner() {
    if (!banner) return;
    banner.remove();
    banner = null;
    document.body.style.paddingBottom = "";
  }
  function choose(choice) {
    saveChoice(choice);
    closeBanner();
    if (choice === "granted") start(); else stop();
  }
  function openBanner() {
    if (banner) return;
    banner = document.createElement("section");
    banner.className = "analytics-choice";
    banner.setAttribute("aria-label", "Website analytics");
    const text = document.createElement("p");
    text.append("May this website use Google Analytics cookies to count visits? The Sideshore app has no analytics. ");
    const more = document.createElement("a");
    more.href = "/privacy/#website";
    more.textContent = "Privacy policy";
    text.append(more);
    const buttons = document.createElement("div");
    for (const [label, choice] of [["No thanks", "denied"], ["Allow", "granted"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => choose(choice));
      buttons.append(button);
    }
    banner.append(text, buttons);
    document.body.append(banner);
    // Room to scroll the footer clear of the banner.
    document.body.style.paddingBottom = `${banner.offsetHeight}px`;
  }

  document.querySelectorAll("[data-analytics-choices]").forEach((button) => {
    button.addEventListener("click", () => {
      openBanner();
      banner.querySelector("button").focus();
    });
  });

  const choice = readChoice();
  if (choice === "granted") start();
  else if (choice !== "denied") openBanner();
})();
