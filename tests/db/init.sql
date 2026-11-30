-- Workspace databases (a user's own data). "guava", the app database, is
-- created by POSTGRES_DB in compose.test.yaml.
CREATE DATABASE workspace_integration;
CREATE DATABASE workspace_e2e;
-- For e2e specs that add expenses, so workspace_e2e stays empty.
CREATE DATABASE workspace_e2e_expenses;
-- For the starter categories spec, which needs a workspace with no categories
-- and resets it first.
CREATE DATABASE workspace_e2e_categories;
