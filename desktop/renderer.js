const api = window.afri;
const state = {
  page: 'dashboard', config: {}, dashboard: {}, languageData: {}, language: 'fr', query: '',
  cart: [], report: null, reportFrom: '', reportTo: '', allDebts: false, supplierTab: 'suppliers',
  expenseTab: false, accounts: [], accountingView: 'journal', ledgerAccount: '571',
};
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const dateToday = () => new Date().toISOString().slice(0, 10);
const t = (text) => state.languageData[state.language]?.[text] || text;
const tr = (value) => t(value);
const fmt = (value) => new Intl.NumberFormat(state.language === 'en' ? 'en' : state.language === 'es' ? 'es' : 'fr', { maximumFractionDigits: 0 }).format(Number(value || 0));
const currency = (value) => `${fmt(value)} ${esc(state.config.shop_currency || 'XAF')}`;
const dateLabel = (value) => value ? new Date(String(value).slice(0, 10) + 'T12:00:00').toLocaleDateString(state.language) : '—';
const invoke = (channel, payload = {}) => api.call(channel, payload);

const smallFr = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
function belowHundredFr(n, last) {
  if (n < 20) return smallFr[n];
  const tens = Math.floor(n / 10);
  const unit = n % 10;
  const names = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
  if (tens <= 6) return unit === 0 ? names[tens] : `${names[tens]}${unit === 1 ? ' et un' : `-${smallFr[unit]}`}`;
  if (tens === 7) return `soixante${unit === 1 ? ' et onze' : `-${smallFr[10 + unit]}`}`;
  if (n === 80) return last ? 'quatre-vingts' : 'quatre-vingt';
  return `quatre-vingt-${smallFr[n - 80]}`;
}
function belowThousandFr(n, last) {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (!hundreds) return belowHundredFr(rest, last);
  const head = hundreds === 1 ? 'cent' : `${smallFr[hundreds]} cent`;
  if (!rest) return hundreds > 1 && last ? `${head}s` : head;
  return `${head} ${belowHundredFr(rest, last)}`;
}
function amountFr(n) {
  if (!n) return 'zéro';
  if (n < 0) return `moins ${amountFr(-n)}`;
  const groups = [[1e9, 'milliard'], [1e6, 'million'], [1e3, 'mille']];
  let rest = n;
  const words = [];
  for (const [size, label] of groups) {
    const count = Math.floor(rest / size);
    rest %= size;
    if (count) words.push(label === 'mille' ? (count === 1 ? 'mille' : `${belowThousandFr(count, false)} mille`) : `${belowThousandFr(count, false)} ${label}${count > 1 ? 's' : ''}`);
  }
  if (rest) words.push(belowThousandFr(rest, true));
  return words.join(' ');
}
const smallEn = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tensEn = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function belowThousandEn(n) {
  const result = [];
  if (n >= 100) { result.push(`${smallEn[Math.floor(n / 100)]} hundred`); n %= 100; }
  if (n >= 20) result.push(`${tensEn[Math.floor(n / 10)]}${n % 10 ? `-${smallEn[n % 10]}` : ''}`);
  else if (n) result.push(smallEn[n]);
  return result.join(' ');
}
function amountEn(n) {
  if (!n) return 'zero';
  if (n < 0) return `minus ${amountEn(-n)}`;
  const names = ['', 'thousand', 'million', 'billion'];
  const groups = [];
  let index = 0;
  while (n > 0) {
    const group = n % 1000;
    if (group) groups.unshift(`${belowThousandEn(group)}${names[index] ? ` ${names[index]}` : ''}`);
    n = Math.floor(n / 1000);
    index += 1;
  }
  return groups.join(' ');
}
const smallEs = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const tensEs = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const hundredsEs = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
function belowThousandEs(n) {
  if (n === 100) return 'cien';
  const words = [];
  if (n >= 100) { words.push(hundredsEs[Math.floor(n / 100)]); n %= 100; }
  if (n >= 30) words.push(`${tensEs[Math.floor(n / 10)]}${n % 10 ? ` y ${smallEs[n % 10]}` : ''}`);
  else if (n || !words.length) words.push(smallEs[n]);
  return words.join(' ');
}
function amountEs(n) {
  if (!n) return 'cero';
  if (n < 0) return `menos ${amountEs(-n)}`;
  const parts = [];
  const billion = Math.floor(n / 1e9); n %= 1e9;
  const million = Math.floor(n / 1e6); n %= 1e6;
  const thousand = Math.floor(n / 1e3); n %= 1e3;
  if (billion) parts.push(billion === 1 ? 'mil millones' : `${belowThousandEs(billion)} mil millones`);
  if (million) parts.push(million === 1 ? 'un millón' : `${belowThousandEs(million).replace(/uno$/, 'un')} millones`);
  if (thousand) parts.push(thousand === 1 ? 'mil' : `${belowThousandEs(thousand).replace(/uno$/, 'un')} mil`);
  if (n) parts.push(belowThousandEs(n));
  return parts.join(' ');
}
function amountInWords(value) {
  const code = String(state.config.shop_currency || 'XAF').toUpperCase();
  const languages = {
    fr: { XAF: 'francs CFA', XOF: 'francs CFA', FCFA: 'francs CFA', GNF: 'francs guinéens', CDF: 'francs congolais', KMF: 'francs comoriens', EUR: 'euros', USD: 'dollars US' },
    en: { XAF: 'CFA francs', XOF: 'CFA francs', FCFA: 'CFA francs', GNF: 'Guinean francs', CDF: 'Congolese francs', KMF: 'Comorian francs', EUR: 'euros', USD: 'US dollars' },
    es: { XAF: 'francos CFA', XOF: 'francos CFA', FCFA: 'francos CFA', GNF: 'francos guineanos', CDF: 'francos congoleños', KMF: 'francos comorenses', EUR: 'euros', USD: 'dólares estadounidenses' }
  };
  const words = state.language === 'en' ? amountEn(Math.round(Number(value) || 0)) : state.language === 'es' ? amountEs(Math.round(Number(value) || 0)) : amountFr(Math.round(Number(value) || 0));
  const result = `${words} ${(languages[state.language] || languages.fr)[code] || code}`;
  return result.charAt(0).toUpperCase() + result.slice(1);
}

const navGroups = [
  { title: 'PILOTAGE', links: [['dashboard', 'Vue d’ensemble', '◫'], ['reports', 'Rapports', '▥']] },
  { title: 'COMMERCE', links: [['pos', 'Caisse', '▣'], ['sales', 'Ventes', '↗'], ['products', 'Produits & stock', '▦'], ['customers', 'Clients', '♙'], ['debts', 'Dettes clients', '◷']] },
  { title: 'ACHATS', links: [['suppliers', 'Fournisseurs', '♧'], ['purchases', 'Achats & paiements', '⇣'], ['expenses', 'Dépenses', '−'], ['inventory', 'Inventaires', '▤']] },
  { title: 'GESTION', links: [['documents', 'Devis & proforma', '▤'], ['accounting', 'Comptabilité OHADA', '≋']] }
];
const pageTitles = Object.fromEntries(navGroups.flatMap((group) => group.links.map(([id, title]) => [id, title])).concat([['settings', 'Réglages']]));

function renderNavigation() {
  $('#navigation').innerHTML = navGroups.map((group) => `<div class="nav-group"><div class="nav-section">${esc(group.title)}</div>${group.links.map(([id, label, icon]) => `<button class="nav-link ${state.page === id ? 'active' : ''}" data-page="${id}"><span class="nav-icon">${icon}</span><span>${esc(tr(label))}</span></button>`).join('')}</div>`).join('');
  $$('.sidebar-bottom [data-page]').forEach((button) => button.classList.toggle('active', state.page === 'settings'));
}

function toast(message, error = false) {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast visible${error ? ' error' : ''}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.className = 'toast'; }, 3200);
}

function heading(title, description = '', action = '') {
  return `<div class="page-heading"><div><div class="eyebrow">AFRICOMPTA+ / ${esc(tr(title))}</div><h1>${esc(tr(title))}</h1>${description ? `<p>${esc(tr(description))}</p>` : ''}</div>${action}</div>`;
}

function metric(label, value, note, mark, tone = '') {
  return `<div class="metric ${tone}"><span class="metric-mark">${mark}</span><div class="metric-label">${esc(tr(label))}</div><div class="metric-value">${value}</div><div class="metric-foot">${esc(tr(note))}</div></div>`;
}

