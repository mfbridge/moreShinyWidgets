library(shiny)
library(moreShinyWidgets)
if (file.exists("R/table-editor.R")) {
  for (file in list.files('R', full.names = TRUE)) source(file)
} else .te_parse <- getFromNamespace('.te_parse', 'moreShinyWidgets')
columns <- list(list(key='name',type='text',required=TRUE), list(key='value',type='integer',min=0L,max=10L))
data <- data.frame(name=c('one','two'),value=c(1L,2L))
widget <- tableEditor('local',data,columns)
blank <- tableEditor("optional", data.frame(n = NA_integer_), columns = list(list(key = "n", type = "integer", choices = NULL)))
stopifnot(grepl('"choices":null', as.character(blank), fixed = TRUE),
          grepl('"rows":[[null]]', as.character(blank), fixed = TRUE))
stopifnot(grepl('msw-table-editor',as.character(widget),fixed=TRUE))
stopifnot(identical(.te_parse('3',columns[[2]]),3L),inherits(try(.te_parse('20',columns[[2]]),silent=TRUE),'try-error'))
stopifnot(identical(.te_parse(1000000, list(type = "integer")), 1000000L))
stopifnot(identical(.te_parse(1.0000000000000011, list(type = "number")), 1.0000000000000011),
    isTRUE(.te_parse(TRUE, list(type = "boolean", choices = c("true", "false")))))
testServer(tableEditorServer, args = list(data = data[0, ], columns = columns,
    row_count = 2L, read_chunk = function(rows, keys) data), {
    editor = session$returned
    cell = list(row = 0L, col = 1L, value = "9", before = 2L)
    session$setInputs(table_edits = list(revision = 0L, transaction = 1L, cells = list(cell)))
    stopifnot(is.null(current()))
    cell$before = 1L
    session$setInputs(table_edits = list(revision = 0L, transaction = 2L, cells = list(cell)))
    stopifnot(editor$data()$value[1L] == 9L, selection_epoch() == 1L)
})
testServer(tableEditorServer, args=list(data=data,columns=columns), {
  editor <- session$returned
  session$setInputs(table_edits=list(revision=0L,transaction=1L,cells=list(list(row=0L,col=1L,value='4'))))
  stopifnot(editor$data()$value[1]==4L)
  session$setInputs(table_edits=list(revision=1L,transaction=2L,cells=list(list(row=0L,col=1L,value='5'),list(row=1L,col=1L,value='99'))))
  stopifnot(identical(editor$data()$value,c(4L,2L)))
  session$setInputs(table_edits=list(revision=0L,transaction=3L,cells=list(list(row=0L,col=1L,value='6'))))
  stopifnot(editor$data()$value[1]==4L)
  editor$replace(data)
  stopifnot(identical(editor$data(),data))
})
cat('R parsing, atomic validation, stale revisions and replacement passed\n')

dropdown <- list(list(key = 'name', choices = c('one', 'two')))
testServer(tableEditorServer, args = list(data = data, columns = dropdown), {
  editor <- session$returned
  session$setInputs(table_selection = list(revision = 0L, start = 0L, end = 0L))
  editor$updateChoices('name', c('one', 'three'))
  stopifnot(identical(editor$data(), data), editor$selection()$start == 0L)
  edit <- function(id, value) session$setInputs(table_edits = list(revision = 0L, transaction = id,
    cells = list(list(row = 0L, col = 0L, value = value))))
  edit(1L, 'two')
  stopifnot(editor$data()$name[1] == 'one')
  edit(2L, 'three')
  stopifnot(editor$data()$name[1] == 'three')
})






