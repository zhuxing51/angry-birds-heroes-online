(function () {
  "use strict";

  const DATA = window.HeroesData;
  const TUNING = window.BalanceTuning;
  const ACTIONS = [
    ["attack", "普通攻击"],
    ["charge", "蓄力普攻"],
    ["skill", "技能"],
    ["rage", "职业怒气技"]
  ];
  const root = document.getElementById("tune-classes");
  const status = document.getElementById("tune-status");
  const search = document.getElementById("tune-search");
  const countLabel = document.getElementById("saved-count");
  const defaultsById = {};
  TUNING.defaults.forEach((item) => (defaultsById[item.id] = item));

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function collectLeaves(value, prefix, out) {
    const leaves = out || [];
    if (Array.isArray(value)) {
      value.forEach((child, index) => collectLeaves(child, `${prefix}[${index}]`, leaves));
    } else if (value && typeof value === "object") {
      Object.entries(value).forEach(([key, child]) => collectLeaves(child, prefix ? `${prefix}.${key}` : key, leaves));
    } else if (typeof value === "number" || typeof value === "boolean") {
      leaves.push({ path: prefix, value });
    }
    return leaves;
  }

  function renderField(path, value, defaultValue, classId, actionKey) {
    const isBoolean = typeof value === "boolean";
    const input = isBoolean
      ? `<input type="checkbox" data-field="${esc(path)}" data-class="${esc(classId)}" data-action="${esc(actionKey)}" data-kind="boolean"${value ? " checked" : ""}>`
      : `<input type="number" step="any" value="${esc(value)}" data-field="${esc(path)}" data-class="${esc(classId)}" data-action="${esc(actionKey)}" data-kind="number">`;
    return (
      `<label class="tune-field">` +
      `<span class="tune-path">${esc(path)}</span>` +
      `<span class="tune-input-wrap">${input}</span>` +
      `<span class="tune-default">默认 ${esc(defaultValue)}</span>` +
      `</label>`
    );
  }

  function renderAction(classId, actionKey, label, action, defaultAction) {
    // 包含 execute 里的骰子公式，也包含 distribute（神射手蓄力）等动作级数字字段。
    const leaves = collectLeaves(action, "").filter((leaf) => leaf.path && leaf.path !== "desc" && leaf.path !== "name");
    const fieldHtml = leaves.map((leaf) =>
      renderField(`${actionKey}.${leaf.path}`, leaf.value, TUNING.getAtPath(defaultAction, leaf.path).value, classId, actionKey)
    ).join("");
    return (
      `<details class="tune-action" data-action-card="${esc(actionKey)}">` +
      `<summary><span class="tune-action-label">${esc(label)}</span><strong>${esc(action.name || actionKey)}</strong>` +
      `<span class="tune-action-desc">${esc(action.desc || "")}</span></summary>` +
      `<div class="tune-action-body">` +
      `<label class="tune-desc">说明文字（数值改动不会自动同步这里）` +
      `<textarea rows="2" data-field="${esc(actionKey)}.desc" data-class="${esc(classId)}" data-action="${esc(actionKey)}" data-kind="string">${esc(action.desc || "")}</textarea>` +
      `</label>` +
      `<div class="tune-fields">${fieldHtml || '<span class="tune-empty">此动作没有可直接调的数字。</span>'}</div>` +
      `</div></details>`
    );
  }

  function renderClass(item, index) {
    const colorName = (DATA.COLORS[item.color] && DATA.COLORS[item.color].name) || item.color;
    const defaultItem = defaultsById[item.id];
    const actions = ACTIONS.map(([key, label]) => renderAction(item.id, key, label, item[key] || {}, defaultItem[key] || {}))
      .join("");
    const open = index === 0 ? " open" : "";
    return (
      `<details class="tune-class" data-class-card="${esc(item.id)}"${open}>` +
      `<summary><span class="tune-color color-${esc(item.color)}">${esc(colorName)}</span>` +
      `<strong>${esc(item.name)}</strong><span class="tune-role">${esc(item.role || "")}</span>` +
      `<code>${esc(item.id)}</code></summary>` +
      `<div class="tune-class-body"><p class="tune-role-line">${esc(item.desc || "")}</p>${actions}</div>` +
      `</details>`
    );
  }

  root.innerHTML = DATA.CLASSES.map(renderClass).join("");

  function updateCountLabel() {
    const saved = TUNING.readOverrides();
    const count = TUNING.countOverrides(saved);
    countLabel.textContent = count ? `当前已保存 ${count} 项本机调校` : "当前使用默认数值";
    countLabel.classList.toggle("is-active", count > 0);
  }
  updateCountLabel();

  search.addEventListener("input", () => {
    const needle = search.value.trim().toLowerCase();
    document.querySelectorAll(".tune-class").forEach((card) => {
      const haystack = card.textContent.toLowerCase() + " " + (card.querySelector("code")?.textContent || "").toLowerCase();
      card.hidden = !!needle && !haystack.includes(needle);
    });
  });

  function collectOverrides() {
    const output = {};
    let invalid = 0;
    document.querySelectorAll(".tune-class").forEach((classCard) => {
      const classId = classCard.dataset.classCard;
      const base = defaultsById[classId];
      const fields = {};
      classCard.querySelectorAll("[data-field]").forEach((input) => {
        const path = input.dataset.field;
        const original = TUNING.getAtPath(base, path).value;
        let value;
        if (input.dataset.kind === "boolean") value = input.checked;
        else if (input.dataset.kind === "string") value = input.value;
        else {
          if (input.value.trim() === "" || !Number.isFinite(Number(input.value))) {
            invalid += 1;
            return;
          }
          value = Number(input.value);
        }
        if (value !== original) fields[path] = value;
      });
      if (Object.keys(fields).length) output[classId] = fields;
    });
    if (invalid) throw new Error(`有 ${invalid} 个数字框为空或不是有效数字，请检查后再保存。`);
    return output;
  }

  function flash(message, isError) {
    status.textContent = message;
    status.classList.toggle("is-error", !!isError);
    status.classList.remove("is-hidden");
  }

  document.getElementById("tune-save").addEventListener("click", () => {
    try {
      const overrides = collectOverrides();
      const clean = TUNING.saveOverrides(overrides);
      flash(`已保存 ${TUNING.countOverrides(clean)} 项本机调校，正在打开游戏…`);
      setTimeout(() => { window.location.href = "index.html"; }, 180);
    } catch (error) {
      flash(error.message, true);
    }
  });

  document.getElementById("tune-reset").addEventListener("click", () => {
    TUNING.clearOverrides();
    window.location.reload();
  });

  document.getElementById("tune-export").addEventListener("click", () => {
    try {
      const payload = JSON.stringify(collectOverrides(), null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "angry-birds-heroes-balance.json";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flash("已导出当前调校 JSON。");
    } catch (error) {
      flash(error.message, true);
    }
  });

  document.getElementById("tune-import").addEventListener("click", () => {
    document.getElementById("tune-import-file").click();
  });

  document.getElementById("tune-import-file").addEventListener("change", async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const clean = TUNING.sanitizeOverrides(parsed);
      if (Object.keys(parsed || {}).length && !TUNING.countOverrides(clean)) {
        throw new Error("导入文件里没有可识别的数值调校。");
      }
      TUNING.saveOverrides(clean);
      flash(`已导入 ${TUNING.countOverrides(clean)} 项，正在重新载入…`);
      setTimeout(() => window.location.reload(), 300);
    } catch (error) {
      flash(`导入失败：${error.message}`, true);
    }
  });
})();
