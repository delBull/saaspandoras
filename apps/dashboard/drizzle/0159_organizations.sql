-- Organizations layer: agrupa tenants/projects y permite que un mismo email
-- pertenezca a varias organizaciones sin duplicar UUID/slug de cada tenant.
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name varchar(160) not null,
  slug varchar(120) not null unique,
  owner_email varchar(255),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  email varchar(255) not null,
  role varchar(32) not null default 'owner',
  status varchar(20) not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organization_members_org_email_key unique (organization_id, email)
);

create index if not exists organization_members_email_idx on organization_members (email);

create table if not exists organization_projects (
  organization_id uuid not null references organizations(id) on delete cascade,
  project_id integer not null references projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (organization_id, project_id)
);

create index if not exists organization_projects_project_idx on organization_projects (project_id);
