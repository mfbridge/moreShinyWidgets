\name{wunderbaumTree}
\alias{wunderbaumTree}
\alias{wunderbaumOutput}
\alias{renderWunderbaum}
\alias{updateWunderbaum}
\alias{callWunderbaum}
\alias{wunderbaumNodeRef}
\alias{wunderbaumChildren}
\title{Wunderbaum Trees and Tree Grids for Shiny}
\description{An htmlwidget that bundles Wunderbaum 0.14.1 and Bootstrap Icons for offline use. Native options and JavaScript callbacks are preserved. Provides reactive state, server updates, public method calls, and correlated server lazy loading, including in Shiny modules.}
\usage{
wunderbaumTree(data = list(), options = list(), width = NULL,
  height = "240px", elementId = NULL, class = NULL,
  server_lazy = FALSE, lazy_timeout = 30000L, fill = FALSE)
wunderbaumOutput(outputId, width = "100\%", height = "240px", fill = FALSE)
renderWunderbaum(expr, env = parent.frame(), quoted = FALSE)
updateWunderbaum(id, data = NULL, selected = NULL, active = NULL,
  expanded = NULL, filter = NULL, options = NULL,
  session = shiny::getDefaultReactiveDomain())
callWunderbaum(id, method, args = list(), key = NULL,
  request_id = NULL, session = shiny::getDefaultReactiveDomain())
wunderbaumNodeRef(key)
wunderbaumChildren(id, request_id, children = list(), error = NULL,
  session = shiny::getDefaultReactiveDomain())
}
\arguments{
\item{data}{Native Wunderbaum source: a list of node lists, source object, or URL. Use stable unique string keys for server operations. Empty list clears the tree.}
\item{options}{Native Wunderbaum options. At construction, callbacks use htmlwidgets::JS(). Source, element and ID are managed by the wrapper. Server updates accept JSON options; supply callback changes by rerendering.}
\item{fill}{Opt into fill layout sizing. FALSE by default so the configured height is honored.}
\item{width, height}{Widget dimensions supported by htmlwidgets.}
\item{elementId}{Optional standalone widget ID; Shiny manages output IDs.}
\item{class}{Additional classes on the tree container.}
\item{server_lazy}{Use Shiny requests for lazy nodes. Do not also supply options$lazyLoad.}
\item{lazy_timeout}{Positive response timeout in milliseconds.}
\item{outputId}{UI output ID. Apply NS() in module UI.}
\item{expr, env, quoted}{Standard Shiny render expression, environment and quoting flag.}
\item{id}{Unqualified widget ID inside a module server. The session applies its namespace.}
\item{selected, expanded}{Character vectors of keys; character(0) clears the respective state. NULL leaves unchanged.}
\item{active}{Omit to leave unchanged; a key activates a node, explicit NULL clears activation.}
\item{filter}{Filter text; empty string clears the filter. NULL leaves unchanged.}
\item{session}{Shiny session or module session.}
\item{method}{Native public tree or node method name.}
\item{args}{Ordered list of native method arguments. Use wunderbaumNodeRef() where the native method expects a node object.}
\item{key}{Node key; NULL in callWunderbaum targets the tree instead.}
\item{request_id}{Optional correlation ID for a call result, or the requestId from a lazy-load request.}
\item{children}{Native list of child nodes for a lazy-load response.}
\item{error}{Optional error text to reject a lazy-load request.}
}
\value{wunderbaumTree returns an htmlwidget; wunderbaumOutput returns an output tag; renderWunderbaum returns a render function. Message helpers return invisible NULL. wunderbaumNodeRef returns a serializable node reference.}
\details{
Inside a module server, input$tree (for output ID tree) contains active, selected,
expanded, and native state. The activeNode field contains key, title, type, data and parentKeys for item-based
views; it is NULL when no node is active. parentKeys runs from parent to root.
input$tree_event reports native events, node key/title/data,
flags, edit values and drag/drop metadata. input$tree_result contains requestId and value
for correlated method results; input$tree_error reports command errors.
input$tree_lazyload contains requestId, key and node data. Respond using
wunderbaumChildren() without namespacing the ID again.

Constructors accept the native options, including columns, types, edit, dnd, filter,
selection and callbacks. JavaScript callback return values are preserved so cancellation
and promises work. Synchronous vetoes and custom cell editing must be implemented with
client callbacks, rather than waiting for an R observer. The wrapper controls element,
ID and source; htmlwidgets controls sizing, so adjustHeight is disabled.

Default node types are video (camera-video icon), csv, tsv and excel
(file-earmark-spreadsheet icon), and event (list-nested icon). Assign the native
type field on each node; filenames alone do not infer a type. Override or extend
these definitions through options$types; per-node icon overrides remain supported.

Native Wunderbaum CSS and icon fonts are required structural dependencies. The wrapper
does not impose a custom theme. Configure upstream CSS variables and classes in your app.
The underlying instance is available as HTMLWidgets.find("#ID").getTree() or
mar10.Wunderbaum.getTree("ID"). JavaScript callbacks also receive e.tree.
Tree instances and pending lazy requests are disposed on rerender and DOM removal.
}
\examples{
wunderbaumTree(
  list(list(key = "root", title = "Root", expanded = TRUE,
            children = list(list(key = "a", title = "Child")))),
  options = list(checkbox = TRUE)
)
}


