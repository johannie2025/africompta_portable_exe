const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const Database = require('better-sqlite3');

let windowRef;
let db;
const dataDirectory = () => process.env.PORTABLE_EXECUTABLE_DIR
  ? path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'AfriComptaPlus-data')
  : app.getPath('userData');
const dbPath = () => path.join(dataDirectory(), 'africompta.db');
const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const today = () => new Date().toISOString().slice(0, 10);
const money = (value) => Math.round(Number(value || 0));
const makeReference = (prefix) => `${prefix}-${new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

function initDatabase() {
  fs.mkdirSync(path.dirname(dbPath()), { recursive: true });
  db = new Database(dbPath());
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, barcode TEXT, buying_price REAL NOT NULL DEFAULT 0, selling_price REAL NOT NULL DEFAULT 0, stock INTEGER NOT NULL DEFAULT 0, min_stock INTEGER NOT NULL DEFAULT 5, category TEXT DEFAULT 'Général', archived INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS clients (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT 'Client Passager', phone TEXT, email TEXT, address TEXT, notes TEXT, created_at TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sales (id INTEGER PRIMARY KEY AUTOINCREMENT, invoice_number TEXT UNIQUE NOT NULL, client_id INTEGER DEFAULT 0, client_name TEXT DEFAULT 'Client Passager', client_phone TEXT DEFAULT '', total_amount REAL NOT NULL DEFAULT 0, subtotal REAL NOT NULL DEFAULT 0, tax_rate REAL NOT NULL DEFAULT 0, tax_amount REAL NOT NULL DEFAULT 0, payment_method TEXT NOT NULL DEFAULT 'cash', created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sale_items (id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id INTEGER NOT NULL, product_id INTEGER NOT NULL, quantity INTEGER NOT NULL DEFAULT 1, unit_price REAL NOT NULL, total_price REAL NOT NULL, unit_cost REAL NOT NULL DEFAULT 0, FOREIGN KEY(sale_id) REFERENCES sales(id) ON DELETE CASCADE, FOREIGN KEY(product_id) REFERENCES products(id));
    CREATE TABLE IF NOT EXISTS expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, description TEXT, amount REAL NOT NULL DEFAULT 0, date TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS debts (id INTEGER PRIMARY KEY AUTOINCREMENT, client_id INTEGER NOT NULL, sale_id INTEGER DEFAULT 0, amount REAL NOT NULL DEFAULT 0, paid_amount REAL NOT NULL DEFAULT 0, due_date TEXT, status TEXT NOT NULL DEFAULT 'open', notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, FOREIGN KEY(client_id) REFERENCES clients(id));
    CREATE TABLE IF NOT EXISTS debt_payments (id INTEGER PRIMARY KEY AUTOINCREMENT, debt_id INTEGER NOT NULL, amount REAL NOT NULL DEFAULT 0, method TEXT NOT NULL DEFAULT 'cash', note TEXT DEFAULT '', created_at TEXT NOT NULL, FOREIGN KEY(debt_id) REFERENCES debts(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS shop_config (cfg_key TEXT PRIMARY KEY, cfg_value TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS documents (id INTEGER PRIMARY KEY AUTOINCREMENT, doc_type TEXT NOT NULL DEFAULT 'quote', number TEXT UNIQUE NOT NULL, client_id INTEGER DEFAULT 0, client_name TEXT DEFAULT 'Client Passager', client_phone TEXT DEFAULT '', subtotal REAL NOT NULL DEFAULT 0, tax_rate REAL NOT NULL DEFAULT 0, tax_amount REAL NOT NULL DEFAULT 0, total_amount REAL NOT NULL DEFAULT 0, valid_until TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'open', converted_sale_id INTEGER DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS document_items (id INTEGER PRIMARY KEY AUTOINCREMENT, document_id INTEGER NOT NULL, product_id INTEGER NOT NULL, product_name TEXT NOT NULL, quantity INTEGER NOT NULL DEFAULT 1, unit_price REAL NOT NULL, total_price REAL NOT NULL, FOREIGN KEY(document_id) REFERENCES documents(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS acct_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, entry_date TEXT NOT NULL, journal TEXT NOT NULL DEFAULT 'OD', label TEXT NOT NULL, debit_account TEXT NOT NULL, credit_account TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS acct_accounts (code TEXT PRIMARY KEY, label TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS suppliers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT DEFAULT '', email TEXT DEFAULT '', address TEXT DEFAULT '', notes TEXT DEFAULT '', created_at TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS purchases (id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT UNIQUE NOT NULL, supplier_id INTEGER NOT NULL, supplier_name TEXT NOT NULL DEFAULT '', total_amount REAL NOT NULL DEFAULT 0, initial_paid REAL NOT NULL DEFAULT 0, paid_amount REAL NOT NULL DEFAULT 0, payment_method TEXT NOT NULL DEFAULT 'cash', notes TEXT DEFAULT '', created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS purchase_items (id INTEGER PRIMARY KEY AUTOINCREMENT, purchase_id INTEGER NOT NULL, product_id INTEGER NOT NULL, product_name TEXT NOT NULL, quantity INTEGER NOT NULL DEFAULT 1, unit_cost REAL NOT NULL DEFAULT 0, total_cost REAL NOT NULL DEFAULT 0, FOREIGN KEY(purchase_id) REFERENCES purchases(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS supplier_payments (id INTEGER PRIMARY KEY AUTOINCREMENT, purchase_id INTEGER NOT NULL, supplier_id INTEGER NOT NULL, amount REAL NOT NULL DEFAULT 0, method TEXT NOT NULL DEFAULT 'cash', note TEXT DEFAULT '', created_at TEXT NOT NULL, FOREIGN KEY(purchase_id) REFERENCES purchases(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS stock_moves (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, product_name TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, qty INTEGER NOT NULL, unit_cost REAL NOT NULL DEFAULT 0, move_date TEXT NOT NULL, reason TEXT DEFAULT '', note TEXT DEFAULT '');
    CREATE TABLE IF NOT EXISTS inventories (id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT UNIQUE NOT NULL, inv_date TEXT NOT NULL, note TEXT DEFAULT '', created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS inventory_items (id INTEGER PRIMARY KEY AUTOINCREMENT, inventory_id INTEGER NOT NULL, product_id INTEGER NOT NULL, product_name TEXT NOT NULL, theoretical INTEGER NOT NULL DEFAULT 0, counted INTEGER NOT NULL DEFAULT 0, cmp REAL NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sync_map (entity TEXT NOT NULL, local_id INTEGER NOT NULL, uid TEXT NOT NULL, hash TEXT NOT NULL DEFAULT '', stk INTEGER NOT NULL DEFAULT 0, base TEXT NOT NULL DEFAULT '', PRIMARY KEY(entity, local_id));
    CREATE INDEX IF NOT EXISTS idx_sync_uid ON sync_map(entity, uid);
    CREATE TABLE IF NOT EXISTS app_security (first_launch_date INTEGER NOT NULL DEFAULT 0, last_known_date INTEGER NOT NULL DEFAULT 0, is_activated INTEGER NOT NULL DEFAULT 0, license_key TEXT DEFAULT '');
  `);
  const columns = (table) => new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name));
  const ensureColumn = (table, name, definition) => {
    if (!columns(table).has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
  };
  for (const table of ['products', 'clients', 'suppliers']) ensureColumn(table, 'archived', 'INTEGER NOT NULL DEFAULT 0');
  for (const [name, definition] of Object.entries({
    category: "TEXT DEFAULT 'Général'", barcode: 'TEXT', buying_price: 'REAL NOT NULL DEFAULT 0', selling_price: 'REAL NOT NULL DEFAULT 0', stock: 'INTEGER NOT NULL DEFAULT 0', min_stock: 'INTEGER NOT NULL DEFAULT 5'
  })) ensureColumn('products', name, definition);
  for (const [name, definition] of Object.entries({ client_id: 'INTEGER DEFAULT 0', client_name: "TEXT DEFAULT 'Client Passager'", client_phone: "TEXT DEFAULT ''", subtotal: 'REAL NOT NULL DEFAULT 0', tax_rate: 'REAL NOT NULL DEFAULT 0', tax_amount: 'REAL NOT NULL DEFAULT 0' })) ensureColumn('sales', name, definition);
  for (const [name, definition] of Object.entries({ email: 'TEXT', address: 'TEXT', notes: 'TEXT', created_at: "TEXT NOT NULL DEFAULT ''" })) ensureColumn('clients', name, definition);
  for (const [name, definition] of Object.entries({ unit_cost: 'REAL NOT NULL DEFAULT 0' })) ensureColumn('sale_items', name, definition);
  if (!columns('sync_map').has('base')) ensureColumn('sync_map', 'base', "TEXT NOT NULL DEFAULT ''");
  for (const [name, definition] of Object.entries({ phone: "TEXT DEFAULT ''", email: "TEXT DEFAULT ''", address: "TEXT DEFAULT ''", notes: "TEXT DEFAULT ''", created_at: "TEXT NOT NULL DEFAULT ''" })) ensureColumn('suppliers', name, definition);
  db.exec('UPDATE sales SET subtotal=total_amount WHERE subtotal=0 AND tax_amount=0');
  const hasWalkIn = db.prepare('SELECT 1 FROM clients WHERE id=0').get();
  if (!hasWalkIn) {
    const clientColumns = columns('clients');
    if (clientColumns.has('created_at')) db.prepare("INSERT INTO clients(id,name,created_at) VALUES(0,'Client Passager',datetime('now'))").run();
  }
  const defaults = {
    shop_name: 'Ma Boutique', shop_phone: '', shop_address: '', shop_logo_path: '', shop_currency: 'XAF',
    invoice_footer: 'Merci pour votre achat !', cloud_backup_enabled: '0', cloud_backup_token: '',
    tva_enabled: '0', tva_rate: '18', acct_mode: 'off', shop_email: '', shop_tax_id: '', shop_activity: '', language: 'fr'
  };
  const setConfig = db.prepare('INSERT OR IGNORE INTO shop_config(cfg_key,cfg_value) VALUES(?,?)');
  for (const entry of Object.entries(defaults)) setConfig.run(...entry);
  db.prepare("INSERT OR IGNORE INTO clients(id,name,created_at) VALUES(0,'Client Passager',datetime('now'))").run();
  db.pragma('user_version = 10');
}

