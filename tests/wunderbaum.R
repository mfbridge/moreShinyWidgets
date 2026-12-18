library(moreShinyWidgets)
widget <- wunderbaumTree(list(list(key = "a", title = "A")),
                          options = list(checkbox = TRUE), elementId = "module-tree")
stopifnot(inherits(widget, "htmlwidget"), identical(widget$elementId, "module-tree"),
          identical(widget$x$options$checkbox, TRUE))
html <- as.character(wunderbaumOutput(shiny::NS("module")("tree")))
stopifnot(grepl('id="module-tree"', html, fixed = TRUE),
          grepl("wunderbaumTree", html, fixed = TRUE))
sent <- list()
session <- list(
  ns = shiny::NS("module"),
  sendCustomMessage = function(type, message) {
    sent[[length(sent) + 1L]] <<- list(type = type, message = message)
  }
)
updateWunderbaum("tree", selected = character(), active = NULL, filter = "",
                 expanded = "a", data = list(), session = session)
message <- sent[[1]]$message
stopifnot(identical(message$id, "module-tree"),
          identical(message$changes$selected, list()),
          identical(message$changes$data, list()),
          "active" %in% names(message$changes),
          is.null(message$changes$active), identical(message$changes$filter, ""))
callWunderbaum("tree", "moveTo", key = "a",
               args = list(wunderbaumNodeRef("b"), "over"),
               request_id = "move", session = session)
stopifnot(identical(sent[[2]]$message$args[[1]], list(mswNodeKey = "b")),
          identical(sent[[2]]$message$requestId, "move"))
wunderbaumChildren("tree", "request-1", list(list(key = "child", title = "Child")),
                    session = session)
stopifnot(identical(sent[[3]]$message$id, "module-tree"),
          identical(sent[[3]]$message$requestId, "request-1"))
stopifnot(inherits(try(callWunderbaum("tree", "_private", session = session),
                      silent = TRUE), "try-error"),
          inherits(try(wunderbaumTree(options = list(element = "other")),
                      silent = TRUE), "try-error"))
deps <- htmltools::findDependencies(htmltools::as.tags(widget))
stopifnot(any(vapply(deps, function(x) identical(x$name, "wunderbaum"), logical(1))))
cat("Wunderbaum R and module-message checks passed\n")

default_output <- as.character(wunderbaumOutput("fixed", height = "175px"))
stopifnot(grepl("height:175px", default_output, fixed = TRUE),
          !grepl("html-fill-item", default_output, fixed = TRUE),
          grepl("html-fill-item", as.character(wunderbaumOutput("fill", fill = TRUE)), fixed = TRUE))
