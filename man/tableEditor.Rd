\name{tableEditor}
\alias{tableEditor}
\alias{tableEditorServer}
\alias{updateTableHighlight}
\alias{updateTableIssues}
\title{Compact virtual spreadsheet input}
\description{A dependency-free JavaScript table editor with row and column virtualization, bounded server page caching, clipboard operations and transactional history. Uses existing Shiny and htmltools infrastructure.}
\usage{
tableEditor(inputId, data = NULL, columns = NULL, nrow = NULL,
  server = FALSE, height = "100\%", row_height = 26L,
  page_size = 128L, cache_pages = 8L, max_batch = 10000L,
  history_limit = 100L, append_row = FALSE, delete_rows = FALSE, edit_headers = FALSE, append_column = FALSE, linked_row = FALSE, issues = NULL, fill_columns = FALSE,
  rows_per_page = NULL)
tableEditorServer(id, data, columns, max_batch = 10000L,
  page_size = 128L, on_edit = NULL, append_row = FALSE,
  delete_rows = FALSE, on_rows = NULL, computed = list(),
  read_chunk = NULL, row_count = NULL)
updateTableHighlight(inputId, row = NULL, session = shiny::getDefaultReactiveDomain(), follow = FALSE)
updateTableIssues(inputId, issues = NULL, session = shiny::getDefaultReactiveDomain())
}
\arguments{
\item{issues}{Optional data frame or list of cell specifications. Each contains zero-based row and col indices, severity (warning or error), a plain-text message, and optional logical icon (defaults to TRUE). At most 10000 unique cells are permitted; messages are bounded to 4096 characters. NULL or an empty list clears diagnostics. Updates replace all markers without changing values, selection or focus.}
\item{fill_columns}{Share available width evenly among the data columns when the viewport resizes. Columns retain a minimum width of 40 pixels.}
\item{follow}{Scroll minimally to keep the linked row visible, without changing selection. Hidden tables and active cell editors do not follow.}
\item{linked_row}{Enable an independent orange row-number marker for linked playback or external position. Does not select; scrolling is opt-in.}
\item{row}{Zero-based row index or NULL to clear the marker.}
\item{session}{Shiny session used to namespace the input and send the update.}
\item{inputId}{Namespaced Shiny input ID.}
\item{id}{Shiny module ID. The module's table input is named \code{table}.}
\item{data}{Data frame. The server controller also accepts a reactive function returning a data frame, or NULL when unavailable. External data changes invalidate the cache and history.}
\item{columns}{List of column specifications: key, label, type (text, integer, number, boolean, date), width, readonly, required, min, max, choices, allow_other and pattern. Columns with choices use inline dropdown editors and validate clipboard values against the same list. Set allow_other to TRUE to retain pasted values outside the list for application validation. Patterns must work in both JavaScript and R regular expressions.}
\item{nrow}{Total server row count. Defaults to the data frame row count.}
\item{server}{Request pages from R instead of embedding complete data.}
\item{height}{CSS height; defaults to filling a parent with a defined height. Supply a pixel height for a fixed-size editor.}
\item{row_height}{Fixed row height in pixels.}
\item{on_edit}{Optional synchronous callback accepting the validated data frame, to commit edits to application state. Throwing an error rejects the batch. The callback must commit atomically and return invisibly.}
\item{page_size}{Maximum rows per page; match UI and controller.}
\item{cache_pages}{Number of row blocks retained in the browser, with a minimum of one viewport. The browser requests one block at a time.}
\item{rows_per_page}{Optional row count for numbered pages. The default is a continuous virtual scrollbar. Selection, edits and linked rows use absolute indices.}
\item{read_chunk}{Optional function of one-based row indices and column keys. Supply a zero-row data frame as the schema in \code{data}. The function returns the requested columns in row order. For a full read (the first edit or an explicit call to the data accessor), indices are NULL and the result must be a data frame matching the schema.}
\item{row_count}{Total number of source rows when using \code{read_chunk}.}
\item{computed}{Named list of functions for read-only columns. Each accepts one-based row indices and returns the corresponding values.}
\item{max_batch}{Maximum cells per selection or atomic edit; match UI and controller.}
\item{append_row}{Show an editable blank end row and permit contiguous append batches. Match UI and controller.}
\item{delete_rows}{Allow Delete/Backspace on row-number selections to delete rows. Match UI and controller.}
\item{on_rows}{Optional atomic callback accepting data and an operation list with one-based keep indices; NA indices identify new rows. Called for append/delete instead of on_edit.}
\item{append_column}{Show a trailing blank column. Naming its header or entering a cell creates a column. Server mode emits the header event, with optional row and value for cell entry, for the application to commit atomically. Allows an empty column schema.}
\item{edit_headers}{Enable double-click header editing. In server mode emits an input named with the table ID plus _header, containing col, key and name, for the application to validate and commit.}
\item{history_limit}{Maximum retained undo transactions.}
}
\value{\code{tableEditor} returns an HTML tag with dependencies. \code{tableEditorServer} returns a list with a reactive \code{data} accessor, a \code{replace(value, selected_row = NULL)} function, an \code{updateChoices(key, choices)} function, and a reactive \code{selection} accessor returning zero-based start/end row indices (NULL when unavailable or stale). Supply a zero-based \code{selected_row} to select and reveal it after replacement. Use \code{updateChoices} to refresh an existing dropdown column without changing rows, selection or history. Set \code{empty_label} on an optional column to label the blank choice. Edit errors are also sent to the Shiny input named by appending \code{_error} to the table ID.}
\details{Cell issues use themed border overlays and optional embedded Bootstrap warning/error icons. Icons overlay the side opposite the content alignment (right for left-aligned values, left for right-aligned or centered values), without changing text padding or alignment. Dropdown arrows retain their space. Tooltip messages and accessible descriptions are plain text. Client code can dispatch a \code{msw-table-issues} CustomEvent with \code{detail.issues} containing the full specification array. Supply updated diagnostics when data or row indices change. Client code can dispatch a \code{msw-table-highlight} CustomEvent on the widget with \code{detail.row} containing a zero-based index or null and optional \code{detail.follow} for scrolling. Local input values contain the latest changed cells and revision, rather than the full table. Server mode validates complete edit batches in R before accepting changes. Row and column indices in messages are zero-based. Clipboard selections must fit the batch limit and be loaded. Undo history is local to the browser and cleared when server data is replaced. See the installed table-editor example for both modes.}







