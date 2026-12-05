# AutoPublish — Automated Editorial Publishing System

AutoPublish is a modular, database-driven content publishing platform built around a human-in-the-loop editorial pipeline. AI-assisted drafts and scheduled n8n workflows always route into `draft` or `pending_review` states—no unverified AI output is ever published without explicit human approval.

---

## 1. Folder Structure

```text
AutoPublish/
├── app/
│   ├── config/
│   │   ├── Env.php               # Zero-dependency .env loader
│   │   └── Database.php          # PDO MySQL singleton (prepared statements)
│   ├── controllers/              # HTTP request & editorial workflow controllers
│   ├── models/                   # Article, Category, Tag, Analytics, Ad models
│   ├── services/                 # AI client, SEO sitemap, Telegram notifier
│   ├── middleware/               # Auth, RBAC, CSRF, and rate limiting
│   └── helpers/
│       └── Security.php          # XSS escaping, CSRF tokens, slugify, sessions
├── public/                       # Public SEO website & static assets
├── admin/                        # Editorial admin dashboard & review queue
├── api/                          # REST endpoints + n8n webhook receiver
├── storage/
│   └── logs/                     # Rotating application & automation logs
├── database/
│   └── schema.sql                # Complete 9-table MySQL 8+ / MariaDB schema
├── automation/
│   └── n8n-workflow.json         # Importable n8n scheduled editorial workflow
├── .env.example                  # Environment variable template
└── README.md
```

---

## 2. Step 1: Windows Installation (Laragon or XAMPP)

### Option A: Laragon (Recommended on Windows)
1. Download and install **Laragon Full** (includes PHP 8.2+, Apache/Nginx, and MySQL/MariaDB).
2. Place the `AutoPublish/` folder inside `C:\laragon\www\AutoPublish`.
3. Start **Apache** and **MySQL** from the Laragon control panel.
4. Click **Database** (HeidiSQL or phpMyAdmin) and import `AutoPublish/database/schema.sql`.
5. Ensure PHP extensions `pdo_mysql`, `curl`, `mbstring`, and `openssl` are enabled (`Menu -> PHP -> Extensions`).

### Option B: XAMPP
1. Install **XAMPP for Windows** (PHP 8.1+ and MariaDB).
2. Copy `AutoPublish/` to `C:\xampp\htdocs\AutoPublish`.
3. Open `C:\xampp\php\php.ini` and verify `extension=pdo_mysql` and `extension=curl` are uncommented.
4. Start **Apache** and **MySQL** in XAMPP Control Panel.
5. Open `http://localhost/phpmyadmin`, create database `autopublish`, and import `AutoPublish/database/schema.sql`.

---

## 3. Environment Configuration

1. Copy `.env.example` to `.env` inside `AutoPublish/`:
   ```bash
   cp .env.example .env
   ```
2. Set `DB_HOST`, `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` to match your local MySQL credentials.
3. Generate 64-character hex secrets for `CSRF_TOKEN_SECRET` and `WEBHOOK_API_TOKEN`.
4. Add `GEMINI_API_KEY` (server-side only—never expose in frontend JS) and optional `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID`.

---

## 4. Free Shared Hosting Compatibility & Scheduling Alternatives

- **Runtime**: Runs on standard PHP 8+ / MySQL shared hosts without requiring Node.js on the web host.
- **n8n Automation**: Run n8n separately (self-hosted Docker, local workstation, or free-tier cloud runner) and point HTTP nodes to your PHP `/api/` endpoints with `Authorization: Bearer <WEBHOOK_API_TOKEN>`.
- **When Cron Jobs Are Unavailable**: Use an external web-cron trigger (e.g., cron-job.org or n8n Schedule Trigger) calling a token-authenticated endpoint (`/api/webhook.php?action=publish_scheduled`) to promote approved `scheduled` articles whose `scheduled_at <= NOW()`.

---

## 5. Security Controls

- **Prepared Statements**: `PDO::ATTR_EMULATE_PREPARES => false` across all SQL queries.
- **Passwords**: `password_hash(..., PASSWORD_ARGON2ID)` / `PASSWORD_BCRYPT`.
- **Sessions & CSRF**: `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS), and constant-time `hash_equals()` CSRF validation.
- **Output Escaping**: Strict `htmlspecialchars(..., ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')`.
- **Human Review Gate**: Automated articles always enter as `pending_review` and only appear in `sitemap.xml` after an admin sets status to `published`.
