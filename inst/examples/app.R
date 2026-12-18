library(shiny)
library(bslib)
library(moreShinyWidgets)
ui <- page_sidebar(
  sidebar = sidebar(
    buttonToolbar(
      start = toolbarButton("refresh", "Refresh", icon = "arrow-clockwise"),
      end = toolbarButton("help", "Help", icon = "question-circle")
    ),
    toolbarSearch("query", placeholder = "Find a fruit")
  ),
  textOutput("clicks"), verbatimTextOutput("results")
)
server <- function(input, output, session) {
  output$clicks <- renderText(paste("Refresh clicks:", input$refresh))
  output$results <- renderPrint({
    fruit <- c("Apple", "Apricot", "Banana", "Pear")
    fruit[grepl(tolower(input$query), tolower(fruit), fixed = TRUE)]
  })
  observeEvent(input$help, showNotification("Type a fruit name to filter."))
}
shinyApp(ui, server)

