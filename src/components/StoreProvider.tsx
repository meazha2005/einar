"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import type { ProductRecord } from "@/lib/products";

export interface ClientUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: "customer" | "admin";
}

export interface StoreCartItem {
  productId: number;
  slug: string;
  skuCode: string;
  name: string;
  subtitle: string;
  sizeCode: string;
  colourName: string;
  swatchHex: string;
  gsm: number;
  fitType: string;
  primaryImage: string;
  priceInr: number;
  quantity: number;
  availableStock: number;
}

export type AnalyticsEventType =
  | "page_view"
  | "product_view"
  | "product_click"
  | "add_to_cart"
  | "wishlist_add"
  | "checkout_start"
  | "purchase"
  | "search";

interface StoreContextValue {
  user: ClientUser | null;
  authLoading: boolean;
  cartItems: StoreCartItem[];
  cartCount: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  wishlistIds: number[];
  wishlistProducts: ProductRecord[];
  refreshAuthAndData: () => Promise<void>;
  addToCart: (product: ProductRecord, sizeCode: string, quantity?: number) => Promise<{ ok: boolean; error?: string }>;
  updateCartQty: (productId: number, sizeCode: string, colourName: string, delta: number) => Promise<void>;
  removeFromCart: (productId: number, sizeCode: string, colourName: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (product: ProductRecord) => Promise<void>;
  logout: () => Promise<void>;
  trackEvent: (
    eventType: AnalyticsEventType,
    opts?: { productId?: number | null; pagePath?: string; metadata?: Record<string, unknown> }
  ) => void;
  getSessionId: () => string;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const GUEST_CART_KEY = "einar_guest_cart_v1";
const GUEST_WISHLIST_KEY = "einar_guest_wishlist_v1";
const SESSION_ID_KEY = "einar_analytics_sid";

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}

function readGuestCart(): StoreCartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StoreCartItem =>
          Boolean(item) &&
          typeof item === "object" &&
          Number.isInteger(item.productId) &&
          item.productId > 0 &&
          typeof item.sizeCode === "string" &&
          item.sizeCode.length > 0 &&
          typeof item.colourName === "string" &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0
      )
      .map((item) => ({
        ...item,
        quantity: Math.min(20, Math.max(1, item.quantity)),
      }));
  } catch {
    return [];
  }
}

