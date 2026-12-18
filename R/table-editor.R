# Compact virtual table input. Column schema is shared by browser and R.
tableEditor <- function(inputId, data = NULL, columns = NULL, nrow = NULL,
                        server = FALSE, height = "100%", row_height = 26L,
                        page_size = 128L, cache_pages = 8L, max_batch = 10000L,
                        history_limit = 100L, append_row = FALSE, delete_rows = FALSE, edit_headers = FALSE, append_column = FALSE, linked_row = FALSE, issues = NULL, fill_columns = FALSE,
                        rows_per_page = NULL) {
  if (!is.null(data) && !is.data.frame(data)) stop("data must be a data frame.")
  if (is.null(columns)) {
    if (is.null(data)) stop("Supply columns when data is NULL.")
    columns <- lapply(names(data), function(key) list(key = key, label = key,
      type = if (is.logical(data[[key]])) "boolean" else if (is.integer(data[[key]]))
        "integer" else if (is.numeric(data[[key]])) "number" else if (inherits(data[[key]], "Date")) "date" else "text"))
  }
  columns <- lapply(columns, function(column) {
    if (!is.null(column$choices)) column$choices <- as.list(column$choices)
    column
  })
  keys <- vapply(columns, function(x) x$key, character(1))
  if ((!length(keys) && !append_column) || anyDuplicated(keys)) stop("Column keys must be unique and nonempty.")
  for (column in columns) {
    if (!is.null(column$type) && !column$type %in% c("text", "integer", "number", "boolean", "date")) stop("Unknown column type.")
    if (!is.null(column$width) && (!is.numeric(column$width) || column$width < 40)) stop("Column width must be at least 40.")
  }
  for (value in c(list(row_height, page_size, cache_pages, max_batch, history_limit),
                   if (!is.null(rows_per_page)) list(rows_per_page)))
    if (length(value) != 1L || !is.finite(value) || value < 1 || value != floor(value)) stop("Limits must be positive integers.")
  count <- if (is.null(nrow)) if (is.null(data)) 0L else base::nrow(data) else nrow
  if (length(count) != 1L || !is.finite(count) || count < 0 || count != floor(count)) stop("Invalid row count.")
  if (!server && (is.null(data) || count != base::nrow(data))) stop("Local mode requires complete data.")
  rows <- if (server) list() else .te_rows(data, keys)
  config <- list(columns = columns, rows = rows, count = count, server = server,
    rowHeight = row_height, fillColumns = fill_columns, pageSize = page_size, cachePages = cache_pages, rowsPerPage = rows_per_page,
    maxBatch = max_batch, historyLimit = history_limit, appendRow = append_row, deleteRows = delete_rows, editHeaders = edit_headers, appendColumn = append_column, linkedRow = linked_row, issues = .te_issues(issues))
  htmltools::attachDependencies(htmltools::tags$div(id = inputId, class = "msw-table-editor",
    style = paste0("height:", htmltools::validateCssUnit(height)), tabindex = "0",
    role = "grid", `aria-label` = "Table editor",
    htmltools::tags$script(type = "application/json", class = "msw-table-config",
      htmltools::HTML(gsub("<", "\\u003c", as.character(jsonlite::toJSON(config, auto_unbox = TRUE, null = "null")), fixed = TRUE)))),
    htmltools::htmlDependency("moreShinyWidgets-table", "0.1.4",
      src = c(file = system.file("www", package = "moreShinyWidgets")),
      script = c("table-core.js", "table-editor.js"), stylesheet = "table-editor.css"))
}

