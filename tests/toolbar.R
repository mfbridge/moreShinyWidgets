library(moreShinyWidgets)
html <- function(x) as.character(htmltools::renderTags(x)$html)
button <- toolbarButton("module-refresh", "Refresh", icon = "arrow-clockwise")
b <- html(button)
stopifnot(grepl('id="module-refresh"', b, fixed = TRUE),
          grepl('aria-label="Refresh"', b, fixed = TRUE),
          grepl("action-button", b, fixed = TRUE),
          grepl("<svg", b, fixed = TRUE))
search <- toolbarSearch("module-query", value = "pear",
                        class = "my-search", input_class = "my-input")
s <- html(search)
stopifnot(grepl('role="searchbox"', s, fixed = TRUE),
          grepl('aria-label="Search"', s, fixed = TRUE),
          grepl('value="pear"', s, fixed = TRUE),
          grepl("my-input", s, fixed = TRUE))
t <- html(buttonToolbar(start = button, end = search, class = "my-toolbar",
                       region_class = c(start = "left", center = "middle", end = "right")))
stopifnot(grepl('role="toolbar"', t, fixed = TRUE),
          grepl('data-region="end"', t, fixed = TRUE),
          !grepl("d-flex", t, fixed = TRUE),
          !grepl("<style", t, fixed = TRUE))
stopifnot(inherits(try(buttonToolbar(button, end = search), silent = TRUE), "try-error"),
          inherits(try(toolbarButton("bad", "", icon = "plus"), silent = TRUE), "try-error"))
shiny::testServer(function(input, output, session) {
  output$query <- shiny::renderText(input$query)
  output$clicks <- shiny::renderText(input$refresh)
}, {
  session$setInputs(query = "pear", refresh = 2L)
  stopifnot(identical(output$query, "pear"), identical(output$clicks, "2"))
})
cat("Toolbar markup and Shiny input checks passed\n")

stopifnot(grepl("msw-search-clear", s, fixed = TRUE),
          grepl('aria-label="Clear search"', s, fixed = TRUE),
          !grepl("msw-search-clear", html(toolbarSearch("plain", clear = FALSE)), fixed = TRUE))
dep <- htmltools::renderTags(search)$dependencies
stopifnot(any(vapply(dep, function(x) identical(x$name, "moreShinyWidgets-search"), logical(1))))

dropdown <- html(toolbarDropdown("module-menu", "More", icon = "three-dots",
  toolbarDropdownItem("module-expand", "Expand", icon = "arrows-expand"),
  htmltools::tags$hr(class = "dropdown-divider"),
  toolbarDropdownItem("module-disabled", "Unavailable", disabled = TRUE),
  align = "end", direction = "up", caret = TRUE, auto_close = "outside"))
stopifnot(grepl('data-bs-toggle="dropdown"', dropdown, fixed = TRUE),
          grepl('aria-controls="module-menu-menu"', dropdown, fixed = TRUE),
          grepl('aria-labelledby="module-menu"', dropdown, fixed = TRUE),
          grepl("dropup", dropdown, fixed = TRUE),
          grepl("dropdown-menu-end", dropdown, fixed = TRUE),
          grepl('data-bs-auto-close="outside"', dropdown, fixed = TRUE),
          grepl('id="module-expand"', dropdown, fixed = TRUE))
toggle <- html(toolbarDropdown("menu", "More", icon = "three-dots"))
stopifnot(!grepl("action-button", toggle, fixed = TRUE),
          !grepl("dropdown-toggle", sub("msw-dropdown-toggle", "", toggle, fixed = TRUE), fixed = TRUE),
          !grepl("<style", toggle, fixed = TRUE),
          inherits(try(toolbarDropdown("bad", "More", icon = "three-dots",
            direction = "invalid"), silent = TRUE), "try-error"),
          inherits(try(toolbarDropdown("bad", "More", icon = "three-dots",
            toggle_attributes = list(id = "duplicate")), silent = TRUE), "try-error"))
item <- html(toolbarDropdownItem("action", "Action"))
stopifnot(grepl("action-button", item, fixed = TRUE),
          grepl("dropdown-item", item, fixed = TRUE),
          !grepl('class="btn ', item, fixed = TRUE))
cat("Dropdown markup checks passed\n")
stopifnot(grepl('data-msw-overlay="true"', dropdown, fixed = TRUE),
          grepl("data-bs-config", dropdown, fixed = TRUE),
          !grepl("data-msw-overlay", html(toolbarDropdown("local", "More",
            icon = "three-dots", overlay = FALSE)), fixed = TRUE),
          inherits(try(toolbarDropdown("bad", "More", icon = "three-dots",
            overlay = NA), silent = TRUE), "try-error"))
deps <- htmltools::renderTags(toolbarDropdown("dependency", "More", icon = "three-dots"))$dependencies
stopifnot(any(vapply(deps, function(x) identical(x$name, "moreShinyWidgets-dropdown"), logical(1))))