const ohada = require('./ohada-plan.json');

function config() {
  return Object.fromEntries(db.prepare('SELECT cfg_key,cfg_value FROM shop_config').all().map((row) => [row.cfg_key, row.cfg_value]));
}

function list(resource, query = '', from = '', to = '') {
  const like = `%${String(query).trim()}%`;
  const queries = {
    products: ['SELECT * FROM products WHERE archived=0 AND (name LIKE ? OR COALESCE(barcode,\'\') LIKE ?) ORDER BY name COLLATE NOCASE', [like, like]],
    clients: ['SELECT * FROM clients WHERE archived=0 AND (name LIKE ? OR COALESCE(phone,\'\') LIKE ?) ORDER BY name COLLATE NOCASE', [like, like]],
    suppliers: ["SELECT s.*, COALESCE(SUM(p.total_amount-p.paid_amount),0) due, COUNT(p.id) purchase_count FROM suppliers s LEFT JOIN purchases p ON p.supplier_id=s.id WHERE s.archived=0 AND (s.name LIKE ? OR COALESCE(s.phone,'') LIKE ?) GROUP BY s.id ORDER BY s.name COLLATE NOCASE", [like, like]],
    sales: ['SELECT * FROM sales WHERE invoice_number LIKE ? OR client_name LIKE ? OR client_phone LIKE ? ORDER BY created_at DESC LIMIT 500', [like, like, like]],
    expenses: ['SELECT * FROM expenses WHERE category LIKE ? OR description LIKE ? ORDER BY date DESC,id DESC', [like, like]],
    debts: ["SELECT d.*,c.name client_name,c.phone client_phone, s.invoice_number FROM debts d LEFT JOIN clients c ON c.id=d.client_id LEFT JOIN sales s ON s.id=d.sale_id WHERE d.status!='paid' AND (c.name LIKE ? OR COALESCE(d.notes,'') LIKE ?) ORDER BY d.created_at DESC", [like, like]],
    allDebts: ['SELECT d.*,c.name client_name,c.phone client_phone,s.invoice_number FROM debts d LEFT JOIN clients c ON c.id=d.client_id LEFT JOIN sales s ON s.id=d.sale_id ORDER BY d.created_at DESC', []],
    purchases: ['SELECT * FROM purchases WHERE reference LIKE ? OR supplier_name LIKE ? ORDER BY created_at DESC', [like, like]],
    documents: ['SELECT * FROM documents WHERE number LIKE ? OR client_name LIKE ? ORDER BY created_at DESC', [like, like]],
    inventories: ['SELECT * FROM inventories ORDER BY inv_date DESC,id DESC', []],
    accounts: ['SELECT code,label FROM acct_accounts ORDER BY code', []]
  };
  if (resource === 'accounts') {
    const accounts = new Map(Object.entries(ohada).map(([code, label]) => [code, { code, label }]));
    for (const account of db.prepare(queries.accounts[0]).all()) accounts.set(account.code, account);
    return [...accounts.values()].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }
  if (!queries[resource]) throw new Error('Données inconnues');
  let [sql, args] = queries[resource];
  if (from && ['sales', 'expenses', 'purchases', 'documents'].includes(resource)) {
    const column = resource === 'expenses' ? 'date' : 'created_at';
    sql = sql.replace(' ORDER BY', ` AND date(${column})>=date(?) ORDER BY`);
    args = [...args, from];
  }
  if (to && ['sales', 'expenses', 'purchases', 'documents'].includes(resource)) {
    const column = resource === 'expenses' ? 'date' : 'created_at';
    sql = sql.replace(' ORDER BY', ` AND date(${column})<=date(?) ORDER BY`);
    args = [...args, to];
  }
  return db.prepare(sql).all(...args);
}