function empty(message) { return `<div class="empty"><div class="empty-mark">＋</div>${esc(tr(message))}</div>`; }
function table(headers, rows, emptyText = 'Aucune donnée') {
  if (!rows.length) return empty(emptyText);
  return `<div class="table-wrap"><table><thead><tr>${headers.map((header) => `<th>${esc(tr(header))}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function searchToolbar(placeholder = 'Rechercher…', extra = '') {
  return `<div class="toolbar"><div class="search-field"><input type="search" data-search placeholder="${esc(tr(placeholder))}" value="${esc(state.query)}"></div>${extra}</div>`;
}
function actionButton(action, id, label, cls = 'secondary small', title = '') {
  return `<button class="button ${cls}" data-action="${action}" data-id="${esc(id)}" title="${esc(title || label)}">${esc(label)}</button>`;
}

async function loadList(resource, query = state.query) { return invoke('list', { resource, query }); }

async function renderDashboard() {
  state.dashboard = await invoke('bootstrap').then((data) => {
    state.config = data.config;
    state.languageData = data.languageData;
    state.language = data.config.language || 'fr';
    $('#app-version').textContent = `v${data.appVersion}`;
    $('#shop-label').innerHTML = `${esc(data.config.shop_name || 'Ma Boutique')}<small>Mode hors ligne</small>`;
    return data.dashboard;
  });
  const d = state.dashboard;
  const rows = d.recent.map((sale) => `<tr><td><span class="table-title">${esc(sale.invoice_number)}</span><span class="table-sub">${dateLabel(sale.created_at)}</span></td><td>${esc(sale.client_name || 'Client Passager')}</td><td><span class="badge ${sale.payment_method === 'credit' ? 'warning' : sale.payment_method === 'mobile_money' ? 'blue' : ''}">${esc(paymentLabel(sale.payment_method))}</span></td><td class="text-right amount">${currency(sale.total_amount)}</td></tr>`);
  const stockRows = d.lowStock.map((product) => `<div class="stock-row"><div><div class="stock-name">${esc(product.name)}</div><div class="stock-category">${esc(product.category || 'Général')} · seuil ${product.min_stock}</div></div><div class="stock-count">${product.stock} en stock</div></div>`);
  $('#page-content').innerHTML = `${heading('Vue d’ensemble', 'L’activité de votre boutique, en un coup d’œil.', `<button class="button" data-page="pos">＋ Nouvelle vente</button>`)}
    <div class="metric-grid">${metric('CA aujourd’hui', currency(d.dayRevenue), `${d.salesToday} vente(s)`, '↗')}${metric('CA du mois', currency(d.monthRevenue), 'Hors taxes', '▥', 'blue')}${metric('Dettes clients', currency(d.debt), 'Reste à encaisser', '◷', 'orange')}${metric('Dettes fournisseurs', currency(d.payable), 'Reste à régler', '⇣')}</div>
    <div class="dashboard-grid"><section class="panel"><div class="panel-head"><h2>Ventes récentes</h2><button class="button ghost small" data-page="sales">Tout voir →</button></div>${table(['Facture', 'Client', 'Paiement', 'Total'], rows, 'Aucune vente pour le moment.')}</section>
    <section class="panel"><div class="panel-head"><h2>Stock à surveiller</h2><button class="button ghost small" data-page="products">Produits →</button></div><div class="stock-stack">${stockRows.length ? stockRows.join('') : empty('Aucun produit en stock critique.')}</div></section></div>`;
}

function paymentLabel(method) { return tr(({ cash: 'Espèces', mobile_money: 'Mobile Money', credit: 'Crédit' })[method] || method || 'Espèces'); }
function periodBounds(period) {
  const end = new Date(`${dateToday()}T12:00:00`);
  const start = new Date(end);
  if (period === 'day') return [dateToday(), dateToday()];
  if (period === 'month') start.setDate(1);
  if (period === 'quarter') { start.setMonth(Math.floor(start.getMonth() / 3) * 3, 1); }
  if (period === 'semester') { start.setMonth(start.getMonth() < 6 ? 0 : 6, 1); }
  if (period === 'year') start.setMonth(0, 1);
  return [start.toISOString().slice(0, 10), dateToday()];
}

async function renderProducts() {
  const rows = await loadList('products');
  $('#page-content').innerHTML = `${heading('Produits & stock', 'Catalogue, prix et niveaux de stock.', `<button class="button" data-action="new-product">＋ Nouveau produit</button>`)}
    <section class="panel">${searchToolbar('Nom, code-barres ou SKU')}${table(['Produit', 'Catégorie', 'Code-barres', 'Coût', 'Prix de vente', 'Stock', 'Actions'], rows.map((item) => `<tr><td><span class="table-title">${esc(item.name)}</span><span class="table-sub">#${item.id}</span></td><td>${esc(item.category || 'Général')}</td><td>${esc(item.barcode || '—')}</td><td>${currency(item.buying_price)}</td><td class="amount">${currency(item.selling_price)}</td><td><span class="badge ${item.stock <= item.min_stock ? 'warning' : ''}">${item.stock} · seuil ${item.min_stock}</span></td><td>${actionButton('edit-product', item.id, 'Modifier')} ${actionButton('delete', item.id, 'Archiver', 'danger small', 'Archiver le produit')}</td></tr>`), 'Aucun produit. Ajoutez votre premier article.')}</section>`;
}

async function renderCustomers() {
  const rows = await loadList('clients');
  $('#page-content').innerHTML = `${heading('Clients', 'Coordonnées et historique des clients.', `<button class="button" data-action="new-client">＋ Nouveau client</button>`)}<section class="panel">${searchToolbar('Nom ou téléphone')}${table(['Client', 'Téléphone', 'E-mail', 'Adresse', 'Actions'], rows.map((client) => `<tr><td><span class="table-title">${esc(client.name)}</span><span class="table-sub">Client ${client.id === 0 ? 'passager' : `#${client.id}`}</span></td><td>${esc(client.phone || '—')}</td><td>${esc(client.email || '—')}</td><td>${esc(client.address || '—')}</td><td>${actionButton('edit-client', client.id, 'Modifier')} ${client.id ? actionButton('delete-client', client.id, 'Archiver', 'danger small') : ''}</td></tr>`), 'Aucun client trouvé.')}</section>`;
}

async function renderPos() {
  const [products, clients] = await Promise.all([loadList('products', ''), loadList('clients', '')]);
  const search = state.query.toLowerCase();
  const selected = products.filter((p) => `${p.name} ${p.barcode || ''}`.toLowerCase().includes(search));
  const items = state.cart.map((line) => `<div class="cart-line"><div><div class="cart-line-name">${esc(line.name)}</div><div class="cart-line-meta">${currency(line.price)} / unité · ${currency(line.price * line.quantity)}</div></div><div class="qty-control"><button data-action="cart-minus" data-id="${line.id}">−</button><span>${line.quantity}</span><button data-action="cart-plus" data-id="${line.id}">+</button></div></div>`);
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const rate = state.config.tva_enabled === '1' ? Number(state.config.tva_rate) || 0 : 0;
  const tax = Math.round(subtotal * rate / 100);
  $('#page-content').innerHTML = `${heading('Caisse', 'Sélectionnez les articles puis validez le paiement.', `<button class="button secondary" data-page="sales">Historique des ventes</button>`)}<div class="pos-layout"><section class="panel"><div class="toolbar"><div class="search-field"><input type="search" data-search placeholder="Rechercher un produit ou scanner un code-barres" value="${esc(state.query)}"></div><span class="toolbar-label">${selected.length} produit(s)</span></div><div class="pos-products">${selected.map((p) => `<button class="product-tile" data-action="cart-add" data-id="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}><span class="tile-stock">${p.stock} dispo</span><div class="tile-category">${esc(p.category || 'Général')}</div><div class="tile-name">${esc(p.name)}</div><div class="tile-price">${currency(p.selling_price)}</div></button>`).join('') || empty('Aucun produit trouvé.')}</div></section><section class="panel cart-panel"><div class="panel-head"><h2>Panier</h2><button class="button ghost small" data-action="cart-clear">Vider</button></div><div class="cart-lines">${items.length ? items.join('') : empty('Ajoutez un produit au panier.')}</div><div class="cart-options"><div class="field"><label>Client</label><select id="sale-client"><option value="0">Client Passager</option>${clients.filter((c) => c.id).map((c) => `<option value="${c.id}">${esc(c.name)}${c.phone ? ` · ${esc(c.phone)}` : ''}</option>`).join('')}</select></div><div class="field"><label>Paiement</label><select id="sale-method"><option value="cash">Espèces</option><option value="mobile_money">Mobile Money</option><option value="credit">Crédit client</option></select></div><div class="field"><label>Échéance</label><input id="sale-due" type="date" value="${dateToday()}" disabled></div></div><div class="cart-summary"><div class="summary-row"><span>Sous-total HT</span><span>${currency(subtotal)}</span></div>${rate ? `<div class="summary-row"><span>TVA (${rate} %)</span><span>${currency(tax)}</span></div>` : ''}<div class="summary-row total"><span>Total à payer</span><span>${currency(subtotal + tax)}</span></div><button class="button cart-submit" data-action="checkout" ${state.cart.length ? '' : 'disabled'}>Encaisser · ${currency(subtotal + tax)}</button></div></section></div>`;
}

async function renderSales() {
  const rows = await loadList('sales');
  $('#page-content').innerHTML = `${heading('Ventes', 'Factures enregistrées et reçus PDF.', `<button class="button" data-page="pos">＋ Nouvelle vente</button>`)}<section class="panel">${searchToolbar('N° facture, client ou téléphone')}${table(['Facture', 'Date', 'Client', 'Mode de paiement', 'Total', 'Actions'], rows.map((sale) => `<tr><td><span class="table-title">${esc(sale.invoice_number)}</span></td><td>${dateLabel(sale.created_at)}</td><td>${esc(sale.client_name || 'Client Passager')}</td><td><span class="badge ${sale.payment_method === 'credit' ? 'warning' : ''}">${esc(paymentLabel(sale.payment_method))}</span></td><td class="amount">${currency(sale.total_amount)}</td><td>${actionButton('sale-detail', sale.id, 'Détail')} ${actionButton('sale-pdf', sale.id, 'PDF')} ${actionButton('sale-delete', sale.id, 'Supprimer', 'danger small')}</td></tr>`), 'Aucune vente sur la période')}</section>`;
}

async function renderDebts() {
  const rows = await loadList(state.allDebts ? 'allDebts' : 'debts');
  $('#page-content').innerHTML = `${heading('Dettes clients', 'Suivi des créances et de leurs règlements.', `<button class="button secondary" data-action="toggle-debts">${state.allDebts ? 'Dettes en cours' : 'Historique complet'}</button>`)}<section class="panel">${searchToolbar('Nom du client ou référence')}${table(['Client', 'Facture', 'Échéance', 'Montant initial', 'Déjà payé', 'Reste dû', 'État', 'Actions'], rows.map((debt) => `<tr><td><span class="table-title">${esc(debt.client_name || 'Client')}</span><span class="table-sub">${esc(debt.client_phone || '')}</span></td><td>${esc(debt.invoice_number || `DET-${debt.id}`)}</td><td>${dateLabel(debt.due_date)}</td><td>${currency(debt.amount)}</td><td>${currency(debt.paid_amount)}</td><td class="amount">${currency(debt.amount - debt.paid_amount)}</td><td><span class="badge ${debt.status === 'paid' ? '' : 'warning'}">${debt.status === 'paid' ? 'Soldée' : debt.status === 'partial' ? 'Partielle' : 'Ouverte'}</span></td><td>${debt.status !== 'paid' ? actionButton('debt-pay', debt.id, 'Encaisser', 'small') : ''} ${actionButton('debt-detail', debt.id, 'Historique')}</td></tr>`), 'Aucune dette en cours.')}</section>`;
}

async function renderSuppliers() {
  if (state.supplierTab === 'purchases') return renderPurchases();
  const rows = await loadList('suppliers');
  $('#page-content').innerHTML = `${heading('Fournisseurs', 'Contacts, achats et sommes à régler.', `<button class="button" data-action="new-supplier">＋ Nouveau fournisseur</button>`)}<div class="toolbar panel" style="margin-bottom:13px"><button class="button ${state.supplierTab === 'suppliers' ? '' : 'secondary'} small" data-action="supplier-tab" data-value="suppliers">Fournisseurs</button><button class="button ${state.supplierTab === 'purchases' ? '' : 'secondary'} small" data-action="supplier-tab" data-value="purchases">Achats enregistrés</button><button class="button secondary small" data-action="new-purchase">＋ Saisir un achat</button></div><section class="panel">${searchToolbar('Nom ou téléphone')}${table(['Fournisseur', 'Téléphone', 'E-mail', 'Achats', 'À régler', 'Actions'], rows.map((supplier) => `<tr><td><span class="table-title">${esc(supplier.name)}</span><span class="table-sub">${esc(supplier.address || '')}</span></td><td>${esc(supplier.phone || '—')}</td><td>${esc(supplier.email || '—')}</td><td>${supplier.purchase_count || 0}</td><td class="amount">${currency(supplier.due)}</td><td>${actionButton('edit-supplier', supplier.id, 'Modifier')} ${actionButton('delete-supplier', supplier.id, 'Archiver', 'danger small')}</td></tr>`), 'Aucun fournisseur.')}</section>`;
}

async function renderPurchases() {
  state.supplierTab = 'purchases';
  const rows = await loadList('purchases');
  $('#page-content').innerHTML = `${heading('Achats & paiements', 'Entrées de stock et dettes fournisseurs.', `<button class="button" data-action="new-purchase">＋ Enregistrer un achat</button>`)}<div class="toolbar panel" style="margin-bottom:13px"><button class="button secondary small" data-action="supplier-tab" data-value="suppliers">Fournisseurs</button><button class="button small" data-action="supplier-tab" data-value="purchases">Achats enregistrés</button></div><section class="panel">${searchToolbar('Référence ou fournisseur')}${table(['Référence', 'Date', 'Fournisseur', 'Montant', 'Payé', 'Reste à payer', 'Actions'], rows.map((purchase) => `<tr><td><span class="table-title">${esc(purchase.reference)}</span></td><td>${dateLabel(purchase.created_at)}</td><td>${esc(purchase.supplier_name)}</td><td>${currency(purchase.total_amount)}</td><td>${currency(purchase.paid_amount)}</td><td class="amount">${currency(purchase.total_amount - purchase.paid_amount)}</td><td>${actionButton('purchase-detail', purchase.id, 'Détail')} ${purchase.total_amount > purchase.paid_amount ? actionButton('purchase-pay', purchase.id, 'Régler', 'small') : ''} ${actionButton('purchase-delete', purchase.id, 'Supprimer', 'danger small')}</td></tr>`), 'Aucun achat.')}</section>`;
}

async function renderExpenses() {
  const rows = await loadList('expenses');
  $('#page-content').innerHTML = `${heading('Dépenses', 'Charges de fonctionnement et achats saisis hors commande.', `<button class="button" data-action="new-expense">＋ Nouvelle dépense</button>`)}<section class="panel">${searchToolbar('Catégorie ou description')}${table(['Date', 'Catégorie', 'Description', 'Montant', 'Actions'], rows.map((expense) => `<tr><td>${dateLabel(expense.date)}</td><td><span class="badge">${esc(expense.category)}</span></td><td>${esc(expense.description || '—')}</td><td class="amount">${currency(expense.amount)}</td><td>${actionButton('edit-expense', expense.id, 'Modifier')} ${actionButton('delete-expense', expense.id, 'Supprimer', 'danger small')}</td></tr>`), 'Aucune dépense enregistrée.')}</section>`;
}

async function renderReports() {
  const monthStart = `${dateToday().slice(0, 7)}-01`;
  const from = state.reportFrom || monthStart;
  const to = state.reportTo || dateToday();
  const data = await invoke('report', { from, to });
  state.report = data;
  const max = Math.max(1, ...data.days.map((row) => row.revenue));
  const bars = data.days.length ? data.days.slice(-16).map((row) => `<div class="bar-item"><div class="bar-label"><span>${dateLabel(row.day)}</span><strong>${currency(row.revenue)}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.max(3, row.revenue / max * 100)}%"></div></div></div>`).join('') : empty('Aucune vente sur la période');
  const top = data.topProducts.map((item) => `<tr><td>${esc(item.name)}</td><td>${item.quantity}</td><td class="amount">${currency(item.revenue)}</td></tr>`);
  const cats = data.topCategories.map((item) => `<div class="stock-row"><span class="stock-name">${esc(item.category || 'Général')}</span><span class="amount">${currency(item.revenue)}</span></div>`);
  $('#page-content').innerHTML = `${heading('Rapports', 'Indicateurs financiers calculés à partir des ventes et dépenses.', `<button class="button secondary" data-action="report-pdf">Exporter PDF</button>`)}<section class="panel"><div class="toolbar">${[['day', 'JOUR'], ['month', 'MOIS'], ['quarter', 'TRIMESTRE'], ['semester', 'SEMESTRE'], ['year', 'ANNÉE']].map(([key, label]) => `<button class="button secondary small" data-action="report-period" data-value="${key}">${esc(tr(label))}</button>`).join('')}<label class="field date-field"><span class="muted">Du</span><input type="date" id="report-from" value="${from}"></label><label class="field date-field"><span class="muted">Au</span><input type="date" id="report-to" value="${to}"></label><button class="button small" data-action="report-apply">Appliquer</button><span class="toolbar-label">${dateLabel(from)} — ${dateLabel(to)}</span></div></section><div class="report-metrics" style="margin-top:14px">${[['Chiffre d’affaires HT', data.revenue], ['Bénéfice brut', data.gross], ['Dépenses', data.expenses], ['Bénéfice net', data.net]].map(([label, amount]) => `<div class="report-metric"><span>${label}</span><strong>${currency(amount)}</strong></div>`).join('')}</div><div class="metric-grid" style="grid-template-columns:repeat(3,1fr)">${metric('Nombre de ventes', fmt(data.salesCount), 'Sur la période', '↗')}${metric('Panier moyen', currency(data.avgBasket), 'TTC par vente', '◫', 'blue')}${metric('Créances clients', currency(data.debt), 'Toutes périodes', '◷', 'orange')}</div><div class="report-columns"><section class="panel"><div class="panel-head"><h2>Chiffre d’affaires par jour</h2><small>Montants hors TVA</small></div><div class="bar-list">${bars}</div></section><section class="panel"><div class="panel-head"><h2>Meilleures ventes</h2></div>${table(['Produit', 'Qté', 'Ventes'], top, 'Aucun produit vendu.')}</section></div><section class="panel" style="margin-top:14px"><div class="panel-head"><h2>Ventes par catégorie</h2></div><div class="stock-stack">${cats.length ? cats.join('') : empty('Aucune donnée de catégorie.')}</div></section>`;
}

async function renderDocuments() {
  const rows = await loadList('documents');
  $('#page-content').innerHTML = `${heading('Devis & proforma', 'Préparez vos documents sans mouvement de stock.', `<button class="button" data-action="new-document">＋ Créer un document</button>`)}<section class="panel">${searchToolbar('N° document ou client')}${table(['Document', 'Date', 'Client', 'Valable jusqu’au', 'Total', 'Statut', 'Actions'], rows.map((doc) => `<tr><td><span class="table-title">${esc(doc.number)}</span><span class="table-sub">${doc.doc_type === 'proforma' ? 'Facture proforma' : 'Devis'}</span></td><td>${dateLabel(doc.created_at)}</td><td>${esc(doc.client_name)}</td><td>${dateLabel(doc.valid_until)}</td><td class="amount">${currency(doc.total_amount)}</td><td><span class="badge ${doc.status === 'open' ? 'warning' : ''}">${doc.status === 'open' ? 'En cours' : 'Facturé'}</span></td><td>${actionButton('document-detail', doc.id, 'Détail')} ${actionButton('document-pdf', doc.id, 'PDF')} ${doc.status === 'open' ? actionButton('document-convert', doc.id, 'Facturer', 'small') : ''}</td></tr>`), 'Aucun document. Créez-en depuis la caisse.')}</section>`;
}

async function renderAccounting() {
  const config = state.config;
  const from = state.reportFrom || `${dateToday().slice(0, 4)}-01-01`;
  const to = state.reportTo || dateToday();
  const [entries, accounts] = await Promise.all([invoke('accounting:entries', { from, to }), loadList('accounts')]);
  state.accounts = accounts;
  const q = state.query.toLowerCase();
  const filtered = entries.filter((entry) => `${entry.label} ${entry.reference} ${entry.journal} ${entry.account} ${entry.analytic || ''}`.toLowerCase().includes(q));
  const totals = new Map();
  for (const entry of filtered) {
    const current = totals.get(entry.account) || { debit: 0, credit: 0 };
    current.debit += Number(entry.debit || 0);
    current.credit += Number(entry.credit || 0);
    totals.set(entry.account, current);
  }
  const viewButtons = [['journal', 'Journal général'], ['ledger', 'Grand livre'], ['cashbook', 'Livre de caisse'], ['balance', 'Balance générale'], ['balance-sheet', 'Bilan'], ['income', 'Compte de résultat'], ['analytic', 'Analytique']];
  let headers = [];
  let rows = [];
  if (state.accountingView === 'journal') {
    headers = ['Date', 'Journal', 'Référence', 'Compte', 'Libellé', 'Analytique', 'Débit', 'Crédit', 'Actions'];
    rows = filtered.map((entry) => `<tr><td>${dateLabel(entry.date)}</td><td><span class="badge">${esc(entry.journal)}</span></td><td>${esc(entry.reference || '')}</td><td>${esc(entry.account)}</td><td>${esc(entry.label)}</td><td>${esc(entry.analytic || '—')}</td><td class="amount">${entry.debit ? currency(entry.debit) : '—'}</td><td class="amount">${entry.credit ? currency(entry.credit) : '—'}</td><td>${String(entry.reference).startsWith('SAI-') ? actionButton('delete-manual', entry.reference.slice(4), 'Supprimer', 'danger small') : ''}</td></tr>`);
  } else if (state.accountingView === 'ledger' || state.accountingView === 'cashbook') {
    const accounts = state.accounts.map((account) => account.code).filter((code) => state.accountingView !== 'cashbook' || ['571', '5711', '5712', '521', '5211'].includes(code));
    if (!accounts.includes(state.ledgerAccount)) state.ledgerAccount = accounts[0] || '571';
    const ledger = entries.filter((entry) => entry.account === state.ledgerAccount && `${entry.label} ${entry.reference}`.toLowerCase().includes(q));
    let running = 0;
    headers = ['Date', 'Journal', 'Référence', 'Libellé', 'Débit', 'Crédit', 'Solde'];
    rows = ledger.map((entry) => {
      running += Number(entry.debit || 0) - Number(entry.credit || 0);
      return `<tr><td>${dateLabel(entry.date)}</td><td>${esc(entry.journal)}</td><td>${esc(entry.reference || '')}</td><td>${esc(entry.label)}</td><td>${entry.debit ? currency(entry.debit) : '—'}</td><td>${entry.credit ? currency(entry.credit) : '—'}</td><td class="amount">${currency(running)}</td></tr>`;
    });
    state.ledgerAccountChoices = accounts;
  } else if (state.accountingView === 'balance') {
    headers = ['Compte', 'Intitulé', 'Total débit', 'Total crédit', 'Solde débiteur', 'Solde créditeur'];
    rows = [...totals.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([code, value]) => {
      const account = state.accounts.find((item) => item.code === code);
      const balance = value.debit - value.credit;
      return `<tr><td class="amount">${esc(code)}</td><td>${esc(account?.label || `Compte ${code}`)}</td><td>${currency(value.debit)}</td><td>${currency(value.credit)}</td><td>${balance > 0 ? currency(balance) : '—'}</td><td>${balance < 0 ? currency(-balance) : '—'}</td></tr>`;
    });
  } else if (state.accountingView === 'balance-sheet') {
    headers = ['Classe', 'Actif', 'Passif'];
    const asset = new Map();
    const liability = new Map();
    for (const [code, value] of totals) {
      if (!/^[1-5]/.test(code)) continue;
      const balance = value.debit - value.credit;
      if (code.startsWith('1') || (code.startsWith('4') && balance < 0)) liability.set(code, Math.abs(balance));
      else asset.set(code, Math.max(0, balance));
    }
    const codes = [...new Set([...asset.keys(), ...liability.keys()])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    rows = codes.map((code) => `<tr><td><span class="table-title">${esc(code)} · ${esc(state.accounts.find((account) => account.code === code)?.label || `Compte ${code}`)}</span></td><td>${asset.has(code) ? currency(asset.get(code)) : '—'}</td><td>${liability.has(code) ? currency(liability.get(code)) : '—'}</td></tr>`);
    const totalAssets = [...asset.values()].reduce((sum, value) => sum + value, 0);
    const totalLiabilities = [...liability.values()].reduce((sum, value) => sum + value, 0);
    rows.push(`<tr><td class="table-title">Totaux</td><td class="amount">${currency(totalAssets)}</td><td class="amount">${currency(totalLiabilities)}</td></tr>`);
  } else if (state.accountingView === 'analytic') {
    headers = ['Centre / nature', 'Compte', 'Libellé', 'Débit', 'Crédit', 'Solde'];
    const groups = new Map();
    for (const entry of filtered.filter((row) => row.analytic)) {
      const key = `${entry.analytic}\u0000${entry.account}`;
      const group = groups.get(key) || { analytic: entry.analytic, account: entry.account, label: entry.label, debit: 0, credit: 0 };
      group.debit += Number(entry.debit || 0);
      group.credit += Number(entry.credit || 0);
      groups.set(key, group);
    }
    rows = [...groups.values()].map((group) => `<tr><td>${esc(group.analytic)}</td><td>${esc(group.account)}</td><td>${esc(group.label)}</td><td>${currency(group.debit)}</td><td>${currency(group.credit)}</td><td class="amount">${currency(group.debit - group.credit)}</td></tr>`);
  } else {
    const resultAccounts = [...totals.entries()].filter(([code]) => code.startsWith('6') || code.startsWith('7')).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
    const charges = resultAccounts.filter(([code]) => code.startsWith('6')).reduce((sum, [, value]) => sum + value.debit - value.credit, 0);
    const products = resultAccounts.filter(([code]) => code.startsWith('7')).reduce((sum, [, value]) => sum + value.credit - value.debit, 0);
    headers = ['Compte', 'Intitulé', 'Charges', 'Produits'];
    rows = resultAccounts.map(([code, value]) => {
      const account = state.accounts.find((item) => item.code === code);
      return `<tr><td class="amount">${esc(code)}</td><td>${esc(account?.label || `Compte ${code}`)}</td><td>${code.startsWith('6') ? currency(value.debit - value.credit) : '—'}</td><td>${code.startsWith('7') ? currency(value.credit - value.debit) : '—'}</td></tr>`;
    });
    rows.push(`<tr><td colspan="2" class="table-title">Résultat net</td><td>${currency(charges)}</td><td>${currency(products)}</td></tr>`);
    rows.push(`<tr><td colspan="2" class="table-title">Bénéfice net</td><td colspan="2" class="amount">${currency(products - charges)}</td></tr>`);
  }
  const totalDebit = filtered.reduce((sum, entry) => sum + Number(entry.debit || 0), 0);
  const totalCredit = filtered.reduce((sum, entry) => sum + Number(entry.credit || 0), 0);
  const ledgerOptions = (state.ledgerAccountChoices || []).map((code) => `<option value="${esc(code)}" ${code === state.ledgerAccount ? 'selected' : ''}>${esc(code)} · ${esc(state.accounts.find((account) => account.code === code)?.label || `Compte ${code}`)}</option>`).join('');
  const showLedgerSelector = ['ledger', 'cashbook'].includes(state.accountingView);
  $('#page-content').innerHTML = `${heading('Comptabilité OHADA', 'Journal dérivé des ventes, règlements, achats et dépenses.', `<button class="button" data-action="new-entry">＋ Écriture manuelle</button>`)}${config.acct_mode === 'off' ? `<div class="panel" style="padding:13px 15px;margin-bottom:13px;color:#7a663d;background:#fff9e8">Activez la comptabilité dans Réglages pour configurer le mode d’exploitation. Les écritures opérationnelles restent visibles.</div>` : ''}<section class="panel"><div class="toolbar"><label class="field date-field"><span class="muted">Du</span><input type="date" id="accounting-from" value="${from}"></label><label class="field date-field"><span class="muted">Au</span><input type="date" id="accounting-to" value="${to}"></label><button class="button small" data-action="accounting-apply">Appliquer</button>${showLedgerSelector ? `<label class="field" style="min-width:210px"><select id="ledger-account">${ledgerOptions}</select></label>` : ''}<div class="search-field"><input type="search" data-search placeholder="Rechercher dans les écritures" value="${esc(state.query)}"></div><button class="button secondary small" data-action="accounting-pdf">PDF</button></div><div class="toolbar">${viewButtons.map(([id, label]) => `<button class="button ${state.accountingView === id ? '' : 'secondary'} small" data-action="accounting-view" data-value="${id}">${esc(tr(label))}</button>`).join('')}</div>${table(headers, rows, 'Aucune écriture sur cette période.')}</section><div class="report-metrics" style="margin-top:13px;grid-template-columns:repeat(2,1fr)"><div class="report-metric"><span>Total débit</span><strong>${currency(totalDebit)}</strong></div><div class="report-metric"><span>Total crédit</span><strong>${currency(totalCredit)}</strong></div></div>`;
}

async function renderInventory() {
  const rows = await loadList('inventories');
  $('#page-content').innerHTML = `${heading('Inventaires', 'Comptage physique, rapprochement et ajustements de stock.', `<button class="button" data-action="new-inventory">＋ Nouvel inventaire</button>`)}<section class="panel">${table(['Référence', 'Date', 'Note', 'Actions'], rows.map((row) => `<tr><td class="table-title">${esc(row.reference)}</td><td>${dateLabel(row.inv_date)}</td><td>${esc(row.note || '—')}</td><td>${actionButton('inventory-detail', row.id, 'Détail')} ${actionButton('inventory-pdf', row.id, 'PDF')}</td></tr>`), 'Aucun inventaire enregistré.')}</section>`;
}

async function renderSettings() {
  state.accounts = await loadList('accounts', '');
  const fields = [
    ['shop_name', 'Nom de la boutique'], ['shop_activity', 'Activité / slogan'], ['shop_phone', 'Téléphone'], ['shop_email', 'E-mail'], ['shop_address', 'Adresse / localisation'], ['shop_tax_id', 'Identifiant fiscal'], ['shop_currency', 'Devise'], ['invoice_footer', 'Pied de page des factures']
  ];
  $('#page-content').innerHTML = `${heading('Réglages', 'Identité, langue, TVA, comptabilité et sauvegardes locales.')}<div class="settings-layout"><section class="panel settings-nav"><div>Identité boutique</div><div>Langue & devise</div><div>TVA & comptabilité</div><div>Sauvegarde locale</div></section><section class="panel settings-main"><h2>Identité de la boutique</h2><form id="settings-form"><div class="settings-fields">${fields.map(([name, label]) => field(name, label, state.config[name] || '', 'text')).join('')}<div class="field"><label for="language">Langue de l’application</label><select id="language" name="language"><option value="fr" ${state.language === 'fr' ? 'selected' : ''}>Français</option><option value="en" ${state.language === 'en' ? 'selected' : ''}>English</option><option value="es" ${state.language === 'es' ? 'selected' : ''}>Español</option></select></div><div class="field"><label for="tva_enabled">TVA sur les nouvelles ventes</label><select id="tva_enabled" name="tva_enabled"><option value="0" ${state.config.tva_enabled !== '1' ? 'selected' : ''}>Désactivée</option><option value="1" ${state.config.tva_enabled === '1' ? 'selected' : ''}>Activée</option></select></div><div class="field"><label for="tva_rate">Taux de TVA (%)</label><input id="tva_rate" name="tva_rate" type="number" min="0" max="100" value="${esc(state.config.tva_rate || 18)}"></div><div class="field"><label for="acct_mode">Mode comptable</label><select id="acct_mode" name="acct_mode"><option value="off" ${state.config.acct_mode === 'off' ? 'selected' : ''}>Désactivé</option><option value="simple" ${state.config.acct_mode === 'simple' ? 'selected' : ''}>Comptabilité générale</option><option value="analytic" ${state.config.acct_mode === 'analytic' ? 'selected' : ''}>Générale & analytique</option></select></div></div><div class="settings-actions"><button class="button" type="submit">Enregistrer les paramètres</button><button class="button secondary" type="button" data-action="backup-export">Exporter la base SQLite</button><button class="button secondary" type="button" data-action="backup-restore">Importer / restaurer</button></div></form><p class="help-note">Les données et sauvegardes restent sur cet ordinateur. L’import de base prend en charge le schéma SQLite de l’APK et remplace les données locales après confirmation.</p><div class="panel-head" style="padding:15px 0 0;margin-top:17px"><h2>Plan comptable SYSCOHADA</h2><button class="button secondary small" data-action="new-account">＋ Compte</button></div><div class="table-wrap">${table(['Code', 'Intitulé'], state.accounts.map((item) => `<tr><td class="amount">${esc(item.code)}</td><td>${esc(item.label)}</td></tr>`))}</div></section></div>`;
}

function field(name, label, value = '', type = 'text', options = {}) {
  const attrs = `id="${esc(name)}" name="${esc(name)}" ${options.required ? 'required' : ''} ${options.min !== undefined ? `min="${options.min}"` : ''} ${options.step ? `step="${options.step}"` : ''} ${options.placeholder ? `placeholder="${esc(options.placeholder)}"` : ''}`;
  let control;
  if (type === 'select') control = `<select ${attrs}>${(options.choices || []).map(([option, text]) => `<option value="${esc(option)}" ${String(value) === String(option) ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
  else if (type === 'textarea') control = `<textarea ${attrs}>${esc(value)}</textarea>`;
  else control = `<input ${attrs} type="${type}" value="${esc(value)}">`;
  return `<div class="field ${options.full ? 'full' : ''}"><label for="${esc(name)}">${esc(tr(label))}${options.required ? ' *' : ''}</label>${control}</div>`;
}

async function render() {
  renderNavigation();
  document.documentElement.lang = state.language;
  $('#current-section').textContent = tr(pageTitles[state.page] || 'Vue d’ensemble');
  const renderers = { dashboard: renderDashboard, pos: renderPos, sales: renderSales, products: renderProducts, customers: renderCustomers, debts: renderDebts, suppliers: renderSuppliers, purchases: renderPurchases, expenses: renderExpenses, reports: renderReports, documents: renderDocuments, accounting: renderAccounting, inventory: renderInventory, settings: renderSettings };
  try { await (renderers[state.page] || renderDashboard)(); if (state.page === 'settings') ensureLogoControls(); translateStaticText(); }
  catch (error) { toast(error.message || 'Erreur de chargement', true); }
}

function translateStaticText(root = $('#page-content')) {
  const dictionary = state.languageData[state.language] || {};
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  const allowed = 'button,th,label,h1,h2,.eyebrow,.metric-label,.metric-foot,.tile-category,.badge,.toolbar-label,.panel-head small,.nav-section';
  while ((node = walker.nextNode())) {
    if (!node.parentElement.closest(allowed)) continue;
    const original = node.nodeValue;
    const key = original.trim();
    if (!key || !dictionary[key]) continue;
    const leading = original.match(/^\s*/)?.[0] || '';
    const trailing = original.match(/\s*$/)?.[0] || '';
    node.nodeValue = `${leading}${dictionary[key]}${trailing}`;
  }
}

function ensureLogoControls() {
  const actions = $('.settings-actions');
  if (!actions || $('[data-action="logo-pick"]', actions)) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button secondary';
  button.dataset.action = 'logo-pick';
  button.textContent = state.config.shop_logo_path ? 'Changer le logo boutique' : '＋ Choisir un logo';
  const status = document.createElement('span');
  status.className = 'toolbar-label';
  status.textContent = state.config.shop_logo_path ? 'Logo configuré' : 'PNG, JPG ou WebP';
  actions.prepend(status);
  actions.prepend(button);
}

function openModal(title, body, submitLabel = 'Enregistrer', onSubmit = null, subtitle = '') {
  const modal = $('#modal');
  $('#modal-content').innerHTML = `<div class="modal-head"><div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div><button type="button" class="modal-close" data-action="modal-close" aria-label="Fermer">×</button></div><div class="modal-body">${body}</div><div class="modal-foot"><button type="button" class="button secondary" data-action="modal-close">Annuler</button><button type="submit" class="button">${esc(submitLabel)}</button></div>`;
  modal.returnValue = '';
  modal.showModal();
  translateStaticText($('#modal-content'));
  $('#modal-form').onsubmit = async (event) => {
    event.preventDefault();
    if (!onSubmit) { modal.close(); return; }
    const form = new FormData(event.currentTarget);
    const value = Object.fromEntries(form.entries());
    try { await onSubmit(value); modal.close(); await render(); }
    catch (error) { toast(error.message || 'Erreur d’enregistrement', true); }
  };
}

async function editSimple(resource, id = 0) {
  const listResource = { products: 'products', clients: 'clients', suppliers: 'suppliers', expenses: 'expenses' }[resource];
  const rows = await loadList(listResource, '');
  const item = rows.find((row) => Number(row.id) === Number(id)) || {};
  const definitions = {
    products: [['name', 'Nom du produit', 'text', true], ['barcode', 'Code-barres / SKU', 'text'], ['category', 'Catégorie', 'text'], ['buying_price', 'Coût d’achat', 'number'], ['selling_price', 'Prix de vente', 'number'], ['stock', 'Stock disponible', 'number'], ['min_stock', 'Seuil d’alerte', 'number']],
    clients: [['name', 'Nom du client', 'text', true], ['phone', 'Téléphone', 'tel'], ['email', 'E-mail', 'email'], ['address', 'Adresse', 'text'], ['notes', 'Notes', 'textarea']],
    suppliers: [['name', 'Nom du fournisseur', 'text', true], ['phone', 'Téléphone', 'tel'], ['email', 'E-mail', 'email'], ['address', 'Adresse', 'text'], ['notes', 'Notes', 'textarea']],
    expenses: [['category', 'Catégorie', 'text', true], ['description', 'Description', 'text'], ['amount', 'Montant', 'number', true], ['date', 'Date', 'date', true]]
  };
  const fields = definitions[resource];
  const markup = fields.map(([name, label, type, required]) => field(name, label, item[name] ?? (name === 'date' ? dateToday() : name === 'stock' ? 0 : name === 'min_stock' ? 5 : ''), type, { required, min: ['amount', 'stock', 'min_stock', 'buying_price', 'selling_price'].includes(name) ? 0 : undefined, step: ['buying_price', 'selling_price', 'amount'].includes(name) ? '0.01' : type === 'number' ? '1' : undefined })).join('');
  const title = `${id ? 'Modifier' : 'Nouveau'} ${resource === 'products' ? 'produit' : resource === 'clients' ? 'client' : resource === 'suppliers' ? 'fournisseur' : 'dépense'}`;
  openModal(title, markup, 'Enregistrer', async (value) => {
    if (resource === 'products') ['buying_price', 'selling_price', 'stock', 'min_stock'].forEach((key) => { value[key] = Number(value[key] || 0); });
    if (resource === 'expenses') value.amount = Number(value.amount || 0);
    if (id) value.id = Number(id);
    await invoke('save', { resource, value });
    toast('Enregistré');
  });
}

async function openPurchaseModal() {
  const [suppliers, products] = await Promise.all([loadList('suppliers', ''), loadList('products', '')]);
  let lines = [];
  const body = `<div class="field full"><label>Fournisseur *</label><select name="supplier_id" required>${suppliers.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div><div class="field full"><label>Articles achetés</label><div id="purchase-lines"></div><button type="button" class="button secondary small" data-action="add-purchase-line">＋ Ajouter un article</button><div id="purchase-total" class="purchase-total">Total : 0 ${esc(state.config.shop_currency || 'XAF')}</div></div><div class="field"><label>Acompte versé</label><input name="initial_paid" type="number" min="0" value="0"></div><div class="field"><label>Mode de paiement</label><select name="method"><option value="cash">Espèces</option><option value="mobile_money">Mobile Money</option></select></div><div class="field"><label><input name="update_cost" type="checkbox" value="1"> Mettre à jour le coût d’achat</label></div><div class="field"><label>Note</label><input name="notes" type="text"></div>`;
  const updateLines = () => {
    const container = $('#purchase-lines');
    container.innerHTML = lines.map((line, index) => `<div class="purchase-line"><div class="field"><label>Produit</label><select data-product-line="${index}">${products.map((p) => `<option value="${p.id}" ${Number(line.product_id) === p.id ? 'selected' : ''}>${esc(p.name)} · stock ${p.stock}</option>`).join('')}</select></div><div class="field"><label>Qté</label><input data-qty-line="${index}" type="number" min="1" value="${line.quantity}"></div><div class="field"><label>Coût unitaire</label><input data-cost-line="${index}" type="number" min="0" value="${line.unit_price}"></div><button type="button" class="icon-button" data-action="remove-purchase-line" data-index="${index}">×</button></div>`).join('');
    const total = lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unit_price), 0);
    $('#purchase-total').textContent = `Total : ${currency(total)}`;
  };
  openModal('Enregistrer un achat', body, 'Enregistrer l’achat', async (form) => {
    const normalized = lines.map((line) => ({ ...line, quantity: Number(line.quantity), unit_price: Number(line.unit_price) }));
    if (!normalized.length) throw new Error('Ajoutez au moins un article');
    await invoke('purchase:create', { supplier_id: Number(form.supplier_id), items: normalized, initial_paid: Number(form.initial_paid), method: form.method, notes: form.notes, update_cost: form.update_cost === '1' });
    toast('Achat enregistré, stock mis à jour');
  }, 'Entrée en stock et dette fournisseur');
  if (products.length) lines.push({ product_id: products[0].id, quantity: 1, unit_price: products[0].buying_price });
  updateLines();
  $('#modal-content').onchange = (event) => {
    const { productLine, qtyLine, costLine } = event.target.dataset;
    const index = Number(productLine ?? qtyLine ?? costLine);
    if (Number.isNaN(index) || !lines[index]) return;
    if (productLine !== undefined) {
      const selected = products.find((p) => p.id === Number(event.target.value));
      lines[index].product_id = selected.id;
      lines[index].unit_price = selected.buying_price;
    }
    if (qtyLine !== undefined) lines[index].quantity = Math.max(1, Number(event.target.value));
    if (costLine !== undefined) lines[index].unit_price = Math.max(0, Number(event.target.value));
    updateLines();
  };
  $('#modal-content').onclick = (event) => {
    const button = event.target.closest('[data-action]');
    if (button?.dataset.action === 'add-purchase-line') { if (products.length) lines.push({ product_id: products[0].id, quantity: 1, unit_price: products[0].buying_price }); updateLines(); }
    if (button?.dataset.action === 'remove-purchase-line') { lines.splice(Number(button.dataset.index), 1); updateLines(); }
  };
}

async function openDocumentModal() {
  const [clients, products] = await Promise.all([loadList('clients', ''), loadList('products', '')]);
  let lines = [];
  const body = `<div class="field"><label>Type de document</label><select name="doc_type"><option value="quote">Devis</option><option value="proforma">Facture proforma</option></select></div><div class="field"><label>Client</label><select name="client_id"><option value="0">Client Passager</option>${clients.filter((c) => c.id).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div><div class="field full"><label>Articles</label><div id="document-lines"></div><button type="button" class="button secondary small" data-action="add-document-line">＋ Ajouter un article</button><div id="document-total" class="purchase-total">Total : 0</div></div><div class="field"><label>Validité (jours)</label><input type="number" name="valid_days" value="30" min="1"></div>`;
  const updateLines = () => {
    $('#document-lines').innerHTML = lines.map((line, index) => `<div class="purchase-line"><div class="field"><label>Produit</label><select data-doc-product="${index}">${products.map((p) => `<option value="${p.id}" ${p.id === Number(line.product_id) ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div><div class="field"><label>Qté</label><input data-doc-qty="${index}" type="number" min="1" value="${line.quantity}"></div><div class="field"><label>Prix unité</label><input data-doc-price="${index}" type="number" min="0" value="${line.unit_price}"></div><button type="button" class="icon-button" data-action="remove-document-line" data-index="${index}">×</button></div>`).join('');
    const total = lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unit_price), 0);
    $('#document-total').textContent = `Total HT : ${currency(total)}`;
  };
  openModal('Créer un document', body, 'Créer', async (form) => {
    if (!lines.length) throw new Error('Ajoutez au moins un article');
    await invoke('document:create', { ...form, client_id: Number(form.client_id), valid_days: Number(form.valid_days), items: lines.map((line) => ({ ...line, quantity: Number(line.quantity), unit_price: Number(line.unit_price) })) });
    toast('Document enregistré');
  }, 'Le document ne modifie pas le stock.');
  if (products.length) lines.push({ product_id: products[0].id, quantity: 1, unit_price: products[0].selling_price });
  updateLines();
  $('#modal-content').onchange = (event) => {
    const i = Number(event.target.dataset.docProduct ?? event.target.dataset.docQty ?? event.target.dataset.docPrice);
    if (Number.isNaN(i) || !lines[i]) return;
    if (event.target.dataset.docProduct !== undefined) lines[i] = { ...lines[i], product_id: Number(event.target.value), unit_price: products.find((p) => p.id === Number(event.target.value)).selling_price };
    if (event.target.dataset.docQty !== undefined) lines[i].quantity = Math.max(1, Number(event.target.value));
    if (event.target.dataset.docPrice !== undefined) lines[i].unit_price = Math.max(0, Number(event.target.value));
    updateLines();
  };
  $('#modal-content').onclick = (event) => {
    const button = event.target.closest('[data-action]');
    if (button?.dataset.action === 'add-document-line') { if (products.length) lines.push({ product_id: products[0].id, quantity: 1, unit_price: products[0].selling_price }); updateLines(); }
    if (button?.dataset.action === 'remove-document-line') { lines.splice(Number(button.dataset.index), 1); updateLines(); }
  };
}

async function createInventoryModal() {
  const products = await loadList('products', '');
  const body = `<div class="field full"><label>Comptage des stocks</label>${products.map((p) => `<div class="purchase-line"><div class="field"><label>${esc(p.name)} · théorique ${p.stock}</label><input type="hidden" name="product-${p.id}" value="${p.id}"></div><div class="field"><label>Compté</label><input name="count-${p.id}" type="number" min="0" value="${p.stock}"></div><span class="muted">CMP ${currency(p.buying_price)}</span></div>`).join('')}</div><div class="field"><label>Date inventaire</label><input type="date" name="date" value="${dateToday()}"></div><div class="field"><label>Note</label><input type="text" name="note"></div>`;
  openModal('Nouvel inventaire', body, 'Valider les quantités', async (form) => {
    const items = products.map((p) => ({ product_id: p.id, counted: Number(form[`count-${p.id}`]) }));
    await invoke('inventory:create', { date: form.date, note: form.note, items });
    toast('Inventaire enregistré et stock ajusté');
  });
}

async function showDetail(resource, id) {
  const result = await invoke('detail', { resource, id });
  if (resource === 'sales') {
    const sale = result.sale;
    const rows = result.items.map((item) => `<tr><td>${esc(item.product_name || 'Article archivé')}</td><td>${item.quantity}</td><td>${currency(item.unit_price)}</td><td>${currency(item.total_price)}</td></tr>`);
    openModal(`Facture ${sale.invoice_number}`, `<div class="field full"><span>${esc(sale.client_name)} · ${dateLabel(sale.created_at)}</span></div><div class="field full">${table(['Article', 'Qté', 'Prix unitaire', 'Total'], rows)}</div><div class="field full detail-total">Total TTC : ${currency(sale.total_amount)}</div>`, 'Exporter PDF', async () => exportSale(sale, result.items));
  } else if (resource === 'debts') {
    const debt = result.debt;
    const paymentRows = result.payments.map((row) => `<tr><td>${dateLabel(row.created_at)}</td><td>${esc(paymentLabel(row.method))}</td><td>${esc(row.note || '—')}</td><td class="amount">${currency(row.amount)}</td></tr>`);
    openModal(`Dette · ${debt.client_name}`, `<div class="field full"><span>Montant initial ${currency(debt.amount)} · payé ${currency(debt.paid_amount)} · restant ${currency(debt.amount - debt.paid_amount)}</span></div><div class="field full">${table(['Date', 'Mode', 'Note', 'Montant'], paymentRows, 'Aucun paiement enregistré.')}</div>`, 'Fermer');
  } else if (resource === 'purchases') {
    const purchase = result.purchase;
    const lineRows = result.items.map((item) => `<tr><td>${esc(item.product_name)}</td><td>${item.quantity}</td><td>${currency(item.unit_cost)}</td><td>${currency(item.total_cost)}</td></tr>`);
    const payments = result.payments.map((p) => `<tr><td>${dateLabel(p.created_at)}</td><td>${esc(paymentLabel(p.method))}</td><td>${esc(p.note || '—')}</td><td>${currency(p.amount)}</td></tr>`);
    openModal(`Achat ${purchase.reference}`, `<div class="field full">Fournisseur : ${esc(purchase.supplier_name)} · total ${currency(purchase.total_amount)} · reste ${currency(purchase.total_amount - purchase.paid_amount)}</div><div class="field full">${table(['Article', 'Qté', 'Coût unité', 'Total'], lineRows)}</div><div class="field full">${table(['Date règlement', 'Mode', 'Note', 'Montant'], payments, 'Aucun paiement enregistré.')}</div>`, 'Fermer');
  } else if (resource === 'documents') {
    const doc = result.document;
    const items = result.items.map((item) => `<tr><td>${esc(item.product_name)}</td><td>${item.quantity}</td><td>${currency(item.unit_price)}</td><td>${currency(item.total_price)}</td></tr>`);
    openModal(`${doc.doc_type === 'proforma' ? 'Proforma' : 'Devis'} ${doc.number}`, `<div class="field full">Client : ${esc(doc.client_name)} · valable jusqu’au ${dateLabel(doc.valid_until)}</div><div class="field full">${table(['Article', 'Qté', 'Prix', 'Total'], items)}</div><div class="field full detail-total">Total : ${currency(doc.total_amount)}</div>`, 'Exporter PDF', async () => exportDocument(doc, result.items));
  } else if (resource === 'inventories') {
    const inventory = result.inventory;
    const items = result.items.map((item) => `<tr><td>${esc(item.product_name)}</td><td>${item.theoretical}</td><td>${item.counted}</td><td>${item.counted - item.theoretical}</td><td>${currency(Math.abs(item.counted - item.theoretical) * item.cmp)}</td></tr>`);
    openModal(`Inventaire ${inventory.reference}`, `<div class="field full">${dateLabel(inventory.inv_date)} · ${esc(inventory.note || '')}</div><div class="field full">${table(['Produit', 'Théorique', 'Compté', 'Écart', 'Valeur écart'], items)}</div>`, 'Exporter PDF', async () => exportTablePdf(inventory.reference, ['Produit', 'Théorique', 'Compté', 'Écart', 'Valeur'], result.items.map((item) => [item.product_name, item.theoretical, item.counted, item.counted - item.theoretical, currency(Math.abs(item.counted - item.theoretical) * item.cmp)])));
  }
}

async function exportPdf(data) {
  const identity = [state.config.shop_name || 'Ma Boutique', state.config.shop_activity, state.config.shop_address, state.config.shop_phone, state.config.shop_tax_id].filter(Boolean).join(' · ');
  const result = await invoke('pdf:export', { shop: identity, ...data });
  if (!result.canceled) toast(`PDF exporté : ${result.path}`);
}
async function exportTablePdf(title, headers, rows, total = '') {
  return exportPdf({ title, filename: title, subtitle: dateToday(), headers, rows, total });
}
async function exportSale(sale, items) {
  return exportTablePdf(`Facture ${sale.invoice_number}`, ['Article', 'Quantité', 'Prix unitaire', 'Total'], items.map((item) => [item.product_name || 'Article', item.quantity, currency(item.unit_price), currency(item.total_price)]), `Client : ${sale.client_name} · HT : ${currency(sale.subtotal)} · TVA : ${currency(sale.tax_amount)} · TTC : ${currency(sale.total_amount)} · ${amountInWords(sale.total_amount)} · ${state.config.invoice_footer || ''}`);
}
async function exportDocument(doc, items) {
  return exportTablePdf(`${doc.doc_type === 'proforma' ? 'Proforma' : 'Devis'} ${doc.number}`, ['Article', 'Quantité', 'Prix unitaire', 'Total'], items.map((item) => [item.product_name, item.quantity, currency(item.unit_price), currency(item.total_price)]), `Client : ${doc.client_name} · Valable jusqu’au ${dateLabel(doc.valid_until)} · Total : ${currency(doc.total_amount)} · ${amountInWords(doc.total_amount)}`);
}

async function payDebt(id) {
  const detail = await invoke('detail', { resource: 'debts', id });
  const debt = detail.debt;
  const remaining = debt.amount - debt.paid_amount;
  openModal(`Encaisser · ${debt.client_name}`, `${field('amount', 'Montant reçu', remaining, 'number', { required: true, min: 1 })}${field('method', 'Mode de paiement', 'cash', 'select', { choices: [['cash', 'Espèces'], ['mobile_money', 'Mobile Money']] })}${field('note', 'Note', '', 'text')}`, 'Enregistrer le paiement', async (form) => {
    await invoke('debt:pay', { id, amount: Number(form.amount), method: form.method, note: form.note });
    toast('Paiement enregistré');
  });
}
async function payPurchase(purchase) {
  const remaining = purchase.total_amount - purchase.paid_amount;
  openModal(`Règlement · ${purchase.supplier_name}`, `${field('amount', 'Montant versé', remaining, 'number', { required: true, min: 1 })}${field('method', 'Mode de paiement', 'cash', 'select', { choices: [['cash', 'Espèces'], ['mobile_money', 'Mobile Money']] })}${field('note', 'Note', '', 'text')}`, 'Enregistrer le règlement', async (form) => {
    await invoke('purchase:pay', { id: purchase.id, amount: Number(form.amount), method: form.method, note: form.note });
    toast('Règlement fournisseur enregistré');
  });
}

async function createEntry() {
  if (!state.accounts.length) state.accounts = await loadList('accounts', '');
  const choices = state.accounts.map((account) => [account.code, `${account.code} · ${account.label}`]);
  const body = `${field('entry_date', 'Date', dateToday(), 'date', { required: true })}${field('journal', 'Journal', 'OD', 'select', { choices: [['OD', 'Opérations diverses'], ['AC', 'Achats'], ['VT', 'Ventes'], ['CA', 'Caisse'], ['BQ', 'Banque']] })}${field('label', 'Libellé', '', 'text', { required: true })}${field('amount', 'Montant', '', 'number', { required: true, min: 1 })}${field('debit_account', 'Compte débité', choices[0]?.[0] || '', 'select', { choices })}${field('credit_account', 'Compte crédité', choices[1]?.[0] || choices[0]?.[0] || '', 'select', { choices })}`;
  openModal('Nouvelle écriture comptable', body, 'Enregistrer', async (form) => {
    form.amount = Number(form.amount);
    await invoke('save', { resource: 'manualEntry', value: form });
    toast('Écriture enregistrée');
  });
}

async function createAccount() {
  openModal('Ajouter un compte OHADA', `${field('code', 'Code du compte', '', 'text', { required: true })}${field('label', 'Intitulé', '', 'text', { required: true })}`, 'Ajouter', async (value) => {
    await invoke('save', { resource: 'account', value });
    toast('Compte ajouté au plan comptable');
  });
}

async function exportAccounting() {
  const entries = await invoke('accounting:entries', { from: state.reportFrom || `${dateToday().slice(0, 4)}-01-01`, to: state.reportTo || dateToday() });
  return exportTablePdf('Journal général SYSCOHADA', ['Date', 'Journal', 'Référence', 'Compte', 'Libellé', 'Analytique', 'Débit', 'Crédit'], entries.map((entry) => [dateLabel(entry.date), entry.journal, entry.reference, entry.account, entry.label, entry.analytic || '', currency(entry.debit), currency(entry.credit)]));
}

document.addEventListener('click', async (event) => {
  const pageButton = event.target.closest('[data-page]');
  if (pageButton) {
    event.preventDefault();
    state.page = pageButton.dataset.page;
    state.query = '';
    await render();
    return;
  }
  const actionButtonElement = event.target.closest('[data-action]');
  if (!actionButtonElement) return;
  const { action, id } = actionButtonElement.dataset;
  try {
    if (action === 'modal-close') $('#modal').close();
    else if (action === 'new-product') await editSimple('products');
    else if (action === 'new-client') await editSimple('clients');
    else if (action === 'new-supplier') await editSimple('suppliers');
    else if (action === 'new-expense') await editSimple('expenses');
    else if (action === 'edit-product') await editSimple('products', id);
    else if (action === 'edit-client') await editSimple('clients', id);
    else if (action === 'edit-supplier') await editSimple('suppliers', id);
    else if (action === 'edit-expense') await editSimple('expenses', id);
    else if (action === 'delete' || action === 'delete-client' || action === 'delete-supplier' || action === 'delete-expense' || action === 'sale-delete' || action === 'purchase-delete') {
      const resource = ({ delete: 'products', 'delete-client': 'clients', 'delete-supplier': 'suppliers', 'delete-expense': 'expenses', 'sale-delete': 'sales', 'purchase-delete': 'purchases' })[action];
      const accepted = await new Promise((resolve) => {
        openModal('Confirmer la suppression', `<div class="field full">Cette opération peut archiver les éléments déjà liés à un historique. Les ventes et achats supprimés corrigent les stocks.</div>`, 'Confirmer', async () => resolve(true));
        $('#modal').addEventListener('close', () => resolve(false), { once: true });
      });
      if (accepted) { await invoke('delete', { resource, id: Number(id) }); toast('Opération terminée'); await render(); }
    } else if (action === 'cart-add') {
      const product = (await loadList('products', '')).find((row) => row.id === Number(id));
      if (!product) throw new Error('Produit introuvable');
      const line = state.cart.find((item) => item.id === product.id);
      if (line) {
        if (line.quantity >= product.stock) throw new Error(`Stock disponible : ${product.stock}`);
        line.quantity += 1;
      } else state.cart.push({ id: product.id, name: product.name, price: Number(product.selling_price), quantity: 1, stock: product.stock });
      await renderPos();
    } else if (action === 'cart-plus' || action === 'cart-minus') {
      const line = state.cart.find((item) => item.id === Number(id));
      if (line) {
        if (action === 'cart-plus' && line.quantity >= line.stock) throw new Error(`Stock disponible : ${line.stock}`);
        line.quantity += action === 'cart-plus' ? 1 : -1;
        if (line.quantity <= 0) state.cart = state.cart.filter((item) => item !== line);
      }
      await renderPos();
    } else if (action === 'cart-clear') { state.cart = []; await renderPos(); }
    else if (action === 'checkout') {
      if (!state.cart.length) throw new Error('Le panier est vide');
      const result = await invoke('sale:create', { items: state.cart.map((line) => ({ product_id: line.id, quantity: line.quantity, unit_price: line.price })), client_id: Number($('#sale-client').value), payment_method: $('#sale-method').value, due_date: $('#sale-due').value });
      state.cart = [];
      toast(`Vente ${result.invoice_number} enregistrée · ${currency(result.total_amount)}`);
      await renderPos();
    } else if (action === 'sale-detail') await showDetail('sales', id);
    else if (action === 'sale-pdf') {
      const detail = await invoke('detail', { resource: 'sales', id: Number(id) });
      await exportSale(detail.sale, detail.items);
    } else if (action === 'debt-pay') await payDebt(Number(id));
    else if (action === 'debt-detail') await showDetail('debts', id);
    else if (action === 'toggle-debts') { state.allDebts = !state.allDebts; state.query = ''; await renderDebts(); }
    else if (action === 'supplier-tab') { state.supplierTab = actionButtonElement.dataset.value; state.query = ''; await renderSuppliers(); }
    else if (action === 'new-purchase') await openPurchaseModal();
    else if (action === 'purchase-detail') await showDetail('purchases', id);
    else if (action === 'purchase-pay') {
      const detail = await invoke('detail', { resource: 'purchases', id: Number(id) });
      await payPurchase(detail.purchase);
    }
    else if (action === 'document-detail') await showDetail('documents', id);
    else if (action === 'document-pdf') {
      const detail = await invoke('detail', { resource: 'documents', id: Number(id) });
      await exportDocument(detail.document, detail.items);
    } else if (action === 'document-convert') {
      const answer = await new Promise((resolve) => {
        openModal('Convertir en facture', `${field('payment_method', 'Mode de paiement', 'cash', 'select', { choices: [['cash', 'Espèces'], ['mobile_money', 'Mobile Money'], ['credit', 'Crédit client']] })}${field('due_date', 'Échéance', dateToday(), 'date')}`, 'Facturer', async (form) => resolve(form));
        $('#modal').addEventListener('close', () => resolve(null), { once: true });
      });
      if (answer) { const result = await invoke('document:convert', { id: Number(id), payment_method: answer.payment_method, due_date: answer.due_date }); toast(`Facture créée · ${result.invoice_number}`); await renderDocuments(); }
    } else if (action === 'new-document') await openDocumentModal();
    else if (action === 'report-apply') { state.reportFrom = $('#report-from').value; state.reportTo = $('#report-to').value; await renderReports(); }
    else if (action === 'report-period') { [state.reportFrom, state.reportTo] = periodBounds(actionButtonElement.dataset.value); await renderReports(); }
    else if (action === 'report-pdf') {
      const data = state.report;
      await exportTablePdf('Rapport financier', ['Indicateur', 'Valeur'], [['Chiffre d’affaires HT', currency(data.revenue)], ['Bénéfice brut', currency(data.gross)], ['Dépenses', currency(data.expenses)], ['Bénéfice net', currency(data.net)], ['Nombre de ventes', data.salesCount], ['Panier moyen', currency(data.avgBasket)]], `${dateLabel(data.from)} — ${dateLabel(data.to)}`);
    } else if (action === 'new-entry') await createEntry();
    else if (action === 'accounting-apply') { state.reportFrom = $('#accounting-from').value; state.reportTo = $('#accounting-to').value; await renderAccounting(); }
    else if (action === 'accounting-view') { state.accountingView = actionButtonElement.dataset.value; await renderAccounting(); }
    else if (action === 'accounting-pdf') await exportAccounting();
    else if (action === 'delete-manual') { await invoke('delete', { resource: 'manualEntry', id: Number(id) }); toast('Écriture supprimée'); await renderAccounting(); }
    else if (action === 'new-inventory') await createInventoryModal();
    else if (action === 'inventory-detail') await showDetail('inventories', id);
    else if (action === 'inventory-pdf') await showDetail('inventories', id);
    else if (action === 'backup-export') {
      const result = await invoke('backup:export');
      if (!result.canceled) toast(`Sauvegarde créée : ${result.path}`);
    } else if (action === 'backup-restore') {
      const result = await invoke('backup:restore');
      if (!result.canceled) { toast('Base importée'); await render(); }
    } else if (action === 'new-account') await createAccount();
    else if (action === 'logo-pick') {
      const selected = await invoke('logo:pick');
      if (!selected.canceled) {
        state.config = await invoke('config:save', { shop_logo_path: selected.path });
        await renderSettings();
        ensureLogoControls();
        toast('Logo boutique enregistré');
      }
    }
  } catch (error) { toast(error.message || 'Erreur', true); }
});

document.addEventListener('input', (event) => {
  if (!event.target.matches('[data-search]')) return;
  state.query = event.target.value;
  const selectionStart = event.target.selectionStart;
  clearTimeout(render.searchTimer);
  render.searchTimer = setTimeout(async () => {
    await render();
    const search = $('[data-search]');
    if (search) { search.focus(); search.setSelectionRange(selectionStart, selectionStart); }
  }, 170);
});

document.addEventListener('keydown', async (event) => {
  if (state.page !== 'pos' || !event.target.matches('[data-search]') || event.key !== 'Enter') return;
  event.preventDefault();
  const matches = await loadList('products', event.target.value.trim());
  if (matches.length === 1 && matches[0].stock > 0) {
    state.query = '';
    const product = matches[0];
    const line = state.cart.find((item) => item.id === product.id);
    if (line && line.quantity >= product.stock) return toast(`Stock disponible : ${product.stock}`, true);
    if (line) line.quantity += 1;
    else state.cart.push({ id: product.id, name: product.name, price: Number(product.selling_price), quantity: 1, stock: product.stock });
    await renderPos();
    $('[data-search]')?.focus();
  }
});

document.addEventListener('submit', async (event) => {
  if (event.target.id !== 'settings-form') return;
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.target).entries());
  if (Number(data.tva_rate) < 0 || Number(data.tva_rate) > 100) return toast('Le taux de TVA doit être entre 0 et 100.', true);
  try {
    state.config = await invoke('config:save', data);
    state.language = state.config.language || 'fr';
    toast('Paramètres enregistrés');
    await renderSettings();
    ensureLogoControls();
    translateStaticText();
  } catch (error) { toast(error.message || 'Erreur d’enregistrement', true); }
});

document.addEventListener('change', async (event) => {
  if (event.target.id === 'sale-method') $('#sale-due').disabled = event.target.value !== 'credit';
  if (event.target.id === 'ledger-account') { state.ledgerAccount = event.target.value; renderAccounting(); }
});

api.onDatabaseChanged(() => { state.cart = []; render(); });
(async () => {
  const initial = await invoke('bootstrap');
  state.config = initial.config;
  state.languageData = initial.languageData;
  state.language = initial.config.language || 'fr';
  $('#app-version').textContent = `v${initial.appVersion}`;
  await render();
})();