.te_issues <- function(issues) {
  if(is.null(issues)) return(list())
  if(is.data.frame(issues)) issues <- lapply(seq_len(base::nrow(issues)),function(i) as.list(issues[i,,drop=FALSE]))
  if(!is.list(issues) || length(issues)>10000L) stop("Supply at most 10000 cell issue specifications.")
  result <- lapply(issues,function(issue) {
    if(!is.list(issue)) stop("Each issue must be a row/col specification.")
    for(key in c("row","col")) {
      value <- issue[[key]]
      if(length(value)!=1L || !is.numeric(value) || !is.finite(value) || value<0 || value!=floor(value) || value>2^53-1) stop("Issue indices must be zero-based nonnegative integers.")
    }
    severity <- issue$severity; message <- issue$message
    icon <- if(is.null(issue$icon)) TRUE else issue$icon
    if(length(severity)!=1L || is.na(severity) || !severity %in% c("warning","error")) stop("Issue severity must be warning or error.")
    if(length(message)!=1L || !is.character(message) || is.na(message)) stop("Supply a tooltip message for each issue.")
    if(length(icon)!=1L || !is.logical(icon) || is.na(icon)) stop("Issue icon must be TRUE or FALSE.")
    list(row=issue$row,col=issue$col,severity=severity,message=substr(message,1,4096),icon=icon)
  })
  keys <- vapply(result,function(x)paste(x$row,x$col,sep=":"),character(1))
  if(anyDuplicated(keys)) stop("Supply only one issue per cell.")
  result
}

# Replace presentation-only diagnostics without modifying cells, focus or selection.
updateTableIssues <- function(inputId, issues = NULL, session = shiny::getDefaultReactiveDomain()) {
  session$sendCustomMessage("msw-table",list(id=session$ns(inputId),action="issues",issues=.te_issues(issues)))
}

.te_value <- function(value) if (is.na(value)) NULL else if (inherits(value, "Date")) as.character(value) else value
.te_rows <- function(data, keys) lapply(seq_len(base::nrow(data)), function(i)
  unname(lapply(keys, function(key) .te_value(data[[key]][i]))))

.te_parse <- function(value, column) {
  if (is.null(value) || identical(value, "")) {
    if (isTRUE(column$required)) stop("A value is required.")
    return(NA)
  }
  if (length(value) != 1L || is.na(value)) stop("Expected one non-missing value.")
    text = as.character(value)
  type <- if (is.null(column$type)) "text" else column$type
  result <- switch(type, text = text, number = {
    if (!grepl("^[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?$", text, perl = TRUE)) stop("Expected a number.")
        x = if (is.numeric(value)) as.double(value) else as.numeric(text)
        if (!is.finite(x)) stop("Expected a finite number.")
        x
  }, integer = {
        if (is.numeric(value)) {
            if (!is.finite(value) || value != trunc(value)) stop("Expected an integer.")
            x = suppressWarnings(as.integer(value))
        } else {
            if (!grepl("^[+-]?[0-9]+$", text)) stop("Expected an integer.")
            x = suppressWarnings(as.integer(text))
        }
        if (is.na(x)) stop("Integer is out of range.")
        x
  }, boolean = {
    x <- tolower(text); if (!x %in% c("true", "false", "1", "0")) stop("Expected true or false."); x %in% c("true", "1")
  }, date = {
    x <- suppressWarnings(as.Date(text, format = "%Y-%m-%d"))
    if (is.na(x) || !identical(format(x, "%Y-%m-%d"), text)) stop("Expected YYYY-MM-DD."); x
  })
  if (!is.null(column$min) && result < column$min) stop("Below minimum.")
  if (!is.null(column$max) && result > column$max) stop("Above maximum.")
    if (!is.null(column$choices) && !isTRUE(column$allow_other)) {
        choices = as.character(column$choices)
        valid = if (type == "boolean") tolower(as.character(result)) %in% tolower(choices) else
            as.character(result) %in% choices
        if (!valid) stop("Value is not an allowed choice.")
    }
  if (!is.null(column$pattern) && !grepl(column$pattern, text, perl = TRUE)) stop("Value does not match pattern.")
  result
}