function save(resource, data) {
  const mappings = {
    products: ['products', ['name', 'barcode', 'buying_price', 'selling_price', 'stock', 'min_stock', 'category']],
    clients: ['clients', ['name', 'phone', 'email', 'address', 'notes', 'created_at']],
    suppliers: ['suppliers', ['name', 'phone', 'email', 'address', 'notes', 'created_at']],
    expenses: ['expenses', ['category', 'description', 'amount', 'date']],
    manualEntry: ['acct_entries', ['entry_date', 'journal', 'label', 'debit_account', 'credit_account', 'amount', 'created_at']],
    account: ['acct_accounts', ['code', 'label']]
  };
  const mapping = mappings[resource];
  if (!mapping) throw new Error('Enregistrement inconnu');
  const [table, fields] = mapping;
  for (const field of fields) if (data[field] === undefined || data[field] === null) data[field] = '';
  if (resource === 'products' && (!String(data.name).trim() || Number(data.stock) < 0)) throw new Error('Nom obligatoire et stock positif requis');
  if (resource === 'products' && ['buying_price', 'selling_price', 'stock', 'min_stock'].some((key) => !Number.isFinite(Number(data[key])) || Number(data[key]) < 0)) throw new Error('Prix et quantités doivent être positifs');
  if (resource === 'expenses' && (!String(data.category).trim() || !Number.isFinite(Number(data.amount)) || Number(data.amount) <= 0)) throw new Error('Catégorie et montant positif requis');
  if (resource === 'manualEntry' && (!data.label || !data.debit_account || !data.credit_account || data.debit_account === data.credit_account || Number(data.amount) <= 0)) throw new Error('Écriture comptable invalide');
  if (resource === 'account' && (!data.code || !data.label)) throw new Error('Code et intitulé obligatoires');
  if (fields.includes('created_at') && !data.created_at) data.created_at = now();
  if ((resource === 'clients' || resource === 'suppliers') && !data.created_at) {
    data.created_at = data.id ? db.prepare(`SELECT created_at FROM ${table} WHERE id=?`).get(data.id)?.created_at || now() : now();
  }
  if (resource === 'manualEntry' && !data.created_at) data.created_at = now();
  if (resource === 'expenses' && !data.date) data.date = today();
  if (resource === 'manualEntry' && !data.entry_date) data.entry_date = today();
  const values = fields.map((field) => data[field]);
  if (data.id && resource !== 'account') {
    if (resource === 'products') {
      const old = db.prepare('SELECT stock,buying_price,name FROM products WHERE id=?').get(data.id);
      if (old && Number(data.stock) !== old.stock) {
        const difference = Number(data.stock) - old.stock;
        db.prepare('INSERT INTO stock_moves(product_id,product_name,kind,qty,unit_cost,move_date,reason) VALUES(?,?,?,?,?,?,?)')
          .run(data.id, data.name, difference > 0 ? 'in' : 'out', Math.abs(difference), calculateCmp({ id: Number(data.id), stock: old.stock, buying_price: old.buying_price }), today(), 'Correction de stock');
      }
    }
    db.prepare(`UPDATE ${table} SET ${fields.map((field) => `${field}=?`).join(',')} WHERE id=?`).run(...values, data.id);
    return data.id;
  }
  if (resource === 'account') {
    db.prepare('INSERT OR REPLACE INTO acct_accounts(code,label) VALUES(?,?)').run(data.code, data.label);
    return data.code;
  }
  const result = db.prepare(`INSERT INTO ${table}(${fields.join(',')}) VALUES(${fields.map(() => '?').join(',')})`).run(...values);
  if (resource === 'products' && Number(data.stock) > 0) {
    db.prepare('INSERT INTO stock_moves(product_id,product_name,kind,qty,unit_cost,move_date,reason) VALUES(?,?,?,?,?,?,?)')
      .run(result.lastInsertRowid, data.name, 'opening', Number(data.stock), Number(data.buying_price) || 0, today(), 'Stock initial');
  }
  return result.lastInsertRowid;
}

function detail(resource, id) {
  const handlers = {
    sales: () => ({ sale: db.prepare('SELECT * FROM sales WHERE id=?').get(id), items: db.prepare('SELECT i.*,p.name product_name FROM sale_items i LEFT JOIN products p ON p.id=i.product_id WHERE i.sale_id=?').all(id) }),
    debts: () => ({ debt: db.prepare('SELECT d.*,c.name client_name FROM debts d LEFT JOIN clients c ON c.id=d.client_id WHERE d.id=?').get(id), payments: db.prepare('SELECT * FROM debt_payments WHERE debt_id=? ORDER BY id DESC').all(id) }),
    purchases: () => ({ purchase: db.prepare('SELECT * FROM purchases WHERE id=?').get(id), items: db.prepare('SELECT * FROM purchase_items WHERE purchase_id=?').all(id), payments: db.prepare('SELECT * FROM supplier_payments WHERE purchase_id=? ORDER BY id DESC').all(id) }),
    documents: () => ({ document: db.prepare('SELECT * FROM documents WHERE id=?').get(id), items: db.prepare('SELECT * FROM document_items WHERE document_id=?').all(id) }),
    inventories: () => ({ inventory: db.prepare('SELECT * FROM inventories WHERE id=?').get(id), items: db.prepare('SELECT * FROM inventory_items WHERE inventory_id=?').all(id) })
  };
  if (!handlers[resource]) throw new Error('Détail indisponible');
  return handlers[resource]();
}

