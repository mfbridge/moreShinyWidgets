(function () {
  "use strict";
  const instances = new Map();
  let sequence = 0;

  function serializable(value) {
    const seen = new WeakSet();
    const json = JSON.stringify(value, (key, item) => {
      if (item && typeof item === "object") {
        if (item.tree && typeof item.setActive === "function" && typeof item.key === "string") return { key: item.key };
        if (seen.has(item)) return undefined;
        seen.add(item);
      }
      return typeof item === "function" ? undefined : item;
    });
    return json === undefined ? null : JSON.parse(json);
  }

  function send(id, suffix, value) {
    if (HTMLWidgets.shinyMode && window.Shiny) {
      Shiny.setInputValue(id + suffix, value, { priority: "event" });
    }
  }

  function registerMessages() {
    if (!window.Shiny || registerMessages.registered) return;
    registerMessages.registered = true;
    Shiny.addCustomMessageHandler("msw-wunderbaum", function (message) {
      const instance = instances.get(message.id);
      if (!instance) {
        send(message.id, "_error", { message: "Tree is not mounted", requestId: message.requestId });
        return;
      }
      if (message.action === "children") {
        instance.children(message);
      } else {
        instance.enqueue(message);
      }
    });
  }

  HTMLWidgets.widget({
    name: "wunderbaumTree",
    type: "output",
    factory: function (el) {
      let tree = null;
      let generation = 0;
      let lastSnapshot;
      let queue = Promise.resolve();
      let disposed = false;
      let releasing = false;
      const baseClass = el.className;
      const pending = new Map();

      function report(error, requestId) {
        send(el.id, "_error", { message: String(error.message || error), requestId: requestId || null });
      }
      function snapshot() {
        if (!tree) return;
        const expanded = [];
        tree.visit(node => { if (node.expanded) expanded.push(node.key); });
        const node = tree.activeNode, parentKeys = [];
        for (let parent = node?.parent; parent; parent = parent.parent) parentKeys.push(parent.key);
        const value = {
          active: tree.activeNode ? tree.activeNode.key : null,
          activeNode: node ? {key: node.key, title: node.title, type: node.type,
            data: serializable(node.data), parentKeys} : null,
          selected: tree.getSelectedNodes().map(node => node.key),
          expanded: expanded,
          state: serializable(tree.getState({expandedKeys: true, selectedKeys: true}))
        };
        // Focus, click, activation and selection often describe the same
        // state. Keep each _event, but publish the full state only once.
        const signature = JSON.stringify(value);
        if (signature === lastSnapshot) return;
        lastSnapshot = signature;
        send(el.id, "", value);
      }
      function emit(type, event) {
        if (disposed || releasing) return;
        send(el.id, "_event", {
          type: type,
          node: event.node ? {
            key: event.node.key, title: event.node.title,
            data: serializable(event.node.data)
          } : null,
          flag: event.flag === undefined ? null : event.flag,
          info: serializable(event.info || null),
          inputValue: serializable(event.inputValue),
          newValue: serializable(event.newValue),
          sourceKey: event.sourceNode ? event.sourceNode.key : null,
          region: event.region || null,
          error: event.error ? String(event.error) : null
        });
        Promise.resolve().then(snapshot);
      }
      function release() {
        releasing = true;
        generation++;
        lastSnapshot = undefined;
        for (const request of pending.values()) {
          clearTimeout(request.timer);
          request.reject(new Error("Tree replaced or removed"));
        }
        pending.clear();
        if (tree) {
          tree.destroy();
          tree = null;
        }
        el.replaceChildren();
        el._mswWunderbaum = null;
        releasing = false;
      }
      function resolveArg(arg) {
        if (arg && typeof arg === "object" && Object.keys(arg).length === 1 &&
            Object.prototype.hasOwnProperty.call(arg, "mswNodeKey")) {
          const node = tree.findKey(arg.mswNodeKey);
          if (!node) throw new Error("Unknown node key: " + arg.mswNodeKey);
          return node;
        }
        if (Array.isArray(arg)) return arg.map(resolveArg);
        if (arg && typeof arg === "object") {
          return Object.fromEntries(Object.entries(arg).map(([key, value]) => [key, resolveArg(value)]));
        }
        return arg;
      }
      async function update(changes, tree) {
        if (Object.prototype.hasOwnProperty.call(changes, "data")) await tree.load(changes.data);
        if (changes.options) {
          for (const [key, value] of Object.entries(changes.options)) {
            if (["id", "element", "source"].includes(key)) throw new Error("Cannot update " + key);
            tree.setOption(key, value);
          }
        }
        if (changes.selected !== undefined) {
          tree.selectAll(false);
          for (const key of changes.selected) {
            const node = tree.findKey(key);
            if (!node) throw new Error("Unknown selected node: " + key);
            node.setSelected(true);
          }
        }
        if (changes.expanded !== undefined) {
          const keys = new Set(changes.expanded);
          const nodes = [];
          tree.visit(node => { nodes.push(node); });
          for (const node of nodes) {
            if (node.expanded && !keys.has(node.key)) await node.setExpanded(false);
          }
          for (const key of keys) {
            const node = tree.findKey(key);
            if (!node) throw new Error("Unknown expanded node: " + key);
            await node.setExpanded(true);
          }
        }
        if (Object.prototype.hasOwnProperty.call(changes, "active")) {
          if (changes.active == null) {
            const previous = tree.activeNode;
            if (previous) {
              // 0.14.1 setActive(false) does not clear the active pointer and
              // makes hidden ancestors visible. Keep clearing atomic instead.
              tree._setActiveNode(null);
              previous.update("status");
              if (tree.options.deactivate) {
                tree.options.deactivate({
                  type: "deactivate", tree: tree, node: previous,
                  nextNode: null, event: null, util: tree.util
                });
              }
            }
          } else {
            const node = tree.findKey(changes.active);
            if (!node) throw new Error("Unknown active node: " + changes.active);
            await node.setActive(true);
          }
        }
        if (changes.filter !== undefined) {
          if (changes.filter) tree.filterNodes(changes.filter);
          else tree.clearFilter();
        }
      }
      const instance = {
        enqueue: function (message) {
          const current = generation;
          queue = queue.catch(() => {}).then(async () => {
            if (disposed || !tree || current !== generation) return;
            await tree.ready;
            if (disposed || !tree || current !== generation) return;
            if (message.action === "update") {
              // An explicit activation needs one acknowledgement even if the
              // requested node is already active after a branch replacement.
              if (message.changes.active !== undefined) lastSnapshot = undefined;
              await update(message.changes, tree);
            }
            else if (message.action === "call") {
              if (!/^[A-Za-z][A-Za-z0-9]*$/.test(message.method)) {
                throw new Error("Invalid public method name");
              }
              const target = message.key == null ? tree : tree.findKey(message.key);
              if (!target || typeof target[message.method] !== "function") {
                throw new Error("Unknown method or node: " + message.method);
              }
              const result = await target[message.method](...(message.args || []).map(resolveArg));
              if (current !== generation || disposed) return;
              if (message.requestId != null) {
                send(el.id, "_result", { requestId: message.requestId, value: serializable(result) });
              }
            } else throw new Error("Unknown action: " + message.action);
            if (current === generation && !disposed) snapshot();
          }).catch(error => report(error, message.requestId));
        },
        children: function (message) {
          const request = pending.get(message.requestId);
          if (!request) return; // Ignore a late response to an old tree or timeout.
          clearTimeout(request.timer);
          pending.delete(message.requestId);
          if (message.error) request.reject(new Error(message.error));
          else request.resolve(message.children);
        }
      };
      instances.set(el.id, instance);
      registerMessages();

      // htmlwidgets has no disposal hook; watch DOM removal for renderUI/modules.
      const observer = new MutationObserver(function () {
        if (!el.isConnected && !disposed) {
          disposed = true;
          instances.delete(el.id);
          release();
          observer.disconnect();
        }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });

      return {
        renderValue: function (x) {
          release();
          disposed = false;
          queue = Promise.resolve();
          instances.set(el.id, instance);
          el.className = baseClass + " msw-wunderbaum-widget";
          const container = document.createElement("div");
          container.className = "msw-wunderbaum " + (x.class || "");
          container.style.height = "100%";
          container.style.width = "100%";
          el.appendChild(container);
          const renderGeneration = generation;
          const options = Object.assign({}, x.options, {
            element: container, id: el.id, source: x.data, adjustHeight: false
          });
          // Keep native callback return values (including cancellation/promises).
          ["init", "activate", "deactivate", "select", "expand", "load",
           "modifyChild", "change", "error", "click", "dblclick", "focus"].forEach(type => {
            const original = options[type];
            options[type] = function (event) {
              let result;
              try { if (original) result = original.call(this, event); }
              finally { if (renderGeneration === generation) emit(type, event); }
              return result;
            };
          });
          [["edit", ["beforeEdit", "edit", "apply"]],
           ["dnd", ["dragStart", "drag", "dragEnd", "dragEnter", "dragOver",
                    "dragExpand", "drop", "dragLeave"]]].forEach(([group, events]) => {
            if (!options[group]) return;
            options[group] = Object.assign({}, options[group]);
            events.forEach(type => {
              const original = options[group][type];
              if (!original) return;
              options[group][type] = function(event) {
                const result = original.call(this, event);
                if (renderGeneration === generation) emit(group + "." + type, event);
                // Native edits apply after callback promises resolve.
                if (result && typeof result.then === "function") {
                  result.then(() => setTimeout(snapshot, 0), () => {});
                } else setTimeout(snapshot, 0);
                return result;
              };
            });
          });
          if (x.serverLazy) {
            if (options.lazyLoad) throw new Error("Use either server_lazy or options.lazyLoad.");
            options.lazyLoad = function (event) {
              if (!HTMLWidgets.shinyMode) return Promise.reject(new Error("Server lazy loading requires Shiny"));
              const requestId = el.id + ":" + generation + ":" + (++sequence);
              return new Promise((resolve, reject) => {
                const timer = setTimeout(() => {
                  pending.delete(requestId);
                  reject(new Error("Lazy-load request timed out"));
                }, x.lazyTimeout);
                pending.set(requestId, { resolve, reject, timer });
                send(el.id, "_lazyload", {
                  requestId: requestId, key: event.node.key,
                  data: serializable(event.node.data)
                });
              });
            };
          }
          tree = new mar10.Wunderbaum(options);
          el._mswWunderbaum = tree;
          tree.ready.then(snapshot).catch(error => report(error));
        },
        resize: function () {
          if (tree) tree.update("resize");
        },
        getTree: function () { return tree; }
      };
    }
  });
})();



