import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { getPool } from "./db";

declare global {
  var __einarBootstrapPromise: Promise<void> | undefined;
}

const REQUIRED_TABLES = [
  "einar_users",
  "einar_addresses",
  "einar_categories",
  "einar_products",
  "einar_product_inventory",
  "einar_cart_items",
  "einar_wishlist_items",
  "einar_orders",
  "einar_order_items",
  "einar_analytics_events",
  "einar_newsletter_subscribers",
  "einar_home_popup",
  "einar_hero_banners",
  "einar_media_files",
  "einar_contact_messages",
];

const INITIAL_PRODUCTS = [
  {
    slug: "jet-black-spartan-tee",
    sku_code: "EN-01",
    name: "Jet Black Spartan Tee",
    subtitle: "Silver Spartan Chest Logo",
    description:
      "Made from high-quality combed Indian cotton with a strong ribbed neck and relaxed shoulders. Finished with a clean silver Spartan logo on the chest.",
    category: "boxy",
    collection_name: "Monolith Drop 01",
    fit_type: "Relaxed Boxy",
    gsm: 320,
    colour_name: "Jet Black",
    swatch_hex: "#111215",
    price_inr: 2499,
    compare_at_inr: 2999,
    badge: "Bestseller",
    primary_image: "/images/tee-obsidian-front.jpg",
    gallery: [
      "/images/tee-obsidian-front.jpg",
      "/images/hero-warrior-tee.jpg",
      "/images/craft-fabric-detail.jpg",
    ],
    highlights: [
      "100% pure long-fibre combed cotton",
      "Soft matte wash that stays cool in Indian heat",
      "Strong double stitching on sleeves and bottom hem",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    stock: { S: 18, M: 26, L: 30, XL: 20, XXL: 12 },
    is_featured: 1,
  },
  {
    slug: "off-white-spartan-tee",
    sku_code: "EN-02",
    name: "Off-White Spartan Tee",
    subtitle: "Black Spartan Chest Logo",
    description:
      "Clean off-white t-shirt stitched heavy enough so it is never see-through. Holds its crisp shape all day and features a sharp black Spartan logo on the chest.",
    category: "boxy",
    collection_name: "Monolith Drop 01",
    fit_type: "Relaxed Boxy",
    gsm: 320,
    colour_name: "Off-White",
    swatch_hex: "#EAECE8",
    price_inr: 2499,
    compare_at_inr: 2999,
    badge: "New",
    primary_image: "/images/tee-chalk-front.jpg",
    gallery: [
      "/images/tee-chalk-front.jpg",
      "/images/hero-chalk-editorial.jpg",
      "/images/craft-fabric-detail.jpg",
    ],
    highlights: [
      "High-quality dense cotton — zero see-through",
      "Pre-washed so it will not shrink or lose collar shape",
      "Relaxed chest fit with neat drop sleeves",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    stock: { S: 15, M: 24, L: 24, XL: 16, XXL: 10 },
    is_featured: 1,
  },
  {
    slug: "dark-grey-spear-tee",
    sku_code: "EN-03",
    name: "Dark Grey Spear Tee",
    subtitle: "Matte Black Spear Back Print",
    description:
      "Washed dark grey t-shirt with a soft matte look. Features a bold matte-black spear print on the upper back inspired by the EINAR logo.",
    category: "graphic",
    collection_name: "Warrior Graphic Series",
    fit_type: "Relaxed Boxy",
    gsm: 320,
    colour_name: "Dark Grey",
    swatch_hex: "#31343A",
    price_inr: 2799,
    compare_at_inr: 3299,
    badge: "Back Print",
    primary_image: "/images/tee-carbon-back.jpg",
    gallery: [
      "/images/tee-carbon-back.jpg",
      "/images/lookbook-warrior-stance.jpg",
      "/images/craft-fabric-detail.jpg",
    ],
    highlights: [
      "Breathable print that never feels heavy or sticky",
      "Special mineral wash for a rich dark grey tone",
      "Wide shoulders for an easy, clean look",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    stock: { S: 14, M: 20, L: 22, XL: 14, XXL: 8 },
    is_featured: 1,
  },
  {
    slug: "ash-grey-daily-tee",
    sku_code: "EN-04",
    name: "Ash Grey Daily Tee",
    subtitle: "Tag-Free Comfort Fit",
    description:
      "A neat, closer everyday fit in soft ash grey. Made in breathable high-quality cotton with a tag-free neck inside so nothing scratches your skin.",
    category: "tailored",
    collection_name: "Core Essentials",
    fit_type: "Regular Smart",
    gsm: 280,
    colour_name: "Ash Grey",
    swatch_hex: "#9EA3AB",
    price_inr: 2299,
    compare_at_inr: 2699,
    badge: "Daily Fit",
    primary_image: "/images/tee-ash-front.jpg",
    gallery: [
      "/images/tee-ash-front.jpg",
      "/images/craft-fabric-detail.jpg",
    ],
    highlights: [
      "Breathable soft combed cotton for all-day wear",
      "No scratchy neck tags — smooth finish inside",
      "Clean regular shoulder cut for easy layering",
    ],
    sizes: ["S", "M", "L", "XL", "XXL"],
    stock: { S: 20, M: 28, L: 28, XL: 22, XXL: 14 },
    is_featured: 1,
  },
];

async function runBootstrap(): Promise<void> {
  const pool = getPool();

  // Fast single-roundtrip check: if schema & core seed already exist, skip DDL
  const [tableRows] = await pool.query<RowDataPacket[]>(
    `SHOW TABLES LIKE 'einar_%'`
  );
  const existingNames = new Set(
    tableRows.map((row) => String(Object.values(row)[0]))
  );
  const allTablesExist = REQUIRED_TABLES.every((t) => existingNames.has(t));

  if (!allTablesExist) {
    const schemaPath = path.join(process.cwd(), "database", "schema.sql");
    const rawSql = fs.readFileSync(schemaPath, "utf8");
    const statements = rawSql
      .split(/;\s*(?:\r?\n|$)/)
      .map((s) =>
        s
          .split(/\r?\n/)
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n")
          .trim()
      )
      .filter(Boolean);

    for (const stmt of statements) {
      await pool.query(stmt);
    }
  }

  // Ensure existing einar_orders table has pending status enum + inventory_deducted flag
  const [invDedColRows] = await pool.query<RowDataPacket[]>(
    `SHOW COLUMNS FROM einar_orders LIKE 'inventory_deducted'`
  );
  if (invDedColRows.length === 0) {
    await pool.query(
      `ALTER TABLE einar_orders MODIFY COLUMN order_status ENUM('pending', 'placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending'`
    );
    await pool.query(
      `ALTER TABLE einar_orders ADD COLUMN inventory_deducted TINYINT(1) NOT NULL DEFAULT 0 AFTER order_status`
    );
    await pool.execute(
      `UPDATE einar_orders SET order_status = 'pending' WHERE payment_status = 'pending' AND order_status = 'placed'`
    );
    await pool.execute(
      `UPDATE einar_orders SET inventory_deducted = 1 WHERE payment_status = 'paid'`
    );
  }

  // Ensure existing einar_orders supports Direct Billing (order_source, split cash/online, nullable user_id)
  const [sourceColRows] = await pool.query<RowDataPacket[]>(
    `SHOW COLUMNS FROM einar_orders LIKE 'order_source'`
  );
  if (sourceColRows.length === 0) {
    const [fkRows] = await pool.query<RowDataPacket[]>(
      `SELECT CONSTRAINT_NAME AS fk_name
       FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'einar_orders'
         AND COLUMN_NAME = 'user_id'
         AND REFERENCED_TABLE_NAME = 'einar_users'`
    );
    for (const row of fkRows) {
      const fkName = String(row.fk_name || "").replace(/[^a-zA-Z0-9_]/g, "");
      if (fkName) {
        await pool.query(`ALTER TABLE einar_orders DROP FOREIGN KEY ${fkName}`);
      }
    }

    await pool.query(
      `ALTER TABLE einar_orders MODIFY COLUMN user_id BIGINT UNSIGNED NULL DEFAULT NULL`
    );
    await pool.query(
      `ALTER TABLE einar_orders ADD CONSTRAINT fk_einar_orders_user FOREIGN KEY (user_id) REFERENCES einar_users (id) ON DELETE SET NULL`
    );
    await pool.query(
      `ALTER TABLE einar_orders ADD COLUMN order_source ENUM('online', 'direct') NOT NULL DEFAULT 'online' AFTER invoice_number`
    );
    await pool.query(
      `ALTER TABLE einar_orders ADD INDEX idx_einar_orders_source (order_source)`
    );
    await pool.query(
      `ALTER TABLE einar_orders ADD COLUMN online_paid_inr INT UNSIGNED NOT NULL DEFAULT 0 AFTER total_inr`
    );
    await pool.query(
      `ALTER TABLE einar_orders ADD COLUMN cash_paid_inr INT UNSIGNED NOT NULL DEFAULT 0 AFTER online_paid_inr`
    );
    await pool.query(
      `ALTER TABLE einar_orders MODIFY COLUMN payment_method ENUM('razorpay', 'online', 'cash', 'split') NOT NULL DEFAULT 'razorpay'`
    );
    await pool.query(
      `ALTER TABLE einar_orders MODIFY COLUMN payment_status ENUM('pending', 'partial', 'paid', 'failed', 'refunded') NOT NULL DEFAULT 'pending'`
    );
    await pool.execute(
      `UPDATE einar_orders SET online_paid_inr = total_inr WHERE payment_status = 'paid' AND online_paid_inr = 0 AND cash_paid_inr = 0`
    );
  }

  // Ensure einar_products.badge and einar_order_items.product_image support longer URLs/tags
  const [badgeColRows] = await pool.query<RowDataPacket[]>(
    `SELECT CHARACTER_MAXIMUM_LENGTH AS max_len
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'einar_products'
       AND COLUMN_NAME = 'badge'
     LIMIT 1`
  );
  if (
    badgeColRows.length > 0 &&
    Number(badgeColRows[0]?.max_len ?? 0) < 120
  ) {
    await pool.query(
      `ALTER TABLE einar_products MODIFY COLUMN badge VARCHAR(120) DEFAULT NULL`
    );
  }

  const [orderImgColRows] = await pool.query<RowDataPacket[]>(
    `SELECT CHARACTER_MAXIMUM_LENGTH AS max_len
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'einar_order_items'
       AND COLUMN_NAME = 'product_image'
     LIMIT 1`
  );
  if (
    orderImgColRows.length > 0 &&
    Number(orderImgColRows[0]?.max_len ?? 0) < 500
  ) {
    await pool.query(
      `ALTER TABLE einar_order_items MODIFY COLUMN product_image VARCHAR(500) NOT NULL`
    );
  }

  // Only run seed checks if tables were freshly created or empty
  if (!allTablesExist) {
    const [prodCountRows] = await pool.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM einar_products"
    );

    if (Number(prodCountRows[0]?.cnt ?? 0) === 0) {
      for (const p of INITIAL_PRODUCTS) {
        const [insertRes] = await pool.execute<ResultSetHeader>(
          `INSERT INTO einar_products
            (slug, sku_code, name, subtitle, description, category, collection_name, fit_type, gsm, colour_name, swatch_hex, price_inr, compare_at_inr, badge, primary_image, gallery_json, highlights_json, sizes_json, is_featured, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            p.slug,
            p.sku_code,
            p.name,
            p.subtitle,
            p.description,
            p.category,
            p.collection_name,
            p.fit_type,
            p.gsm,
            p.colour_name,
            p.swatch_hex,
            p.price_inr,
            p.compare_at_inr,
            p.badge,
            p.primary_image,
            JSON.stringify(p.gallery),
            JSON.stringify(p.highlights),
            JSON.stringify(p.sizes),
            p.is_featured,
          ]
        );

        const productId = insertRes.insertId;
        for (const sizeCode of p.sizes) {
          const qty = p.stock[sizeCode as keyof typeof p.stock] ?? 10;
          await pool.execute(
            `INSERT INTO einar_product_inventory (product_id, size_code, colour_name, stock_qty, low_stock_threshold)
             VALUES (?, ?, ?, ?, 5)`,
            [productId, sizeCode, p.colour_name, qty]
          );
        }
      }
    }

    const [adminRows] = await pool.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS cnt FROM einar_users WHERE role = 'admin'"
    );

    if (Number(adminRows[0]?.cnt ?? 0) === 0) {
      const adminEmail = (
        process.env.ADMIN_EMAIL ||
        process.env.SMTP_USER ||
        "studioeinar@gmail.com"
      ).toLowerCase();
      const adminPass = process.env.ADMIN_PASSWORD || "EinarAdmin@2026";
      const hash = await bcrypt.hash(adminPass, 10);
      await pool.execute(
        `INSERT IGNORE INTO einar_users (name, email, phone, password_hash, role, is_active)
         VALUES (?, ?, ?, ?, 'admin', 1)`,
        ["EINAR Admin", adminEmail, "+91 9876543210", hash]
      );
    }

    await pool.execute(
      `INSERT IGNORE INTO einar_home_popup (id, is_active, title, image_url, redirect_url)
       VALUES (1, 0, '', '', '/shop')`
    );

    if (!existingNames.has("einar_hero_banners")) {
      const [bannerCountRows] = await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM einar_hero_banners`
      );
      if (Number(bannerCountRows[0]?.cnt ?? 0) === 0) {
        const [popupRows] = await pool.query<RowDataPacket[]>(
          `SELECT title, image_url, redirect_url, is_active FROM einar_home_popup WHERE id = 1 LIMIT 1`
        );
        const existingPopup = popupRows[0];
        let nextOrder = 1;

        if (existingPopup?.image_url && String(existingPopup.image_url).trim()) {
          await pool.execute(
            `INSERT INTO einar_hero_banners (title, image_url, redirect_url, sort_order, is_active)
             VALUES (?, ?, ?, ?, ?)`,
            [
              String(existingPopup.title || "").trim(),
              String(existingPopup.image_url).trim(),
              String(existingPopup.redirect_url || "/shop").trim() || "/shop",
              nextOrder++,
              Number(existingPopup.is_active) === 1 ? 1 : 0,
            ]
          );
        }

        const defaultHeroBanners = [
          {
            title: "Monolith Drop 01 // Obsidian",
            imageUrl: "/images/hero-warrior-tee.jpg",
            redirectUrl: "/products/jet-black-spartan-tee",
          },
          {
            title: "The One Warrior // Stance",
            imageUrl: "/images/lookbook-warrior-stance.jpg",
            redirectUrl: "/shop",
          },
          {
            title: "Editorial Series // Chalk",
            imageUrl: "/images/hero-chalk-editorial.jpg",
            redirectUrl: "/products/off-white-spartan-tee",
          },
        ];

        for (const banner of defaultHeroBanners) {
          await pool.execute(
            `INSERT INTO einar_hero_banners (title, image_url, redirect_url, sort_order, is_active)
             VALUES (?, ?, ?, ?, 1)`,
            [banner.title, banner.imageUrl, banner.redirectUrl, nextOrder++]
          );
        }
      }
    }

    if (!existingNames.has("einar_categories")) {
      const [catCountRows] = await pool.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM einar_categories`
      );
      if (Number(catCountRows[0]?.cnt ?? 0) === 0) {
        const defaultCategories = [
          { slug: "boxy", name: "Relaxed Boxy", sortOrder: 1 },
          { slug: "tailored", name: "Regular Smart", sortOrder: 2 },
          { slug: "graphic", name: "Back Print", sortOrder: 3 },
        ];
        for (const cat of defaultCategories) {
          await pool.execute(
            `INSERT IGNORE INTO einar_categories (slug, name, sort_order) VALUES (?, ?, ?)`,
            [cat.slug, cat.name, cat.sortOrder]
          );
        }

        const [usedCatRows] = await pool.query<RowDataPacket[]>(
          `SELECT DISTINCT category FROM einar_products WHERE category IS NOT NULL AND category <> ''`
        );
        let extraSort = 4;
        for (const row of usedCatRows) {
          const raw = String(row.category || "").trim();
          if (!raw) continue;
          const label = raw
            .split(/[-_\s]+/)
            .filter(Boolean)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ");
          await pool.execute(
            `INSERT IGNORE INTO einar_categories (slug, name, sort_order) VALUES (?, ?, ?)`,
            [raw, label, extraSort++]
          );
        }
      }
    }
  }
}

export async function ensureDatabaseReady(): Promise<void> {
  if (!globalThis.__einarBootstrapPromise) {
    globalThis.__einarBootstrapPromise = runBootstrap().catch((err) => {
      globalThis.__einarBootstrapPromise = undefined;
      throw err;
    });
  }
  await globalThis.__einarBootstrapPromise;
}
