import { revalidatePath } from "next/cache";

/**
 * Revalidates public storefront pages so live inventory counts (e.g. "X Left"
 * and "Out of Stock") reflect completed purchases and stock adjustments cleanly.
 */
export function revalidateStorefrontInventory(): void {
  try {
    revalidatePath("/");
    revalidatePath("/shop");
    revalidatePath("/products/[slug]", "page");
  } catch {
    // No-op when invoked outside a Next.js request lifecycle
  }
}
