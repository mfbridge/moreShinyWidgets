# moreShinyWidgets

Small composable Shiny widgets. The first release provides button toolbars,
icon buttons, flexible empty fills, and search inputs.

Install from source with R CMD INSTALL moreShinyWidgets. Install bsicons for
Bootstrap icon names; pass any HTML icon instead to avoid that dependency.
The default layout targets Bootstrap 5 (for example bslib::page_sidebar()).

```r
moreShinyWidgets::buttonToolbar(
  start = moreShinyWidgets::toolbarButton("add", "Add", icon = "plus"),
  end = moreShinyWidgets::toolbarButton("settings", "Settings", icon = "gear")
)
# Ordered items support any number of expanding empty fills:
moreShinyWidgets::buttonToolbar(
  moreShinyWidgets::toolbarButton("refresh", "Refresh", icon = "arrow-clockwise"),
  moreShinyWidgets::toolbarSpacer(),
  moreShinyWidgets::toolbarSearch("query"),
  moreShinyWidgets::toolbarSpacer(),
  moreShinyWidgets::toolbarButton("help", "Help", icon = "question-circle")
)
```

Use lists for multiple controls in a region. start/center/end align controls
within the toolbar; center occupies the available space between side regions
and is not guaranteed to be the geometric midpoint with unequal side widths.
Do not mix regions with ordered items.

Shiny exposes input$add as an action count and input$query as search text.
Use session$ns() for IDs in modules and shiny::updateTextInput() for search.
Buttons keep native keyboard activation; toolbar navigation follows normal
Tab order. Icon-only buttons have an accessible name and a title.

## Styling

The toolbar widgets ship no stylesheet, style block, palette or fixed dimensions. Clearable search attaches a small JavaScript event handler.
Default Bootstrap utility classes supply layout; the active app theme supplies
appearance. Replace class and region_class to use your own layout classes.
Each control accepts class; search also accepts input_class. Attributes such as
style or disabled can be supplied explicitly by the caller via ... on controls.
Shiny itself supplies its standard input markup and optional width styling.

Stable hooks: .msw-button-toolbar, .msw-toolbar-region, .msw-toolbar-spacer,
.msw-toolbar-search, and data-region="start|center|end".

Run the example with shiny::runApp(system.file("examples", package =
"moreShinyWidgets")). It demonstrates search filtering and reactive buttons.

Package maintainer email is a placeholder; replace it before distribution.

Search has an accessible clear button inside the field by default. Clicking it
empties the input, notifies Shiny, and returns focus to the field. Set clear =
FALSE to use a native search input instead, or replace clear_class and
clear_label. Disabled and read-only inputs cannot be cleared.
For a single row, pass toolbarSearch() among ordered buttonToolbar() items.
Give the search app-specific flex sizing so it can shrink in narrow sidebars.

## Wunderbaum trees and tree grids

Wunderbaum 0.14.1 and Bootstrap Icons 1.13.1 are vendored locally with their MIT
licenses. No CDN is needed. The tree includes upstream structural CSS and icon
fonts; the toolbar remains stylesheet-free. Customize the tree with upstream
--wb-* variables and classes in your application. The desktop demonstrates
Bootstrap light/dark theme mappings, square borders and border-only focus.

Set a node's type to video for camera-video, csv/tsv/excel for
file-earmark-spreadsheet, or event for list-nested. These use the bundled
Bootstrap Icons glyphs. Override or extend the defaults through options$types,
or supply a node-specific icon. File extensions do not automatically infer types.

Use wunderbaumOutput(NS(id)("tree")) in module UI and renderWunderbaum() in
module server. Call updateWunderbaum("tree", ..., session = session) with the
unqualified ID: the module session supplies the namespace exactly once.

input$tree contains active, selected, expanded, state, and activeNode.
activeNode includes the active item's key, title, type, data, and parentKeys
(from its parent to the root), for routing item-specific Shiny views.
Repeated identical snapshots are suppressed per mounted tree. A fresh render
and an explicit active-node update each report state even if it is unchanged.
input$tree_event reports activation, selection, expansion, load, modification,
edit, drag/drop and other bridged native events. Custom callbacks remain supported.
input$tree_result and input$tree_error report correlated method results and errors.

