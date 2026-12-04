-- +goose Up
ALTER TABLE users
ALTER COLUMN issuer DROP NOT NULL,
ALTER COLUMN subject DROP NOT NULL,
ADD COLUMN login         TEXT UNIQUE CHECK (btrim(login) <> ''),
ADD COLUMN password_hash TEXT CHECK (btrim(password_hash) <> ''),
ADD CONSTRAINT users_credentials_check CHECK (
    (issuer IS NOT NULL AND subject IS NOT NULL AND login IS NULL AND password_hash IS NULL) OR
    (issuer IS NULL AND subject IS NULL AND login IS NOT NULL AND password_hash IS NOT NULL)
    );

-- +goose Down
ALTER TABLE users
DROP CONSTRAINT users_credentials_check,
DROP COLUMN password_hash,
DROP COLUMN login,
ALTER COLUMN subject SET NOT NULL,
ALTER COLUMN issuer SET NOT NULL;
