\name{toolbarDropdown}
\alias{toolbarDropdown}
\alias{toolbarDropdownItem}
\title{Toolbar Dropdown Buttons and Actions}
\description{Compose Bootstrap 5 dropdowns with standard Shiny action inputs. The application supplies Bootstrap 5 JavaScript and styling, such as a bslib page. No package CSS is injected.}
\usage{
toolbarDropdown(inputId, label, ..., icon = NULL, icon_only = TRUE,
  caret = FALSE, align = c("start", "end"),
  direction = c("down", "up", "start", "end"),
  auto_close = c("true", "inside", "outside", "false"),
  class = "btn-outline-secondary", menu_class = NULL,
  wrapper_class = NULL, toggle_attributes = list(), overlay = TRUE)

toolbarDropdownItem(inputId, label, icon = NULL, class = NULL, ...)
}
\arguments{
\item{inputId}{Toggle HTML ID or item Shiny input ID. Namespace both in modules.}
\item{label}{Accessible name and tooltip; items always display their label.}
\item{...}{Dropdown children (tags or lists), or item HTML attributes.}
\item{icon}{Bootstrap icon name via bsicons, or an HTML icon.}
\item{icon_only}{Show only the toggle icon. An icon is required when TRUE.}
\item{caret}{Include Bootstrap's caret on the toggle.}
\item{align}{Align the menu to the start or end of the toggle.}
\item{direction}{Open down, up, toward start, or toward end.}
\item{auto_close}{Bootstrap dismissal policy: true, inside, outside, or false.}
\item{class}{Toggle button classes, or extra menu item classes.}
\item{menu_class, wrapper_class}{Extra classes for the menu and wrapper.}
\item{toggle_attributes}{Named list of additional toggle attributes, such as disabled. Identity and required behavior attributes cannot be replaced.}
\item{overlay}{Render menus in the browser top layer when supported, with viewport-based positioning, to escape sidebar clipping. Set FALSE for ordinary Bootstrap placement.}
}
\value{An HTML tag.}
\details{
Only dropdown items expose integer Shiny action counts. Opening the toggle does
not send an action input. Use shiny::updateActionButton() for menu items.
Bootstrap supplies arrow-key navigation, Escape dismissal, outside-click handling
and Popper positioning. Menus accept arbitrary tags, including dropdown-header
headings, dropdown-divider rules and links. Disabled item buttons use disabled = TRUE.
The default toggle hides its caret for compact icon toolbars.
Stable hooks are msw-toolbar-dropdown and msw-dropdown-toggle.
Overlay menus retain their DOM position, inherited theme styles and Shiny
bindings. A small JavaScript dependency synchronizes Bootstrap with the Popover
API; no appearance CSS is injected. Older browsers without the Popover API use
fixed positioning, which may still be clipped by transformed ancestors.
}
\examples{
buttonToolbar(
  toolbarDropdown("more", "More actions", icon = shiny::icon("ellipsis-h"),
    toolbarDropdownItem("refresh", "Refresh"),
    htmltools::tags$hr(class = "dropdown-divider"),
    toolbarDropdownItem("delete", "Delete"), align = "end")
)
}