function writeGuestCart(items: StoreCartItem[]) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function readGuestWishlistIds(): number[] {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function writeGuestWishlistIds(ids: number[]) {
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cartItems, setCartItems] = useState<StoreCartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<ProductRecord[]>([]);

  const getSessionId = useCallback(() => {
    if (typeof window === "undefined") return "ssr";
    try {
      let sid = localStorage.getItem(SESSION_ID_KEY);
      if (!sid) {
        sid = `sid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(SESSION_ID_KEY, sid);
      }
      return sid;
    } catch {
      return "anon";
    }
  }, []);

  const trackEvent = useCallback(
    (
      eventType: AnalyticsEventType,
      opts?: { productId?: number | null; pagePath?: string; metadata?: Record<string, unknown> }
    ) => {
      if (typeof window === "undefined") return;
      const payload = {
        eventType,
        pagePath: opts?.pagePath || window.location.pathname || "/",
        productId: opts?.productId ?? null,
        sessionId: getSessionId(),
        metadata: opts?.metadata,
      };
      fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    },
    [getSessionId]
  );

  const hydrateGuestWishlistProducts = useCallback(async (ids: number[]) => {
    if (ids.length === 0) {
      setWishlistProducts([]);
      return;
    }
    try {
      const res = await fetch("/api/products");
      if (!res.ok) return;
      const data = await res.json();
      const all: ProductRecord[] = data.products || [];
      setWishlistProducts(all.filter((p) => ids.includes(p.id)));
    } catch {
      // ignore
    }
  }, []);

  const loadInitialSession = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const meData = await meRes.json();
      const authUser: ClientUser | null = meData.user ?? null;
      setUser(authUser);

      if (authUser) {
        const guestCart = readGuestCart();
        if (guestCart.length > 0) {
          await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mergeItems: guestCart.map((item) => ({
                productId: item.productId,
                sizeCode: item.sizeCode,
                colourName: item.colourName,
                quantity: item.quantity,
              })),
            }),
          });
          localStorage.removeItem(GUEST_CART_KEY);
        }

        const guestWish = readGuestWishlistIds();
        if (guestWish.length > 0) {
          for (const pid of guestWish) {
            await fetch("/api/wishlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: pid, action: "add" }),
            });
          }
          localStorage.removeItem(GUEST_WISHLIST_KEY);
        }

        const [cartRes, wishRes] = await Promise.all([
          fetch("/api/cart", { cache: "no-store" }),
          fetch("/api/wishlist", { cache: "no-store" }),
        ]);

        if (cartRes.ok) {
          const cartJson = await cartRes.json();
          setCartItems(cartJson.items || []);
        }
        if (wishRes.ok) {
          const wishJson = await wishRes.json();
          setWishlistIds(wishJson.productIds || []);
          setWishlistProducts(wishJson.products || []);
        }
      } else {
        setCartItems(readGuestCart());
        const ids = readGuestWishlistIds();
        setWishlistIds(ids);
        await hydrateGuestWishlistProducts(ids);
      }
    } catch {
      setCartItems(readGuestCart());
    } finally {
      setAuthLoading(false);
    }
  }, [hydrateGuestWishlistProducts]);

  const refreshAuthAndData = useCallback(async () => {
    setAuthLoading(true);
    await loadInitialSession();
  }, [loadInitialSession]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then(async (meData) => {
        if (cancelled) return;
        const authUser: ClientUser | null = meData.user ?? null;
        setUser(authUser);

        if (authUser) {
          const guestCart = readGuestCart();
          if (guestCart.length > 0) {
            await fetch("/api/cart", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                mergeItems: guestCart.map((item) => ({
                  productId: item.productId,
                  sizeCode: item.sizeCode,
                  colourName: item.colourName,
                  quantity: item.quantity,
                })),
              }),
            });
            localStorage.removeItem(GUEST_CART_KEY);
          }

          const guestWish = readGuestWishlistIds();
          if (guestWish.length > 0) {
            for (const pid of guestWish) {
              await fetch("/api/wishlist", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ productId: pid, action: "add" }),
              });
            }
            localStorage.removeItem(GUEST_WISHLIST_KEY);
          }

          const [cartRes, wishRes] = await Promise.all([
            fetch("/api/cart", { cache: "no-store" }),
            fetch("/api/wishlist", { cache: "no-store" }),
          ]);

          if (cancelled) return;
          if (cartRes.ok) {
            const cartJson = await cartRes.json();
            setCartItems(cartJson.items || []);
          }
          if (wishRes.ok) {
            const wishJson = await wishRes.json();
            setWishlistIds(wishJson.productIds || []);
            setWishlistProducts(wishJson.products || []);
          }
        } else {
          setCartItems(readGuestCart());
          const ids = readGuestWishlistIds();
          setWishlistIds(ids);
          await hydrateGuestWishlistProducts(ids);
        }
      })
      .catch(() => {
        if (!cancelled) setCartItems(readGuestCart());
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hydrateGuestWishlistProducts]);

  const addToCart = useCallback(
    async (
      product: ProductRecord,
      sizeCode: string,
      quantity = 1
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
        return { ok: false, error: "Invalid quantity requested." };
      }
      const inv = product.inventory.find((i) => i.sizeCode === sizeCode);
      const stock = inv ? inv.stockQty : 0;
      if (stock <= 0) {
        return { ok: false, error: `Size ${sizeCode} is currently out of stock.` };
      }

      trackEvent("add_to_cart", {
        productId: product.id,
        metadata: { sizeCode, quantity },
      });

      if (user) {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: product.id,
            sizeCode,
            colourName: product.colourName,
            quantity,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || "Could not add to bag." };
        }
        setCartItems(data.items || []);
        return { ok: true };
      }

      setCartItems((prev) => {
        const idx = prev.findIndex(
          (i) =>
            i.productId === product.id &&
            i.sizeCode === sizeCode &&
            i.colourName === product.colourName
        );
        let next: StoreCartItem[];
        if (idx >= 0) {
          next = prev.map((item, k) =>
            k === idx
              ? {
                  ...item,
                  quantity: Math.min(stock, item.quantity + quantity),
                  availableStock: stock,
                }
              : item
          );
        } else {
          next = [
            ...prev,
            {
              productId: product.id,
              slug: product.slug,
              skuCode: product.skuCode,
              name: product.name,
              subtitle: product.subtitle,
              sizeCode,
              colourName: product.colourName,
              swatchHex: product.swatchHex,
              gsm: product.gsm,
              fitType: product.fitType,
              primaryImage: product.primaryImage,
              priceInr: product.priceInr,
              quantity: Math.min(stock, quantity),
              availableStock: stock,
            },
          ];
        }
        writeGuestCart(next);
        return next;
      });
      return { ok: true };
    },
    [user, trackEvent]
  );

  const updateCartQty = useCallback(
    async (
      productId: number,
      sizeCode: string,
      colourName: string,
      delta: number
    ) => {
      const target = cartItems.find(
        (i) =>
          i.productId === productId &&
          i.sizeCode === sizeCode &&
          i.colourName === colourName
      );
      if (!target) return;
      const nextQty = Math.max(0, Math.min(target.availableStock || 20, target.quantity + delta));

      if (user) {
        const res = await fetch("/api/cart", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId,
            sizeCode,
            colourName,
            quantity: nextQty,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setCartItems(data.items || []);
        }
        return;
      }

      setCartItems((prev) => {
        const next = prev
          .map((item) =>
            item.productId === productId &&
            item.sizeCode === sizeCode &&
            item.colourName === colourName
              ? { ...item, quantity: nextQty }
              : item
          )
          .filter((item) => item.quantity > 0);
        writeGuestCart(next);
        return next;
      });
    },
    [cartItems, user]
  );

  const removeFromCart = useCallback(
    async (productId: number, sizeCode: string, colourName: string) => {
      if (user) {
        const url = `/api/cart?productId=${productId}&sizeCode=${encodeURIComponent(
          sizeCode
        )}&colourName=${encodeURIComponent(colourName)}`;
        const res = await fetch(url, { method: "DELETE" });
        if (res.ok) {
          const data = await res.json();
          setCartItems(data.items || []);
        }
        return;
      }

      setCartItems((prev) => {
        const next = prev.filter(
          (i) =>
            !(
              i.productId === productId &&
              i.sizeCode === sizeCode &&
              i.colourName === colourName
            )
        );
        writeGuestCart(next);
        return next;
      });
    },
    [user]
  );

  const clearCart = useCallback(async () => {
    if (user) {
      await fetch("/api/cart?clear=1", { method: "DELETE" });
      setCartItems([]);
      return;
    }
    localStorage.removeItem(GUEST_CART_KEY);
    setCartItems([]);
  }, [user]);

  const toggleWishlist = useCallback(
    async (product: ProductRecord) => {
      const currentlySaved = wishlistIds.includes(product.id);
      if (!currentlySaved) {
        trackEvent("wishlist_add", { productId: product.id });
      }

      if (user) {
        const res = await fetch("/api/wishlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: product.id, action: "toggle" }),
        });
        if (res.ok) {
          const data = await res.json();
          setWishlistIds(data.productIds || []);
          setWishlistProducts(data.products || []);
        }
        return;
      }

      const nextIds = currentlySaved
        ? wishlistIds.filter((id) => id !== product.id)
        : [product.id, ...wishlistIds];
      setWishlistIds(nextIds);
      writeGuestWishlistIds(nextIds);
      if (currentlySaved) {
        setWishlistProducts((prev) => prev.filter((p) => p.id !== product.id));
      } else {
        setWishlistProducts((prev) => [product, ...prev.filter((p) => p.id !== product.id)]);
      }
    },
    [wishlistIds, user, trackEvent]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCartItems([]);
    setWishlistIds([]);
    setWishlistProducts([]);
  }, []);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      authLoading,
      cartItems,
      cartCount,
      cartOpen,
      setCartOpen,
      wishlistIds,
      wishlistProducts,
      refreshAuthAndData,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      logout,
      trackEvent,
      getSessionId,
    }),
    [
      user,
      authLoading,
      cartItems,
      cartCount,
      cartOpen,
      wishlistIds,
      wishlistProducts,
      refreshAuthAndData,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      logout,
      trackEvent,
      getSessionId,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      <Suspense fallback={null}>
        <PageViewTracker trackEvent={trackEvent} />
      </Suspense>
      {children}
    </StoreContext.Provider>
  );
}

function PageViewTracker({
  trackEvent,
}: {
  trackEvent: StoreContextValue["trackEvent"];
}) {
  const pathname = usePathname();
  const lastTrackedPathRef = useRef<string>("");

  useEffect(() => {
    if (!pathname || pathname === lastTrackedPathRef.current) return;
    lastTrackedPathRef.current = pathname;
    if (!pathname.startsWith("/admin")) {
      trackEvent("page_view", { pagePath: pathname });
    }
  }, [pathname, trackEvent]);

  return null;
}
