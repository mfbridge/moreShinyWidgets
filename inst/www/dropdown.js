(() => {
  function configure(toggle) {
    if (toggle.parentElement?.dataset.mswOverlay !== "true" || !window.bootstrap?.Dropdown) return;
    bootstrap.Dropdown.getOrCreateInstance(toggle, {
      popperConfig(defaults) {
        let supplied = {};
        try { supplied = JSON.parse(toggle.getAttribute("data-bs-config") || "{}").popperConfig || {}; } catch { /* Bootstrap validates its own attributes. */ }
        return {...defaults, ...supplied, modifiers: [...defaults.modifiers, ...(supplied.modifiers || []), {
          name: "mswTopLayerReference", enabled: true, phase: "beforeRead",
          fn({state}) {
            if (!state.elements.popper.showPopover || !state.elements.popper.matches(":popover-open")) return;
            // Popper 2 may still treat a transformed DOM ancestor as the offset parent.
            // Top-layer coordinates are viewport coordinates, regardless of that ancestor.
            const rect = state.elements.reference.getBoundingClientRect();
            state.rects.reference = {x: rect.x, y: rect.y, width: rect.width, height: rect.height};
          }
        }]};
      }
    });
  }
  for (const type of ["click", "keydown"]) document.addEventListener(type, event => {
    const toggle = event.target.closest?.(".msw-dropdown-toggle");
    if (toggle) configure(toggle);
  }, true);
  function discover(root = document) {
    if (root.matches?.(".msw-dropdown-toggle")) configure(root);
    root.querySelectorAll(".msw-dropdown-toggle").forEach(configure);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => discover(), {once: true});
  else discover();
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) discover(node);
  }).observe(document.documentElement, {childList: true, subtree: true});
  function menuFor(event) {
    const toggle = event.target.closest?.(".msw-dropdown-toggle");
    if (toggle?.parentElement?.dataset.mswOverlay !== "true") return null;
    return document.getElementById(toggle.getAttribute("aria-controls"));
  }
  document.addEventListener("show.bs.dropdown", event => {
    const menu = menuFor(event);
    if (!menu || !menu.showPopover) return;
    // Keep the menu beside its toggle for Bootstrap navigation and inherited styles.
    // The top layer escapes all ancestor overflow and stacking contexts.
    menu.setAttribute("popover", "manual");
    // Neutralize the browser's popover centering; Popper supplies the coordinates.
    menu.style.inset = "auto";
    menu.style.margin = "0";
    menu.showPopover();
    queueMicrotask(() => {
      if (menu.isConnected && !menu.classList.contains("show") && menu.matches(":popover-open")) menu.hidePopover();
    });
  });
  document.addEventListener("hidden.bs.dropdown", event => {
    const menu = menuFor(event);
    if (menu?.hidePopover && menu.matches(":popover-open")) menu.hidePopover();
  });
})();
