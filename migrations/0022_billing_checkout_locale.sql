ALTER TABLE billing_order ADD COLUMN checkout_locale TEXT NOT NULL DEFAULT 'zh'
  CHECK (checkout_locale IN ('zh', 'es'));
