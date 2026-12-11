BEGIN;
CREATE TABLE IF NOT EXISTS api_keys (id serial PRIMARY KEY,user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,name text NOT NULL,prefix text NOT NULL,hash text NOT NULL UNIQUE,last_used_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS api_keys_user_idx ON api_keys(user_id);
CREATE TABLE IF NOT EXISTS oauth_accounts (provider text NOT NULL,subject text NOT NULL,user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(provider,subject));
CREATE TABLE IF NOT EXISTS studio_projects (id text NOT NULL,user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,name text NOT NULL,document jsonb NOT NULL,revision integer NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,id));
CREATE TABLE IF NOT EXISTS studio_assets (id text NOT NULL,user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,pathname text NOT NULL,mime text NOT NULL,size_bytes integer NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,id),UNIQUE(pathname));
COMMIT;
