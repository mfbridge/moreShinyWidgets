(function () {
  "use strict";
  document.addEventListener("click", function (event) {
    var button = event.target.closest(".msw-search-clear");
    if (!button) return;
    var field = button.closest(".msw-toolbar-search");
    var input = field && field.querySelector('input[role="searchbox"]');
    if (!input || input.disabled || input.readOnly) return;
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.focus();
  });
})();
