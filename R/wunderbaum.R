#' Wunderbaum tree/treegrid with standard htmlwidgets and Shiny module support.
wunderbaumTree <- function(data = list(), options = list(), width = NULL,
                           height = "240px", elementId = NULL,
                           class = NULL, server_lazy = FALSE,
                           lazy_timeout = 30000L, fill = FALSE) {
  if (!is.list(options)) stop("options must be a list.")
  if (any(c("element", "id", "source") %in% names(options))) {
    stop("Use data and elementId instead of options$source, $element, or $id.")
  }
  types <- list(
    video = list(icon = "bi bi-camera-video"),
    csv = list(icon = "bi bi-file-earmark-spreadsheet"),
    tsv = list(icon = "bi bi-file-earmark-spreadsheet"),
    excel = list(icon = "bi bi-file-earmark-spreadsheet"),
    event = list(icon = "bi bi-list-ol")
  )
  if (!is.null(options$types) && !is.list(options$types)) stop("options$types must be a list.")
  options$types <- utils::modifyList(types, if (is.null(options$types)) list() else options$types, keep.null = TRUE)
  if (!is.logical(server_lazy) || length(server_lazy) != 1L || is.na(server_lazy)) {
    stop("server_lazy must be TRUE or FALSE.")
  }
  if (!is.numeric(lazy_timeout) || length(lazy_timeout) != 1L ||
      is.na(lazy_timeout) || lazy_timeout <= 0) stop("lazy_timeout must be positive.")
  htmlwidgets::createWidget(
    "wunderbaumTree",
    x = list(data = data, options = options, class = class,
             serverLazy = server_lazy, lazyTimeout = lazy_timeout),
    width = width, height = height, package = "moreShinyWidgets",
    elementId = elementId,
    sizingPolicy = htmlwidgets::sizingPolicy(
      viewer.padding = 0, browser.padding = 0, defaultHeight = 240,
      viewer.fill = fill, browser.fill = fill, fill = fill
    )
  )
}

wunderbaumOutput <- function(outputId, width = "100%", height = "240px", fill = FALSE) {
  htmlwidgets::shinyWidgetOutput(outputId, "wunderbaumTree",
                                width, height, package = "moreShinyWidgets", fill = fill)
}

renderWunderbaum <- function(expr, env = parent.frame(), quoted = FALSE) {
  if (!quoted) expr <- substitute(expr)
  htmlwidgets::shinyRenderWidget(expr, wunderbaumOutput, env, quoted = TRUE)
}

.wb_session <- function(session) {
  if (is.null(session)) stop("A Shiny session is required.")
  session
}

# Updates use unqualified IDs inside modules; the session applies its namespace.
updateWunderbaum <- function(id, data = NULL, selected = NULL, active = NULL,
                             expanded = NULL, filter = NULL, options = NULL,
                             session = shiny::getDefaultReactiveDomain()) {
  session <- .wb_session(session)
  changes <- list()
  if (!is.null(data)) changes$data <- data
  if (!is.null(selected)) changes$selected <- as.list(as.character(selected))
  if (!missing(active)) changes["active"] <- list(active)
  if (!is.null(expanded)) changes$expanded <- as.list(as.character(expanded))
  if (!is.null(filter)) changes$filter <- filter
  if (!is.null(options)) {
    if (any(c("element", "id", "source") %in% names(options))) {
      stop("Use data to replace the source; element and id cannot be updated.")
    }
    changes$options <- options
  }
  session$sendCustomMessage("msw-wunderbaum", list(
    id = session$ns(id), action = "update", changes = changes
  ))
  invisible(NULL)
}

# Invoke any public native tree or node method, preserving the native API.
callWunderbaum <- function(id, method, args = list(), key = NULL,
                           request_id = NULL,
                           session = shiny::getDefaultReactiveDomain()) {
  session <- .wb_session(session)
  if (!is.character(method) || length(method) != 1L || is.na(method) ||
      !grepl("^[A-Za-z][A-Za-z0-9]*$", method)) stop("method must be a public method name.")
  if (!is.list(args)) stop("args must be an ordered list of arguments.")
  session$sendCustomMessage("msw-wunderbaum", list(
    id = session$ns(id), action = "call", method = method, args = unname(args),
    key = key, requestId = request_id
  ))
  invisible(NULL)
}

wunderbaumNodeRef <- function(key) {
  if (!is.character(key) || length(key) != 1L || is.na(key)) stop("key must be a string.")
  list(mswNodeKey = key)
}

wunderbaumChildren <- function(id, request_id, children = list(), error = NULL,
                               session = shiny::getDefaultReactiveDomain()) {
  session <- .wb_session(session)
  session$sendCustomMessage("msw-wunderbaum", list(
    id = session$ns(id), action = "children", requestId = request_id,
    children = children, error = error
  ))
  invisible(NULL)
}


