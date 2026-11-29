import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

const envText = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
for (const line of envText.split(/\r?\n/)) {
  const idx = line.indexOf("=");
  if (idx > 0 && !line.trim().startsWith("#")) {
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    connectTimeout: 12000,
  });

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
    await conn.query(stmt);
  }

  // Seed products if empty
  const [prodRows] = await conn.query("SELECT COUNT(*) AS cnt FROM einar_products");
  if ((prodRows[0]?.cnt ?? 0) === 0) {
    const INITIAL_PRODUCTS = [
      {
        slug: "jet-black-spartan-tee",
        sku_code: "EN-01",
        name: "Jet Black Spartan Tee",
        subtitle: "Silver Spartan Chest Logo",
        description:
          "Made from thick 320 GSM combed Indian cotton with a strong 2.4 cm ribbed neck and relaxed shoulders. Finished with a clean silver Spartan logo on the chest.",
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
        gallery: ["/images/tee-obsidian-front.jpg", "/images/hero-warrior-tee.jpg", "/images/craft-fabric-detail.jpg"],
        highlights: [
          "100% pure long-fibre combed cotton",
          "Soft matte wash that stays cool in Indian heat",
          "Strong double stitching on sleeves and bottom hem",
        ],
        sizes: ["S", "M", "L", "XL", "XXL"],
        stock: { S: 18, M: 26, L: 30, XL: 20, XXL: 12 },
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
        gallery: ["/images/tee-chalk-front.jpg", "/images/hero-chalk-editorial.jpg", "/images/craft-fabric-detail.jpg"],
        highlights: [
          "Thick 320 GSM cotton — zero see-through",
          "Pre-washed so it will not shrink or lose collar shape",
          "Relaxed chest fit with neat drop sleeves",
        ],
        sizes: ["S", "M", "L", "XL", "XXL"],
        stock: { S: 15, M: 24, L: 24, XL: 16, XXL: 10 },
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
        gallery: ["/images/tee-carbon-back.jpg", "/images/lookbook-warrior-stance.jpg", "/images/craft-fabric-detail.jpg"],
        highlights: [
          "Breathable print that never feels heavy or sticky",
          "Special mineral wash for a rich dark grey tone",
          "Wide shoulders for an easy, clean look",
        ],
        sizes: ["S", "M", "L", "XL", "XXL"],
        stock: { S: 14, M: 20, L: 22, XL: 14, XXL: 8 },
      },
      {
        slug: "ash-grey-daily-tee",
        sku_code: "EN-04",
        name: "Ash Grey Daily Tee",
        subtitle: "Tag-Free Comfort Fit",
        description:
          "A neat, closer everyday fit in soft ash grey. Made in breathable 280 GSM cotton with a tag-free neck inside so nothing scratches your skin.",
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
        gallery: ["/images/tee-ash-front.jpg", "/images/craft-fabric-detail.jpg"],
        highlights: [
          "Breathable 280 GSM soft cotton for all-day wear",
          "No scratchy neck tags — smooth finish inside",
          "Clean regular shoulder cut for easy layering",
        ],
        sizes: ["S", "M", "L", "XL", "XXL"],
        stock: { S: 20, M: 28, L: 28, XL: 22, XXL: 14 },
      },
    ];

    for (const p of INITIAL_PRODUCTS) {
      const [ins] = await conn.execute(
        `INSERT INTO einar_products
          (slug, sku_code, name, subtitle, description, category, collection_name, fit_type, gsm, colour_name, swatch_hex, price_inr, compare_at_inr, badge, primary_image, gallery_json, highlights_json, sizes_json, is_featured, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`,
        [
          p.slug, p.sku_code, p.name, p.subtitle, p.description, p.category,
          p.collection_name, p.fit_type, p.gsm, p.colour_name, p.swatch_hex,
          p.price_inr, p.compare_at_inr, p.badge, p.primary_image,
          JSON.stringify(p.gallery), JSON.stringify(p.highlights), JSON.stringify(p.sizes),
        ]
      );
      for (const s of p.sizes) {
        await conn.execute(
          `INSERT INTO einar_product_inventory (product_id, size_code, colour_name, stock_qty, low_stock_threshold) VALUES (?, ?, ?, ?, 5)`,
          [ins.insertId, s, p.colour_name, p.stock[s]]
        );
      }
    }
  }

  // Ensure Admin exists
  const [adminRows] = await conn.query("SELECT id, email FROM einar_users WHERE role = 'admin'");
  if (adminRows.length === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || process.env.SMTP_USER || "admin@einar.in").toLowerCase();
    const adminPass = process.env.ADMIN_PASSWORD || "EinarAdmin@2026";
    const hash = await bcrypt.hash(adminPass, 10);
    await conn.execute(
      `INSERT IGNORE INTO einar_users (name, email, phone, password_hash, role, is_active) VALUES (?, ?, ?, ?, 'admin', 1)`,
      ["EINAR Admin", adminEmail, "+91 9876543210", hash]
    );
  }

  await conn.execute(
    `INSERT IGNORE INTO einar_home_popup (id, is_active, title, image_url, redirect_url) VALUES (1, 0, '', '', '/shop')`
  );

  // Ensure existing einar_products.primary_image supports full HTTPS URLs safely
  await conn.query(
    `ALTER TABLE einar_products MODIFY COLUMN primary_image VARCHAR(500) NOT NULL`
  );

  // Ensure einar_orders supports pending order_status and atomic inventory_deducted tracking
  await conn.query(
    `ALTER TABLE einar_orders MODIFY COLUMN order_status ENUM('pending', 'placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending'`
  );
  const [invDedCols] = await conn.query(
    `SHOW COLUMNS FROM einar_orders LIKE 'inventory_deducted'`
  );
  if (invDedCols.length === 0) {
    await conn.query(
      `ALTER TABLE einar_orders ADD COLUMN inventory_deducted TINYINT(1) NOT NULL DEFAULT 0 AFTER order_status`
    );
  }
  await conn.execute(
    `UPDATE einar_orders SET order_status = 'pending' WHERE payment_status = 'pending' AND order_status = 'placed'`
  );
  await conn.execute(
    `UPDATE einar_orders SET inventory_deducted = 1 WHERE payment_status = 'paid'`
  );

  const [tables] = await conn.query("SHOW TABLES LIKE 'einar_%'");
  console.log("Verified EINAR tables:", tables.map((r) => Object.values(r)[0]));
  const [counts] = await conn.query("SELECT COUNT(*) AS products FROM einar_products");
  const [invCounts] = await conn.query("SELECT COUNT(*) AS inventory_rows FROM einar_product_inventory");
  const [admins] = await conn.query("SELECT email, role FROM einar_users WHERE role='admin'");
  console.log("Seed counts:", counts[0], invCounts[0], "Admin:", admins[0]?.email);
  await conn.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
