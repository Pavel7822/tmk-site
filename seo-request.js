(() => {
  "use strict";
  document.addEventListener("click", event => {
    const link = event.target.closest("a[data-seo-request]");
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    try {
      const key = "tmkLeadDraftV4";
      const text = (link.dataset.seoRequest || "").trim();
      if (!text || text.length > 2300) return;
      let old = {};
      try { old = JSON.parse(sessionStorage.getItem(key) || "{}") || {}; } catch (_) {}
      const existing = typeof old.text === "string" ? old.text.trim() : "";
      const line = text + "\nКоличество / размеры / срок: ";
      const merged = existing ? existing + "\n" + line : line;
      if (merged.length > 2500) { event.preventDefault(); alert("Черновик уже заполнен. Откройте общую форму КП и перенесите позицию вручную."); return; }
      sessionStorage.setItem(key, JSON.stringify({text: merged, city: typeof old.city === "string" ? old.city : ""}));
    } catch (_) { /* Ordinary navigation remains available. */ }
  });
})();