(function(root) {
  'use strict';
  function parse(value, column) {
    if (value === null || value === '') {
      if (column.required) throw Error('A value is required.');
      return null;
    }
    const text = String(value), type = column.type || 'text';
    let result = text;
    if (type === 'number' || type === 'integer') {
      const pattern = type === 'integer' ? /^[+-]?\d+$/ : /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
      result = Number(text);
      if (!pattern.test(text) || !Number.isFinite(result) ||
          (type === 'integer' && (result < -2147483647 || result > 2147483647))) throw Error('Invalid ' + type + '.');
    } else if (type === 'boolean') {
      if (!/^(true|false|1|0)$/i.test(text)) throw Error('Expected true or false.');
      result = /^(true|1)$/i.test(text);
    } else if (type === 'date') {
      const date = new Date(text + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== text) throw Error('Expected YYYY-MM-DD.');
    }
    if (column.min != null && result < column.min) throw Error('Below minimum.');
    if (column.max != null && result > column.max) throw Error('Above maximum.');
    if (column.choices && !column.allow_other) {
      const choice = value => type === 'boolean' ? String(value).toLowerCase() : String(value);
      if (!column.choices.some(value => choice(value) === choice(result))) throw Error('Value is not an allowed choice.');
    }
    if (column.pattern && !new RegExp(column.pattern).test(text)) throw Error('Value does not match pattern.');
    return result;
  }
  // Quoted TSV supports spreadsheet cells containing tabs, newlines and quotes.
  function readTSV(text) {
    const rows = [[]]; let value = '', quoted = false;
    text = text.replace(/\r\n/g, '\n');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"' && (quoted || value === '')) {
        if (quoted && text[i + 1] === '"') { value += '"'; i++; } else quoted = !quoted;
      } else if (!quoted && (ch === '\t' || ch === '\n')) {
        rows[rows.length - 1].push(value); value = '';
        if (ch === '\n') rows.push([]);
      } else value += ch;
    }
    if (quoted) throw Error('Unclosed clipboard quote.');
    rows[rows.length - 1].push(value);
    if (text.endsWith('\n') && rows[rows.length - 1].length === 1) rows.pop();
    return rows;
  }
  function writeTSV(rows) { return rows.map(row => row.map(value => {
    const text = value == null ? '' : String(value);
    return /[\t\n\r"]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }).join('\t')).join('\n'); }
  class Cache {
    constructor(limit) { this.limit = limit; this.pages = new Map(); }
    get(key) { const value = this.pages.get(key); if (value) { this.pages.delete(key); this.pages.set(key, value); } return value; }
    set(key, value) { this.pages.delete(key); this.pages.set(key, value); while (this.pages.size > this.limit) this.pages.delete(this.pages.keys().next().value); }
    clear() { this.pages.clear(); }
  }
  const api = {parse, readTSV, writeTSV, Cache};
  if (typeof module !== 'undefined') module.exports = api;
  else root.MSWTable = api;
})(typeof window !== 'undefined' ? window : globalThis);
