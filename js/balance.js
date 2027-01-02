/*
 * 数值调校：把玩家在 balance.html 中保存的少量数值覆盖应用到当前页面的职业数据。
 * 覆盖仅保存在本机 localStorage；默认数据始终来自 data.js，清空覆盖即可恢复。
 */
(function (root) {
  "use strict";

  const KEY = "abh.balance.overrides.v1";

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function tokensFor(path) {
    const raw = String(path || "").match(/[^.[\]]+/g) || [];
    return raw.map((token) => (/^\d+$/.test(token) ? Number(token) : token));
  }

  function isSafeToken(token) {
    return token !== "__proto__" && token !== "prototype" && token !== "constructor";
  }

  function getAtPath(target, path) {
    let current = target;
    for (const token of tokensFor(path)) {
      if (!isSafeToken(token)) return { found: false, value: undefined };
      if (current == null || typeof current !== "object" || !Object.prototype.hasOwnProperty.call(current, token)) {
        return { found: false, value: undefined };
      }
      current = current[token];
    }
    return { found: true, value: current };
  }

  function setAtPath(target, path, value) {
    const tokens = tokensFor(path);
    if (!tokens.length || tokens.some((token) => !isSafeToken(token))) return false;
    let current = target;
    for (let index = 0; index < tokens.length - 1; index += 1) {
      const token = tokens[index];
      if (current == null || typeof current !== "object" || !Object.prototype.hasOwnProperty.call(current, token)) return false;
      current = current[token];
    }
    const last = tokens[tokens.length - 1];
    if (current == null || typeof current !== "object" || !Object.prototype.hasOwnProperty.call(current, last)) return false;
    current[last] = value;
    return true;
  }

  const data = root.HeroesData;
  const defaults = data ? clone(data.CLASSES) : [];
  const defaultsClasses = {};
  defaults.forEach((item) => {
    defaultsClasses[item.id] = item;
  });

  function sanitizeOverrides(raw) {
    const output = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return output;
    for (const [classId, fields] of Object.entries(raw)) {
      const base = defaultsClasses[classId];
      if (!base || !fields || typeof fields !== "object" || Array.isArray(fields)) continue;
      const clean = {};
      for (const [path, value] of Object.entries(fields)) {
        if (!["number", "string", "boolean"].includes(typeof value)) continue;
        if (typeof value === "number" && !Number.isFinite(value)) continue;
        const original = getAtPath(base, path);
        if (!original.found || typeof original.value !== typeof value) continue;
        clean[path] = value;
      }
      if (Object.keys(clean).length) output[classId] = clean;
    }
    return output;
  }

  function readOverrides() {
    if (typeof localStorage === "undefined") return {};
    try {
      return sanitizeOverrides(JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch (_error) {
      return {};
    }
  }

  function countOverrides(overrides) {
    return Object.values(overrides || {}).reduce((sum, fields) => sum + Object.keys(fields || {}).length, 0);
  }

  function applyOverrides(overrides) {
    if (!data || !Array.isArray(data.CLASSES)) return 0;
    const clean = sanitizeOverrides(overrides);
    let applied = 0;
    for (const [classId, fields] of Object.entries(clean)) {
      const target = data.byId[classId] || data.CLASSES.find((item) => item.id === classId);
      if (!target) continue;
      for (const [path, value] of Object.entries(fields)) {
        if (setAtPath(target, path, value)) applied += 1;
      }
    }
    return applied;
  }

  function saveOverrides(overrides) {
    if (typeof localStorage === "undefined") return {};
    const clean = sanitizeOverrides(overrides);
    localStorage.setItem(KEY, JSON.stringify(clean));
    return clean;
  }

  function clearOverrides() {
    if (typeof localStorage !== "undefined") localStorage.removeItem(KEY);
  }

  function decorateHomeLink() {
    if (typeof document === "undefined") return;
    if (root.__ABH_OFFLINE_FILE__) {
      document.querySelectorAll("[data-balance-link], [data-home-balance-history]").forEach((item) => {
        item.hidden = true;
      });
      const footer = document.querySelector(".home-footer");
      if (footer) footer.hidden = true;
      return;
    }
    const link = document.querySelector("[data-balance-link]");
    if (!link) return;
    const label = link.querySelector("[data-balance-label]") || link;
    const count = countOverrides(readOverrides());
    label.textContent = count ? `数值调校 · 已启用 ${count} 项` : "数值调校";
    link.classList.toggle("is-tuning-active", count > 0);
    link.title = count
      ? "当前页面使用本机保存的数值调校；点击可修改或恢复默认"
      : "打开数值调校工作台（仅本机、单人/同屏试用）";
  }

  const api = {
    KEY,
    defaults,
    getAtPath,
    setAtPath,
    sanitizeOverrides,
    readOverrides,
    countOverrides,
    applyOverrides,
    saveOverrides,
    clearOverrides
  };
  root.BalanceTuning = api;

  if (data && Array.isArray(data.CLASSES)) {
    root.__ABH_BALANCE_ACTIVE__ = applyOverrides(readOverrides());
  } else {
    root.__ABH_BALANCE_ACTIVE__ = 0;
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", decorateHomeLink);
    else decorateHomeLink();
  }
})(typeof window !== "undefined" ? window : globalThis);
