/* Saving, loading, and backup files. Data stays in this browser. */
(function () {
  'use strict';

  var KEY = 'ilrf-yuletide-2026';
  var EVENT_DATE = '2026-12-10';

  function defaults() {
    return {
      version: 1,
      othersDefault: true,
      info: {
        controlNo: '',
        reportOf: 'Emerald Vanguard',
        projectTitle: 'THE YULETIDE SHOWDOWN: The Road to TIGIAY 2027',
        projectDate: EVENT_DATE,
        from: EVENT_DATE,
        to: EVENT_DATE,
        justification: '',
        remarks: '',
        preparedName: 'Joshua Wayman A. Arabejo',
        preparedPosition: 'Emerald Vanguard - Auditor',
        preparedDate: EVENT_DATE,
        reviewedName: '', reviewedPosition: '', reviewedDate: '',
        endorsedName: '', endorsedPosition: '', endorsedDate: '',
        approvedName: '', approvedPosition: '', approvedDate: ''
      },
      collections: [],
      expenses: []
    };
  }

  function text(value) {
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  }

  /* Rebuild the data with only the expected fields. Returns null if it is not our data. */
  function clean(data) {
    if (!data || data.version !== 1 || !data.info || !Array.isArray(data.collections) || !Array.isArray(data.expenses)) {
      return null;
    }
    var state = defaults();
    Object.keys(state.info).forEach(function (key) {
      if (key in data.info) state.info[key] = text(data.info[key]);
    });
    // A saved blank name goes back to the team name.
    if (!state.info.reportOf.trim()) state.info.reportOf = defaults().info.reportOf;
    state.collections = data.collections.filter(Boolean).map(function (row) {
      // Older rows had a single "date"; keep it as the start date.
      return { dateFrom: text(row.dateFrom || row.date), dateTo: text(row.dateTo), treasurer: text(row.treasurer), amount: text(row.amount) };
    });
    state.expenses = data.expenses.filter(Boolean).map(function (row) {
      var category = Calc.CATEGORIES.indexOf(row.category) >= 0 ? row.category : 'Others';
      // Data saved while "Meal" was the automatic default: move those rows to Others, once.
      if (!data.othersDefault && category === 'Meal') category = 'Others';
      return {
        date: text(row.date), particulars: text(row.particulars), ref: text(row.ref),
        count: text(row.count), unitCost: text(row.unitCost), category: category
      };
    });
    return state;
  }

  function parse(raw) {
    try { return clean(JSON.parse(raw)); } catch (e) { return null; }
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return { state: defaults(), error: 'Browser storage is unavailable. Use Save Backup to keep your data.' }; }
    if (raw === null) return { state: defaults() };
    var state = parse(raw);
    if (state) { save(state); return { state: state }; }
    try { localStorage.setItem(KEY + '-damaged', raw); } catch (e) { /* keep going */ }
    return { state: defaults(), error: 'The saved data is damaged. Please load a backup file.' };
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }

  function download(state) {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'liquidation-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
  }

  window.Store = { KEY: KEY, EVENT_DATE: EVENT_DATE, load: load, save: save, parse: parse, download: download };
})();
