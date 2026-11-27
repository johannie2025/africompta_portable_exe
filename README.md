# AfriCompta+ MVP

**Micro-ERP commercial offline-first pour le commerce africain**  
Développé par **Wise Design** · WhatsApp : +240 222 886 007

## Application Windows autonome

Le projet inclut une application desktop Electron hors ligne, construite à partir du même schéma SQLite v10 que l’APK. Elle reprend la caisse, le catalogue et les mouvements de stock, les clients et dettes, les fournisseurs et achats, les dépenses, les devis/proforma, les inventaires, les rapports et la comptabilité SYSCOHADA. Les factures, documents et états peuvent être exportés en PDF.

### Télécharger les exécutables

Le workflow **Build AfriCompta+ Desktop** (`.github/workflows/desktop.yml`) se lance sur `main` / `master` lorsqu’un fichier desktop change, ou manuellement depuis **GitHub → Actions → Build AfriCompta+ Desktop → Run workflow**. Téléchargez l’artefact Windows du run pour obtenir :

- `AfriComptaPlus-3.6.1-Setup-x64.exe` : installateur NSIS.
- `AfriComptaPlus-3.6.1-Portable-x64.exe` : version portable, à lancer directement.

Electron embarque le runtime nécessaire : Node.js n’a pas à être installé sur le poste utilisateur. La base `africompta.db` reste locale ; la version portable la place dans `AfriComptaPlus-data` à côté de l’exécutable, tandis que l’installateur la place dans les données utilisateur Windows. Dans **Réglages**, utilisez **Importer / restaurer** pour reprendre une base SQLite exportée depuis l’APK, et **Exporter la base SQLite** pour créer une sauvegarde.

### Développement desktop

Avec Node.js 20 installé, depuis la racine du dépôt :

```bash
npm install
npm start
npm run check
npm run dist:win
```

Le bot WhatsApp et la synchronisation cloud de l’APK nécessitent des services réseau et ne font pas partie de cette édition desktop hors ligne.

---

## 📱 Fonctionnalités MVP

| Module | Description |
|--------|-------------|
| 🛒 Caisse / POS | Panier multi-produits, modes de paiement (espèces / Mobile Money / crédit) |
| 📦 Gestion des produits | CRUD complet, alerte stock critique, recherche par nom/code-barres |
| 💸 Dépenses | Saisie par catégorie, historique |
| 📊 Rapports financiers | CA, Bénéfice brut, Dépenses, Bénéfice net (aujourd'hui / mois / année) |
| 🧾 Facture PDF | Génération native Android (ticket 80mm), partage WhatsApp/Email |
| 🔒 Time-bomb 14j | Verrouillage auto après essai + anti-retour horloge |

---

## 🚀 Build via GitHub Actions

### 1. Créer le dépôt GitHub

```bash
git init
git add .
git commit -m "feat: AfriCompta+ MVP initial"
git remote add origin https://github.com/TON_USERNAME/africomptaplus.git
git push -u origin main
```

### 2. L'APK se build automatiquement

Allez dans l'onglet **Actions** de votre dépôt GitHub.  
Après ~3-5 minutes, téléchargez l'APK dans la section **Artifacts**.

### 3. Build manuel (déclenchement)

Dans GitHub → Actions → "Build AfriCompta+ APK" → **Run workflow**

---

## 🗂️ Architecture

```
app/
├── db/
│   └── DatabaseHelper.java       # SQLite schema + CRUD
├── models/
│   ├── Product.java
│   ├── Sale.java / SaleItem.java
│   ├── Expense.java
│   └── FinancialReport.java
├── services/
│   ├── SecurityManager.java      # Time-bomb 14 jours
│   ├── ReportService.java        # Moteur financier
│   ├── InvoiceManager.java       # PDF natif
│   ├── ProductService.java
│   ├── SaleService.java
│   └── ExpenseService.java
└── activities/
    ├── SplashActivity.java       # Entry point + check sécurité
    ├── LockActivity.java         # Écran verrouillage → WhatsApp
    ├── MainActivity.java         # Dashboard
    ├── SaleActivity.java         # Caisse
    ├── ProductListActivity.java
    ├── ProductFormActivity.java
    ├── SaleHistoryActivity.java
    ├── ExpenseActivity.java
    └── ReportActivity.java
```

---

## 🔐 Système de licence

- **14 jours d'essai** gratuits, 3 écrans max
- Anti-cheat : détection de retour en arrière de l'horloge système
- À expiration : écran rouge verrouillé + bouton WhatsApp Wise Design
- Activation par code → contacter **+240 222 886 007**

---

## 📦 Stack technique

- **Langage** : Java pur (Android SDK)
- **Base de données** : SQLite natif (SQLiteOpenHelper, zéro ORM)
- **PDF** : `android.graphics.pdf.PdfDocument` (zéro librairie tierce)
- **APK cible** : minSdk 21 (Android 5.0+), targetSdk 34

---

*AfriCompta+ — Wise Design © 2024*


---

## v2.0 — Refonte design + identité boutique + licences en ligne

- **Design system** (Qonto/Pennylane) : tokens dans `res/values/colors.xml` et `themes.xml`; barre de navigation commune `ui/BottomNav` (Vente · Produits · [+] · Clients · Dettes · Rapports).
- **Identité boutique** : *Ma boutique* (Paramètres) → logo, nom, activité, adresse, tél, email, N° fiscal, pied de page → imprimés sur factures PDF et rapports PDF. Bouton « Aperçu de la facture ».
- **Licences** : API `https://wiseos.alwaysdata.net/africompta/api/` (voir `africompta_server/`). Activation depuis Paramètres ou directement sur l'écran de verrouillage; re-validation silencieuse toutes les 24 h.
