(function() {
  'use strict';
  const instances = new Map(), core = window.MSWTable;
  // Bootstrap Icons (MIT); see table-icons-LICENSE. Embedded paths keep the table dependency-free.
  const issueIcons={"warning":["M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057m1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767z","M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0M7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z"],"error":["M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16","M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708"]};
  class Editor {
    constructor(el) {
      this.el = el; this.config = JSON.parse(el.querySelector('.msw-table-config').textContent);
      const x = this.config;
      el.dataset.mswTableVersion='0.1.4';
      el.style.setProperty('--msw-table-row-height',x.rowHeight+'px');
      this.columns = x.columns; this.rows = x.rows; this.count = x.count; this.revision = 0;
      this.cache = new core.Cache(x.cachePages);
      this.pageStart = 0;
      this.pageLength = x.rowsPerPage || Infinity;
      this.rendered = new Map();
      this.requestId = 0;
      this.undo = []; this.redo = []; this.selection = [0, 0, 0, 0]; this.sequence = 0;
      this.linkedRow = null;
      el.addEventListener('msw-table-highlight', e => this.highlightRow(e.detail?.row,e.detail?.follow));
      this.widths = this.columns.map(c => c.width || 120); if(x.appendColumn) this.widths.push(120);
      this.rowHeaderWidth = Math.max(44, String(this.count).length * 10 + 12);
      this.offsets = [this.rowHeaderWidth]; this.widths.forEach(w => this.offsets.push(this.offsets.at(-1) + w));
      el.innerHTML = '<div class="msw-table-scroll"><div class="msw-table-space"><div class="msw-table-head" role="row"></div><div class="msw-table-body"></div></div></div>' +
        '<div class="msw-table-footer"><div class="msw-table-status" role="status" aria-live="polite"></div><span class="msw-table-loading"></span></div>';
      this.scroll = el.firstChild; this.space = this.scroll.firstChild;
      this.head = this.space.firstChild; this.body = this.space.lastChild;
      this.status = el.lastChild.firstChild; this.loading = el.lastChild.lastChild;
      this.issues=new Map(); this.setIssues(x.issues || [],false);
      el.addEventListener('msw-table-issues',e=>this.error(()=>this.setIssues(e.detail?.issues || [])));
      this.space.style.width = this.offsets.at(-1) + 'px';
      this.scroll.addEventListener('scroll', () => this.schedule(), {passive: true});
      this.scroll.addEventListener('wheel', e => {
        if (this.logicalHeight <= this.physicalHeight || e.ctrlKey || e.shiftKey ||
            Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
        const view = this.viewport();
        const scale = e.deltaMode === 1 ? x.rowHeight : e.deltaMode === 2 ? view.height : 1;
        if ((e.deltaY < 0 && view.top <= 0) || (e.deltaY > 0 && view.top >= view.max)) return;
        e.preventDefault();
        this.scrollToOffset(view.top + e.deltaY * scale, view);
      }, {passive:false});
      el.addEventListener('keydown', e => this.key(e));
      el.addEventListener('copy', e => this.clipboard(e, false));
      el.addEventListener('cut', e => this.clipboard(e, true));
      el.addEventListener('paste', e => this.paste(e));
      this.space.addEventListener('pointerdown', e => {
        if(e.button===0 && !this.input) { this.clickOrigin=[e.clientX,e.clientY]; this.clickDragged=false; }
        if(e.target.closest('[data-table-corner]') && !this.input) { e.preventDefault();this.selectAll();el.focus({preventScroll:true});return; }
        const grip=e.target.closest('[data-resize-col]');
        if (grip && !this.input && e.button===0) {
          e.preventDefault(); this.resizeDrag={col:+grip.dataset.resizeCol,x:e.clientX,width:this.widths[+grip.dataset.resizeCol]};
          this.el.classList.add('msw-table-resizing'); this.space.setPointerCapture(e.pointerId); return;
        }
        const header=e.target.closest('[data-header-col]');
        if(header && !this.input) { e.preventDefault(); this.selectColumns(+header.dataset.headerCol,e.shiftKey); el.focus({preventScroll:true}); return; }
        const cell = e.target.closest('[data-row],[data-rowheader]'); if (!cell || this.input) return;
        if (cell.dataset.rowheader != null) this.selectRows(+cell.dataset.rowheader,e.shiftKey);
        else this.select(+cell.dataset.row, +cell.dataset.col, e.shiftKey);
        // Focusing a partly visible grid must leave the clicked cell under the pointer.
        el.focus({preventScroll:true});
        if (e.button === 0) this.drag = true;
      });
      this.space.addEventListener('pointermove', e => {
        if((this.drag || this.resizeDrag) && this.clickOrigin && Math.hypot(e.clientX-this.clickOrigin[0],e.clientY-this.clickOrigin[1])>4) {
          this.clickDragged=true; this.lastClick=null;
        }
        if (this.resizeDrag) { this.setWidth(this.resizeDrag.col,this.resizeDrag.width+e.clientX-this.resizeDrag.x); return; }
        if (!this.drag) return;
        if(this.clickDragged && !this.space.hasPointerCapture(e.pointerId)) this.space.setPointerCapture(e.pointerId);
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-row],[data-rowheader]');
        if (target && this.fullRows) this.selectRows(+(target.dataset.rowheader ?? target.dataset.row),true);
        else if (target && target.dataset.row != null) this.select(+target.dataset.row,+target.dataset.col,true);
      });
      const endDrag=()=>{this.drag=false;this.resizeDrag=null;this.el.classList.remove('msw-table-resizing');};
      this.endDrag=endDrag;
      document.addEventListener('pointerup',endDrag);
      document.addEventListener('pointercancel',endDrag);
      this.space.addEventListener('pointerup',endDrag);
      this.space.addEventListener('pointercancel',endDrag);
      this.space.addEventListener('lostpointercapture',endDrag);
      const doubleClick = e => {
        if(this.input) return;
        const grip=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-resize-col]');
        if (grip && this.space.contains(grip)) {
          e.preventDefault();
          const col=+grip.dataset.resizeCol, bounds=this.bounds();
          const multiple=(this.fullColumns || this.fullTable) && col>=bounds[1] && col<=bounds[3];
          const start=multiple ? bounds[1] : col, end=multiple ? bounds[3] : col;
          for(let c=start;c<=end;c++) this.autoFit(c,c<end);
          return;
        }
        const header=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-header-col]');
        if (header && this.config.editHeaders) { e.preventDefault(); this.editHeader(+header.dataset.headerCol); return; }
        const cell = document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-row]');
        if (cell && this.space.contains(cell)) { e.preventDefault(); this.select(+cell.dataset.row,+cell.dataset.col); this.edit(); }
      };
      this.space.addEventListener('dblclick',e=>{
        if(this.nativeDoubleAllowed) doubleClick(e); else e.preventDefault();
        this.nativeDoubleAllowed=false;
      });
      // Virtual rendering may replace a cell between two physical clicks.
      // Match logical targets instead of relying on a surviving DOM node.
      this.space.addEventListener('click',e=>{
        if(e.button!==0 || this.input || this.clickDragged) return;
        this.nativeDoubleAllowed=false;
        if(e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) { this.lastClick=null; return; }
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-resize-col],[data-header-col],[data-row]');
        if(!target || !this.space.contains(target)) { this.lastClick=null; return; }
        const key=target.dataset.resizeCol!=null ? 'resize:'+target.dataset.resizeCol : target.dataset.headerCol!=null ? 'header:'+target.dataset.headerCol : 'cell:'+target.dataset.row+':'+target.dataset.col;
        const previous=this.lastClick;
        this.lastClick={key,time:e.timeStamp,x:e.clientX,y:e.clientY};
        if(previous?.key===key && (e.detail>=2 || e.timeStamp-previous.time<=500) && Math.hypot(e.clientX-previous.x,e.clientY-previous.y)<=4) {
          this.nativeDoubleAllowed=true; this.lastClick=null; doubleClick(e);
        }
      });
      this.render();
      this.viewportSize=[this.scroll.clientWidth,this.scroll.clientHeight];
      this.resize = new ResizeObserver(() => {
        const size=[this.scroll.clientWidth,this.scroll.clientHeight];
        if(size[0]!==this.viewportSize[0] || size[1]!==this.viewportSize[1]) { this.viewportSize=size;this.schedule(); }
      });
      this.resize.observe(this.scroll);
    }
    send(suffix, value) { if (window.Shiny) Shiny.setInputValue(this.el.id + suffix, value, {priority: 'event'}); }
    schedule() { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = null; this.render(); }); }
    setWidth(col,width,defer=false) {
      this.widths[col]=Math.max(40,Math.min(2000,Math.round(width)));
      if(defer) return;
      this.updateOffsets();
      this.schedule();
    }
    updateOffsets() {
      this.layout = null;
      this.offsets=[this.rowHeaderWidth]; this.widths.forEach(w=>this.offsets.push(this.offsets.at(-1)+w));
      this.space.style.width=this.offsets.at(-1)+'px';
    }
    autoFit(col,defer=false) {
      if (this.input) return;
      const context=document.createElement('canvas').getContext('2d');
      const header=this.space.querySelector('[data-header-col="'+col+'"]');
      const headerStyle=getComputedStyle(header || this.el), bodyStyle=getComputedStyle(this.el);
      const font=style=>style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      const measure=value=>Math.max(...String(value ?? '').slice(0,4096).split(/[\r\n]/).slice(0,50).map(text=>context.measureText(text).width));
      context.font=font(headerStyle); let width=measure(this.columns[col]?.label || this.columns[col]?.key || '');
      context.font=font(bodyStyle);
      if(this.columns[col]?.empty_label) width=Math.max(width,measure(this.columns[col].empty_label));
      for(const choice of (this.columns[col]?.choices || []).slice(0,10000)) width=Math.max(width,measure(choice));
      // Fit bounded resident content; do not fetch or scan a server table.
      const pages=this.config.server ? [...this.cache.pages.values()].reverse() : [this.rows];
      let scanned=0;
      outer: for(const page of pages) for(const row of page) {
        width=Math.max(width,measure(row[col])); if(++scanned>=10000) break outer;
      }
      this.setWidth(col,Math.ceil(width)+(this.columns[col]?.choices ? 32 : 20),defer);
    }
    row(index) {
      if (this.config.appendRow && index >= this.count) return this.columns.map(() => null);
      if (!this.config.server) return this.rows[index];
      const start = Math.floor(index / this.config.pageSize) * this.config.pageSize;
      return this.cache.get(start)?.[index - start];
    }
    // One request at a time on the Shiny input. Re-evaluate the viewport
    // after every reply so a seek never queues a backlog of skipped pages.
    loadPages(first, last, visible) {
      if (!this.config.server || !visible.length || !this.count) {
        this.loading.hidden = true; return;
      }
      const size = this.config.pageSize;
      const left = visible[0], right = Math.min(visible.at(-1), this.columns.length - 1);
      if (right < left) return;
      if (!this.window || left < this.window.first || right > this.window.last) {
        this.window = {first: Math.max(0, left - 2), last: Math.min(this.columns.length - 1, right + 2)};
        this.clearCache();
      }
      const from = Math.floor(first / size) * size;
      const to = Math.floor((Math.min(last, this.count) - 1) / size) * size;
      // Even small configured pages must cover the entire viewport.
      this.cache.limit = Math.max(this.config.cachePages, 1 + (to - from) / size);
      let start = from;
      while (start <= to && this.cache.pages.has(start)) start += size;
      const loading = start <= to;
      if (this.loading.hidden === loading) this.loading.hidden = !loading;
      if (!loading) { this.retries = 0; return; }
      if (this.request || this.pending) return;
      const token = ++this.requestId;
      this.loading.textContent = this.retries ? 'Retrying…' : 'Loading rows…';
      this.request = {start, token, timer: setTimeout(() => {
        this.request = null;
        this.retries = (this.retries || 0) + 1;
        this.schedule();
      }, 15000)};
      this.send('_request', {start, size, token, revision: this.revision,
        firstCol: this.window.first, lastCol: this.window.last});
    }
    showPage(row) {
      if (!Number.isFinite(this.pageLength)) return;
      const start = Math.floor(Math.max(0, row) / this.pageLength) * this.pageLength;
      if (this.pageStart === start) return;
      this.pageStart = start;
      this.scroll.scrollTop = 0;
      this.sizePage();
    }
    sizePage() {
      const total = this.count + Number(!!this.config.appendRow);
      if (this.pageStart && this.pageStart >= total) this.pageStart = Math.floor(Math.max(0,total-1) / this.pageLength) * this.pageLength;
      const end = Math.min(total, this.pageStart + this.pageLength);
      if (this.pageEnd === end && this.pageTotal === total && this.shownStart === this.pageStart) return;
      this.pageEnd = end; this.pageTotal = total; this.shownStart = this.pageStart;
      // Limit the native scroll track, never the number of accessible rows.
      this.logicalHeight = (end - this.pageStart + 1) * this.config.rowHeight;
      this.physicalHeight = Math.min(this.logicalHeight, 30000000);
      this.space.style.height = this.physicalHeight + 'px';
      this.seek = null;
      if (this.config.server && total > 10000 && !Number.isFinite(this.pageLength)) {
        if (!this.jump) {
          this.jump = document.createElement('label');
          this.jump.className = 'msw-table-jump';
          this.jump.innerHTML = 'Row <input type="number" min="1" aria-label="Go to row"> <span></span>';
          this.rowInput = this.jump.querySelector('input');
          this.rowInput.onchange = () => {
            const row = this.rowInput.valueAsNumber - 1;
            if (!Number.isInteger(row) || row < 0 || row >= this.pageTotal) {
              this.rowInput.value = this.firstVisible;
              return;
            }
            this.select(row, this.selection[3]);
            this.scrollToOffset(row * this.config.rowHeight, this.viewport());
          };
          this.rowInput.onkeydown = e => {
            e.stopPropagation();
            if (e.key === 'Enter') { e.preventDefault(); this.el.focus({preventScroll:true}); }
          };
          for (const name of ['copy','cut','paste']) this.jump.addEventListener(name, e => e.stopPropagation());
          this.el.lastChild.append(this.jump);
        }
        this.rowInput.max = total;
        this.jump.lastChild.textContent = 'of ' + total.toLocaleString();
      } else if (this.jump) {
        this.jump.remove(); this.jump = this.rowInput = null;
      }
      if (total <= this.pageLength) { this.pager?.remove(); this.pager = null; return; }
      if (!this.pager) {
        const nav = this.pager = document.createElement('div');
        nav.className = 'msw-table-pages';
        nav.innerHTML = '<button type="button" aria-label="Previous page">‹</button>' +
          '<label>Page <input type="number" aria-label="Page number" min="1"></label><span></span>' +
          '<button type="button" aria-label="Next page">›</button><span></span>';
        const jump = page => {
          if (!Number.isInteger(page) || page < 1 || page > +this.pageInput.max) {
            this.pageInput.value = this.pageStart / this.pageLength + 1; return;
          }
          const row = (page - 1) * this.pageLength;
          this.showPage(row); this.select(row, this.selection[3]); this.schedule();
        };
        this.pageInput = nav.querySelector('input');
        nav.firstChild.onclick = () => jump(this.pageStart / this.pageLength);
        nav.children[3].onclick = () => jump(this.pageStart / this.pageLength + 2);
        this.pageInput.onchange = () => jump(this.pageInput.valueAsNumber);
        nav.onkeydown = e => {
          e.stopPropagation();
          if (e.target === this.pageInput && e.key === 'Enter') { e.preventDefault(); jump(this.pageInput.valueAsNumber); }
        };
        for (const name of ['copy','cut','paste']) nav.addEventListener(name, e => e.stopPropagation());
        this.el.lastChild.append(nav);
      }
      this.pageInput.max = Math.ceil(total / this.pageLength);
      this.pageInput.value = this.pageStart / this.pageLength + 1;
      this.pager.firstChild.disabled = this.pageStart === 0;
      this.pager.children[2].textContent = 'of ' + this.pageInput.max;
      this.pager.children[3].disabled = end === total;
      this.pager.lastChild.textContent = (this.pageStart + 1).toLocaleString() + '–' + end.toLocaleString() + ' of ' + total.toLocaleString();
    }
    bounds() { const [r,c,r2,c2] = this.selection; return [Math.min(r,r2), Math.min(c,c2), Math.max(r,r2), Math.max(c,c2)]; }
    viewport() {
      const height = this.scroll.clientHeight;
      const max = Math.max(0, this.logicalHeight - height);
      const travel = Math.max(0, this.physicalHeight - height);
      const y = this.scroll.scrollTop;
      if (this.seek?.y !== y || this.seek?.height !== height) this.seek = null;
      const top = this.seek?.top ?? (travel && max > travel ? Math.round(y * max / travel) : y);
      return {height, max, travel, top, shift:top-y};
    }
    scrollToOffset(target, view) {
      const top = Math.max(0, Math.min(view.max, target));
      this.scroll.scrollTop = view.max ? top * view.travel / view.max : 0;
      // More than one sample can map to a native pixel. Preserve exact
      // playback and keyboard positions until the scrollbar moves again.
      this.seek = {y:this.scroll.scrollTop, top, height:view.height};
      this.schedule();
    }
    revealRow(row) {
      this.showPage(row);
      this.sizePage();
      const view = this.viewport(), h = this.config.rowHeight;
      const top = (row - this.pageStart) * h;
      if (top < view.top) this.scrollToOffset(top, view);
      else if (top + 2*h > view.top + view.height) this.scrollToOffset(top + 2*h - view.height, view);
    }
    render() {
      if (this.input) return;
      this.sizePage();
      const h = this.config.rowHeight;
      const displayCount = this.count + (this.config.appendRow ? 1 : 0);
      const width = this.scroll.clientWidth, count = this.widths.length;
      if (this.config.fillColumns && width && count && (width !== this.fillWidth || count !== this.fillCount)) {
        this.fillWidth = width;
        this.fillCount = count;
        const available = Math.max(40 * count, width - this.rowHeaderWidth);
        this.widths = this.widths.map((_, i) => Math.floor(available / count) + Number(i < available % count));
        this.updateOffsets();
      }
      const view = this.viewport();
      this.firstVisible = Math.floor(view.top / h) + 1;
      if (this.rowInput && document.activeElement !== this.rowInput && this.rowInput.valueAsNumber !== this.firstVisible)
        this.rowInput.value = this.firstVisible;
      const first = this.pageStart + Math.max(0, Math.floor(view.top / h) - 2);
      const last = Math.min(this.pageEnd, first + Math.ceil(view.height / h) + 6);
      const left = this.scroll.scrollLeft, right = left + this.scroll.clientWidth;
      // A vertical scroll over a wide recording should cost only the number
      // of displayed channels. Recalculate column bounds on horizontal moves.
      if (this.layout === null || left !== this.lastLeft || right !== this.lastRight) {
        this.lastLeft = left; this.lastRight = right;
        this.visible = this.widths.map((_, i) => i).filter(i => this.offsets[i + 1] >= left && this.offsets[i] <= right);
      }
      const visible = this.visible;
      this.loadPages(first, last, visible);
      const [r1,c1,r2,c2] = this.bounds();
      // Keep blank choices blank in edits and clipboard data. Only committed
      // rows show their label, never the append row or an unloaded page.
      const display = (values, r, c) => {
        const value = values?.[c];
        if (r < this.count && (value === null || value === '')) return this.columns[c]?.empty_label || '';
        return String(value ?? '');
      };
      const cell = (text, r, c, header) => {
        const node = document.createElement('div'); node.className = 'msw-table-cell';
        node.textContent = text == null ? '' : String(text);
        node.style.cssText = 'left:' + (c < 0 ? 0 : this.offsets[c]) + 'px;width:' + (c < 0 ? this.rowHeaderWidth : this.widths[c]) + 'px';
        node.setAttribute('role', header ? 'columnheader' : c < 0 ? 'rowheader' : 'gridcell');
        if (header || c < 0) node.classList.add('msw-table-header');
        if(header && c<0) {
          node.dataset.tableCorner='true';node.setAttribute('aria-label','Select entire table');
          node.title='Select entire table';
          if(this.fullTable) node.classList.add('msw-table-header-selected');
        }
        if (header && c>=0) {
          node.dataset.headerCol=c;
          if(c>=c1 && c<=c2) { node.classList.add('msw-table-header-selected'); node.setAttribute('aria-selected','true'); }
          const grip=document.createElement('span'); grip.className='msw-table-column-grip'; grip.dataset.resizeCol=c;
          grip.setAttribute('aria-label','Resize '+(this.columns[c]?.label || this.columns[c]?.key || 'new column')); 
          grip.title='Drag to resize; double-click to fit loaded contents'; node.append(grip);
        }
        if (!header && c < 0) {
          node.dataset.rowheader = r;
          if(r===this.linkedRow) node.classList.add('msw-table-linked-row');
          node.setAttribute('aria-label', r === this.count ? 'New row' : 'Select row ' + (r + 1));
          if (r>=r1 && r<=r2) { node.classList.add('msw-table-header-selected'); node.setAttribute('aria-selected','true'); }
        }
        if (!header && c >= 0) {
          node.dataset.row = r; node.dataset.col = c;
          const column=this.columns[c];
          if(column?.readonly) node.setAttribute('aria-readonly','true');
          if(column?.choices) {
            node.classList.add('msw-table-choice');
            if(!column.readonly) { node.setAttribute('aria-haspopup','listbox'); node.title='Double-click to choose a value'; }
          }
          node.setAttribute('aria-rowindex', r + 2); node.setAttribute('aria-colindex', c + 2);
          if (r >= r1 && r <= r2 && c >= c1 && c <= c2) { node.classList.add('msw-table-selected'); node.setAttribute('aria-selected', 'true'); }
          if (r === this.selection[2] && c === this.selection[3]) node.classList.add('msw-table-active');
        }
        return node;
      };
      // The browser pins the header and row numbers. Reuse every row that
      // stayed in view, including during playback and asynchronous page loads.
      const layout = visible.join(',');
      if (this.layout !== layout) {
        this.layout = layout;
        this.head.replaceChildren(cell('', -1, -1, true), ...visible.map(c =>
          cell(this.columns[c]?.label || this.columns[c]?.key || '', -1, c, true)));
        this.body.replaceChildren(); this.rendered.clear();
      }
      for (const [r, entry] of this.rendered) {
        if (r < first || r >= last) { entry.node.remove(); this.rendered.delete(r); }
      }
      let previous = null;
      for (let r = first; r < last; r++) {
        const values = this.row(r);
        let entry = this.rendered.get(r);
        if (!entry) {
          const node = document.createElement('div');
          node.className = 'msw-table-row'; node.setAttribute('role','row');
          node.append(cell(r === this.count ? '+' : r + 1, r, -1, false));
          for (const c of visible) node.append(cell(display(values, r, c), r, c, false));
          this.body.insertBefore(node, previous ? previous.nextSibling : this.body.firstChild);
          entry = {node, values, revision:this.revision};
          this.rendered.set(r, entry);
          if (this.issues.size) node.querySelectorAll('[data-row]').forEach(n => this.paintIssue(n));
        } else if (entry.values !== values || entry.revision !== this.revision) {
          if (entry.node.firstChild.textContent !== String(r === this.count ? '+' : r + 1))
            entry.node.firstChild.replaceWith(cell(r === this.count ? '+' : r + 1, r, -1, false));
          visible.forEach((c,i) => {
            const n = entry.node.children[i+1], text = display(values, r, c);
            if (n.classList.contains('msw-table-editing') || (n.firstChild?.nodeValue ?? '') !== text) {
              const next = cell(text,r,c,false);
              n.replaceWith(next);
              if (this.issues.size) this.paintIssue(next);
            }
          });
          entry.values = values; entry.revision = this.revision;
        }
        if (entry.shift !== view.shift) {
          entry.node.style.top = (r - this.pageStart) * h - view.shift + 'px';
          entry.shift = view.shift;
        }
        previous = entry.node;
      }
      this.el.setAttribute('aria-rowcount', displayCount + 1); this.el.setAttribute('aria-colcount', this.widths.length + 1);
    }
    select(r, c, extend) {
      if (!this.count && !this.config.appendRow) return;
      this.fullRows = false;
      this.fullColumns = false;
      this.fullTable = false;
      r = Math.max(0, Math.min(this.count - (this.config.appendRow ? 0 : 1), r)); c = Math.max(0, Math.min(this.widths.length - 1, c));
      this.selection = extend ? [this.selection[0], this.selection[1], r, c] : [r,c,r,c];
      const bounds = this.bounds();
      this.send("_selection", {revision:this.revision, start:bounds[0], end:bounds[2]});
      this.paintSelection();
    }
    selectRows(r, extend) {
      if (r >= this.count) { this.select(r,0); return; }
      const anchor = extend && this.fullRows ? this.selection[0] : r;
      this.fullTable=false; this.fullColumns=false; this.fullRows = true; this.selection = [anchor,0,r,this.columns.length-1];
      const b = this.bounds(); this.send('_selection',{revision:this.revision,start:b[0],end:b[2]});
      this.paintSelection();
    }
    selectColumns(c,extend) {
      const anchor=extend && this.fullColumns ? this.selection[1] : c;
      this.fullRows=false;this.fullColumns=true;
      this.fullTable=false;
      this.selection=[0,anchor,Math.max(0,this.count-1),c];
      const bounds=this.bounds();this.send('_selection',{revision:this.revision,start:bounds[0],end:bounds[2]});this.paintSelection();
    }
    selectAll() {
      this.fullRows=false;this.fullColumns=false;this.fullTable=true;
      this.selection=[0,0,Math.max(0,this.count-1),Math.max(0,this.columns.length-1)];
      const bounds=this.bounds();this.send('_selection',{revision:this.revision,start:bounds[0],end:bounds[2]});this.paintSelection();
    }
    paintSelection() {
      const [r1,c1,r2,c2]=this.bounds();
      this.space.querySelectorAll('.msw-table-cell').forEach(node=>{
        let selected=false;
        if(node.dataset.row!=null) {
          const r=+node.dataset.row,c=+node.dataset.col;
          selected=r>=r1 && r<=r2 && c>=c1 && c<=c2;
          node.classList.toggle('msw-table-selected',selected);
          node.classList.toggle('msw-table-active',r===this.selection[2] && c===this.selection[3]);
        } else {
          selected=node.dataset.rowheader!=null ? +node.dataset.rowheader>=r1 && +node.dataset.rowheader<=r2 : node.dataset.headerCol!=null ? +node.dataset.headerCol>=c1 && +node.dataset.headerCol<=c2 : this.fullTable;
          node.classList.toggle('msw-table-header-selected',selected);
        }
        if(selected) node.setAttribute('aria-selected','true'); else node.removeAttribute('aria-selected');
      });
    }
    deleteRows() {
      if (this.pending) throw Error('Waiting for server to validate edits.');
      const [start,,end] = this.bounds();
      if (end >= this.count || end-start+1 > this.config.maxBatch) throw Error('Invalid row selection.');
      if (this.config.server) {
        this.pending = {changes:[],transaction:++this.sequence};
        this.send('_delete',{revision:this.revision,transaction:this.sequence,start,end});
        this.status.textContent = 'Deleting rows…';
      } else {
        this.rows.splice(start,end-start+1); this.count=this.rows.length;
        this.undo=[]; this.redo=[]; this.select(Math.min(start,this.count),0); this.finish([], 'structural');
      }
    }
    reveal() {
      this.revealRow(this.selection[2]);
      const c = this.selection[3];
      if (this.offsets[c] < this.scroll.scrollLeft + this.rowHeaderWidth) this.scroll.scrollLeft = this.offsets[c] - this.rowHeaderWidth;
      if (this.offsets[c + 1] > this.scroll.scrollLeft + this.scroll.clientWidth) this.scroll.scrollLeft = this.offsets[c + 1] - this.scroll.clientWidth;
      this.schedule();
    }
    selectedCells() {
      if (!this.columns.length) return [];
      const [r1,c1,r2,c2] = this.bounds();
      if ((r2-r1+1)*(c2-c1+1) > this.config.maxBatch) throw Error('Selection exceeds batch limit.');
      const cells = [];
      for (let r=r1;r<=r2;r++) { const row = this.row(r); if (!row) throw Error('Wait for selected rows to load.');
        for (let c=c1;c<=c2 && c<this.columns.length;c++) {
          if (row[c] === undefined) throw Error('Select loaded cells only.');
          cells.push({row:r,col:c,value:row[c]});
        } }
      return cells;
    }
    reportError(message) {
      this.status.textContent = message;
      this.send('_error', message);
    }
    error(fn) { try { fn(); } catch(e) { this.reportError(e.message); } }
    apply(cells, historyAction) {
      if (this.pending) throw Error('Waiting for server to validate edits.');
      if (cells.length > this.config.maxBatch) throw Error('Edit exceeds batch limit.');
      const changes = cells.map(cell => {
        const column = this.columns[cell.col], row = this.row(cell.row);
        if ((row?.[cell.col] === undefined && !historyAction) || !column) throw Error('Wait for rows to load.');
        if (column.readonly) throw Error('Column is read-only.');
        return {...cell, before: historyAction ? cell.previous : row[cell.col], value: column.defer_type ? cell.value : core.parse(cell.value, column)};
      }).filter(cell => cell.before !== cell.value);
      if (!changes.length) return;
      if (this.config.server) {
        this.pending = {changes, historyAction, transaction: ++this.sequence};
        this.send('_edits', {revision:this.revision, transaction:this.sequence, cells:changes.map(({row,col,value,before}) => ({row,col,value,before}))});
        this.status.textContent = 'Validating edits…';
      } else {
        const oldCount=this.count;
        changes.forEach(c => { while(this.rows.length<=c.row) this.rows.push(this.columns.map(()=>null)); this.rows[c.row][c.col]=c.value; });
        this.count=this.rows.length; this.finish(changes,this.count!==oldCount?'structural':historyAction);
      }
    }
    finish(changes, action) {
      if (!this.config.server) this.revision++;
      if (action === 'structural') { this.undo=[]; this.redo=[]; }
      else if (action === 'undo') this.redo.push(this.undo.pop());
      else if (action === 'redo') this.undo.push(this.redo.pop());
      else { this.undo.push(changes); this.redo = []; if (this.undo.length > this.config.historyLimit) this.undo.shift(); }
      this.status.textContent = action==='structural' ? 'Rows updated.' : changes.length + ' cells updated.';
      this.value = this.config.server ? {revision:this.revision, edited:changes.length} : {revision:this.revision, cells:changes.map(({row,col,value}) => ({row,col,value}))};
      const bounds = this.bounds();
      this.send("_selection", {revision:this.revision, start:bounds[0], end:bounds[2]});
      if (this.callback) this.callback(); this.schedule();
    }
    history(action) {
      const entry = (action === 'undo' ? this.undo : this.redo).at(-1);
      if (entry) this.apply(entry.map(c => ({row:c.row,col:c.col,value:action === 'undo' ? c.before : c.value,previous:action === 'undo' ? c.value : c.before})), action);
    }
    clipboard(e, cut) {
      if (this.input) return;
      e.preventDefault(); this.error(() => {
        const cells = this.selectedCells(), width = this.bounds()[3]-this.bounds()[1]+1, rows = [];
        for (let i=0;i<cells.length;i+=width) rows.push(cells.slice(i,i+width).map(c => c.value));
        e.clipboardData.setData('text/plain', core.writeTSV(rows));
        if (cut) this.apply(cells.map(c => ({...c,value:null})));
      });
    }
    paste(e) {
      if (this.input) return;
      this.lastClick = null;
      e.preventDefault(); this.error(() => {
        const text = e.clipboardData.getData('text/plain');
        if (text.length > this.config.maxBatch * 1024) throw Error('Clipboard exceeds size limit.');
        const rows = core.readTSV(text), [r,c] = this.bounds(), cells = [];
        rows.forEach((row,dr) => row.forEach((value,dc) => {
          if ((!this.config.appendRow && r+dr >= this.count) || c+dc >= this.columns.length) throw Error('Paste is outside the table.');
          cells.push({row:r+dr,col:c+dc,value});
        }));
        this.apply(cells);
      });
    }
    editHeader(col, initial) {
      if (this.input || this.pending) return;
      const header=this.space.querySelector('[data-header-col="'+col+'"]'); if(!header) return;
      const input=document.createElement('input'); this.input=input;
      input.value=initial ?? this.columns[col]?.label ?? this.columns[col]?.key ?? ''; 
      input.setAttribute('aria-label','Column name'); header.classList.add('msw-table-editing'); header.replaceChildren(input);
      input.focus(); input.setSelectionRange(input.value.length,input.value.length);
      const close=commit=>{
        if(this.input!==input) return; this.input=null;
        const name=input.value.trim();
        if(commit && name!==(this.columns[col]?.key || '')) {
          if(!name || this.columns.some((c,i)=>i!==col && c.key===name)) this.status.textContent='Column names must be nonempty and unique.';
          else if(this.config.server) this.send('_header',{col,key:this.columns[col]?.key || '',name});
          else { if(col===this.columns.length){this.columns.push({key:name,label:name});this.rows.forEach(row=>row.push(null));this.widths.push(120);this.setWidth(col,this.widths[col]);}else {this.columns[col].key=name;this.columns[col].label=name;} }
        }
        this.layout = null; this.render();this.el.focus({preventScroll:true});
      };
      input.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'||e.key==='Tab'){e.preventDefault();close(true);}else if(e.key==='Escape'){e.preventDefault();close(false);}});
      input.addEventListener('blur',()=>close(true));
    }
    edit(initial) {
      if (this.input || this.pending || (!this.count && !this.config.appendRow)) return;
      const r=this.selection[2], c=this.selection[3], row=this.row(r);
      const newColumn=!this.columns[c] && this.config.appendColumn;
      const column=this.columns[c] || {label:"New column",type:"text"};
      if (!row || (!newColumn && (row[c] === undefined || !this.columns[c])) || column.readonly) return;
      this.render();
      const cell = this.space.querySelector('[data-row="'+r+'"][data-col="'+c+'"]'); if (!cell) return;
      const choices=column.choices;
      const input = document.createElement(choices ? 'select' : 'input'); this.input = input;
      const value=initial == null ? (row[c] == null ? '' : String(row[c])) : String(initial);
      if(choices) {
        if(!column.required) input.add(new Option(column.empty_label || '',''));
        choices.forEach(choice=>input.add(new Option(String(choice),String(choice))));
        if(column.allow_other && initial == null && value && !choices.map(String).includes(value))
          input.add(new Option(value, value));
        input.value=value;
        if(initial!=null && input.selectedIndex<0) input.value=String(choices.find(choice=>String(choice).toLowerCase().startsWith(value.toLowerCase())) ?? '');
      } else input.value=value;
      input.setAttribute('aria-label', column.label || column.key);
      const previousStatus = this.status.textContent;
      cell.classList.add('msw-table-editing');
      cell.replaceChildren(input);
      this.paintIssue(cell);
      input.focus({preventScroll:true});
      if(!choices) input.setSelectionRange(input.value.length, input.value.length);
      this.status.textContent = 'Editing ' + (column.label || column.key) + ': Enter/Tab to save, Escape to cancel.';
      const close = commit => {
        if (this.input !== input) return;
        this.input = null;
        this.status.textContent = previousStatus;
        if (commit && newColumn && input.value !== '') {
          let number=this.columns.length+1,name='Column '+number;
          while(this.columns.some(column=>column.key===name)) name='Column '+(++number);
          if(this.config.server) this.send('_header',{col:c,key:'',name,row:r,value:input.value});
          else {
            this.columns.push({key:name,label:name,type:'text'});this.rows.forEach(row=>row.push(null));this.widths.push(120);this.setWidth(c,this.widths[c]);
            while(this.rows.length<=r)this.rows.push(this.columns.map(()=>null));this.rows[r][c]=input.value;this.count=this.rows.length;
          }
        } else if (commit && !newColumn) this.error(() => this.apply([{row:r,col:c,value:input.value}]));
        if (this.rendered.has(r)) this.rendered.get(r).revision = -1;
        this.render(); this.el.focus({preventScroll:true});
      };
      // Applications can supply a choice picker while the grid retains its
      // commit, validation, undo, and keyboard-navigation semantics.
      if (choices) {
        const finish = (value, move) => {
          if (this.input !== input) return;
          this.disposePicker = null;
          if (value !== null) input.value = value;
          close(value !== null);
          if (move) { this.select(r + move.row, c + move.col); this.reveal(); }
        };
        const request = new CustomEvent("msw:edit-choice", {bubbles: true, cancelable: true,
          detail: {input, cell, finish, onDispose: fn => { this.disposePicker = fn; }}});
        if (!cell.dispatchEvent(request)) return;
      }
      input.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); close(false); }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); close(true); this.select(r+(e.key==='Enter'?1:0),c+(e.key==='Tab'?(e.shiftKey?-1:1):0)); this.reveal(); }
      });
      if(choices) input.addEventListener('change',()=>close(true));
      input.addEventListener('blur', () => close(true));
      if(choices && typeof input.showPicker==='function') {
        try { input.showPicker(); } catch { /* Keyboard editing remains available when native pickers cannot open. */ }
      }
    }
    key(e) {
      if (this.input) return;
      const mod=e.ctrlKey || e.metaKey, r=this.selection[2], c=this.selection[3];
      if (mod && ['c','v','x'].includes(e.key.toLowerCase())) return;
      let handled=true;
      this.error(() => {
        if (mod && e.key.toLowerCase()==='z') this.history(e.shiftKey?'redo':'undo');
        else if (mod && e.key.toLowerCase()==='y') this.history('redo');
        else if (mod && e.key.toLowerCase()==='a') this.selectAll();
        else if (mod && e.key.toLowerCase()==='d') { const cells=this.selectedCells(), first=this.row(this.bounds()[0]); this.apply(cells.map(x=>({...x,value:first[x.col]}))); }
        else if ((e.key==='Delete' || e.key==='Backspace') && this.fullRows && this.config.deleteRows) this.deleteRows();
        else if (e.key==='Delete' || e.key==='Backspace') this.apply(this.selectedCells().map(x=>({...x,value:null})));
        else if (e.key==='F2' || e.key==='Enter') this.edit();
        else if (e.key==='ArrowUp') this.select(r-1,c,e.shiftKey);
        else if (e.key==='ArrowDown') this.select(r+1,c,e.shiftKey);
        else if (e.key==='ArrowLeft') this.select(r,c-1,e.shiftKey);
        else if (e.key==='ArrowRight' || e.key==='Tab') this.select(r,c+(e.shiftKey && e.key==='Tab'?-1:1),e.shiftKey && e.key!=='Tab');
        else if (e.key==='Home') this.select(mod?0:r,0,e.shiftKey);
        else if (e.key==='End') this.select(mod?this.count-1:r,this.columns.length-1,e.shiftKey);
        else if (e.key==='PageDown' || e.key==='PageUp') this.select(r+(e.key==='PageDown'?1:-1)*Math.max(1,Math.floor(this.scroll.clientHeight/this.config.rowHeight)-1),c,e.shiftKey);
        else if (!mod && !e.altKey && e.key.length===1) this.edit(e.key);
        else handled=false;
      });
      if (handled) { e.preventDefault(); if (!this.fullRows) this.reveal(); else this.schedule(); }
    }
    highlightRow(row,follow=false) {
      if(!this.config.linkedRow) return;
      const next=Number.isInteger(row) && row>=0 && row<this.count ? row : null;
      if(follow && next!==null && this.el.checkVisibility() && !this.input) {
        this.revealRow(next);
        if (!this.rendered.has(next)) this.schedule();
      }
      if(next===this.linkedRow) return;
      this.space.querySelector('.msw-table-linked-row')?.classList.remove('msw-table-linked-row');
      this.linkedRow=next;
      if(next!==null) this.space.querySelector('[data-rowheader="'+next+'"]')?.classList.add('msw-table-linked-row');
    }
    setIssues(issues,paint=true) {
      if(!Array.isArray(issues) || issues.length>10000) throw Error('Supply at most 10000 cell issues.');
      const next=new Map();
      for(const issue of issues) {
        if(!Number.isSafeInteger(issue.row) || issue.row<0 || !Number.isSafeInteger(issue.col) || issue.col<0 ||
            !['warning','error'].includes(issue.severity) || typeof issue.message!=='string' ||
            (issue.icon!=null && typeof issue.icon!=='boolean')) throw Error('Invalid cell issue specification.');
        const key=issue.row+':'+issue.col;
        if(next.has(key)) throw Error('Supply only one issue per cell.');
        next.set(key,{...issue,message:issue.message.slice(0,4096),icon:issue.icon!==false});
      }
      this.issues=next;
      if(paint) this.space.querySelectorAll('[data-row][data-col]').forEach(node=>this.paintIssue(node));
    }
    paintIssue(node) {
      const issue=this.issues.get(node.dataset.row+':'+node.dataset.col);
      node.classList.remove('msw-table-issue-warning','msw-table-issue-error');
      node.querySelectorAll('.msw-table-issue-icon').forEach(icon=>icon.remove());
      node.removeAttribute('aria-invalid'); node.removeAttribute('aria-description');
      const column=this.columns[+node.dataset.col];
      node.title=column?.choices && !column.readonly ? 'Double-click to choose a value' : '';
      if(!issue) return;
      node.classList.add('msw-table-issue-'+issue.severity);
      node.title=issue.message;node.setAttribute('aria-description',issue.severity+': '+issue.message);
      if(issue.severity==='error') node.setAttribute('aria-invalid','true');
      if(issue.icon) {
        const icon=document.createElement('span');icon.className='msw-table-issue-icon';
        const style=getComputedStyle(node),align=style.textAlign;
        const leftAligned=align==='left' || (align==='start' && style.direction!=='rtl') || (align==='end' && style.direction==='rtl');
        if(leftAligned) icon.classList.add('msw-table-issue-icon-right');
        icon.title=issue.message;icon.setAttribute('role','img');icon.setAttribute('aria-label',issue.severity+': '+issue.message);icon.tabIndex=0;
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 16 16');svg.setAttribute('fill','currentColor');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','bi bi-'+(issue.severity==='warning'?'exclamation-triangle':'x-circle'));
        for(const d of issueIcons[issue.severity]) { const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path); }
        icon.append(svg);node.append(icon);
      }
    }
    message(m) {
      if(m.action==='issues') this.error(()=>this.setIssues(m.issues || []));
      else if(m.action==='choices') this.columns[m.col].choices=m.choices;
      else if(m.action==='highlight') this.highlightRow(m.row,m.follow);
      else if (m.action==='select') { this.select(m.row,m.col); this.reveal(); }
      else if (m.action==='page' && m.revision===this.revision && this.request?.start===m.start &&
               (m.token == null || this.request.token === m.token)) {
        this.clearRequests();
        if (m.error) {
          this.loading.hidden = true;
          this.readError = m.error;
          this.reportError(m.error);
          return;
        }
        if (this.readError && this.status.textContent === this.readError) this.status.textContent = '';
        this.readError = null;
        let rows = m.rows;
        if (m.columns) {
          rows = Array.from({length:m.size}, () => []);
          m.columns.forEach((values,c) => {
            for (let i=0; i<m.size; i++) rows[i][m.firstCol+c] = values[i];
          });
        }
        this.cache.set(m.start,rows); this.schedule();
      } else if (m.action==='ack' && this.pending && m.transaction===this.pending.transaction) {
        const pending=this.pending; this.pending=null;
        const previousRevision=this.revision;
        this.revision=m.revision;
        // Cell updates and appends keep resident pages visible. Only deletion
        // (which shifts row indices) or a stale revision needs a reload.
        if ((m.error && m.revision!==previousRevision) || (!m.error && m.structural && !pending.changes.length)) this.clearCache();
        else {
          this.clearRequests();
          if (!m.error) (m.cells || pending.changes).forEach(cell => {
            const start=Math.floor(cell.row/this.config.pageSize)*this.config.pageSize;
            let page=this.cache.pages.get(start);
            if (!page && m.structural && start>=this.count) { page=[]; this.cache.set(start,page); }
            if (page) {
              while (page.length<=cell.row-start) page.push(this.columns.map(()=>null));
              page[cell.row-start][cell.col]=cell.value;
            }
          });
        }
        if (m.count != null) this.count=m.count;
        if (m.error) this.reportError(m.error);
        else {
          if (m.structural) this.select(Math.min(this.selection[2],this.count),this.selection[3]);
          this.finish(pending.changes,m.structural?'structural':pending.historyAction);
        }
        this.schedule();
      } else if (m.action==='reset' && m.revision !== this.revision) {
        // A cell editor addresses the previous revision's rows. Discard it
        // before a delayed blur or choice event can write into the new data.
        if (this.input) {
          this.disposePicker?.();
          this.disposePicker = null;
          this.input = null;
          this.status.textContent = '';
        }
        this.revision=m.revision; this.count=m.count; this.pending=null; this.undo=[]; this.redo=[];
        this.lastClick=null;
        this.highlightRow(null);
        this.layout = null; this.clearCache(); this.showPage(m.selectedRow ?? 0); this.select(m.selectedRow ?? 0,0);
        if (m.selectedRow != null) this.reveal();
        this.schedule();
      }
    }
    clearRequests() { clearTimeout(this.request?.timer); this.request = null; }
    clearCache() { this.cache.clear(); this.clearRequests(); }
    destroy() { this.disposePicker?.(); this.resize.disconnect(); this.clearCache(); document.removeEventListener('pointerup',this.endDrag);document.removeEventListener('pointercancel',this.endDrag); if (this.frame) cancelAnimationFrame(this.frame); }
  }
  function register() {
    if (!window.Shiny || !window.jQuery) return;
    const binding = new Shiny.InputBinding();
    Object.assign(binding, {
      find: scope => jQuery(scope).find('.msw-table-editor'),
      initialize: el => { const editor=new Editor(el); instances.set(el.id,editor); },
      getValue: el => instances.get(el.id)?.value || null,
      subscribe: (el,callback) => { instances.get(el.id).callback=callback; },
      unsubscribe: el => { const editor=instances.get(el.id); if(editor) editor.destroy(); instances.delete(el.id); }
    });
    Shiny.inputBindings.register(binding,'moreShinyWidgets.tableEditor');
    Shiny.addCustomMessageHandler('msw-table', m => instances.get(m.id)?.message(m));
  }
  register();
})();












