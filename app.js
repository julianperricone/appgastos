(() => {
  'use strict';
  const STORAGE_KEY = 'ruta-patagonia-trip-v1';
  const stages = [
    { id: 'ida-madryn', name: 'Anisacate → Madryn', short: 'Ida a Madryn', desc: 'Ruta por La Pampa / Río Negro (~1.250 km)' },
    { id: 'madryn', name: 'Puerto Madryn', short: 'Madryn', desc: 'Península Valdés, playas y base en costa' },
    { id: 'siete-lagos', name: 'Siete Lagos', short: '7 Lagos', desc: 'Bariloche, Villa La Angostura y San Martín de los Andes' },
    { id: 'mendoza', name: 'Mendoza', short: 'Mendoza', desc: 'Subida por Neuquén hacia Cuyo y bodegas' },
    { id: 'regreso', name: 'Regreso a Anisacate', short: 'Regreso', desc: 'Mendoza → Córdoba (~630 km)' }
  ];
  const categories = [
    { id: 'combustible', name: 'Combustible', icon: '⛽', color: '#b43737' },
    { id: 'peajes', name: 'Peajes y estacionamiento', icon: '🅿️', color: '#5d4e9c' },
    { id: 'alojamiento', name: 'Alojamiento', icon: '⌂', color: '#0f4c5c' },
    { id: 'comida', name: 'Comida y café', icon: '☕', color: '#a85e0e' },
    { id: 'excursiones', name: 'Excursiones', icon: '🎟️', color: '#1b6b4f' },
    { id: 'auto', name: 'Auto / auxilio', icon: '🚗', color: '#335c9c' },
    { id: 'compras', name: 'Compras', icon: '🛍️', color: '#9c3b66' },
    { id: 'otros', name: 'Otros', icon: '•', color: '#556575' }
  ];
  const defaults = {
    name: 'Ruta Patagonia y Cuyo', budget: 2800000, usdRate: 1200,
    startDate: '2027-01-15', endDate: '2027-01-28',
    travelers: ['Yo', 'Acompañante'], expenses: []
  };
  let trip = loadTrip();
  let activeTab = 'expenses';
  let activeStage = 'all';
  let editingId = null;
  let toastTimer;
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const category = id => categories.find(item => item.id === id) || categories.at(-1);
  const stage = id => stages.find(item => item.id === id) || stages[0];
  const toArs = expense => Number(expense.amount || 0) * (expense.currency === 'USD' ? Number(trip.usdRate || 1) : 1);
  const formatArs = amount => (amount < 0 ? '-$' : '$') + Math.round(Math.abs(amount) || 0).toLocaleString('es-AR');
  const formatDate = iso => {
    if (!iso) return 'Sin fecha';
    const [year, month, day] = iso.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
  };
  function loadTrip() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return structuredClone(defaults);
      const parsed = JSON.parse(saved);
      if (!parsed || !Array.isArray(parsed.expenses) || !Array.isArray(parsed.travelers)) throw new Error('Datos guardados inválidos');
      return { ...structuredClone(defaults), ...parsed };
    } catch (error) {
      console.error('No se pudieron cargar los datos guardados.', error);
      return structuredClone(defaults);
    }
  }
  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(trip)); }
    catch (error) { console.error('No se pudieron guardar los datos.', error); showToast('No se pudieron guardar los cambios en este dispositivo'); }
  }
  function showToast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }
  function daysCount() {
    if (!trip.startDate || !trip.endDate) return 1;
    const days = Math.round((new Date(`${trip.endDate}T00:00:00`) - new Date(`${trip.startDate}T00:00:00`)) / 86400000) + 1;
    return Math.max(days, 1);
  }
  function renderSummary() {
    const total = trip.expenses.reduce((sum, item) => sum + toArs(item), 0);
    const fuel = trip.expenses.filter(item => item.category === 'combustible').reduce((sum, item) => sum + toArs(item), 0);
    const budget = Number(trip.budget) || 0;
    const remaining = budget - total;
    const percent = budget ? total / budget * 100 : 0;
    const activeDays = new Set(trip.expenses.map(item => item.date)).size;
    $('tripTitle').textContent = trip.name;
    $('tripDates').textContent = `${formatDate(trip.startDate)} – ${formatDate(trip.endDate)} · ${daysCount()} días`;
    $('totalSpent').textContent = formatArs(total);
    $('budgetLabel').textContent = budget ? `de ${formatArs(budget)} presupuestados` : 'Sin presupuesto definido';
    $('remainingKpi').textContent = budget ? formatArs(remaining) : '—';
    $('remainingKpi').style.color = remaining < 0 ? 'var(--red)' : '';
    $('fuelKpi').textContent = formatArs(fuel);
    $('averageKpi').textContent = formatArs(activeDays ? total / activeDays : 0);
    $('budgetProgress').style.width = `${Math.max(0, Math.min(percent, 100))}%`;
    $('budgetPercent').textContent = budget ? `${Math.round(percent)}% usado` : '';
    $('budgetRemaining').textContent = budget ? `${remaining >= 0 ? 'Quedan' : 'Pasado'} ${formatArs(Math.abs(remaining))}` : '';
    const status = $('budgetStatus');
    status.className = 'pill';
    $('budgetProgress').className = '';
    if (budget && total > budget) {
      status.textContent = `Excedido ${formatArs(total - budget)}`;
      status.classList.add('danger'); $('budgetProgress').classList.add('danger');
    } else if (budget && percent >= 80) {
      status.textContent = 'Cerca del tope';
      status.classList.add('warning'); $('budgetProgress').classList.add('warning');
    } else status.textContent = 'En presupuesto';
  }
  function renderFilters() {
    $('stageFilters').innerHTML = `<button class="stage-chip ${activeStage === 'all' ? 'active' : ''}" data-stage="all">Toda la ruta</button>` +
      stages.map(item => `<button class="stage-chip ${activeStage === item.id ? 'active' : ''}" data-stage="${item.id}">${escapeHtml(item.short)}</button>`).join('');
    $('stageFilters').querySelectorAll('[data-stage]').forEach(button => button.addEventListener('click', () => {
      activeStage = button.dataset.stage; renderFilters(); renderExpenses();
    }));
    const catFilter = $('categoryFilter');
    const oldCat = catFilter.value;
    catFilter.innerHTML = '<option value="all">Todas las categorías</option>' + categories.map(item => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join('');
    if ([...catFilter.options].some(option => option.value === oldCat)) catFilter.value = oldCat;
    const payerFilter = $('payerFilter');
    const oldPayer = payerFilter.value;
    payerFilter.innerHTML = '<option value="all">Todos</option>' + trip.travelers.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
    if ([...payerFilter.options].some(option => option.value === oldPayer)) payerFilter.value = oldPayer;
  }
  function filteredExpenses() {
    const query = $('searchInput').value.trim().toLocaleLowerCase('es');
    return trip.expenses.filter(item => {
      if (activeStage !== 'all' && item.stage !== activeStage) return false;
      if ($('categoryFilter').value !== 'all' && item.category !== $('categoryFilter').value) return false;
      if ($('payerFilter').value !== 'all' && item.payer !== $('payerFilter').value) return false;
      const searchable = `${item.description} ${item.note || ''} ${item.paymentMethod || ''} ${stage(item.stage).name}`.toLocaleLowerCase('es');
      return !query || searchable.includes(query);
    }).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
  }
  function renderExpenses() {
    const expenses = filteredExpenses();
    const sum = expenses.reduce((total, item) => total + toArs(item), 0);
    $('expenseCount').textContent = expenses.length ? `${expenses.length} · ${formatArs(sum)}` : '';
    if (!expenses.length) {
      $('expenseList').innerHTML = '<div class="empty">No hay gastos para mostrar.<br><button class="button primary" id="emptyAdd" type="button">Agregar gasto</button></div>';
      $('emptyAdd').addEventListener('click', () => openExpense());
      return;
    }
    const groups = new Map();
    expenses.forEach(item => {
      if (!groups.has(item.date)) groups.set(item.date, []);
      groups.get(item.date).push(item);
    });
    $('expenseList').innerHTML = [...groups].map(([date, items]) =>
      `<div class="expense-day"><span>${escapeHtml(formatDate(date))}</span><span>${formatArs(items.reduce((sum, item) => sum + toArs(item), 0))}</span></div>` +
      items.map(item => {
        const cat = category(item.category);
        const meta = [stage(item.stage).short, item.payer, item.liters ? `${item.liters} L` : ''].filter(Boolean).join(' · ');
        return `<article class="expense-row">
          <div class="category-icon" style="color:${cat.color}">${cat.icon}</div>
          <div><div class="expense-title">${escapeHtml(item.description)}</div><div class="expense-meta">${escapeHtml(meta)}${item.note ? ` — ${escapeHtml(item.note)}` : ''}</div></div>
          <div class="expense-right"><div class="expense-amount">${formatArs(toArs(item))}</div>${item.currency === 'USD' ? `<div class="expense-original">US$ ${Number(item.amount).toLocaleString('es-AR')}</div>` : ''}
            <div class="row-actions"><button class="text-button" data-edit="${escapeHtml(item.id)}">Editar</button><button class="text-button delete" data-delete="${escapeHtml(item.id)}" aria-label="Eliminar">Eliminar</button></div>
          </div>
        </article>`;
      }).join('')
    ).join('');
    $('expenseList').querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => openExpense(button.dataset.edit)));
    $('expenseList').querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', () => {
      if (!confirm('¿Eliminar este gasto?')) return;
      trip.expenses = trip.expenses.filter(item => item.id !== button.dataset.delete);
      saveAndRender(); showToast('Gasto eliminado');
    }));
  }
  function renderCategorySummary() {
    const totals = new Map();
    trip.expenses.forEach(item => totals.set(item.category, (totals.get(item.category) || 0) + toArs(item)));
    const grand = [...totals.values()].reduce((sum, value) => sum + value, 0);
    $('categorySummary').innerHTML = grand ? `<div class="category-list">${[...totals].sort((a, b) => b[1] - a[1]).map(([id, amount]) => {
      const item = category(id); const percent = amount / grand * 100;
      return `<div class="category-line"><div class="category-line-top"><span>${item.icon} ${escapeHtml(item.name)}</span><strong>${formatArs(amount)} · ${Math.round(percent)}%</strong></div><div class="bar"><span style="width:${percent}%;background:${item.color}"></span></div></div>`;
    }).join('')}</div>` : '<span class="muted">Agregá gastos para ver el desglose.</span>';
    const fuels = trip.expenses.filter(item => item.category === 'combustible');
    const amount = fuels.reduce((sum, item) => sum + toArs(item), 0);
    const liters = fuels.reduce((sum, item) => sum + Number(item.liters || 0), 0);
    $('fuelSummary').innerHTML = `<div class="fuel-box"><span>Total nafta</span><strong>${formatArs(amount)}</strong></div><div class="fuel-box"><span>Litros</span><strong>${liters ? `${liters.toLocaleString('es-AR')} L` : '—'}</strong></div><div class="fuel-box"><span>Prom./litro</span><strong>${liters ? formatArs(amount / liters) : '—'}</strong></div>`;
  }
  function renderStages() {
    const totals = new Map(stages.map(item => [item.id, 0]));
    const counts = new Map(stages.map(item => [item.id, 0]));
    trip.expenses.forEach(item => {
      totals.set(item.stage, (totals.get(item.stage) || 0) + toArs(item));
      counts.set(item.stage, (counts.get(item.stage) || 0) + 1);
    });
    const grand = [...totals.values()].reduce((sum, value) => sum + value, 0);
    $('routeTotal').textContent = formatArs(grand);
    $('stageSummary').innerHTML = stages.map(item => {
      const amount = totals.get(item.id); const count = counts.get(item.id); const pct = grand ? amount / grand * 100 : 0;
      return `<div class="stage-card"><div class="stage-top"><div><div class="stage-title">${escapeHtml(item.name)}</div><div class="stage-desc">${escapeHtml(item.desc)} · ${count} ${count === 1 ? 'gasto' : 'gastos'}</div></div><div class="stage-total">${formatArs(amount)}<div class="stage-desc">${Math.round(pct)}% del total</div></div></div><div class="bar"><span style="width:${pct}%;background:var(--accent)"></span></div></div>`;
    }).join('');
  }
  function renderBalances() {
    const paid = new Map(); const owed = new Map();
    trip.travelers.forEach(name => { paid.set(name, 0); owed.set(name, 0); });
    let shared = 0;
    trip.expenses.forEach(item => {
      const amount = toArs(item);
      paid.set(item.payer, (paid.get(item.payer) || 0) + amount);
      const split = item.splitBetween?.length ? item.splitBetween : [item.payer];
      if (split.length > 1) shared += amount;
      split.forEach(name => owed.set(name, (owed.get(name) || 0) + amount / split.length));
    });
    $('sharedTotal').textContent = `${formatArs(shared)} compartidos`;
    const people = [...new Set([...paid.keys(), ...owed.keys()])];
    $('balanceCards').innerHTML = people.length ? people.map(name => {
      const net = (paid.get(name) || 0) - (owed.get(name) || 0);
      return `<div class="balance-card"><strong>${escapeHtml(name)}</strong><div class="balance-value ${net > 1 ? 'positive' : net < -1 ? 'negative' : ''}">${net > 1 ? '+' : ''}${formatArs(net)}</div><div class="balance-sub">Pagó ${formatArs(paid.get(name) || 0)} · Le toca ${formatArs(owed.get(name) || 0)}</div></div>`;
    }).join('') : '<p class="muted">Agregá viajeros en Ajustes.</p>';
    const credits = people.map(name => ({ name, amount: (paid.get(name) || 0) - (owed.get(name) || 0) })).filter(item => item.amount > 1).sort((a, b) => b.amount - a.amount);
    const debts = people.map(name => ({ name, amount: (owed.get(name) || 0) - (paid.get(name) || 0) })).filter(item => item.amount > 1).sort((a, b) => b.amount - a.amount);
    const transfers = [];
    let i = 0; let j = 0;
    while (i < debts.length && j < credits.length) {
      const amount = Math.min(debts[i].amount, credits[j].amount);
      if (amount > 1) transfers.push({ from: debts[i].name, to: credits[j].name, amount });
      debts[i].amount -= amount; credits[j].amount -= amount;
      if (debts[i].amount <= 1) i++;
      if (credits[j].amount <= 1) j++;
    }
    $('settlements').innerHTML = people.length < 2 ? '<p class="muted">Agregá al menos dos viajeros para repartir gastos.</p>' :
      transfers.length ? transfers.map(item => `<div class="settlement"><span><strong>${escapeHtml(item.from)}</strong> le pasa a <strong>${escapeHtml(item.to)}</strong></span><strong>${formatArs(item.amount)}</strong></div>`).join('') :
      '<p class="positive">Están al día. Nadie le debe a nadie.</p>';
  }
  function renderSettings() {
    $('tripName').value = trip.name;
    $('tripBudget').value = trip.budget;
    $('usdRate').value = trip.usdRate;
    $('startDate').value = trip.startDate;
    $('endDate').value = trip.endDate;
    $('travelerList').innerHTML = trip.travelers.map(name => `<span class="traveler-chip">${escapeHtml(name)}<button type="button" data-remove-traveler="${escapeHtml(name)}" aria-label="Quitar ${escapeHtml(name)}">×</button></span>`).join('');
    $('travelerList').querySelectorAll('[data-remove-traveler]').forEach(button => button.addEventListener('click', () => {
      if (trip.travelers.length < 2) { showToast('Debe quedar al menos un viajero'); return; }
      const name = button.dataset.removeTraveler;
      if (!confirm(`¿Quitar a ${name}? Los gastos históricos no se modifican.`)) return;
      trip.travelers = trip.travelers.filter(item => item !== name);
      saveAndRender();
    }));
  }
  function renderTabs() {
    document.querySelectorAll('.nav-button').forEach(button => button.classList.toggle('active', button.dataset.tab === activeTab));
    ['expenses', 'stages', 'balances', 'settings'].forEach(tab => $(`view-${tab}`).classList.toggle('hidden', tab !== activeTab));
  }
  function renderAll() {
    renderSummary(); renderFilters(); renderExpenses(); renderCategorySummary(); renderStages(); renderBalances(); renderSettings(); renderTabs();
  }
  function saveAndRender() { persist(); renderAll(); }
  function setOptions(select, options, value) {
    select.innerHTML = options.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join('');
    if (value) select.value = value;
  }
  function openExpense(id = null) {
    editingId = id;
    const item = trip.expenses.find(expense => expense.id === id);
    $('expenseDialogTitle').textContent = item ? 'Editar gasto' : 'Nuevo gasto';
    setOptions($('category'), categories, item?.category || 'combustible');
    setOptions($('stage'), stages, item?.stage || (activeStage === 'all' ? 'madryn' : activeStage));
    $('payer').innerHTML = trip.travelers.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
    $('amount').value = item?.amount ?? '';
    $('currency').value = item?.currency || 'ARS';
    $('description').value = item?.description || '';
    $('expenseDate').value = item?.date || new Date().toISOString().slice(0, 10);
    $('paymentMethod').value = item?.paymentMethod || 'Mercado Pago / QR';
    $('payer').value = item?.payer || trip.travelers[0] || '';
    $('liters').value = item?.liters ?? '';
    $('odometer').value = item?.odometer ?? '';
    $('note').value = item?.note || '';
    $('splitField').classList.toggle('hidden', trip.travelers.length < 2);
    const selected = item?.splitBetween || trip.travelers;
    $('splitChoices').innerHTML = trip.travelers.map(name => `<label class="split-choice"><input type="checkbox" name="split" value="${escapeHtml(name)}"${selected.includes(name) ? ' checked' : ''}>${escapeHtml(name)}</label>`).join('');
    updateExpenseHints();
    $('expenseDialog').showModal();
  }
  function updateExpenseHints() {
    const isFuel = $('category').value === 'combustible';
    $('fuelFields').classList.toggle('hidden', !isFuel);
    const amount = Number($('amount').value) || 0;
    if ($('currency').value === 'USD' && amount > 0) {
      $('conversionHint').textContent = `Equivale a ${formatArs(amount * Number(trip.usdRate || 1))} (1 USD = ${formatArs(Number(trip.usdRate || 1))})`;
      $('conversionHint').classList.remove('hidden');
    } else $('conversionHint').classList.add('hidden');
  }
  function download(filename, content, mime) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = filename; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function isValidBackup(data) {
    return data && typeof data === 'object' && !Array.isArray(data) &&
      typeof data.name === 'string' && Array.isArray(data.travelers) && Array.isArray(data.expenses) &&
      data.expenses.every(item => item && typeof item === 'object' && typeof item.id === 'string' &&
        Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 &&
        ['ARS', 'USD'].includes(item.currency) && categories.some(cat => cat.id === item.category) &&
        stages.some(route => route.id === item.stage) && typeof item.description === 'string');
  }
  document.querySelectorAll('.nav-button').forEach(button => button.addEventListener('click', () => {
    activeTab = button.dataset.tab; renderTabs(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $('addExpenseButton').addEventListener('click', () => openExpense());
  $('backupButton').addEventListener('click', () => $('backupDialog').showModal());
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  }));
  ['searchInput', 'categoryFilter', 'payerFilter'].forEach(id => {
    $(id).addEventListener('input', renderExpenses); $(id).addEventListener('change', renderExpenses);
  });
  ['amount', 'currency', 'category', 'liters'].forEach(id => {
    $(id).addEventListener('input', updateExpenseHints); $(id).addEventListener('change', updateExpenseHints);
  });
  $('expenseForm').addEventListener('submit', event => {
    event.preventDefault();
    const payer = $('payer').value;
    const splitBetween = [...document.querySelectorAll('input[name="split"]:checked')].map(input => input.value);
    const expense = {
      id: editingId || `e-${crypto.randomUUID()}`,
      amount: Number($('amount').value), currency: $('currency').value,
      description: $('description').value.trim(), category: $('category').value, stage: $('stage').value,
      date: $('expenseDate').value, paymentMethod: $('paymentMethod').value, payer,
      splitBetween: splitBetween.length ? splitBetween : [payer], note: $('note').value.trim()
    };
    if (expense.amount <= 0 || !expense.description || !expense.date || !payer) {
      showToast('Completá concepto, monto, fecha y quién pagó'); return;
    }
    if (expense.category === 'combustible') {
      if (Number($('liters').value) > 0) expense.liters = Number($('liters').value);
      if (Number($('odometer').value) > 0) expense.odometer = Number($('odometer').value);
    }
    const index = trip.expenses.findIndex(item => item.id === editingId);
    if (index >= 0) trip.expenses[index] = expense; else trip.expenses.push(expense);
    $('expenseDialog').close(); saveAndRender(); showToast(index >= 0 ? 'Gasto actualizado' : 'Gasto guardado');
  });
  $('settingsForm').addEventListener('submit', event => {
    event.preventDefault();
    const start = $('startDate').value; const end = $('endDate').value;
    if (start && end && end < start) { showToast('La fecha de regreso no puede ser anterior a la salida'); return; }
    trip.name = $('tripName').value.trim();
    trip.budget = Number($('tripBudget').value) || 0;
    trip.usdRate = Number($('usdRate').value) || 1;
    trip.startDate = start; trip.endDate = end;
    saveAndRender(); showToast('Cambios guardados');
  });
  $('travelerForm').addEventListener('submit', event => {
    event.preventDefault();
    const input = $('travelerName'); const name = input.value.trim();
    if (!name) return;
    if (trip.travelers.some(person => person.toLocaleLowerCase('es') === name.toLocaleLowerCase('es'))) { showToast('Ese viajero ya está en la lista'); return; }
    trip.travelers.push(name); input.value = ''; saveAndRender(); showToast(`${name} agregado`);
  });
  $('exportJson').addEventListener('click', () => {
    download('ruta-patagonia-respaldo.json', JSON.stringify(trip, null, 2), 'application/json');
    showToast('Respaldo JSON guardado');
  });
  $('exportCsv').addEventListener('click', () => {
    const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = ['Fecha', 'Tramo', 'Concepto', 'Categoría', 'Monto original', 'Moneda', 'Monto ARS', 'Litros', 'Odómetro', 'Pagó', 'Medio', 'Dividido entre', 'Nota'];
    const rows = trip.expenses.map(item => [
      item.date, stage(item.stage).name, item.description, category(item.category).name, item.amount, item.currency,
      Math.round(toArs(item)), item.liters || '', item.odometer || '', item.payer, item.paymentMethod,
      (item.splitBetween || []).join('; '), item.note || ''
    ].map(quote).join(','));
    download('ruta-patagonia-gastos.csv', '\uFEFF' + [header.map(quote).join(','), ...rows].join('\r\n'), 'text/csv;charset=utf-8');
    showToast('CSV exportado');
  });
  $('importFile').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!isValidBackup(data) || !Number.isFinite(Number(data.usdRate)) || !Array.isArray(data.travelers) || data.travelers.some(name => typeof name !== 'string')) {
        throw new Error('El archivo no tiene el formato esperado');
      }
      if (!confirm('Importar este respaldo reemplazará los datos actuales. ¿Continuar?')) return;
      trip = { ...structuredClone(defaults), ...data };
      saveAndRender(); $('backupDialog').close(); showToast('Respaldo cargado');
    } catch (error) {
      console.error('Error importando respaldo.', error);
      showToast('No se pudo importar: archivo inválido');
    } finally { event.target.value = ''; }
  });
  $('clearExpenses').addEventListener('click', () => {
    if (!confirm('¿Vaciar todos los gastos? Esta acción no se puede deshacer.')) return;
    trip.expenses = []; saveAndRender(); $('backupDialog').close(); showToast('Gastos vaciados');
  });
  renderAll();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(error => console.error('No se pudo registrar el modo sin conexión.', error)));
  }
})();