function deleteRecord(resource, id) {
  const transaction = db.transaction(() => {
    if (resource === 'products') {
      const used = db.prepare('SELECT 1 FROM sale_items WHERE product_id=? UNION SELECT 1 FROM purchase_items WHERE product_id=? UNION SELECT 1 FROM document_items WHERE product_id=? LIMIT 1').get(id, id, id);
      if (used) db.prepare('UPDATE products SET archived=1 WHERE id=?').run(id);
      else db.prepare('DELETE FROM products WHERE id=?').run(id);
    } else if (resource === 'clients') {
      const used = db.prepare('SELECT 1 FROM sales WHERE client_id=? UNION SELECT 1 FROM debts WHERE client_id=? UNION SELECT 1 FROM documents WHERE client_id=? LIMIT 1').get(id, id, id);
      db.prepare(used ? 'UPDATE clients SET archived=1 WHERE id=?' : 'DELETE FROM clients WHERE id=?').run(id);
    } else if (resource === 'suppliers') {
      const used = db.prepare('SELECT 1 FROM purchases WHERE supplier_id=? LIMIT 1').get(id);
      db.prepare(used ? 'UPDATE suppliers SET archived=1 WHERE id=?' : 'DELETE FROM suppliers WHERE id=?').run(id);
    } else if (resource === 'sales') {
      const items = db.prepare('SELECT product_id,quantity FROM sale_items WHERE sale_id=?').all(id);
      for (const item of items) db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(item.quantity, item.product_id);
      db.prepare('DELETE FROM debt_payments WHERE debt_id IN (SELECT id FROM debts WHERE sale_id=?)').run(id);
      db.prepare('DELETE FROM debts WHERE sale_id=?').run(id);
      db.prepare('DELETE FROM sale_items WHERE sale_id=?').run(id);
      db.prepare('DELETE FROM sales WHERE id=?').run(id);
    } else if (resource === 'purchases') {
      const items = db.prepare('SELECT product_id,quantity FROM purchase_items WHERE purchase_id=?').all(id);
      for (const item of items) db.prepare('UPDATE products SET stock=MAX(0,stock-?) WHERE id=?').run(item.quantity, item.product_id);
      db.prepare('DELETE FROM supplier_payments WHERE purchase_id=?').run(id);
      db.prepare('DELETE FROM purchase_items WHERE purchase_id=?').run(id);
      db.prepare('DELETE FROM purchases WHERE id=?').run(id);
    } else if (resource === 'documents') {
      db.prepare('DELETE FROM document_items WHERE document_id=?').run(id);
      db.prepare('DELETE FROM documents WHERE id=?').run(id);
    } else if (resource === 'expenses') db.prepare('DELETE FROM expenses WHERE id=?').run(id);
    else if (resource === 'manualEntry') db.prepare('DELETE FROM acct_entries WHERE id=?').run(id);
    else throw new Error('Suppression indisponible');
  });
  transaction();
}

