-- Enable pg_trgm for similarity() and ILIKE acceleration
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Products
CREATE INDEX IF NOT EXISTS idx_products_name_en_trgm ON products USING gin (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_name_bn_trgm ON products USING gin (name_bn gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_desc_en_trgm ON products USING gin (description_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_products_desc_bn_trgm ON products USING gin (description_bn gin_trgm_ops);

-- Collections
CREATE INDEX IF NOT EXISTS idx_collections_name_en_trgm ON collections USING gin (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_collections_name_bn_trgm ON collections USING gin (name_bn gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_collections_desc_en_trgm ON collections USING gin (description_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_collections_desc_bn_trgm ON collections USING gin (description_bn gin_trgm_ops);

-- Categories
CREATE INDEX IF NOT EXISTS idx_categories_name_en_trgm ON categories USING gin (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_categories_name_bn_trgm ON categories USING gin (name_bn gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_categories_desc_en_trgm ON categories USING gin (description_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_categories_desc_bn_trgm ON categories USING gin (description_bn gin_trgm_ops);

-- Pages
CREATE INDEX IF NOT EXISTS idx_pages_title_en_trgm ON pages USING gin (title_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_pages_title_bn_trgm ON pages USING gin (title_bn gin_trgm_ops);

-- Campaigns
CREATE INDEX IF NOT EXISTS idx_campaigns_name_en_trgm ON campaigns USING gin (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_campaigns_name_bn_trgm ON campaigns USING gin (name_bn gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_campaigns_desc_en_trgm ON campaigns USING gin (description_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_campaigns_desc_bn_trgm ON campaigns USING gin (description_bn gin_trgm_ops);