- updateWunderbaum(): replace data; set selection, activation, expansion, filter,
  or JSON options. character(0) clears selection/expansion, active = NULL clears
  activation, and filter = "" clears filtering.
- callWunderbaum(): invoke public tree or node methods (addChildren, remove,
  setTitle, moveTo, setState, toDictArray, and other native APIs). Use key to
  target a node and wunderbaumNodeRef() for node-object arguments.
- server_lazy = TRUE sends input$tree_lazyload. Respond with
  wunderbaumChildren("tree", request$requestId, children, session = session).
  Concurrent requests have separate IDs; timeouts, errors and disposal reject
  pending promises. Native URL/Promise lazyLoad callbacks remain an alternative.
- Pass native options and htmlwidgets::JS() callbacks at construction for treegrid
  columns, rendering, editing/validation, drag/drop policy, keyboard behavior,
  icons, types and filtering. Callback return values and promises are preserved.
  Client-side callbacks must handle synchronous vetoes; R observers are asynchronous.
  Update JSON options by proxy; rerender to replace JS callbacks.
- htmlwidgets controls dimensions (native adjustHeight is disabled). The wrapper
  manages source, ID, and element. Other native options remain available.
- Native instance: HTMLWidgets.find("#ID").getTree(), e.tree in callbacks, or
  mar10.Wunderbaum.getTree("ID"). No separate JavaScript implementation of the tree.

Try shiny::runApp(system.file("examples/wunderbaum", package = "moreShinyWidgets"))
for two independently namespaced modules, lazy loading, a treegrid, server updates,
reactive replacement, and dynamic removal/reinsertion.

The desktop tree sits below the toolbar. Filter searches it; × clears filtering.
The demo supports checkboxes, arrow-key navigation, F2/double-click rename, and
drag/drop. Import inserts a sample record, Save keeps tree data in session memory,
and Delete removes selected or active nodes; these are widget demonstrations,
not file operations.

Compatibility note for the pinned version: the adapter keeps the Shiny host intact
because native destroy() replaces its element. It also clears the active pointer
explicitly for updateWunderbaum(active = NULL), since 0.14.1's native
setActive(false) leaves that pointer set. These cases have browser regression tests.


Tree height is honored by default: wunderbaumOutput() and wunderbaumTree() use
fill = FALSE. Set fill = TRUE explicitly when the tree should participate in a
fillable container rather than use a fixed widget height.

## Dropdown buttons

Bootstrap 5 supplies dropdown behavior and styling (use a bslib Bootstrap 5 page).
By default, menus use viewport positioning and the browser top layer so they
can extend outside a scrolling sidebar without creating sidebar overflow.
A small JavaScript dependency coordinates this with Bootstrap while retaining
the original DOM location, inherited styling, keyboard controls and Shiny bindings.
No appearance CSS is added. Set overlay = FALSE for ordinary Bootstrap menus.
Browsers without the Popover API fall back to fixed positioning, which may still
be clipped by transformed ancestors.

```r
buttonToolbar(
  toolbarDropdown(NS("files")("more"), "More actions", icon = "three-dots",
    toolbarDropdownItem(NS("files")("refresh"), "Refresh", icon = "arrow-clockwise"),
    htmltools::tags$hr(class = "dropdown-divider"),
    toolbarDropdownItem(NS("files")("delete"), "Delete", disabled = TRUE),
    align = "end")
)
```

In a module server, observe input$refresh as a normal action count. Namespace
every toggle and item ID in module UI. Opening the toggle sends no input.
Menu items support updateActionButton(). The toggle is icon-only without a caret
by default; set icon_only = FALSE for a visible label and caret = TRUE for a caret.
Configure direction, align, auto_close, button class, menu_class, wrapper_class,
and toggle_attributes (for example list(disabled = TRUE)). Menu children may be
individual tags or a list; Bootstrap headers, dividers, links and form controls
can be supplied as tags. Arrow keys and Escape use Bootstrap's native handling.
Use .msw-toolbar-dropdown and .msw-dropdown-toggle to style toggles separately
from .dropdown-item menu actions.