function createSale(data) {
  if (!Array.isArray(data.items) || !data.items.length) throw new Error('Le panier est vide');
  if (data.payment_method === 'credit' && !(Number(data.client_id) > 0)) throw new Error('Un client enregistré est requis pour une vente à crédit');
  const cfg = config();
  const taxRate = cfg.tva_enabled === '1' ? Math.min(100, Math.max(0, Number(cfg.tva_rate) || 0)) : 0;
  const transaction = db.transaction(() => {
    let subtotal = 0;
    const items = data.items.map((item) => {
      const product = db.prepare('SELECT * FROM products WHERE id=? AND archived=0').get(item.product_id);
      const quantity = Math.floor(Number(item.quantity));
      if (!product || !Number.isFinite(quantity) || quantity < 1) throw new Error('Produit ou quantité invalide');
      if (product.stock < quantity) throw new Error(`Stock insuffisant : ${product.name} (${product.stock})`);
      const unitPrice = Number(item.unit_price ?? product.selling_price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error(`Prix invalide : ${product.name}`);
      const totalPrice = unitPrice * quantity;
      subtotal += totalPrice;
      return { product, quantity, unitPrice, totalPrice, unitCost: calculateCmp(product) };
    });
    const tax = money(subtotal * taxRate / 100);
    const created = now();
    const invoice = makeReference('INV');
    const client = db.prepare('SELECT name,phone FROM clients WHERE id=?').get(Number(data.client_id) || 0) || { name: data.client_name || 'Client Passager', phone: '' };
    const result = db.prepare('INSERT INTO sales(invoice_number,client_id,client_name,client_phone,total_amount,subtotal,tax_rate,tax_amount,payment_method,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(invoice, Number(data.client_id) || 0, client.name, client.phone || '', subtotal + tax, subtotal, taxRate, tax, data.payment_method || 'cash', created);
    for (const item of items) {
      db.prepare('INSERT INTO sale_items(sale_id,product_id,quantity,unit_price,total_price,unit_cost) VALUES(?,?,?,?,?,?)')
        .run(result.lastInsertRowid, item.product.id, item.quantity, item.unitPrice, item.totalPrice, item.unitCost);
      db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(item.quantity, item.product.id);
    }
    if (data.payment_method === 'credit') {
      db.prepare("INSERT INTO debts(client_id,sale_id,amount,paid_amount,due_date,status,notes,created_at,updated_at) VALUES(?,?,?,0,?,'open',?,?,?)")
        .run(Number(data.client_id), result.lastInsertRowid, subtotal + tax, data.due_date || '', `Vente ${invoice}`, created, created);
    }
    return { id: Number(result.lastInsertRowid), invoice_number: invoice, total_amount: subtotal + tax, client_name: client.name };
  });
  return transaction();
}

function calculateCmp(product) {
  const events = [];
  for (const row of db.prepare('SELECT pi.quantity,pi.unit_cost,p.created_at FROM purchase_items pi JOIN purchases p ON p.id=pi.purchase_id WHERE pi.product_id=?').all(product.id)) {
    events.push({ date: row.created_at || '', type: 0, quantity: row.quantity, cost: row.unit_cost, priority: 1 });
  }
  for (const row of db.prepare('SELECT si.quantity,s.created_at FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE si.product_id=?').all(product.id)) {
    events.push({ date: row.created_at || '', type: 1, quantity: row.quantity, cost: 0, priority: 3 });
  }
  for (const row of db.prepare('SELECT kind,qty,unit_cost,move_date FROM stock_moves WHERE product_id=?').all(product.id)) {
    events.push({ date: row.move_date || '', type: row.kind === 'out' ? 1 : 0, quantity: row.qty, cost: row.unit_cost, priority: row.kind === 'opening' ? 0 : row.kind === 'out' ? 3 : 1 });
  }
  for (const row of db.prepare('SELECT i.counted-i.theoretical difference,v.created_at FROM inventory_items i JOIN inventories v ON v.id=i.inventory_id WHERE i.product_id=? AND i.counted<>i.theoretical').all(product.id)) {
    events.push({ date: row.created_at || '', type: row.difference > 0 ? 2 : 1, quantity: Math.abs(row.difference), cost: 0, priority: row.difference > 0 ? 2 : 3 });
  }
  events.sort((left, right) => left.date.localeCompare(right.date) || left.priority - right.priority);
  const net = events.reduce((sum, item) => sum + (item.type === 1 ? -item.quantity : item.quantity), 0);
  const firstOpening = events.find((item) => item.type === 0);
  let stock = Math.max(0, Number(product.stock) - net);
  let cost = firstOpening ? Number(firstOpening.cost) : Number(product.buying_price);
  for (const item of events) {
    if (item.type === 0) {
      const newStock = stock + item.quantity;
      cost = newStock > 0 ? (stock * cost + item.quantity * Number(item.cost)) / newStock : Number(item.cost);
      stock = newStock;
    } else if (item.type === 2) stock += item.quantity;
    else stock = Math.max(0, stock - item.quantity);
  }
  return Math.round(cost * 10000) / 10000;
}

function recordPayment(data, supplier = false) {
  const transaction = db.transaction(() => {
    const requestedAmount = Number(data.amount);
    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) throw new Error('Montant de règlement invalide');
    if (supplier) {
      const purchase = db.prepare('SELECT * FROM purchases WHERE id=?').get(data.id);
      if (!purchase) throw new Error('Achat introuvable');
      const amount = Math.min(requestedAmount, purchase.total_amount - purchase.paid_amount);
      if (amount <= 0) throw new Error('Montant de règlement invalide');
      db.prepare('INSERT INTO supplier_payments(purchase_id,supplier_id,amount,method,note,created_at) VALUES(?,?,?,?,?,?)').run(purchase.id, purchase.supplier_id, amount, data.method || 'cash', data.note || '', now());
      db.prepare('UPDATE purchases SET paid_amount=paid_amount+? WHERE id=?').run(amount, purchase.id);
      return amount;
    }
    const debt = db.prepare('SELECT * FROM debts WHERE id=?').get(data.id);
    if (!debt) throw new Error('Dette introuvable');
    const amount = Math.min(requestedAmount, debt.amount - debt.paid_amount);
    if (amount <= 0) throw new Error('Montant de règlement invalide');
    const created = now();
    db.prepare('INSERT INTO debt_payments(debt_id,amount,method,note,created_at) VALUES(?,?,?,?,?)').run(debt.id, amount, data.method || 'cash', data.note || '', created);
    const paid = debt.paid_amount + amount;
    db.prepare('UPDATE debts SET paid_amount=?,status=?,updated_at=? WHERE id=?').run(paid, paid >= debt.amount ? 'paid' : 'partial', created, debt.id);
    return amount;
  });
  return transaction();
}

function createPurchase(data) {
  if (!Array.isArray(data.items) || !data.items.length || !Number(data.supplier_id)) throw new Error('Fournisseur et articles requis');
  const transaction = db.transaction(() => {
    const supplier = db.prepare('SELECT * FROM suppliers WHERE id=?').get(data.supplier_id);
    if (!supplier) throw new Error('Fournisseur introuvable');
    let total = 0;
    const lines = data.items.map((line) => {
      const product = db.prepare('SELECT * FROM products WHERE id=?').get(line.product_id);
      const quantity = Math.floor(Number(line.quantity));
      const unitCost = Number(line.unit_price);
      if (!product || quantity < 1 || !Number.isFinite(quantity) || !Number.isFinite(unitCost) || unitCost < 0) throw new Error('Ligne d’achat invalide');
      total += quantity * unitCost;
      return { product, quantity, unitCost };
    });
    const paid = Math.min(total, Math.max(0, Number(data.initial_paid) || 0));
    const created = now();
    const reference = makeReference('ACH');
    const result = db.prepare('INSERT INTO purchases(reference,supplier_id,supplier_name,total_amount,initial_paid,paid_amount,payment_method,notes,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(reference, supplier.id, supplier.name, total, paid, paid, data.method || 'cash', data.notes || '', created);
    for (const line of lines) {
      db.prepare('INSERT INTO purchase_items(purchase_id,product_id,product_name,quantity,unit_cost,total_cost) VALUES(?,?,?,?,?,?)').run(result.lastInsertRowid, line.product.id, line.product.name, line.quantity, line.unitCost, line.quantity * line.unitCost);
      db.prepare('UPDATE products SET stock=stock+?,buying_price=CASE WHEN ?=1 THEN ? ELSE buying_price END WHERE id=?').run(line.quantity, data.update_cost ? 1 : 0, line.unitCost, line.product.id);
    }
    return { id: Number(result.lastInsertRowid), reference, total_amount: total };
  });
  return transaction();
}

function createDocument(data) {
  if (!Array.isArray(data.items) || !data.items.length) throw new Error('Ajoutez au moins un article');
  const transaction = db.transaction(() => {
    const cfg = config();
    const rate = cfg.tva_enabled === '1' ? Math.min(100, Math.max(0, Number(cfg.tva_rate) || 0)) : 0;
    const subtotal = data.items.reduce((sum, item) => {
      const quantity = Number(item.quantity);
      const price = Number(item.unit_price);
      if (!Number.isFinite(quantity) || quantity < 1 || !Number.isFinite(price) || price < 0) throw new Error('Ligne de document invalide');
      return sum + quantity * price;
    }, 0);
    const tax = money(subtotal * rate / 100);
    const created = now();
    const prefix = data.doc_type === 'proforma' ? 'PRO' : 'DEV';
    const reference = makeReference(prefix);
    const valid = new Date(Date.now() + (Number(data.valid_days) || 30) * 86400000).toISOString().slice(0, 10);
    const client = db.prepare('SELECT name,phone FROM clients WHERE id=?').get(Number(data.client_id) || 0) || { name: 'Client Passager', phone: '' };
    const result = db.prepare('INSERT INTO documents(doc_type,number,client_id,client_name,client_phone,subtotal,tax_rate,tax_amount,total_amount,valid_until,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(data.doc_type === 'proforma' ? 'proforma' : 'quote', reference, Number(data.client_id) || 0, client.name, client.phone || '', subtotal, rate, tax, subtotal + tax, valid, 'open', created);
    for (const item of data.items) {
      const product = db.prepare('SELECT name FROM products WHERE id=?').get(item.product_id);
      if (!product) throw new Error('Un des produits n’existe plus');
      db.prepare('INSERT INTO document_items(document_id,product_id,product_name,quantity,unit_price,total_price) VALUES(?,?,?,?,?,?)').run(result.lastInsertRowid, item.product_id, product.name, item.quantity, item.unit_price, item.quantity * item.unit_price);
    }
    return { id: Number(result.lastInsertRowid), number: reference, total_amount: subtotal + tax };
  });
  return transaction();
}

function convertDocument(data) {
  const document = db.prepare('SELECT * FROM documents WHERE id=?').get(data.id);
  if (!document || document.status !== 'open') throw new Error('Document introuvable ou déjà converti');
  const items = db.prepare('SELECT product_id,quantity,unit_price FROM document_items WHERE document_id=?').all(document.id);
  const result = createSale({ items, client_id: document.client_id, payment_method: data.payment_method, due_date: data.due_date });
  db.prepare("UPDATE documents SET status='converted',converted_sale_id=? WHERE id=?").run(result.id, document.id);
  return result;
}

function createInventory(data) {
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) throw new Error('Aucun comptage à enregistrer');
  const transaction = db.transaction(() => {
    const created = now();
    const reference = `INVST-${new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14)}`;
    const inventory = db.prepare('INSERT INTO inventories(reference,inv_date,note,created_at) VALUES(?,?,?,?)').run(reference, data.date || today(), data.note || '', created);
    for (const row of items) {
      const product = db.prepare('SELECT * FROM products WHERE id=? AND archived=0').get(row.product_id);
      if (!product) continue;
      const counted = Math.max(0, Math.floor(Number(row.counted)));
      if (!Number.isFinite(counted)) throw new Error(`Comptage invalide : ${product.name}`);
      db.prepare('INSERT INTO inventory_items(inventory_id,product_id,product_name,theoretical,counted,cmp) VALUES(?,?,?,?,?,?)').run(inventory.lastInsertRowid, product.id, product.name, product.stock, counted, calculateCmp(product));
      if (counted !== product.stock) {
        db.prepare('UPDATE products SET stock=? WHERE id=?').run(counted, product.id);
      }
    }
    return Number(inventory.lastInsertRowid);
  });
  return transaction();
}

function report(data = {}) {
  const from = data.from || today().slice(0, 8) + '01';
  const to = data.to || today();
  const params = [from, to];
  const scalar = (sql) => Number(db.prepare(sql).get(...params).value || 0);
  const revenue = scalar("SELECT COALESCE(SUM(total_amount-COALESCE(tax_amount,0)),0) value FROM sales WHERE date(created_at) BETWEEN date(?) AND date(?)");
  const gross = scalar('SELECT COALESCE(SUM((si.unit_price-p.buying_price)*si.quantity),0) value FROM sale_items si JOIN sales s ON s.id=si.sale_id JOIN products p ON p.id=si.product_id WHERE date(s.created_at) BETWEEN date(?) AND date(?)');
  const expenses = scalar('SELECT COALESCE(SUM(amount),0) value FROM expenses WHERE date(date) BETWEEN date(?) AND date(?)');
  const salesCount = scalar('SELECT COUNT(*) value FROM sales WHERE date(created_at) BETWEEN date(?) AND date(?)');
  const debt = Number(db.prepare("SELECT COALESCE(SUM(amount-paid_amount),0) value FROM debts WHERE status!='paid'").get().value || 0);
  const topProducts = db.prepare('SELECT p.name,SUM(si.quantity) quantity,SUM(si.total_price) revenue FROM sale_items si JOIN sales s ON s.id=si.sale_id JOIN products p ON p.id=si.product_id WHERE date(s.created_at) BETWEEN date(?) AND date(?) GROUP BY p.id ORDER BY quantity DESC LIMIT 6').all(...params);
  const topCategories = db.prepare("SELECT COALESCE(p.category,'Général') category,SUM(si.total_price) revenue FROM sale_items si JOIN sales s ON s.id=si.sale_id JOIN products p ON p.id=si.product_id WHERE date(s.created_at) BETWEEN date(?) AND date(?) GROUP BY p.category ORDER BY revenue DESC LIMIT 6").all(...params);
  const days = db.prepare('SELECT date(created_at) day,SUM(total_amount-COALESCE(tax_amount,0)) revenue FROM sales WHERE date(created_at) BETWEEN date(?) AND date(?) GROUP BY date(created_at) ORDER BY day').all(...params);
  return { from, to, revenue, gross, expenses, net: gross - expenses, salesCount, avgBasket: salesCount ? revenue / salesCount : 0, debt, topProducts, topCategories, days };
}

function dashboard() {
  const date = today();
  const dayRevenue = Number(db.prepare("SELECT COALESCE(SUM(total_amount-COALESCE(tax_amount,0)),0) n FROM sales WHERE date(created_at)=date(?)").get(date).n);
  const monthRevenue = Number(db.prepare("SELECT COALESCE(SUM(total_amount-COALESCE(tax_amount,0)),0) n FROM sales WHERE strftime('%Y-%m',created_at)=strftime('%Y-%m',?)").get(date).n);
  const debt = Number(db.prepare("SELECT COALESCE(SUM(amount-paid_amount),0) n FROM debts WHERE status!='paid'").get().n);
  const payable = Number(db.prepare('SELECT COALESCE(SUM(total_amount-paid_amount),0) n FROM purchases').get().n);
  const lowStock = db.prepare('SELECT * FROM products WHERE archived=0 AND stock<=min_stock ORDER BY stock,name LIMIT 8').all();
  const recent = db.prepare('SELECT * FROM sales ORDER BY created_at DESC LIMIT 8').all();
  return { dayRevenue, monthRevenue, debt, payable, lowStock, recent, salesToday: Number(db.prepare("SELECT COUNT(*) n FROM sales WHERE date(created_at)=date(?)").get(date).n) };
}

function accountingEntries(data = {}) {
  const from = data.from || '0001-01-01';
  const to = data.to || '9999-12-31';
  const result = [];
  const entry = (date, journal, reference, label, lines) => lines.forEach((line) => result.push({ date, journal, reference, label, ...line }));
  const sales = db.prepare('SELECT * FROM sales WHERE date(created_at) BETWEEN date(?) AND date(?) ORDER BY created_at').all(from, to);
  for (const row of sales) {
    const tender = row.payment_method === 'credit' ? '411' : row.payment_method === 'mobile_money' ? '5712' : '571';
    const categories = db.prepare('SELECT COALESCE(p.category,\'Général\') category,SUM(si.total_price) revenue,SUM(si.quantity*CASE WHEN si.unit_cost>0 THEN si.unit_cost ELSE p.buying_price END) cost FROM sale_items si JOIN products p ON p.id=si.product_id WHERE si.sale_id=? GROUP BY p.category').all(row.id);
    const revenueSum = categories.reduce((sum, item) => sum + item.revenue, 0);
    const lines = [{ account: tender, debit: row.total_amount, credit: 0, analytic: '' }];
    if (categories.length) {
      let first = true;
      for (const category of categories) {
        const adjustment = first ? row.total_amount - row.tax_amount - revenueSum : 0;
        lines.push({ account: '7011', debit: 0, credit: category.revenue + adjustment, analytic: category.category });
        first = false;
      }
    } else lines.push({ account: '7011', debit: 0, credit: row.total_amount - row.tax_amount, analytic: '' });
    if (row.tax_amount > 0) lines.push({ account: '4431', debit: 0, credit: row.tax_amount, analytic: '' });
    for (const category of categories) if (category.cost > 0) {
      lines.push({ account: '6011', debit: category.cost, credit: 0, analytic: category.category });
      lines.push({ account: '311', debit: 0, credit: category.cost, analytic: '' });
    }
    entry(row.created_at.slice(0, 10), 'VT', row.invoice_number, `Vente ${row.invoice_number} · ${row.client_name}`, lines);
  }
  for (const row of db.prepare('SELECT p.*,c.name client_name FROM debt_payments p JOIN debts d ON d.id=p.debt_id LEFT JOIN clients c ON c.id=d.client_id WHERE date(p.created_at) BETWEEN date(?) AND date(?) ORDER BY p.created_at').all(from, to)) {
    entry(row.created_at.slice(0, 10), row.method === 'mobile_money' ? 'BQ' : 'CA', `REC-${row.id}`, `Règlement dette · ${row.client_name}`, [{ account: row.method === 'mobile_money' ? '5712' : '571', debit: row.amount, credit: 0 }, { account: '411', debit: 0, credit: row.amount }]);
  }
  for (const row of db.prepare('SELECT * FROM expenses WHERE date(date) BETWEEN date(?) AND date(?) ORDER BY date').all(from, to)) {
    const account = expenseAccount(row.category);
    entry(row.date, 'AC', `DEP-${row.id}`, `${row.category} · ${row.description || ''}`, [{ account, debit: row.amount, credit: 0 }, { account: '571', debit: 0, credit: row.amount }]);
  }
  for (const row of db.prepare('SELECT * FROM purchases WHERE date(created_at) BETWEEN date(?) AND date(?) ORDER BY created_at').all(from, to)) {
    const lines = [{ account: '311', debit: row.total_amount, credit: 0 }];
    if (row.initial_paid > 0) lines.push({ account: row.payment_method === 'mobile_money' ? '5712' : '571', debit: 0, credit: row.initial_paid });
    if (row.total_amount - row.initial_paid > 0) lines.push({ account: '401', debit: 0, credit: row.total_amount - row.initial_paid });
    entry(row.created_at.slice(0, 10), 'AC', row.reference, `Achat · ${row.supplier_name}`, lines);
  }
  for (const row of db.prepare('SELECT sp.*,p.supplier_name,p.reference FROM supplier_payments sp JOIN purchases p ON p.id=sp.purchase_id WHERE date(sp.created_at) BETWEEN date(?) AND date(?) ORDER BY sp.created_at').all(from, to)) {
    entry(row.created_at.slice(0, 10), row.method === 'mobile_money' ? 'BQ' : 'CA', `RGF-${row.id}`, `Règlement fournisseur · ${row.supplier_name} · ${row.reference}`, [{ account: '401', debit: row.amount, credit: 0 }, { account: row.method === 'mobile_money' ? '5712' : '571', debit: 0, credit: row.amount }]);
  }
  for (const row of db.prepare('SELECT reference,inv_date,note,COALESCE(SUM(CASE WHEN counted<theoretical THEN (theoretical-counted)*cmp ELSE 0 END),0) loss,COALESCE(SUM(CASE WHEN counted>theoretical THEN (counted-theoretical)*cmp ELSE 0 END),0) gain FROM inventories v LEFT JOIN inventory_items i ON i.inventory_id=v.id WHERE date(inv_date) BETWEEN date(?) AND date(?) GROUP BY v.id ORDER BY inv_date').all(from, to)) {
    const loss = money(row.loss);
    const gain = money(row.gain);
    const lines = [];
    if (loss > 0) lines.push({ account: '6031', debit: loss, credit: 0 }, { account: '311', debit: 0, credit: loss });
    if (gain > 0) lines.push({ account: '311', debit: gain, credit: 0 }, { account: '6031', debit: 0, credit: gain });
    if (lines.length) entry(row.inv_date, 'OD', row.reference, `Inventaire physique · ${row.note || row.reference}`, lines);
  }
  for (const row of db.prepare("SELECT * FROM stock_moves WHERE date(move_date) BETWEEN date(?) AND date(?) AND reason!='Inventaire physique' ORDER BY move_date,id").all(from, to)) {
    const value = money(row.qty * row.unit_cost);
    if (!value) continue;
    const lines = row.kind === 'out'
      ? [{ account: '6031', debit: value, credit: 0 }, { account: '311', debit: 0, credit: value }]
      : [{ account: '311', debit: value, credit: 0 }, { account: row.kind === 'opening' ? '101' : '6031', debit: 0, credit: value }];
    entry(row.move_date, 'OD', `MVT-${row.id}`, `${row.reason || 'Mouvement de stock'} · ${row.product_name} ×${row.qty}`, lines);
  }
  for (const row of db.prepare('SELECT entry_date date,journal,label,debit_account,credit_account,amount,id FROM acct_entries WHERE date(entry_date) BETWEEN date(?) AND date(?) ORDER BY entry_date').all(from, to)) {
    entry(row.date, row.journal, `SAI-${row.id}`, row.label, [{ account: row.debit_account, debit: row.amount, credit: 0 }, { account: row.credit_account, debit: 0, credit: row.amount }]);
  }
  return result.sort((a, b) => a.date.localeCompare(b.date));
}

function expenseAccount(category) {
  const text = String(category || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (text.includes('stock') || text.includes('marchandise')) return '311';
  if (text.includes('loyer') || text.includes('location')) return '6222';
  if (text.includes('personnel') || text.includes('salaire')) return '661';
  if (text.includes('transport')) return '618';
  if (text.includes('deplacement')) return '618';
  if (text.includes('electric')) return '6052';
  if (text.includes('eau')) return '6051';
  if (text.includes('carburant') || text.includes('essence')) return '6053';
  if (text.includes('telephone') || text.includes('internet') || text.includes('communication') || text.includes('credit')) return '628';
  if (text.includes('publicite') || text.includes('marketing')) return '627';
  if (text.includes('bureau') || text.includes('fourniture')) return '6055';
  if (text.includes('entretien') || text.includes('reparation') || text.includes('maintenance')) return '624';
  if (text.includes('assurance')) return '625';
  if (text.includes('impot') || text.includes('taxe')) return '641';
  if (text.includes('banque') || text.includes('bancaire')) return '631';
  return '658';
}

function exportPdf(data) {
  const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const rows = (data.rows || []).map((row) => `<tr>${row.map((cell) => `<td>${safe(cell)}</td>`).join('')}</tr>`).join('');
  let logo = '';
  const logoPath = config().shop_logo_path;
  if (logoPath && fs.existsSync(logoPath) && fs.statSync(logoPath).size <= 5 * 1024 * 1024) {
    const mime = ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' })[path.extname(logoPath).toLowerCase()];
    if (mime) logo = `<img class="logo" src="data:${mime};base64,${fs.readFileSync(logoPath).toString('base64')}">`;
  }
  const html = `<!doctype html><html><meta charset="utf-8"><style>body{font:12px Arial,sans-serif;color:#14251f;padding:34px}.brand{display:flex;align-items:center;gap:12px;margin-bottom:22px}.logo{max-width:90px;max-height:58px;object-fit:contain}h1{font-size:22px;margin:0 0 6px}p{color:#64736c}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;padding:9px;border-bottom:1px solid #dce5df}th{background:#edf3ef;color:#30463b}.total{font-weight:bold;text-align:right;margin-top:24px}</style><div class="brand">${logo}<div><h1>${safe(data.title || 'AfriCompta+')}</h1><p>${safe(data.shop || '')}</p></div></div><p>${safe(data.subtitle || '')}</p><table><thead><tr>${(data.headers || []).map((cell) => `<th>${safe(cell)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table><div class="total">${safe(data.total || '')}</div></html>`;
  const choice = dialog.showSaveDialogSync(windowRef, { title: 'Exporter en PDF', defaultPath: `${String(data.filename || 'africompta').replace(/[^\w-]/g, '-')}.pdf`, filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (!choice) return { canceled: true };
  const printWindow = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  return printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).then(() => printWindow.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { top: 0.45, bottom: 0.45, left: 0.45, right: 0.45 } })).then((buffer) => {
    fs.writeFileSync(choice, buffer);
    printWindow.close();
    return { canceled: false, path: choice };
  }).catch((error) => { printWindow.close(); throw error; });
}

async function replaceDatabase(source) {
  if (path.resolve(source) === path.resolve(dbPath())) return;
  const candidate = new Database(source, { readonly: true, fileMustExist: true });
  const valid = candidate.pragma('quick_check').every((row) => Object.values(row)[0] === 'ok');
  const tables = new Set(candidate.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name));
  candidate.close();
  if (!valid || !tables.has('products') || !tables.has('sales')) throw new Error('Ce fichier n’est pas une base AfriCompta valide');
  const previous = `${dbPath()}.before-import`;
  if (db) {
    await db.backup(previous);
    db.close();
  }
  try {
    fs.copyFileSync(source, dbPath());
    for (const suffix of ['-wal', '-shm']) if (fs.existsSync(`${dbPath()}${suffix}`)) fs.unlinkSync(`${dbPath()}${suffix}`);
    initDatabase();
    fs.rmSync(previous, { force: true });
  } catch (error) {
    try { if (db) db.close(); } catch {}
    if (fs.existsSync(previous)) fs.copyFileSync(previous, dbPath());
    initDatabase();
    throw error;
  }
}

function installHandlers() {
  ipcMain.handle('bootstrap', () => ({ config: config(), dashboard: dashboard(), appVersion: app.getVersion(), languageData: require(path.join(app.getAppPath(), 'app/src/main/assets/i18n.json')) }));
  ipcMain.handle('list', (_event, data) => list(data.resource, data.query, data.from, data.to));
  ipcMain.handle('detail', (_event, data) => detail(data.resource, data.id));
  ipcMain.handle('save', (_event, data) => save(data.resource, data.value));
  ipcMain.handle('delete', (_event, data) => deleteRecord(data.resource, data.id));
  ipcMain.handle('sale:create', (_event, data) => createSale(data));
  ipcMain.handle('debt:pay', (_event, data) => recordPayment(data));
  ipcMain.handle('purchase:create', (_event, data) => createPurchase(data));
  ipcMain.handle('purchase:pay', (_event, data) => recordPayment(data, true));
  ipcMain.handle('document:create', (_event, data) => createDocument(data));
  ipcMain.handle('document:convert', (_event, data) => convertDocument(data));
  ipcMain.handle('inventory:create', (_event, data) => createInventory(data));
  ipcMain.handle('report', (_event, data) => report(data));
  ipcMain.handle('accounting:entries', (_event, data) => accountingEntries(data));
  ipcMain.handle('config:save', (_event, data) => {
    const update = db.prepare('INSERT OR REPLACE INTO shop_config(cfg_key,cfg_value) VALUES(?,?)');
    const transaction = db.transaction((values) => Object.entries(values).forEach(([key, value]) => update.run(key, String(value ?? ''))));
    transaction(data);
    return config();
  });
  ipcMain.handle('pdf:export', (_event, data) => exportPdf(data));
  ipcMain.handle('logo:pick', async () => {
    const selected = await dialog.showOpenDialog(windowRef, { title: 'Choisir le logo de la boutique', properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] });
    return selected.canceled ? { canceled: true } : { canceled: false, path: selected.filePaths[0] };
  });
  ipcMain.handle('backup:export', async () => {
    const result = await dialog.showSaveDialog(windowRef, { title: 'Sauvegarder la base AfriCompta+', defaultPath: `africompta-${today()}.db`, filters: [{ name: 'Base SQLite', extensions: ['db'] }] });
    if (result.canceled) return { canceled: true };
    await db.backup(result.filePath);
    return { canceled: false, path: result.filePath };
  });
  ipcMain.handle('backup:restore', async () => {
    const source = dialog.showOpenDialogSync(windowRef, { title: 'Importer une base APK ou restaurer une sauvegarde', properties: ['openFile'], filters: [{ name: 'Base SQLite', extensions: ['db', 'sqlite', 'sqlite3'] }] });
    if (!source?.[0]) return { canceled: true };
    const answer = dialog.showMessageBoxSync(windowRef, { type: 'warning', buttons: ['Annuler', 'Remplacer les données'], defaultId: 0, cancelId: 0, message: 'Cette opération remplace la base locale actuelle.' });
    if (answer !== 1) return { canceled: true };
    await replaceDatabase(source[0]);
    windowRef.webContents.send('database-changed');
    return { canceled: false };
  });
}

function createWindow() {
  windowRef = new BrowserWindow({
    width: 1440, height: 920, minWidth: 1050, minHeight: 700,
    backgroundColor: '#f4f7f4',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  windowRef.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  initDatabase();
  installHandlers();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (db) db.close(); if (process.platform !== 'darwin') app.quit(); });