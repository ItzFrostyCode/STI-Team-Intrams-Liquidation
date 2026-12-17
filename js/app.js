/* Screen logic: draw rows, handle typing and buttons, show totals. */
(function () {
  'use strict';

  var loaded = Store.load();
  var state = loaded.state;
  var expenseBody = document.getElementById('expense-rows');
  var collectionBody = document.getElementById('collection-rows');
  var notice = document.getElementById('notice');

  function $(id) { return document.getElementById(id); }

  function showNotice(message) {
    notice.textContent = message || '';
    notice.hidden = !message;
  }

  function persist() {
    showNotice(Store.save(state) ? '' : 'Changes were not saved. Click Save Backup to avoid losing data.');
  }

  function autoGrow(area) {
    area.style.height = 'auto';
    area.style.height = area.scrollHeight + 'px';
  }

  function fillRow(templateId, row) {
    var tr = $(templateId).content.firstElementChild.cloneNode(true);
    tr.querySelectorAll('[data-field]').forEach(function (input) {
      input.value = row[input.dataset.field];
    });
    return tr;
  }

  function renderRows() {
    // There is no "add" button for collections, so one row must always be there to type in.
    if (!state.collections.length) state.collections.push({ dateFrom: '', dateTo: '', treasurer: '', amount: '' });
    expenseBody.replaceChildren.apply(expenseBody, state.expenses.map(function (row) { return fillRow('expense-template', row); }));
    collectionBody.replaceChildren.apply(collectionBody, state.collections.map(function (row) { return fillRow('collection-template', row); }));
    $('expense-empty').hidden = state.expenses.length > 0;
    document.querySelectorAll('textarea').forEach(autoGrow);
  }

  function renderTotals() {
    var t = Calc.totals(state);
    var money = Calc.format;

    // Widen the OR/Ref column so the longest number stays on one line.
    var longest = state.expenses.reduce(function (max, row) { return Math.max(max, row.ref.length); }, 0);
    $('ref-col').style.width = longest > 8 ? Math.ceil(longest * 1.2) + 2 + 'ch' : '';

    state.expenses.forEach(function (row, i) {
      var tr = expenseBody.rows[i];
      var amount = Calc.expenseCents(row);
      Calc.CATEGORIES.forEach(function (name) {
        tr.querySelector('[data-category="' + name + '"]').textContent = row.category === name && amount ? money(amount) : '';
      });
      tr.classList.toggle('problem', Calc.expenseProblem(row));
    });
    state.collections.forEach(function (row, i) {
      collectionBody.rows[i].classList.toggle('problem', Calc.collectionProblem(row));
    });

    var values = {
      'sub-Meal': t.byCategory.Meal,
      'sub-Fare': t.byCategory.Fare, 'sub-Others': t.byCategory.Others,
      'grand-total': t.expenses,
      'acc-collection': t.collection,
      'acc-expenses': t.expenses, 'acc-balance': t.balance,
      'sum-collection': t.collection, 'sum-expenses': t.expenses, 'sum-balance': t.balance
    };
    Object.keys(values).forEach(function (id) {
      // An empty Meal, Fare or Others subtotal shows as a dash, like the school template.
      $(id).textContent = id.indexOf('sub-') === 0 && !values[id] ? '-' : money(values[id]);
    });

    var status = t.balance > 0 ? 'may-sobra' : t.balance < 0 ? 'kulang' : 'sakto';
    var label = { 'may-sobra': 'SURPLUS', kulang: 'DEFICIT', sakto: 'BALANCED' }[status];
    if (!t.collection && !t.expenses) label = 'BALANCE';
    var date = Calc.asOf(state.collections).split('-'); // YYYY-MM-DD
    var asOfText = date.length === 3 ? '(as of ' + date[1] + '/' + date[2] + '/' + date[0] + ')' : '';
    document.querySelectorAll('.as-of').forEach(function (el) { el.textContent = asOfText; });
    $('summary').dataset.status = status;
    $('acc-balance').classList.toggle('negative', t.balance < 0);
    $('over-saved').classList.toggle('negative', t.balance < 0);
    $('status-label').textContent = label;
    // As in the school template: overspent is a plain number, saved is in (parentheses), none is blank.
    $('over-saved').textContent = t.balance < 0 ? money(-t.balance) : t.balance > 0 ? '(' + money(t.balance) + ')' : '';
  }

  function renderInfo() {
    document.querySelectorAll('[data-info]').forEach(function (input) {
      input.value = state.info[input.dataset.info];
      if (input.tagName === 'TEXTAREA') autoGrow(input);
    });
  }

  function renderAll() {
    renderInfo();
    renderRows();
    renderTotals();
  }

  function addExpense() {
    state.expenses.push({ date: '', particulars: '', ref: '', count: '1', unitCost: '', category: 'Others' });
    afterAdd(expenseBody, 'particulars');
  }

  function afterAdd(body, focusField) {
    persist();
    renderRows();
    renderTotals();
    body.rows[body.rows.length - 1].querySelector('[data-field="' + focusField + '"]').focus();
  }

  function listFor(body) {
    return body === expenseBody ? state.expenses : state.collections;
  }

  function onEdit(event) {
    var input = event.target;
    if (input.dataset.info) {
      state.info[input.dataset.info] = input.value;
    } else if (input.dataset.field) {
      var tr = input.closest('tr');
      listFor(tr.parentElement)[tr.sectionRowIndex][input.dataset.field] = input.value;
    } else {
      return;
    }
    if (input.tagName === 'TEXTAREA') autoGrow(input);
    persist();
    renderTotals();
  }

  document.addEventListener('input', onEdit);

  /* Show money neatly (4000 -> 4,000.00) after leaving the box. Wrong input is kept and marked red. */
  document.addEventListener('focusout', function (event) {
    var input = event.target;
    if (!input.classList.contains('money')) return;
    var cents = Calc.toCents(input.value);
    input.classList.toggle('invalid', cents === null);
    if (cents === null || input.value.trim() === '') return;
    input.value = input.classList.contains('count') ? String(cents / 100) : Calc.format(cents);
    onEdit({ target: input });
  });

  /* Click (or press Enter on) the Meal or Fare box to put the row's amount there. */
  function pickColumn(cell) {
    var tr = cell.closest('tr');
    state.expenses[tr.sectionRowIndex].category = cell.dataset.category;
    persist();
    renderTotals();
  }

  document.addEventListener('keydown', function (event) {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('td.pick')) {
      event.preventDefault();
      pickColumn(event.target);
    }
  });

  document.addEventListener('click', function (event) {
    var cell = event.target.closest('td.pick');
    if (cell) pickColumn(cell);

    var button = event.target.closest('button[data-action]');
    if (!button) return;
    var action = button.dataset.action;

    if (action === 'add-expense') addExpense();
    if (action === 'preview') setPreview(!previewing);
    if (action === 'print') window.print();
    if (action === 'backup') Store.download(state);
    if (action === 'restore') $('restore-file').click();
    if (action === 'delete') {
      var tr = button.closest('tr');
      var list = listFor(tr.parentElement);
      var row = list[tr.sectionRowIndex];
      var name = row.particulars || row.treasurer || 'this entry';
      if (!confirm('Delete "' + name + '"?')) return;
      list.splice(tr.sectionRowIndex, 1);
      persist();
      renderRows();
      renderTotals();
    }
  });

  /* Enter on the last row adds the next row. */
  document.addEventListener('keydown', function (event) {
    var input = event.target;
    if (event.key !== 'Enter' || event.isComposing || !input.dataset.field) return;
    event.preventDefault();
    var tr = input.closest('tr');
    var body = tr.parentElement;
    var next = body.rows[tr.sectionRowIndex + 1];
    if (next) next.querySelector('[data-field="' + input.dataset.field + '"]').focus();
    else if (body === expenseBody) addExpense();
  });

  $('restore-file').addEventListener('change', function (event) {
    var file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    file.text().then(function (raw) {
      var restored = Store.parse(raw);
      if (!restored) { alert('This is not a valid backup file for this system.'); return; }
      if (!confirm('All current data will be replaced by the backup. Continue?')) return;
      state = restored;
      persist();
      renderAll();
    });
  });

  /* If the page is open in two tabs, keep both the same. */
  window.addEventListener('storage', function (event) {
    if (event.key !== Store.KEY || !event.newValue) return;
    var other = Store.parse(event.newValue);
    if (other) { state = other; renderAll(); }
  });

  /* Fit to one Letter page: 11in minus 0.25in margins = 10.5in (96px per inch). */
  var PAGE_WIDTH = 7 * 96;
  var PAGE_HEIGHT = 10.5 * 96 * 0.97; // 3% allowance: printed borders do not shrink

  /* Show at least 10 expense lines. Preview and PDF fill the unused ones. */
  var TEMPLATE_ROWS = 10;

  function setBlankRows(count) {
    var rows = [];
    for (var i = 0; i < count; i += 1) {
      var tr = document.createElement('tr');
      for (var cell = 0; cell < 8; cell += 1) tr.appendChild(document.createElement('td'));
      rows.push(tr);
    }
    $('blank-rows').replaceChildren.apply($('blank-rows'), rows);
  }

  function fitToPage() {
    var sheet = document.querySelector('.sheet');
    var scale = 1;
    document.body.classList.add('printing');
    setBlankRows(Math.max(0, TEMPLATE_ROWS - state.expenses.length));
    // An empty date box would print as "mm/dd/yyyy", so hide it.
    sheet.querySelectorAll('input[type="date"]').forEach(function (input) {
      input.classList.toggle('blank', !input.value);
    });
    // A smaller scale allows a wider sheet, which changes the height, so measure again.
    for (var pass = 0; pass < 8; pass += 1) {
      sheet.style.zoom = scale;
      sheet.style.width = PAGE_WIDTH / scale + 'px';
      document.querySelectorAll('textarea').forEach(autoGrow);
      var height = sheet.getBoundingClientRect().height; // size after zoom
      if (height <= PAGE_HEIGHT) break;
      scale *= (PAGE_HEIGHT / height) * 0.99;
    }
  }

  var previewing = false;

  function restoreScreen() {
    var sheet = document.querySelector('.sheet');
    document.body.classList.remove('printing');
    setBlankRows(0);
    sheet.style.width = '';
    sheet.style.zoom = '';
    document.querySelectorAll('textarea').forEach(autoGrow);
  }

  function setPreview(on) {
    previewing = on;
    // Set the page frame first, so text boxes are measured at their final width.
    document.body.classList.toggle('preview', on);
    if (on) fitToPage(); else restoreScreen();
    $('preview-button').textContent = on ? 'Back to Editing' : 'Page Preview';
    window.scrollTo(0, 0);
  }

  window.addEventListener('resize', function () {
    if (!document.body.classList.contains('printing')) document.querySelectorAll('textarea').forEach(autoGrow);
  });

  window.addEventListener('beforeprint', function () {
    document.body.classList.remove('preview'); // the PDF gets its margins from @page
    fitToPage();
  });
  window.addEventListener('afterprint', function () {
    restoreScreen();
    if (previewing) setPreview(true);
  });

  renderAll();
  showNotice(loaded.error);
})();