Run shiny::runApp(system.file("examples/dropdown", package = "moreShinyWidgets"))
for two independent modules, disabled items, labelled/caret toggles, updates and
dynamic menu replacement.

## Virtual table editor

`tableEditor()` adds an Excel-style Shiny input without a grid library or new browser dependencies. Fixed-height cells render only the visible rows and columns, with frozen column and row headings. Colors follow the host Bootstrap variables; `--msw-table-border` and `--msw-table-selection` can override them.

```r
columns <- list(
  list(key = "name", type = "text", required = TRUE, width = 180),
  list(key = "value", type = "integer", min = 0, max = 100)
)
data <- data.frame(name = c("Retries", "Timeout"), value = c(3L, 30L))
# Small table: embed data and edit immediately in the browser.
tableEditor("config", data, columns)
# Large table: UI inside your app; module controls paging and validation.
tableEditor(shiny::NS("config")("table"), columns = columns,
            nrow = nrow(data), server = TRUE)
# In server:
editor <- tableEditorServer("config", data, columns)
# editor$data() is reactive; editor$replace(new_data) resets cache/history.
```

Run `shiny::runApp(system.file("examples/table-editor", package = "moreShinyWidgets"))` for small-config and million-row demos.

Scrolling is continuous by default. For server tables over 10,000 rows, use
the **Row** field to jump to an absolute row number. To opt into numbered
pages instead, set `rows_per_page = 10000L` on `tableEditor()`.
Linked rows, selection and edits keep their absolute indices.
Server tables fetch the visible columns and a small margin in row blocks of
`page_size`. Give `tableEditorServer()` a named list of `computed` functions
to supply read-only columns on demand. Each function receives one-based row
indices and returns a vector of the same length.

For a file or database, pass a zero-row schema as `data`, the total
`row_count` and a `read_chunk(rows, keys)` function to `tableEditorServer()`.
The reader receives one-based row indices and the requested stored column
names. Return the selected columns in row order. When the first edit or a call
to `editor$data()` requires all values, the reader receives `NULL` for rows and
must return the complete data frame. A successful edit makes that frame the
source for subsequent requests. Computed columns remain read-only.

- Click or drag to select a rectangle; Shift+click or Shift+arrows extends it.
- Double-click, F2, Enter, or typing starts editing. Enter/Tab commits; Escape cancels.
- Arrows, Tab, Home/End, Ctrl+Home/End, and Page Up/Down navigate.
- Ctrl/Cmd+C, X, V copy, cut, and paste quoted TSV (tabs, newlines and quotes inside cells supported).
- Delete clears a selection; Ctrl/Cmd+D fills down from its first row.
- Ctrl/Cmd+Z undoes, Ctrl/Cmd+Y or Shift+Z redoes; Ctrl/Cmd+A selects all.

Column schemas support `text`, 32-bit `integer`, finite `number`, `boolean` (true/false/1/0), ISO `date`, `readonly`, `required`, `min`, `max`, `choices` and `pattern`. Empty cells become null/NA. Use regex syntax shared by JavaScript and R. R validates server batches atomically and rejects stale revisions; invalid paste leaves all cells unchanged. The controller retains the complete data frame in R and batches assignments by column. Schema types should match the data frame column types.

Server blocks default to 128 rows. The browser caches eight blocks by default and expands the cache if necessary to cover the viewport. After each reply, the browser checks which blocks the current viewport still needs. Scroll events coalesce through animation frames. Edits transfer only changed cells in a single transaction. UI and controller `page_size` and `max_batch` must match. One edit transaction is outstanding at a time. Local `input$config` contains the latest `{revision, cells}` patch with zero-based row and column indices. Server-mode authoritative state comes from `editor$data()`.

