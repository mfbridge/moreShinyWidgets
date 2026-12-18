library(shiny)
library(moreShinyWidgets)
treeUI <- function(id) {
  ns <- NS(id)
  tagList(
    actionButton(ns("update"), "Server update"),
    actionButton(ns("reset"), "Rerender data"),
    actionButton(ns("replace"), "Proxy replace data"),
    actionButton(ns("clear"), "Clear state"),
    actionButton(ns("remove"), "Remove/reinsert widget"),
    uiOutput(ns("container")),
    verbatimTextOutput(ns("state"))
  )
}
treeServer <- function(id, grid = FALSE) {
  moduleServer(id, function(input, output, session) {
    visible <- reactiveVal(TRUE)
    source <- reactiveVal(list(
      list(key = "root", title = "Root", expanded = TRUE, children = list(
        list(key = "a", title = "Alpha", value = 1),
        list(key = "b", title = "Beta", value = 2),
        list(key = "video", title = "Session video.mp4", type = "video"),
        list(key = "csv", title = "Samples.csv", type = "csv"),
        list(key = "tsv", title = "Samples.tsv", type = "tsv"),
        list(key = "excel", title = "Measurements.xlsx", type = "excel"),
        list(key = "event", title = "Stimulus events", type = "event"),
        list(key = "lazy", title = "Lazy branch", lazy = TRUE),
        list(key = "lazy-two", title = "Second lazy branch", lazy = TRUE)
      ))
    ))
    output$container <- renderUI({
      if (visible()) wunderbaumOutput(session$ns("tree"), height = "240px")
    })
    output$tree <- renderWunderbaum({
      options <- list(checkbox = TRUE, selectMode = "multi",
        beforeActivate = htmlwidgets::JS("function(e) { return e.node.key !== 'a'; }"))
      if (grid) {
        options$columns <- list(
          list(id = "*", title = "Name", width = 7),
          list(id = "value", title = "Value", width = 3)
        )
        options$render <- htmlwidgets::JS(
          "function(e) { for (const col of Object.values(e.renderColInfosById)) {
            col.elem.textContent = e.node.data[col.id] == null ? '' : e.node.data[col.id];
          } }"
        )
      }
      wunderbaumTree(source(), options = options, server_lazy = TRUE)
    })
    observeEvent(input$update, {
      updateWunderbaum("tree", selected = "b", active = "b", expanded = "root",
                      session = session)
      callWunderbaum("tree", "setTitle", args = list("Beta updated"), key = "b",
                    request_id = "rename", session = session)
    })
    observeEvent(input$clear, {
      updateWunderbaum("tree", selected = character(), active = NULL,
                      expanded = character(), filter = "", session = session)
    })
    observeEvent(input$replace, {
      updateWunderbaum("tree", data = list(list(key = "proxy", title = "Proxy root")),
                      session = session)
    })
    observeEvent(input$reset, {
      source(list(list(key = "new", title = "Replacement root", value = 3)))
    })
    observeEvent(input$remove, visible(!visible()))
    observeEvent(input$tree_lazyload, {
      req <- input$tree_lazyload
      wunderbaumChildren("tree", req$requestId,
                         list(list(key = paste0(req$key, "-child"), title = paste("Lazy child", req$key), value = 4)),
                         session = session)
    })
    output$state <- renderPrint(input$tree)
  })
}
ui <- bslib::page_fluid(
  h2("Wunderbaum module examples"),
  bslib::layout_columns(treeUI("left"), treeUI("right"))
)
server <- function(input, output, session) {
  treeServer("left")
  treeServer("right", grid = TRUE)
}
shinyApp(ui, server)



