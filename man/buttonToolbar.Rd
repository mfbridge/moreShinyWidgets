\name{buttonToolbar}
\alias{buttonToolbar}
\alias{toolbarButton}
\alias{toolbarSpacer}
\alias{toolbarSearch}
\title{Composable Shiny Button Toolbars}
\description{Construct accessible action buttons, search inputs, and toolbars with replaceable Bootstrap 5 layout classes. No package CSS is injected; clearable search attaches a small event handler.}
\usage{
buttonToolbar(..., start = NULL, center = NULL, end = NULL,
  label = "Actions", id = NULL,
  class = "d-flex align-items-center w-100 gap-1",
  region_class = c(
    start = "d-flex align-items-center gap-1",
    center = "d-flex align-items-center justify-content-center gap-1 mx-auto",
    end = "d-flex align-items-center gap-1 ms-auto"))
toolbarButton(inputId, label, icon = NULL, icon_only = TRUE,
  class = "btn-outline-secondary", ...)
toolbarSpacer(class = "flex-grow-1", ...)
toolbarSearch(inputId, label = "Search", value = "",
  placeholder = "Search", width = NULL, class = NULL,
  input_class = NULL, clear = TRUE, clear_label = "Clear search",
  clear_class = paste("btn position-absolute end-0 top-50",
    "translate-middle-y border-0 bg-transparent"), ...)
}
\arguments{
\item{...}{Ordered toolbar children, or additional control HTML attributes.}
\item{start, center, end}{A tag or list of tags in an aligned region. Do not mix with ordered children.}
\item{label}{Accessible toolbar or control name. For buttons, also the tooltip and optional visible label.}
\item{id}{Optional toolbar HTML ID.}
\item{class}{Replaceable classes for the element. Buttons retain Shiny's standard action-button and button classes.}
\item{region_class}{Named character vector with start, center, and end classes.}
\item{inputId}{Shiny input ID; use session namespace in modules.}
\item{icon}{Bootstrap icon name (requires bsicons), or an HTML icon.}
\item{icon_only}{Hide the visible label while retaining its accessible name.}
\item{value}{Initial search text.}
\item{placeholder}{Search placeholder.}
\item{width}{Optional Shiny input width.}
\item{clear}{Include a clear button inside the search box.}
\item{clear_label}{Accessible name and tooltip for the clear button.}
\item{clear_class}{Replaceable Bootstrap classes for the clear button.}
\item{input_class}{Additional classes on the search input itself.}
}
\value{An HTML tag using standard Shiny bindings.}
\details{Action buttons expose integer click counts; search exposes text and supports shiny::updateTextInput(). Keyboard access follows native Tab order. The center region is centered in available space between side regions, not necessarily at the geometric midpoint. Stable hooks are msw-button-toolbar, msw-toolbar-region, msw-toolbar-spacer and msw-toolbar-search. App themes supply appearance; callers can replace layout classes.}
\examples{
buttonToolbar(
  toolbarButton("add", "Add", icon = shiny::icon("plus")),
  toolbarSpacer(),
  toolbarSearch("query")
)
}