Selections and pastes are capped at 10,000 cells. Clipboard text is capped at 1,024 characters per allowed cell in aggregate. Copy and edit require all selected cells to be loaded. History defaults to 100 transactions and is bounded by `history_limit * max_batch` cells. Replacing server data clears history. After a 15-second timeout the widget automatically retries the current viewport and ignores stale replies. Local mode retains the full table in browser memory.

This editor provides spreadsheet navigation and editing, without formulas, workbook import/export, sorting/filtering, row insertion, merged cells or an autofill drag handle. Browser scroll-height limits apply: one million rows at the default 26px height is covered by the browser smoke test. Larger row counts are not guaranteed. No timing or throughput benchmark is claimed.

Developer checks: `node tests/table-core.cjs`, `Rscript tests/table-editor.R` (from package root), and `node tests/table-browser.cjs` with Playwright available (`MSW_BROWSER` defaults to `msedge`). Browser tests save local and large-table screenshots.

The controller also accepts `data = reactive(...)` and `on_edit = function(data) ...` for an application-owned model. It synchronizes external changes without echoing accepted edits back as replacements. The callback commits the validated batch atomically; a thrown error rejects it. Returning NULL from the data reactive disables edits (for example, after removing a file or changing its schema). Schema changes require a new controller and widget host.

Set `append_row = TRUE` in both UI and controller for a synthetic blank end row: editing or pasting content appends rows and reveals a new blank row. Untouched blank rows are never stored. Set `delete_rows = TRUE` on both sides for row-number selection plus Delete/Backspace deletion (Shift-click selects row ranges). Appends and deletes reset cell undo/redo history. An optional `on_rows(data, operation)` callback commits structural edits to an application model; `operation$keep` contains one-based old row indices, with NA entries for appended rows. Callbacks must update data and row identities atomically.

The editor height defaults to `"100%"`, filling a parent with a defined height. Flex layouts must carry `min-height: 0` through their wrappers so scrolling stays inside the grid. Supply `height = "320px"` (or another explicit size) for a fixed-height editor.

Drag the right edge of a column header to resize it. Double-click that edge to fit the header and resident cell contents. Widths stay between 40 and 2,000 pixels; auto-fit measures at most 10,000 loaded rows and does not request the complete server table. Widths remain in the current widget instance across ordinary edits and scrolling.


With `edit_headers = TRUE`, double-click a header label to rename it. Local mode
updates column keys and labels. Server mode emits `<inputId>_header` with `col`,
`key`, and `name`; the application validates and commits the schema change.
Double-clicking the header's resize boundary still auto-fits.

With `append_column = TRUE`, a trailing blank column allows naming a new field or
entering a value to create a generated field. Server mode emits the header event
with optional `row` and `value`; the application commits column creation and cell
entry atomically. An empty column schema is supported in this mode.

Click the top-left corner to select all stored cells (also Ctrl/Cmd+A). Selection
highlights row and column headers. Corner selection clears values with Delete;
row-number selection removes rows when row deletion is enabled.

Cell diagnostics can be supplied independently of validation or data editing:

```r
issues <- data.frame(row = 0L, col = 1L, severity = "error",
                     message = "End must be no earlier than start.", icon = TRUE)
tableEditor("config", data, columns, issues = issues)
updateTableIssues("config", issues, session = session)
updateTableIssues("config", NULL, session = session) # clear all markers
```

Specifications use zero-based row/column indices, `warning` or `error`, a plain-text
message, and optional `icon` (defaults to TRUE). There is one marker per cell, with a
10,000-cell bound. Updates replace the entire marker set while preserving data,
selection and active editing. Borders use the host's warning/danger theme colors.
Embedded Bootstrap icons provide tooltips and accessible descriptions without an
additional browser dependency. Icons sit opposite the content alignment (right for
left-aligned values; left for right-aligned or centered values), overlaying the cell
without changing padding or centering. Dropdown arrows remain visible. Client code
can dispatch `msw-table-issues` with `detail.issues` for the same behavior. The caller
supplies fresh diagnostics when values or row indices change; markers do not enforce
validation by themselves.
