-- EINAR™ Apparel India — Production MySQL Schema
-- Prefix: einar_ (safe for shared cPanel phpMyAdmin databases)

CREATE TABLE IF NOT EXISTS einar_users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(25) DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_users_email (email),
  KEY idx_einar_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_addresses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(40) NOT NULL DEFAULT 'Home',
  recipient_name VARCHAR(120) NOT NULL,
  phone VARCHAR(25) NOT NULL,
  line1 VARCHAR(255) NOT NULL,
  line2 VARCHAR(255) NOT NULL DEFAULT '',
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(12) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_einar_addresses_user (user_id),
  CONSTRAINT fk_einar_addresses_user
    FOREIGN KEY (user_id) REFERENCES einar_users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(60) NOT NULL,
  name VARCHAR(80) NOT NULL,
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_categories_slug (slug),
  KEY idx_einar_categories_sort (sort_order, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(120) NOT NULL,
  sku_code VARCHAR(32) NOT NULL,
  name VARCHAR(160) NOT NULL,
  subtitle VARCHAR(190) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(60) NOT NULL,
  collection_name VARCHAR(80) NOT NULL DEFAULT 'Monolith Drop 01',
  fit_type VARCHAR(60) NOT NULL,
  gsm INT UNSIGNED NOT NULL DEFAULT 320,
  colour_name VARCHAR(60) NOT NULL,
  swatch_hex VARCHAR(16) NOT NULL,
  price_inr INT UNSIGNED NOT NULL,
  compare_at_inr INT UNSIGNED DEFAULT NULL,
  badge VARCHAR(120) DEFAULT NULL,
  primary_image VARCHAR(500) NOT NULL,
  gallery_json JSON NOT NULL,
  highlights_json JSON NOT NULL,
  sizes_json JSON NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_products_slug (slug),
  UNIQUE KEY uq_einar_products_sku (sku_code),
  KEY idx_einar_products_category (category),
  KEY idx_einar_products_collection (collection_name),
  KEY idx_einar_products_active (is_active, is_featured)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_product_inventory (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  size_code VARCHAR(12) NOT NULL,
  colour_name VARCHAR(60) NOT NULL,
  stock_qty INT NOT NULL DEFAULT 0,
  low_stock_threshold INT NOT NULL DEFAULT 5,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_inv_prod_size_colour (product_id, size_code, colour_name),
  KEY idx_einar_inv_stock (stock_qty),
  CONSTRAINT fk_einar_inv_product
    FOREIGN KEY (product_id) REFERENCES einar_products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_cart_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  size_code VARCHAR(12) NOT NULL,
  colour_name VARCHAR(60) NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_cart_user_item (user_id, product_id, size_code, colour_name),
  KEY idx_einar_cart_user (user_id),
  CONSTRAINT fk_einar_cart_user
    FOREIGN KEY (user_id) REFERENCES einar_users (id) ON DELETE CASCADE,
  CONSTRAINT fk_einar_cart_product
    FOREIGN KEY (product_id) REFERENCES einar_products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_wishlist_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_wishlist_user_prod (user_id, product_id),
  KEY idx_einar_wishlist_user (user_id),
  CONSTRAINT fk_einar_wishlist_user
    FOREIGN KEY (user_id) REFERENCES einar_users (id) ON DELETE CASCADE,
  CONSTRAINT fk_einar_wishlist_product
    FOREIGN KEY (product_id) REFERENCES einar_products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number VARCHAR(40) NOT NULL,
  invoice_number VARCHAR(40) NOT NULL,
  order_source ENUM('online', 'direct') NOT NULL DEFAULT 'online',
  user_id BIGINT UNSIGNED NULL DEFAULT NULL,
  customer_name VARCHAR(120) NOT NULL,
  customer_email VARCHAR(190) NOT NULL,
  customer_phone VARCHAR(25) NOT NULL,
  shipping_address_json JSON NOT NULL,
  subtotal_inr INT UNSIGNED NOT NULL,
  shipping_inr INT UNSIGNED NOT NULL DEFAULT 0,
  gst_inr INT UNSIGNED NOT NULL DEFAULT 0,
  total_inr INT UNSIGNED NOT NULL,
  online_paid_inr INT UNSIGNED NOT NULL DEFAULT 0,
  cash_paid_inr INT UNSIGNED NOT NULL DEFAULT 0,
  payment_method ENUM('razorpay', 'online', 'cash', 'split') NOT NULL DEFAULT 'razorpay',
  payment_status ENUM('pending', 'partial', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending',
  order_status ENUM('pending', 'placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending',
  inventory_deducted TINYINT(1) NOT NULL DEFAULT 0,
  razorpay_order_id VARCHAR(80) DEFAULT NULL,
  razorpay_payment_id VARCHAR(80) DEFAULT NULL,
  razorpay_signature VARCHAR(255) DEFAULT NULL,
  invoice_sent_at TIMESTAMP NULL DEFAULT NULL,
  notes VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_orders_number (order_number),
  UNIQUE KEY uq_einar_orders_invoice (invoice_number),
  KEY idx_einar_orders_source (order_source),
  KEY idx_einar_orders_user (user_id),
  KEY idx_einar_orders_status (order_status, payment_status),
  KEY idx_einar_orders_razorpay (razorpay_order_id),
  KEY idx_einar_orders_created (created_at),
  CONSTRAINT fk_einar_orders_user
    FOREIGN KEY (user_id) REFERENCES einar_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  sku_code VARCHAR(32) NOT NULL,
  product_name VARCHAR(160) NOT NULL,
  product_image VARCHAR(500) NOT NULL,
  size_code VARCHAR(12) NOT NULL,
  colour_name VARCHAR(60) NOT NULL,
  unit_price_inr INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  line_total_inr INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_einar_order_items_order (order_id),
  KEY idx_einar_order_items_product (product_id),
  CONSTRAINT fk_einar_order_items_order
    FOREIGN KEY (order_id) REFERENCES einar_orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_einar_order_items_product
    FOREIGN KEY (product_id) REFERENCES einar_products (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_analytics_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_type ENUM('page_view', 'product_view', 'product_click', 'add_to_cart', 'wishlist_add', 'checkout_start', 'purchase', 'search') NOT NULL,
  page_path VARCHAR(190) NOT NULL,
  product_id BIGINT UNSIGNED DEFAULT NULL,
  user_id BIGINT UNSIGNED DEFAULT NULL,
  session_id VARCHAR(64) NOT NULL,
  metadata_json JSON DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_einar_analytics_type_date (event_type, created_at),
  KEY idx_einar_analytics_product (product_id, event_type),
  KEY idx_einar_analytics_path (page_path),
  CONSTRAINT fk_einar_analytics_product
    FOREIGN KEY (product_id) REFERENCES einar_products (id) ON DELETE SET NULL,
  CONSTRAINT fk_einar_analytics_user
    FOREIGN KEY (user_id) REFERENCES einar_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_newsletter_subscribers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(190) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_einar_newsletter_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_home_popup (
  id BIGINT UNSIGNED NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  title VARCHAR(180) NOT NULL DEFAULT '',
  image_url VARCHAR(500) NOT NULL DEFAULT '',
  redirect_url VARCHAR(500) NOT NULL DEFAULT '/shop',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_hero_banners (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(180) NOT NULL DEFAULT '',
  image_url VARCHAR(500) NOT NULL,
  redirect_url VARCHAR(500) NOT NULL DEFAULT '/shop',
  sort_order INT NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_einar_hero_banners_active_sort (is_active, sort_order, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_media_files (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  file_name VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  file_url VARCHAR(500) NOT NULL,
  relative_path VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  category ENUM('product', 'popup', 'general') NOT NULL DEFAULT 'general',
  uploaded_by BIGINT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_einar_media_category (category, created_at),
  CONSTRAINT fk_einar_media_user
    FOREIGN KEY (uploaded_by) REFERENCES einar_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS einar_contact_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(25) NOT NULL,
  message TEXT NOT NULL,
  status ENUM('new', 'read', 'replied') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_einar_contact_status_date (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