# Server owns the complete data; browser retains only a bounded page cache.
tableEditorServer <- function(id, data, columns, max_batch = 10000L,
                              page_size = 128L, on_edit = NULL, append_row = FALSE,
                              delete_rows = FALSE, on_rows = NULL, computed = list(),
                              read_chunk = NULL, row_count = NULL) {
  shiny::moduleServer(id, function(input, output, session) {
    source <- if (is.function(data)) data else NULL
    initial <- if (is.null(source)) data else shiny::isolate(source())
    if (!is.null(read_chunk)) {
        stopifnot(is.function(read_chunk), is.null(source), is.data.frame(initial), nrow(initial) == 0L,
            is.numeric(row_count), length(row_count) == 1L, is.finite(row_count),
            row_count >= 0, row_count == floor(row_count), row_count <= .Machine$integer.max)
    }
    schema = names(initial)
    current = shiny::reactiveVal(if (is.null(read_chunk)) initial else NULL)
    size_now = function() if (is.null(current())) row_count else nrow(current())
    # A reader serves bounded windows until an edit needs an owned copy.
    complete = function() {
        if (!is.null(current())) return(current())
        value = read_chunk(NULL, schema)
        stopifnot(is.data.frame(value), identical(names(value), schema), nrow(value) == row_count)
        value
    }
    available <- TRUE
    revision <- 0L
    selection_epoch <- shiny::reactiveVal(0L)
    columns <- lapply(columns, function(column) {
      if (!is.null(column$choices)) column$choices <- as.list(column$choices)
      column
    })
    keys <- vapply(columns, function(x) x$key, character(1))
    stopifnot(is.data.frame(initial), all(keys %in% c(names(initial), names(computed))),
              length(computed) == length(unique(names(computed))), all(names(computed) %in% keys),
              all(vapply(computed, is.function, logical(1))),
              all(vapply(columns, function(x) !x$key %in% names(computed) || isTRUE(x$readonly), logical(1))),
              is.null(on_edit) || is.function(on_edit), is.null(on_rows) || is.function(on_rows))
    initial <- NULL
    reply <- function(message) session$sendCustomMessage("msw-table", c(list(id = session$ns("table")), message))
    updateChoices <- function(key, choices) {
      index <- match(key, keys)
      stopifnot(length(index) == 1L, !is.na(index), !is.null(columns[[index]]$choices),
                is.atomic(choices), !is.null(choices), !anyNA(choices))
      values <- unname(as.list(choices))
      if (!identical(columns[[index]]$choices, values)) {
        columns[[index]]$choices <<- values
        reply(list(action = "choices", col = index - 1L, choices = values))
      }
    }
    replace <- function(value, selected_row = NULL) {
      available <<- !is.null(value)
      if (is.null(value)) value = if (is.null(current())) data else current()[0, , drop = FALSE]
      stopifnot(is.data.frame(value), identical(names(value), schema))
      if (!is.null(selected_row)) stopifnot(is.numeric(selected_row), length(selected_row) == 1L,
        is.finite(selected_row), selected_row == floor(selected_row), selected_row >= 0L, selected_row < base::nrow(value))
      current(value); revision <<- revision + 1L; selection_epoch(revision)
      message = list(action = "reset", revision = revision, count = base::nrow(value))
      message$selectedRow = selected_row
      reply(message)
    }
    if (!is.null(source)) shiny::observe({
      value <- source()
      if (is.null(value)) {
        if (available) replace(NULL)
      } else if (!available || !identical(value, current())) replace(value)
    }, priority = 100)
    shiny::observeEvent(input$table_request, {
      req <- input$table_request
      if (!identical(as.integer(req$revision), revision)) {
        reply(list(action = "reset", revision = revision, count = size_now()))
      } else {
        start <- as.integer(req$start); size <- as.integer(req$size)
        if (length(start) == 1L && length(size) == 1L && !is.na(start) && !is.na(size) && start >= 0L && size > 0L && size <= page_size) {
          indices = seq.int(as.double(start) + 1, length.out = min(size, max(0, size_now() - start)))
          # A single vector per requested column avoids a list allocation for
          # every cell and avoids slicing thousands of offscreen channels.
          first = 0L
          last = length(keys) - 1L
          if (!is.null(req$firstCol)) {
            first = as.integer(req$firstCol)
            last = as.integer(req$lastCol)
            if (length(first) != 1L || length(last) != 1L || is.na(first) || is.na(last) ||
                first < 0L || last < first || last >= length(keys)) return()
          }
          tryCatch({
            requested = keys[seq.int(first, last) + 1L]
            stored = setdiff(requested, names(computed))
            chunk = if (is.null(current()) && length(stored)) read_chunk(indices, stored)
            page = lapply(requested, function(key) {
                values = if (key %in% names(computed)) computed[[key]](indices) else
                    if (!is.null(current())) current()[[key]][indices] else chunk[[key]]
                if (length(values) != length(indices)) stop("The source returned an incomplete block.")
                if (inherits(values, "Date") || is.factor(values)) values = as.character(values)
                I(unname(values))
            })
            if (is.null(req$firstCol)) {
                names(page) = requested
                reply(list(action = "page", revision = revision, start = start,
                    rows = .te_rows(as.data.frame(page, optional = TRUE), keys)))
            } else {
                reply(list(action = "page", revision = revision, start = start, token = req$token,
                    firstCol = first, size = length(indices), columns = unname(page)))
            }
          }, error = function(e) reply(list(action = "page", revision = revision, start = start,
              token = req$token, error = conditionMessage(e))))
        }
      }
    })
    shiny::observeEvent(input$table_edits, {
      req <- input$table_edits
      error <- NULL
      old_count = size_now()
      tryCatch({
        if (!available) stop("This table is no longer available.")
        if (!identical(as.integer(req$revision), revision)) stop("Data changed; reload and retry.")
        if (!length(req$cells) || length(req$cells) > max_batch) stop("Edit batch exceeds limit.")
            next_data = NULL
        parsed <- vector("list", length(req$cells))
        for (i in seq_along(req$cells)) {
          cell <- req$cells[[i]]
          if (!is.numeric(cell$row) || !is.numeric(cell$col) || length(cell$row) != 1L || length(cell$col) != 1L || !is.finite(cell$row) || !is.finite(cell$col) || cell$row != floor(cell$row) || cell$col != floor(cell$col)) stop("Invalid cell coordinates.")
          r <- as.integer(cell$row); c <- as.integer(cell$col)
          if (length(r) != 1L || length(c) != 1L || is.na(r) || is.na(c) || r < 0L || r >= old_count + (if (append_row) max_batch else 0L) || c < 0L || c >= length(keys)) stop("Cell is outside the table.")
          column <- columns[[c + 1L]]
          if (isTRUE(column$readonly)) stop("Column is read-only.")
                if (is.null(next_data) && (isTRUE(column$defer_type) || "before" %in% names(cell)))
                    next_data = complete()
                if (isTRUE(column$defer_type)) {
                    values = next_data[[keys[c + 1L]]]
                    column$type = if (inherits(values, "Date")) "date" else if (is.object(values)) NULL else
                        switch(typeof(values), integer = "integer", double = "number", logical = "boolean", character = "text")
                    if (is.null(column$type)) stop("Unsupported column type.")
                }
                if (is.null(current()) && "before" %in% names(cell) && r < old_count) {
                    original = .te_value(next_data[[keys[c + 1L]]][r + 1L])
                    if (!isTRUE(all.equal(original, cell$before, check.attributes = FALSE, tolerance = 1e-13)))
                        stop("Sample changed. Reopen the table before editing.")
                }
          parsed[[i]] <- list(row = r + 1L, col = c + 1L, value = .te_parse(cell$value, column))
        }
            if (is.null(next_data)) next_data = complete()
        new_count <- max(old_count, vapply(parsed, function(x) x$row, integer(1)))
        if (new_count > old_count) {
          added <- seq.int(old_count + 1L, new_count)
          if (!all(added %in% vapply(parsed, function(x) x$row, integer(1)))) stop("Append rows must be contiguous.")
          next_data <- next_data[c(seq_len(old_count), rep(NA_integer_, length(added))), , drop = FALSE]
          rownames(next_data) <- NULL
        }
            groups = split(parsed, vapply(parsed, function(x) x$col, integer(1)))
            for (edits in groups) {
                column_index = edits[[1L]]$col
          indices <- vapply(edits, function(x) x$row, integer(1))
          values <- do.call(base::c, lapply(edits, function(x) x$value))
          next_data[[keys[column_index]]][indices] <- values
        }
        if (new_count > old_count && !is.null(on_rows)) on_rows(next_data, list(keep = c(seq_len(old_count), rep(NA_integer_, new_count - old_count))))
        else if (!is.null(on_edit)) on_edit(next_data)
      }, error = function(e) error <<- conditionMessage(e))
      if (is.null(error)) { current(next_data); revision <<- revision + 1L; selection_epoch(revision) }
      cells <- if (is.null(error)) lapply(req$cells, function(cell) list(
        row = cell$row, col = cell$col,
        value = .te_value(current()[[keys[cell$col + 1L]]][cell$row + 1L]))) else NULL
      reply(list(action = "ack", transaction = req$transaction, revision = revision, error = error, cells = cells, count = size_now(), structural = size_now() != old_count))
    })
    shiny::observeEvent(input$table_delete, {
      req <- input$table_delete; error <- NULL
      tryCatch({
        if (!available || !delete_rows) stop("Row deletion is disabled.")
        if (!identical(as.integer(req$revision), revision)) stop("Data changed; reload and retry.")
        start <- req$start; end <- req$end
        if (!is.numeric(start) || !is.numeric(end) || length(start) != 1L || length(end) != 1L || !is.finite(start) || !is.finite(end) || start != floor(start) || end != floor(end) || start < 0 || end < start || end >= size_now() || end - start + 1 > max_batch) stop("Invalid row range.")
        next_data = complete()
        keep <- setdiff(seq_len(base::nrow(next_data)), seq.int(start + 1L, end + 1L))
        next_data <- next_data[keep, , drop = FALSE]; rownames(next_data) <- NULL
        if (!is.null(on_rows)) on_rows(next_data, list(keep = keep))
        else if (!is.null(on_edit)) on_edit(next_data)
      }, error = function(e) error <<- conditionMessage(e))
      if (is.null(error)) { current(next_data); revision <<- revision + 1L; selection_epoch(revision) }
      reply(list(action = "ack", transaction = req$transaction, revision = revision, error = error, count = size_now(), structural = TRUE))
    })
    list(data = shiny::reactive(complete()), replace = replace, updateChoices = updateChoices,
      selection = shiny::reactive({
        selection_epoch()
        count = size_now()
        value <- input$table_selection
        if (is.null(value) || !identical(as.integer(value$revision), revision)) return(NULL)
        start <- value$start; end <- value$end
        if (!is.numeric(start) || !is.numeric(end) || length(start) != 1L || length(end) != 1L ||
            !is.finite(start) || !is.finite(end) || start != floor(start) || end != floor(end) ||
            start < 0 || end < start || end >= count) return(NULL)
        list(start = as.integer(start), end = as.integer(end))
      }))
  })
}















# Update a non-selecting linked-row marker. Row indices are zero-based.
updateTableHighlight <- function(inputId, row = NULL, session = shiny::getDefaultReactiveDomain(), follow = FALSE) {
  if(!is.null(row) && (length(row)!=1L || !is.numeric(row) || !is.finite(row) || row<0 || row!=floor(row))) stop("row must be a nonnegative integer or NULL.")
  session$sendCustomMessage("msw-table",list(id=session$ns(inputId),action="highlight",row=row,follow=isTRUE(follow)))
}
