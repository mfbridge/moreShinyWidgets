# Layout uses replaceable Bootstrap 5 utility classes; no CSS is shipped.
buttonToolbar <- function(..., start = NULL, center = NULL, end = NULL,
                          label = "Actions", id = NULL,
                          class = "d-flex align-items-center w-100 gap-1",
                          region_class = c(
                            start = "d-flex align-items-center gap-1",
                            center = "d-flex align-items-center justify-content-center gap-1 mx-auto",
                            end = "d-flex align-items-center gap-1 ms-auto"
                          )) {
  dots <- list(...)
  if (length(region_class) != 3L ||
      !setequal(names(region_class), c("start", "center", "end"))) {
    stop("region_class must have named start, center, and end classes.")
  }
  if (length(dots) && any(!vapply(list(start, center, end), is.null, logical(1)))) {
    stop("Use either ordered items in ... or start/center/end regions.")
  }
  region <- function(items, name) {
    if (is.null(items)) return(NULL)
    htmltools::tags$div(class = paste("msw-toolbar-region", region_class[[name]]),
                       items, `data-region` = name)
  }
  htmltools::tags$div(
    id = id, class = paste("msw-button-toolbar", class),
    role = "toolbar", `aria-label` = label,
    if (length(dots)) dots else list(region(start, "start"),
                                    region(center, "center"), region(end, "end"))
  )
}

toolbarButton <- function(inputId, label, icon = NULL, icon_only = TRUE,
                          class = "btn-outline-secondary", ...) {
  if (!is.character(label) || length(label) != 1L || is.na(label) || !nzchar(label)) {
    stop("label must be a non-empty accessible name.")
  }
  if (is.character(icon)) {
    if (length(icon) != 1L || is.na(icon) || !nzchar(icon)) {
      stop("icon must be one Bootstrap icon name or an HTML icon.")
    }
    if (!requireNamespace("bsicons", quietly = TRUE)) {
      stop("Install bsicons to use icon names, or supply an HTML icon.")
    }
    icon <- bsicons::bs_icon(icon, a11y = "deco")
  }
  if (isTRUE(icon_only) && is.null(icon)) {
    stop("An icon is required for an icon-only button.")
  }
  button <- shiny::actionButton(
    inputId, label = if (isTRUE(icon_only)) NULL else label,
    icon = icon, class = class, ...
  )
  button <- htmltools::tagAppendAttributes(
    button, title = label, `aria-label` = label
  )
  button
}

toolbarSpacer <- function(class = "flex-grow-1", ...) {
  htmltools::tags$span(class = paste("msw-toolbar-spacer", class),
                       `aria-hidden` = "true", ...)
}

toolbarSearch <- function(inputId, label = "Search", value = "",
                          placeholder = "Search", width = NULL,
                          class = NULL, input_class = NULL, clear = TRUE,
                          clear_label = "Clear search",
                          clear_class = paste("btn position-absolute end-0 top-50",
                                              "translate-middle-y border-0 bg-transparent"),
                          ...) {
  if (!is.character(label) || length(label) != 1L || is.na(label) || !nzchar(label)) {
    stop("label must be a non-empty accessible name.")
  }
  if (!is.logical(clear) || length(clear) != 1L || is.na(clear)) {
    stop("clear must be TRUE or FALSE.")
  }
  if (!is.character(clear_label) || length(clear_label) != 1L ||
      is.na(clear_label) || !nzchar(clear_label)) {
    stop("clear_label must be a non-empty accessible name.")
  }
  input <- shiny::textInput(inputId, label = NULL, value = value,
                            width = width, placeholder = placeholder)
  input <- htmltools::tagQuery(input)$
    find("input")$
    removeAttrs("type")$
    addAttrs(type = if (clear) "text" else "search",
             role = "searchbox", `aria-label` = label, ...)$
    addClass(paste(if (clear) "pe-5", input_class))$
    allTags()
  if (clear) {
    # Keep Shiny's container/binding; text type avoids a second native clear X.
    input <- htmltools::tagAppendAttributes(input, class = "position-relative")
    input <- htmltools::tagAppendChild(
      input, htmltools::tags$button(
        type = "button", class = paste("msw-search-clear", clear_class),
        `aria-label` = clear_label, title = clear_label,
        htmltools::tags$span(`aria-hidden` = "true", "\u00d7")
      )
    )
    input <- htmltools::attachDependencies(input, htmltools::htmlDependency(
      name = "moreShinyWidgets-search", version = "0.1.0",
      src = c(file = system.file("www", package = "moreShinyWidgets")),
      script = "search.js"
    ))
  }
  htmltools::tagAppendAttributes(input, class = paste("msw-toolbar-search", class))
}



