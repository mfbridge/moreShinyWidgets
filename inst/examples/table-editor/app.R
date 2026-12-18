library(shiny)
library(moreShinyWidgets)
columns <- list(
  list(key = 'setting', label = 'Setting', type = 'text', required = TRUE, width = 200),
  list(key = 'value', label = 'Value', type = 'integer', min = 0, max = 100, width = 120),
  list(key = 'enabled', label = 'Enabled', type = 'boolean', width = 100)
)
config <- data.frame(setting = c('Retries', 'Timeout', 'Workers'), value = c(3L, 30L, 4L), enabled = c(TRUE, TRUE, FALSE))
large <- data.frame(setting = paste('Row', seq_len(1000000)), value = rep(1L, 1000000), enabled = rep(TRUE, 1000000))
ui <- fluidPage(
  h3('Small config table'), tableEditor('config', config, columns, height = '240px'),
  verbatimTextOutput('changes'),
  h3('Million-row server table'),
  tableEditor(NS('large')('table'), columns = columns, nrow = nrow(large), server = TRUE, height = '400px'),
  verbatimTextOutput('summary')
)
server <- function(input, output, session) {
  editor <- tableEditorServer('large', large, columns)
  output$changes <- renderPrint(input$config)
  output$summary <- renderPrint(head(editor$data()))
}
shinyApp(ui, server)

