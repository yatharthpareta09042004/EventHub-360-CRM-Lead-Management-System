# EventHub 360 — Unified Enterprise ERP Platform

EventHub 360 is a production-ready, multi-tenant ERP platform designed for **Event Management, Wedding Management, Hospitality, Hotel & Banquet Management, and Tourism & Travel**. 

It provides full enquiry-to-profitability lifecycle operations across 20 integrated modules with dynamic PostgreSQL integration, JWT role-based access control, a high-fidelity React dashboard, and simulated real-time and AI proposal generator features.

---

## Folder Structure

```text
eventhub-360/
├── docker/
│   ├── backend.Dockerfile    # Multi-stage NestJS build
│   ├── frontend.Dockerfile   # Multi-stage React + Nginx build
│   └── nginx.conf            # Nginx routing & reverse proxy
├── prisma/
│   └── schema.prisma         # 37+ Tables schema design
├── backend/                  # NestJS + TypeScript Backend
│   ├── src/
│   │   ├── auth/             # JWT register, login & RBAC guards
│   │   ├── common/           # Custom filters, interceptors, BigInt handler
│   │   ├── modules/          # Leads, Bookings, Events, Hotel PMS, Finance, AI modules
│   │   └── main.ts           # Bootstrapper
│   ├── package.json
│   └── tsconfig.json
├── frontend/                 # React + TypeScript + Vite + Ant Design Frontend
│   ├── src/
│   │   ├── layouts/          # Responsive sidebar navigation & headers
│   │   ├── pages/            # Login, Leads, Holds, PMS rooms, Invoicing, AI Copilot
│   │   ├── store/            # Zustand session state
│   │   └── main.tsx          # ConfigProvider custom dark theme algorithm
│   ├── package.json
│   └── tailwind.config.js
└── docker-compose.yml        # Multi-container orchestration (Postgres, Redis, App)
```

---

## Tech Stack

- **Frontend**: React.js, TypeScript, Vite, Ant Design (v5 darkAlgorithm), Zustand state, Axios.
- **Backend**: Node.js, NestJS, TypeScript, JWT Bearer Token, Passport-JWT, Helmet, class-validator.
- **Database**: PostgreSQL (relational) + Prisma ORM (schema migrations & types).
- **Caching & Real-time**: Redis, Socket.IO WebSockets.
- **Infrastructure**: Docker, Docker Compose, Nginx.

---

## Local Development Quickstart

### Prerequisites
1. **Node.js** (v18+)
2. **PostgreSQL** instance running locally (or via Docker)
3. **Redis** server running locally (or via Docker)

### 1. Database Setup (Prisma)
1. Navigate to the root of the project:
   ```bash
   cd eventhub-360
   ```
2. Create/edit `backend/.env` with your PostgreSQL database credentials:
   ```env
   DATABASE_URL="postgresql://username:password@localhost:5432/eventhub360?schema=public"
   ```
3. Generate client files and push schema models to the database:
   ```bash
   cd backend
   npm run prisma:generate
   npm run prisma:migrate
   ```

### 2. Run the Backend API
1. Install NestJS backend dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Launch the backend API in hot-reload watch mode:
   ```bash
   npm run start:dev
   ```
   *The server will start on `http://localhost:5000/api/v1`*

### 3. Run the Frontend Client
1. Open a new terminal instance.
2. Install React client dependencies:
   ```bash
   cd frontend
   npm install
   ```
3. Launch Vite development client:
   ```bash
   npm run dev
   ```
   *The application will boot on `http://localhost:3000` with requests automatically proxied to the backend*

---

## Multi-Container Docker Quickstart

To spin up the entire application stack including PostgreSQL and Redis with a single command, run the following in the root directory:

```bash
docker-compose up --build
```

- **Frontend Web Portal**: http://localhost:3000
- **Backend Rest API**: http://localhost:5000/api/v1
- **PostgreSQL Port**: 5432
- **Redis Port**: 6379

---

## Verification & Standard Accounts

To log in and experience the full-stack features of the ERP system, use the following credentials:

| Email | Password | Default Assigned Role | Capabilities |
| :--- | :--- | :--- | :--- |
| **admin@eventhub360.com** | `123456` | **Super Admin** | Full access to CRM, Bookings, PMS room grid, Finance, and AI proposal drafts. |

---

## Key Modules Implemented

1. **CRM Leads**: Dynamic list with stage updates (New, Contacted, Qualified, Won) and custom budget tracking.
2. **Quotations**: Catalog-driven costing sheet that auto-computes 18% GST and locks bookings on approval.
3. **Holds & Bookings**: Resource blocking calendar with double-booking prevention warning locks.
4. **Events Gantt**: Progress circles showing milestone completion and task tracking lists.
5. **Hotel PMS**: Visual grid representation of rooms with clean, dirty, occupied, and OOO housekeeping states.
6. **Finance & P&L**: Ledger showing invoicing data, collected payments, and a per-segment margin distribution pie chart.
7. **AI Copilot**: Pluggable AI Assistant chat window querying database parameters and proposal generators.
