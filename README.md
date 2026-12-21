# DevSync

**One repository. One team. Always in sync.**

DevSync is a multi-tenant SaaS platform for software development teams
collaborating on shared Git repositories. It aims to give teams a clear
view of repository activity, improve coordination, and surface
overlapping changes before they become merge problems.

> **Project status:** Early development. The React + TypeScript frontend
> supports signup, login, session restoration, a protected workspace, and
> organization, member, and project views. The Express + TypeScript API
> provides authentication, organization listing, organization member
> management, and organization-scoped project CRUD. Member management adds
> existing DevSync accounts; email invitations are not implemented.
> PostgreSQL models projects and repository metadata, but Git provider
> connections, repository synchronization, activity feeds, and real-time
> updates are not implemented.

## Product goals

DevSync is intended to help teams:

-   See which developers are active on a project and understand recent
    repository activity.
-   Track branches, commits, and merge requests in one place.
-   Identify files changed on multiple active branches.
-   Receive relevant, real-time team notifications.
-   Onboard developers with clearer project context and technical
    knowledge.

## Planned modules

  -----------------------------------------------------------------------
  Module                  Purpose                 Status
  ----------------------- ----------------------- -----------------------
  Workspace, members,     Organizations,          Implemented: list
  and projects             membership, and         organizations and
                          project management      members; add existing
                                                  accounts and remove
                                                  non-owners; create, list,
                                                  view, update, and delete
                                                  projects

  Team dashboard          Members, activity,      Planned
                          branches and merge      
                          requests                

  Git provider            Connect and synchronize Planned; no provider
  integration             repositories            OAuth or sync implemented

  Activity tracking       Normalize and display   Planned
                          repository events       

  File overlap awareness  Find files changed      Planned
                          across active branches  

  Real-time notifications Deliver authorized      Planned
                          updates to connected    
                          team members            

  CLI/IDE integration     Optionally report local Future
                          uncommitted-file        
                          activity                

  AI codebase assistant   Help developers         Future
                          understand a repository 
  -----------------------------------------------------------------------

Git provider webhooks do not reveal every uncommitted file a developer
is editing. Initial overlap awareness will therefore use available
branch, commit, and provider data. More immediate local activity would
require a future opt-in CLI or IDE extension.

## Technology choices

### Frontend

-   React + TypeScript
-   Vite
-   Tailwind CSS v4
-   Tailwind CSS v4 and locally owned shadcn/ui components
-   React Router, TanStack Query, Zustand, React Hook Form, Zod, and
    Lucide React are configured and used in the frontend
-   TanStack Table, Recharts, and Motion are available/planned for future
    features where needed

### Backend and infrastructure

Implemented foundation:

-   Node.js + Express + TypeScript API scaffold
-   Zod environment validation and CORS configuration
-   PostgreSQL + Prisma 7 schema, migrations, and generated client
-   Registration, login, refresh, logout, and authenticated current-user
    endpoints; passwords are hashed and refresh tokens are rotated
-   Organization listing and member management; members can be listed,
    while owners/admins can add existing accounts and remove non-owners
-   Organization-scoped project CRUD; members can read, while owners/admins
    can create, update, and delete projects
-   Vitest + Supertest health, auth, organization, member, and project tests
-   Pino API request and error logging

Planned:

-   Git provider OAuth, repository synchronization, and webhooks
-   Activity, notifications, and real-time delivery
-   Docker and deployment configuration

### Integrations

-   GitLab first
-   GitHub later
-   Provider webhooks and APIs

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the intended
system design and implementation boundaries.

## Repository structure

The intended workspace layout is:

``` text
devsync/
├── AGENTS.md
├── README.md
├── apps/
│   ├── web/                 # React + Vite frontend
│   └── api/                 # Express API foundation
├── packages/
│   └── shared/              # Planned shared TypeScript contracts
├── docs/
│   └── ARCHITECTURE.md
├── package.json
└── pnpm-workspace.yaml
```

This is a high-level layout. Inspect the actual repository before assuming
every planned file or module exists.

## Prerequisites

-   A supported Node.js LTS release
-   pnpm
-   Git

Check the installed versions:

``` bash
node -v
pnpm -v
git --version
```

## Getting started

