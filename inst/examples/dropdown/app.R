library(shiny)
library(bslib)
library(moreShinyWidgets)
menuUI <- function(id) {
  ns <- NS(id)
  tagList(
    buttonToolbar(
      toolbarDropdown(ns("more"), "More actions", icon = "three-dots",
        toolbarDropdownItem(ns("run"), "Run", icon = "play"),
        tags$hr(class = "dropdown-divider"),
        toolbarDropdownItem(ns("blocked"), "Unavailable", disabled = TRUE),
        toolbarDropdownItem(ns("reset"), "Reset"), align = "end"),
      toolbarDropdown(ns("labelled"), "Labelled", icon_only = FALSE,
        caret = TRUE, direction = "up",
        toolbarDropdownItem(ns("other"), "Other")),
      toolbarDropdown(ns("disabled"), "Disabled", icon = "gear",
        toggle_attributes = list(disabled = TRUE),
        toolbarDropdownItem(ns("never"), "Never"))
    ),
    textOutput(ns("clicks")), actionButton(ns("replace"), "Replace menu"),
    uiOutput(ns("dynamic"))
  )
}
menuServer <- function(id) {
  moduleServer(id, function(input, output, session) {
    output$clicks <- renderText(paste("Run:", if (is.null(input$run)) 0 else input$run,
                                    "Reset:", if (is.null(input$reset)) 0 else input$reset))
    observeEvent(input$reset, updateActionButton(session, "run", label = "Run again"))
    output$dynamic <- renderUI({
      input$replace
      toolbarDropdown(session$ns("dynamic_more"), "Dynamic", icon_only = FALSE,
        toolbarDropdownItem(session$ns("dynamic_run"), "Dynamic run"))
    })
  })
}
ui <- page_fluid(menuUI("a"), menuUI("b"))
server <- function(input, output, session) { menuServer("a"); menuServer("b") }
shinyApp(ui, server)
