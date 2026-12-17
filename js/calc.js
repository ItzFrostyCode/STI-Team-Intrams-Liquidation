/* Money math. Everything is computed in centavos (whole numbers) to avoid rounding errors. */
(function (root) {
  'use strict';

  var CATEGORIES = ['Meal', 'Fare', 'Others'];

  /* "4,000.50" -> 400050. Blank -> 0. Invalid or negative -> null. */
  function toCents(text) {
    var clean = String(text == null ? '' : text).replace(/[₱,\s]/g, '');
    if (clean === '') return 0;
    if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(clean)) return null;
    var cents = Math.round(Number(clean) * 100);
    return Number.isSafeInteger(cents) ? cents : null;
  }

  function format(cents) {
    var sign = cents < 0 ? '-' : '';
    var abs = Math.abs(cents);
    var whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var dec = String(abs % 100).padStart(2, '0');
    return sign + whole + '.' + dec;
  }

  function expenseCents(row) {
    var count = toCents(row.count); // count in hundredths
    var cost = toCents(row.unitCost);
    if (count === null || cost === null) return 0;
    return Math.round((count * cost) / 100);
  }

  function isBlankExpense(row) {
    return !String(row.particulars).trim() && !String(row.ref).trim() && !String(row.unitCost).trim();
  }

  function isBlankCollection(row) {
    return !row.dateFrom && !row.dateTo && !String(row.treasurer).trim() && !String(row.amount).trim();
  }

  /* A row that was started but is incomplete or wrong. */
  function expenseProblem(row) {
    if (isBlankExpense(row)) return false;
    return !String(row.particulars).trim() || !String(row.ref).trim() || expenseCents(row) === 0;
  }

  function collectionProblem(row) {
    if (isBlankCollection(row)) return false;
    var backwards = row.dateFrom && row.dateTo && row.dateTo < row.dateFrom;
    return !String(row.treasurer).trim() || !toCents(row.amount) || Boolean(backwards);
  }

  /* Latest date among collections that have an amount (dates are YYYY-MM-DD). */
  function asOf(collections) {
    return collections.reduce(function (latest, row) {
      if (!toCents(row.amount)) return latest;
      var date = row.dateTo || row.dateFrom;
      return date > latest ? date : latest;
    }, '');
  }

  function totals(state) {
    var byCategory = { Meal: 0, Fare: 0, Others: 0 };
    var expenses = 0;
    var collection = 0;
    var problems = 0;

    state.expenses.forEach(function (row) {
      var amount = expenseCents(row);
      byCategory[CATEGORIES.indexOf(row.category) >= 0 ? row.category : 'Others'] += amount;
      expenses += amount;
      if (expenseProblem(row)) problems += 1;
    });

    state.collections.forEach(function (row) {
      collection += toCents(row.amount) || 0;
      if (collectionProblem(row)) problems += 1;
    });

    return {
      byCategory: byCategory,
      expenses: expenses,
      collection: collection,
      balance: collection - expenses,
      problems: problems
    };
  }

  var api = {
    CATEGORIES: CATEGORIES,
    toCents: toCents,
    format: format,
    expenseCents: expenseCents,
    expenseProblem: expenseProblem,
    collectionProblem: collectionProblem,
    asOf: asOf,
    totals: totals
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(this);