From the repository root:

``` bash
pnpm install
```

Start the frontend:

``` bash
pnpm --dir apps/web dev
```

Vite normally prints the local development URL in the terminal (commonly
`http://localhost:5173`).

Build the frontend:

``` bash
pnpm --dir apps/web build
```

Run the frontend linter, if configured:

``` bash
pnpm --dir apps/web lint
```

### API and database (development)

The API requires a running PostgreSQL server and an already-created local
database. Create an ignored
`apps/api/.env.development` file with `JWT_ACCESS_SECRET` (at least 32
characters), `WEB_ORIGIN` (for example `http://localhost:5173`), and
`DATABASE_URL` (a PostgreSQL connection URL). `PORT` is optional and
defaults to `3000`. Do not commit environment files or database credentials.

Before starting the API for the first time, generate the Prisma client and
apply the committed migrations to the database named in `DATABASE_URL`:

``` cmd
set "NODE_ENV=development"
pnpm --filter api exec prisma generate
pnpm --filter api exec prisma migrate deploy
```

Start the API:

``` bash
pnpm dev:api
```

The health endpoint is available at
`http://localhost:3000/api/v1/health`.

After configuring the isolated API test database below, run API tests and
build:

``` bash
pnpm --filter api test
pnpm --filter api build
```

The API build generates the Prisma client before TypeScript compilation.
`build` selects development configuration; `build:prod` selects
production configuration:

``` bash
pnpm --filter api build
pnpm --filter api build:prod
```

#### Isolated API test database

API tests require `TEST_DATABASE_URL`. Use a dedicated local database so
tests that write records cannot modify development data. Create it once
(skip this command if it already exists):

``` cmd
psql -h localhost -p 5432 -U postgres -d postgres -c "CREATE DATABASE devsync_test;"
```

In the same **Command Prompt** window, replace `YOUR_PASSWORD` with your
local PostgreSQL password. Adjust the username, host, or port if your
local PostgreSQL setup differs. Do not commit or share the real URL.

``` cmd
set "NODE_ENV=development"
set "DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/devsync_test"
set "TEST_DATABASE_URL=%DATABASE_URL%"
pnpm --filter api exec prisma migrate deploy
pnpm --filter api test
```

`prisma migrate deploy` applies existing migration files to the database
in `DATABASE_URL`; it does not create the database. Test setup requires
`TEST_DATABASE_URL` and uses it as the API database URL. These variables
last only for the current Command Prompt session.

For direct Prisma CLI commands outside the test setup, set
`NODE_ENV=development` so the Prisma config loads
`apps/api/.env.development`. In PowerShell:

``` powershell
$env:NODE_ENV = "development"
pnpm --filter api exec prisma validate
pnpm --filter api exec prisma migrate dev --name add_feature
```

Use `prisma migrate dev` only against the local development database.
Production releases apply committed migrations with
`prisma migrate deploy`. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
for migration and secrets guidance.

## Development principles

-   Use pnpm for package management and keep one workspace lockfile.
-   Use TypeScript across the applications and shared packages.
-   Begin with a modular monolith; do not introduce microservices
    prematurely.
-   Keep organization and repository data isolated by tenant.
-   Validate inputs and authorize access on the server.
-   Never commit `.env` files, credentials, access tokens, or real
    webhook secrets.
-   Add tests for meaningful behavior and document architectural
    changes.
-   Clearly distinguish implemented behavior from planned features.

## AI coding agents

Before making changes, AI coding agents must read
[`AGENTS.md`](AGENTS.md). It contains project context, coding
conventions, security constraints, Git safety rules, and a required
workflow for inspecting, changing, testing, and documenting the
codebase.

## Documentation

-   [`AGENTS.md`](AGENTS.md) --- instructions for AI coding agents.
-   [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) --- system
    architecture, data flow, module boundaries, and design constraints.

## Contributing

The project is in its early development stage. Before implementing a
feature:

1.  Read `AGENTS.md`.
2.  Inspect the current code and Git status.
3.  Confirm whether the feature is already implemented.
4.  Keep the change focused and add relevant tests.
5.  Update documentation when behavior or architecture changes.

Do not commit or push changes unless explicitly requested by the
repository owner.
