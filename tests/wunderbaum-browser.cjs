const assert = require("node:assert/strict");
const path = require("node:path");
const {chromium} = require("playwright");

(async () => {
  const browser = await chromium.launch({headless: true, channel: process.env.MSW_BROWSER || "msedge"});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const dir = path.join(__dirname, "../inst/htmlwidgets");
    await page.setContent('<div id="card-tree" style="height:250px"></div>');
    await page.addStyleTag({path: path.join(dir, "lib/wunderbaum/wunderbaum.css")});
    await page.addScriptTag({path: path.join(dir, "lib/wunderbaum/wunderbaum.umd.min.js")});
    await page.evaluate(() => {
      window.sent = [];
      window.HTMLWidgets = {shinyMode: true, widget: x => { window.widget = x; }};
      window.Shiny = {
        addCustomMessageHandler: (_, handler) => { window.receive = handler; },
        setInputValue: (id, value) => sent.push({id, value})
      };
    });
    await page.addScriptTag({path: path.join(dir, "wunderbaumTree.js")});
    await page.evaluate(async () => {
      window.instance = widget.factory(document.getElementById("card-tree"));
      window.render = async () => {
        instance.renderValue({data: [{key: "a", title: "Alpha",
          children: [{key: "b", title: "Beta"}]}], options: {checkbox: false}});
        await instance.getTree().ready;
      };
      await render();
    });
    const take = () => page.evaluate(() => sent.splice(0));
    const states = messages => messages.filter(m => m.id === "card-tree").map(m => m.value);
    const initial = states(await take());
    assert.equal(initial.at(-1).active, null);
    await page.getByText("Alpha").click();
    assert.equal(states(await take()).at(-1).active, "a");
    await page.getByText("Alpha").click();
    const repeated = await take();
    assert(repeated.some(m => m.id === "card-tree_event" && m.value.type === "click"));
    assert.deepEqual(states(repeated), []);
    await page.evaluate(() => receive({id: "card-tree", action: "update", changes: {active: "a"}}));
    await page.waitForFunction(() => sent.some(m => m.id === "card-tree"));
    assert.deepEqual(states(await take()).map(s => s.active), ["a"]);
    await page.evaluate(() => instance.getTree().findKey("a").setExpanded(true));
    assert.deepEqual(states(await take()).at(-1).expanded, ["a"]);
    await page.evaluate(async () => { await render(); sent.length = 0; await render(); });
    assert.deepEqual(states(await take()).at(-1), initial.at(-1));
    assert.deepEqual(errors, []);
    console.log("Wunderbaum click events, state changes, acknowledgements and re-rendering passed.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
