import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { requireAdmin } from "@/lib/auth";
import { ensureDatabaseReady } from "@/lib/bootstrap";
import { queryRows } from "@/lib/db";
import { getCategoryLabelMap } from "@/lib/categories";
import { formatCategoryDisplayName } from "@/lib/format";
import { handleApiError } from "@/lib/apiHelpers";

export async function GET() {
  try {
    await requireAdmin();
    await ensureDatabaseReady();

    // 1. Sales KPIs (IST +05:30 normalized via UTC_TIMESTAMP + 330m; timezone-table safe)
    const collectedExpr = `CASE WHEN payment_status = 'paid' THEN total_inr WHEN payment_status = 'partial' THEN LEAST(total_inr, online_paid_inr + cash_paid_inr) ELSE 0 END`;

    const [salesKpi] = await queryRows<RowDataPacket>(
      `SELECT
        COALESCE(SUM(${collectedExpr}), 0) AS total_revenue_inr,
        COUNT(CASE WHEN payment_status IN ('paid', 'partial') THEN 1 END) AS paid_orders,
        COUNT(CASE WHEN payment_status = 'pending' THEN 1 END) AS pending_orders,
        COUNT(CASE WHEN payment_status IN ('paid', 'partial') AND order_status = 'delivered' THEN 1 END) AS delivered_orders,
        COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partial') AND DATE(DATE_ADD(created_at, INTERVAL 330 MINUTE)) = DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 330 MINUTE)) THEN ${collectedExpr} ELSE 0 END), 0) AS today_revenue_inr,
        COUNT(CASE WHEN payment_status IN ('paid', 'partial') AND order_source = 'online' THEN 1 END) AS online_orders_count,
        COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partial') AND order_source = 'online' THEN ${collectedExpr} ELSE 0 END), 0) AS online_orders_revenue_inr,
        COUNT(CASE WHEN payment_status IN ('paid', 'partial') AND order_source = 'direct' THEN 1 END) AS direct_orders_count,
        COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partial') AND order_source = 'direct' THEN ${collectedExpr} ELSE 0 END), 0) AS direct_orders_revenue_inr,
        COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partial') THEN CASE WHEN online_paid_inr = 0 AND cash_paid_inr = 0 AND payment_status = 'paid' THEN total_inr ELSE online_paid_inr END ELSE 0 END), 0) AS online_collection_inr,
        COALESCE(SUM(CASE WHEN payment_status IN ('paid', 'partial') THEN cash_paid_inr ELSE 0 END), 0) AS cash_collection_inr,
        COALESCE(SUM(CASE WHEN payment_status = 'partial' THEN GREATEST(0, total_inr - (online_paid_inr + cash_paid_inr)) ELSE 0 END), 0) AS pending_partial_balance_inr
       FROM einar_orders`
    );

    const [unitsSoldRow] = await queryRows<RowDataPacket>(
      `SELECT COALESCE(SUM(oi.quantity), 0) AS units_sold
       FROM einar_order_items oi
       JOIN einar_orders o ON o.id = oi.order_id
       WHERE o.payment_status IN ('paid', 'partial')`
    );

    const [customerCountRow] = await queryRows<RowDataPacket>(
      `SELECT COUNT(*) AS customer_count FROM einar_users WHERE role = 'customer'`
    );

    const [subscriberCountRow] = await queryRows<RowDataPacket>(
      `SELECT COUNT(*) AS subscriber_count FROM einar_newsletter_subscribers`
    );

    // 2. Daily Revenue (last 14 IST days — collected sales across online & direct orders)
    const dailySales = await queryRows<RowDataPacket>(
      `SELECT DATE_FORMAT(DATE_ADD(created_at, INTERVAL 330 MINUTE), '%Y-%m-%d') AS day,
              COUNT(*) AS orders,
              COALESCE(SUM(${collectedExpr}), 0) AS revenue_inr
       FROM einar_orders
       WHERE payment_status IN ('paid', 'partial')
         AND DATE(DATE_ADD(created_at, INTERVAL 330 MINUTE)) >= DATE_SUB(DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 330 MINUTE)), INTERVAL 14 DAY)
       GROUP BY DATE_FORMAT(DATE_ADD(created_at, INTERVAL 330 MINUTE), '%Y-%m-%d')
       ORDER BY day ASC`
    );

    // 3. Top Selling Products (paid + partial direct orders)
    const topProducts = await queryRows<RowDataPacket>(
      `SELECT oi.product_id, oi.sku_code, oi.product_name,
              COALESCE(SUM(oi.quantity), 0) AS units_sold,
              COALESCE(SUM(oi.line_total_inr), 0) AS revenue_inr
       FROM einar_order_items oi
       JOIN einar_orders o ON o.id = oi.order_id
       WHERE o.payment_status IN ('paid', 'partial')
       GROUP BY oi.product_id, oi.sku_code, oi.product_name
       ORDER BY units_sold DESC, revenue_inr DESC
       LIMIT 6`
    );

    // 4. Category Revenue Breakdown (active categories or categories with paid orders)
    const [categorySales, categoryLabels] = await Promise.all([
      queryRows<RowDataPacket>(
        `SELECT cats.category,
                COALESCE(SUM(paid_items.quantity), 0) AS units,
                COALESCE(SUM(paid_items.line_total_inr), 0) AS revenue_inr
         FROM (
           SELECT DISTINCT category FROM einar_products WHERE is_active = 1
           UNION
           SELECT DISTINCT p.category
           FROM einar_order_items oi
           JOIN einar_products p ON p.id = oi.product_id
           JOIN einar_orders o ON o.id = oi.order_id
           WHERE o.payment_status IN ('paid', 'partial')
         ) cats
         LEFT JOIN (
           SELECT p.category, oi.quantity, oi.line_total_inr
           FROM einar_order_items oi
           JOIN einar_products p ON p.id = oi.product_id
           JOIN einar_orders o ON o.id = oi.order_id
           WHERE o.payment_status IN ('paid', 'partial')
         ) paid_items ON paid_items.category = cats.category
         GROUP BY cats.category
         ORDER BY revenue_inr DESC, cats.category ASC`
      ),
      getCategoryLabelMap(),
    ]);

    // 5. Website Analytics Summary
    const [trafficRow] = await queryRows<RowDataPacket>(
      `SELECT
        COUNT(CASE WHEN event_type = 'page_view' THEN 1 END) AS page_views,
        COUNT(DISTINCT session_id) AS unique_sessions,
        COUNT(CASE WHEN event_type = 'product_view' THEN 1 END) AS product_views,
        COUNT(CASE WHEN event_type = 'product_click' THEN 1 END) AS product_clicks,
        COUNT(CASE WHEN event_type = 'add_to_cart' THEN 1 END) AS add_to_cart,
        COUNT(CASE WHEN event_type = 'wishlist_add' THEN 1 END) AS wishlist_events,
        COUNT(CASE WHEN event_type = 'checkout_start' THEN 1 END) AS checkout_starts,
        COUNT(CASE WHEN event_type = 'purchase' THEN 1 END) AS purchases
       FROM einar_analytics_events`
    );

    // 6. Top Visited Pages
    const topPages = await queryRows<RowDataPacket>(
      `SELECT page_path, COUNT(*) AS views, COUNT(DISTINCT session_id) AS visitors
       FROM einar_analytics_events
       WHERE event_type = 'page_view'
       GROUP BY page_path
       ORDER BY views DESC
       LIMIT 8`
    );

    // 7. Customer Product Interest
    const productInterest = await queryRows<RowDataPacket>(
      `SELECT p.id, p.sku_code, p.name, p.colour_name, p.price_inr,
              (SELECT COUNT(*) FROM einar_analytics_events ae WHERE ae.product_id = p.id AND ae.event_type IN ('product_view', 'product_click')) AS interactions,
              (SELECT COUNT(*) FROM einar_analytics_events ae WHERE ae.product_id = p.id AND ae.event_type = 'add_to_cart') AS cart_adds,
              (SELECT COUNT(*) FROM einar_wishlist_items w WHERE w.product_id = p.id) AS wishlist_saves,
              (SELECT COALESCE(SUM(c.quantity), 0) FROM einar_cart_items c WHERE c.product_id = p.id) AS active_cart_units
       FROM einar_products p
       ORDER BY interactions DESC, wishlist_saves DESC, p.id ASC`
    );

    // 8. Popular Search Terms
    const topSearches = await queryRows<RowDataPacket>(
      `SELECT JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.query')) AS term,
              COUNT(*) AS searches
       FROM einar_analytics_events
       WHERE event_type = 'search' AND metadata_json IS NOT NULL
       GROUP BY JSON_UNQUOTE(JSON_EXTRACT(metadata_json, '$.query'))
       HAVING term IS NOT NULL AND term <> ''
       ORDER BY searches DESC
       LIMIT 8`
    );

    // 9. Low Stock Inventory Count
    const [stockRow] = await queryRows<RowDataPacket>(
      `SELECT
        COALESCE(SUM(stock_qty), 0) AS total_units,
        COUNT(CASE WHEN stock_qty <= low_stock_threshold AND stock_qty > 0 THEN 1 END) AS low_stock_skus,
        COUNT(CASE WHEN stock_qty = 0 THEN 1 END) AS out_of_stock_skus
       FROM einar_product_inventory`
    );

    const paidOrders = Number(salesKpi?.paid_orders ?? 0);
    const totalRevenue = Number(salesKpi?.total_revenue_inr ?? 0);

    return NextResponse.json({
      sales: {
        totalRevenueInr: totalRevenue,
        todayRevenueInr: Number(salesKpi?.today_revenue_inr ?? 0),
        paidOrders,
        pendingOrders: Number(salesKpi?.pending_orders ?? 0),
        deliveredOrders: Number(salesKpi?.delivered_orders ?? 0),
        averageOrderValueInr:
          paidOrders > 0 ? Math.round(totalRevenue / paidOrders) : 0,
        unitsSold: Number(unitsSoldRow?.units_sold ?? 0),
        customerCount: Number(customerCountRow?.customer_count ?? 0),
        subscriberCount: Number(subscriberCountRow?.subscriber_count ?? 0),
        onlineOrdersCount: Number(salesKpi?.online_orders_count ?? 0),
        onlineOrdersRevenueInr: Number(salesKpi?.online_orders_revenue_inr ?? 0),
        directOrdersCount: Number(salesKpi?.direct_orders_count ?? 0),
        directOrdersRevenueInr: Number(salesKpi?.direct_orders_revenue_inr ?? 0),
        onlineCollectionInr: Number(salesKpi?.online_collection_inr ?? 0),
        cashCollectionInr: Number(salesKpi?.cash_collection_inr ?? 0),
        pendingPartialBalanceInr: Number(salesKpi?.pending_partial_balance_inr ?? 0),
      },
      inventory: {
        totalUnits: Number(stockRow?.total_units ?? 0),
        lowStockSkus: Number(stockRow?.low_stock_skus ?? 0),
        outOfStockSkus: Number(stockRow?.out_of_stock_skus ?? 0),
      },
      dailySales: dailySales.map((d) => ({
        day: String(d.day),
        orders: Number(d.orders),
        revenueInr: Number(d.revenue_inr),
      })),
      topProducts: topProducts.map((p) => ({
        productId: Number(p.product_id),
        skuCode: String(p.sku_code),
        productName: String(p.product_name),
        unitsSold: Number(p.units_sold),
        revenueInr: Number(p.revenue_inr),
      })),
      categorySales: categorySales.map((c) => {
        const slug = String(c.category);
        return {
          category: slug,
          categoryLabel: formatCategoryDisplayName(slug, categoryLabels),
          units: Number(c.units),
          revenueInr: Number(c.revenue_inr),
        };
      }),
      website: {
        pageViews: Number(trafficRow?.page_views ?? 0),
        uniqueSessions: Number(trafficRow?.unique_sessions ?? 0),
        productViews: Number(trafficRow?.product_views ?? 0),
        productClicks: Number(trafficRow?.product_clicks ?? 0),
        addToCart: Number(trafficRow?.add_to_cart ?? 0),
        wishlistEvents: Number(trafficRow?.wishlist_events ?? 0),
        checkoutStarts: Number(trafficRow?.checkout_starts ?? 0),
        purchases: Number(trafficRow?.purchases ?? 0),
      },
      topPages: topPages.map((pg) => ({
        pagePath: String(pg.page_path),
        views: Number(pg.views),
        visitors: Number(pg.visitors),
      })),
      productInterest: productInterest.map((pi) => ({
        id: Number(pi.id),
        skuCode: String(pi.sku_code),
        name: String(pi.name),
        colourName: String(pi.colour_name),
        priceInr: Number(pi.price_inr),
        interactions: Number(pi.interactions),
        cartAdds: Number(pi.cart_adds),
        wishlistSaves: Number(pi.wishlist_saves),
        activeCartUnits: Number(pi.active_cart_units),
      })),
      topSearches: topSearches.map((s) => ({
        term: String(s.term),
        searches: Number(s.searches),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