# Reactive application state, callback rejection and external replacement.
shiny::testServer(function(input, output, session) {
  model <- shiny::reactiveVal(data)
  commits <- shiny::reactiveVal(0L)
  editor <- tableEditorServer('grid', shiny::reactive(model()), columns,
    on_edit = function(value) {
      if (value$value[1] == 9L) stop('Application rejected batch.')
      model(value); commits(shiny::isolate(commits()) + 1L)
    })
}, {
  session$flushReact()
  session$setInputs(`grid-table_edits`=list(revision=0L,transaction=1L,cells=list(list(row=0L,col=1L,value='4'))))
  stopifnot(model()$value[1] == 4L, commits() == 1L)
  session$setInputs(`grid-table_edits`=list(revision=1L,transaction=2L,cells=list(list(row=0L,col=1L,value='9'))))
  stopifnot(model()$value[1] == 4L, editor$data()$value[1] == 4L)
  changed <- data; changed$value[1] <- 6L; model(changed); session$flushReact()
  session$setInputs(`grid-table_edits`=list(revision=1L,transaction=3L,cells=list(list(row=0L,col=1L,value='2'))))
  stopifnot(model()$value[1] == 6L)
  model(NULL); session$flushReact()
  session$setInputs(`grid-table_edits`=list(revision=3L,transaction=4L,cells=list(list(row=0L,col=1L,value='2'))))
  stopifnot(is.null(model()))
})
cat('Application-owned reactive data, callback rejection and removed table checks passed\n')


shiny::testServer(tableEditorServer, args=list(data=data,columns=columns), {
  session$setInputs(table_selection=list(revision=0L,start=0L,end=1L))
  stopifnot(identical(session$returned$selection(),list(start=0L,end=1L)))
  session$returned$replace(data)
  session$flushReact()
  stopifnot(is.null(session$returned$selection()))
  session$setInputs(table_selection=list(revision=1L,start=0.5,end=1L))
  stopifnot(is.null(session$returned$selection()))
})
cat('Row selection and stale/fractional selection rejection passed\n')

shiny::testServer(tableEditorServer, args=list(data=data[0,],columns=columns,append_row=TRUE,delete_rows=TRUE), {
 session$setInputs(table_edits=list(revision=0L,transaction=1L,cells=list(list(row=0L,col=0L,value='new'),list(row=0L,col=1L,value='3'))))
 stopifnot(nrow(session$returned$data())==1L,session$returned$data()$value[1]==3L)
 session$setInputs(table_edits=list(revision=1L,transaction=2L,cells=list(list(row=1L,col=0L,value='good'),list(row=1L,col=1L,value='99'))))
 stopifnot(nrow(session$returned$data())==1L)
 session$setInputs(table_edits=list(revision=1L,transaction=3L,cells=list(list(row=1L,col=0L,value='second'),list(row=2L,col=0L,value='third'))))
 stopifnot(nrow(session$returned$data())==3L)
 session$setInputs(table_delete=list(revision=2L,transaction=4L,start=1L,end=2L))
 stopifnot(nrow(session$returned$data())==1L,session$returned$data()$name[1]=='new')
 session$setInputs(table_delete=list(revision=2L,transaction=5L,start=0L,end=0L))
 stopifnot(nrow(session$returned$data())==1L)
 session$setInputs(table_delete=list(revision=3L,transaction=6L,start=0L,end=0L))
 stopifnot(nrow(session$returned$data())==0L)
})
cat('Atomic blank-row append, multi-row paste, deletion and stale deletion checks passed\n')

local({
    calls = list()
    read_chunk = function(rows, keys) {
        calls[[length(calls) + 1L]] <<- list(rows = rows, keys = keys)
        if (is.null(rows)) return(data)
        data[rows, keys, drop = FALSE]
    }
    shiny::testServer(tableEditorServer, args = list(data = data[0, ], columns = columns,
        row_count = nrow(data), read_chunk = read_chunk), {
        session$setInputs(table_request = list(start = 1L, size = 64L, firstCol = 1L, lastCol = 1L,
            revision = 0L, token = 1L))
        stopifnot(length(calls) == 1L, calls[[1L]]$rows == 2, identical(calls[[1L]]$keys, "value"))
        session$setInputs(table_selection = list(start = 0L, end = 1L, revision = 0L))
        stopifnot(session$returned$selection()$end == 1L)
        edit = function(value, revision) session$setInputs(table_edits = list(revision = revision,
            transaction = 1L, cells = list(list(row = 0L, col = 1L, value = value))))
        edit("invalid", 0L)
        edit("2", 1L)
        stopifnot(length(calls) == 1L)
        edit("4", 0L)
        edit("6", 1L)
        stopifnot(length(calls) == 2L, is.null(calls[[2L]]$rows), session$returned$data()$value[1L] == 6L)
    })
    cat("Chunk requests, selection, rejected edits and one-time materialization passed\n")
})