# Bootstrap supplies opening, positioning, keyboard navigation and dismissal.
toolbarDropdown <- function(inputId, label, ..., icon = NULL, icon_only = TRUE,
                            caret = FALSE, align = c("start", "end"),
                            direction = c("down", "up", "start", "end"),
                            auto_close = c("true", "inside", "outside", "false"),
                            class = "btn-outline-secondary", menu_class = NULL,
                            wrapper_class = NULL, toggle_attributes = list(), overlay = TRUE) {
  align <- match.arg(align)
  direction <- match.arg(direction)
  auto_close <- match.arg(auto_close)
  if (!is.logical(overlay) || length(overlay) != 1L || is.na(overlay)) {
    stop("overlay must be TRUE or FALSE.")
  }
  if (!is.logical(caret) || length(caret) != 1L || is.na(caret)) {
    stop("caret must be TRUE or FALSE.")
  }
  if (!is.list(toggle_attributes) ||
      (length(toggle_attributes) && (is.null(names(toggle_attributes)) ||
       any(!nzchar(names(toggle_attributes)))))) {
    stop("toggle_attributes must be a named list of HTML attributes.")
  }
  reserved <- c("inputId", "label", "icon", "icon_only", "class",
                "id", "data-bs-toggle", "data-bs-auto-close",
                "aria-expanded", "aria-controls")
  if (any(names(toggle_attributes) %in% reserved)) {
    stop("toggle_attributes cannot replace dropdown identity or behavior attributes.")
  }
  toggle <- do.call(toolbarButton, c(list(
    inputId = inputId, label = label, icon = icon, icon_only = icon_only,
    class = paste("msw-dropdown-toggle", if (caret) "dropdown-toggle", class)
  ), toggle_attributes))
  # Opening the menu is not an action; only menu items are Shiny inputs.
  toggle <- htmltools::tagQuery(toggle)$removeClass("action-button")$allTags()
  menu_id <- paste0(inputId, "-menu")
  toggle <- htmltools::tagAppendAttributes(toggle,
    `data-bs-toggle` = "dropdown", `data-bs-auto-close` = auto_close,
    `aria-expanded` = "false", `aria-controls` = menu_id)
  if (overlay && is.null(toggle_attributes[["data-bs-config"]])) {
    # Viewport positioning must not use the sidebar as a clipping boundary.
    toggle <- htmltools::tagAppendAttributes(toggle, `data-bs-config` = paste0(
      '{"popperConfig":{"strategy":"fixed","modifiers":[',
      '{"name":"offset","options":{"offset":[0,2]}},',
      '{"name":"preventOverflow","options":{"boundary":[],"rootBoundary":"viewport"}},',
      '{"name":"flip","options":{"boundary":[],"rootBoundary":"viewport"}},',
      '{"name":"computeStyles","options":{"adaptive":false}}]}}'))
  }
  widget <- htmltools::tags$div(
    class = paste("msw-toolbar-dropdown",
                  switch(direction, down = "dropdown", up = "dropup",
                         start = "dropstart", end = "dropend"), wrapper_class),
    `data-msw-overlay` = if (overlay) "true" else NULL,
    toggle,
    htmltools::tags$div(
      id = menu_id,
      class = paste("dropdown-menu", paste0("dropdown-menu-", align), menu_class),
      `aria-labelledby` = inputId, ...
    )
  )
  if (overlay) widget <- htmltools::attachDependencies(widget, htmltools::htmlDependency(
    name = "moreShinyWidgets-dropdown", version = "0.1.0",
    src = c(file = system.file("www", package = "moreShinyWidgets")),
    script = "dropdown.js"
  ))
  widget
}

toolbarDropdownItem <- function(inputId, label, icon = NULL,
                                class = NULL, ...) {
  item <- toolbarButton(inputId, label, icon = icon, icon_only = FALSE,
                        class = paste("dropdown-item", class), ...)
  # Keep the Shiny action binding, without the Bootstrap .btn appearance.
  htmltools::tagQuery(item)$removeClass("btn")$allTags()
}
