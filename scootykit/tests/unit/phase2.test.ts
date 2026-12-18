import { beforeEach, describe, expect, it } from "vitest";
import { addToCart, cartStore, freshItems, lineKey, refreshCartLines, removeFromCart, setQuantity, toCartItem, toOrderItems } from "@/lib/client/cart-store";
import { orderErrorMessage } from "@/lib/commerce/errors";
import { ORDER_STATUSES, ORDER_STATUS_LABEL } from "@/lib/commerce/status";
import {
  cartLineSchema,
  homepageSchema,
  imageUploadSchema,
  newsletterSchema,
  orderUpdateSchema,
  unsubscribeSchema,
  variantsSchema,
} from "@/lib/validation/schemas";
import type { ProductSummary, ProductVariant } from "@/types";

const P1 = "11111111-1111-4111-8111-111111111111";
const V1 = "22222222-2222-4222-8222-222222222222";
const V2 = "33333333-3333-4333-8333-333333333333";

const small: ProductVariant = { id: V1, name: "Size M", price: null, stock: 3, sort_order: 0 };
const large: ProductVariant = { id: V2, name: "Size L", price: 4200, stock: 0, sort_order: 1 };
const helmet: ProductSummary = {
  id: P1,
  name: "Test Helmet",
  slug: "test-helmet",
  price: 4000,
  sale_price: 3600,
  stock: 3,
  is_featured: false,
  short_description: "",
  image: null,
  category: null,
  variants: [small, large],
};

describe("cart lines with options", () => {
  beforeEach(() => cartStore.set([]));

  it("keys a line by product and option", () => {
    expect(lineKey({ productId: P1, variantId: V1 })).toBe(`${P1}:${V1}`);
    expect(lineKey({ productId: P1, variantId: null })).toBe(`${P1}:`);
    expect(lineKey({ productId: P1 })).toBe(`${P1}:`);
  });

  it("uses the option's own price and stock, or the product's when the option has none", () => {
    const m = toCartItem(helmet, small);
    expect([m.price, m.salePrice, m.stock, m.variantName]).toEqual([4000, 3600, 3, "Size M"]);
    const l = toCartItem(helmet, large);
    expect([l.price, l.salePrice, l.stock]).toEqual([4200, null, 0]);
  });

  it("keeps separate lines per option and never exceeds the option's stock", () => {
    addToCart(toCartItem(helmet, small), 2);
    const r = addToCart(toCartItem(helmet, small), 5);
    expect(r).toEqual({ added: 1, capped: true });
    expect(addToCart(toCartItem(helmet, large), 1).added).toBe(0); // option sold out
    expect(cartStore.get()).toHaveLength(1);
    expect(cartStore.get()[0].quantity).toBe(3);
    setQuantity(lineKey({ productId: P1, variantId: V1 }), -4);
    expect(cartStore.get()[0].quantity).toBe(1); // never negative or zero; removing is a separate action
  });

  it("sends the option with each order line", () => {
    addToCart(toCartItem(helmet, small), 1);
    expect(toOrderItems(cartStore.get())).toEqual([{ product_id: P1, variant_id: V1, quantity: 1 }]);
    removeFromCart(lineKey({ productId: P1, variantId: V1 }));
    expect(cartStore.get()).toEqual([]);
  });

  it("drops lines whose product or option is gone, or that lost their option", () => {
    const lines = [
      { productId: P1, variantId: V1 },
      { productId: P1, variantId: null }, // product now has options: the plain line is no longer valid
      { productId: P1, variantId: "44444444-4444-4444-8444-444444444444" },
      { productId: "55555555-5555-4555-8555-555555555555", variantId: null },
    ];
    const fresh = freshItems(lines, [helmet]);
    expect(fresh.map((f) => f.variantId)).toEqual([V1]);
    const plain = freshItems([{ productId: P1, variantId: V1 }], [{ ...helmet, variants: [] }]);
    expect(plain).toEqual([]);
  });

  it("refreshes price and clamps quantity to fresh stock", () => {
    addToCart(toCartItem(helmet, small), 3);
    refreshCartLines([{ ...toCartItem(helmet, small), stock: 1, price: 4100 }]);
    expect(cartStore.get()[0]).toMatchObject({ quantity: 1, price: 4100 });
  });
});

describe("phase 2 schemas", () => {
  it("cart lines may name an option, which must be a uuid", () => {
    expect(cartLineSchema.safeParse({ product_id: P1, variant_id: V1, quantity: 1 }).success).toBe(true);
    expect(cartLineSchema.safeParse({ product_id: P1, quantity: 1 }).success).toBe(true);
    expect(cartLineSchema.safeParse({ product_id: P1, variant_id: "x", quantity: 1 }).success).toBe(false);
    expect(cartLineSchema.safeParse({ product_id: P1, quantity: -1 }).success).toBe(false);
  });

  it("options: unique names, positive prices, at most 30", () => {
    const opt = (name: string, price: number | null = null) => ({ name, sku: "", price, is_active: true });
    expect(variantsSchema.safeParse([opt("S"), opt("M", 4500)]).success).toBe(true);
    expect(variantsSchema.safeParse([opt("S"), opt("s")]).success).toBe(false);
    expect(variantsSchema.safeParse([opt("S", 0)]).success).toBe(false);
    expect(variantsSchema.safeParse([opt(" ")]).success).toBe(false);
    expect(variantsSchema.safeParse(Array.from({ length: 31 }, (_, i) => opt(`O${i}`))).success).toBe(false);
  });

  it("image uploads: public storage only for owned or licensed photos", () => {
    expect(imageUploadSchema.safeParse({ destination: "review", rights_status: "unreviewed" }).success).toBe(true);
    expect(imageUploadSchema.safeParse({ destination: "public", rights_status: "owned" }).success).toBe(true);
    expect(imageUploadSchema.safeParse({ destination: "public", rights_status: "licensed" }).success).toBe(true);
    expect(imageUploadSchema.safeParse({ destination: "public", rights_status: "unreviewed" }).success).toBe(false);
  });

  it("homepage: fixed card counts and valid slugs", () => {
    const four = ["a-a", "b-b", "c-c", "d-d"].map((slug) => ({ slug }));
    const six = ["a", "b", "c", "d", "e", "f"].map((slug) => ({ slug }));
    expect(homepageSchema.safeParse({}).success).toBe(true);
    expect(homepageSchema.safeParse({ essentials: four, showcase: six, gps_spotlight_slug: "gps-tracker" }).success).toBe(true);
    expect(homepageSchema.safeParse({ essentials: four.slice(0, 3) }).success).toBe(false);
    expect(homepageSchema.safeParse({ showcase: [...six, { slug: "g" }] }).success).toBe(false);
    expect(homepageSchema.safeParse({ gps_spotlight_slug: "../etc" }).success).toBe(false);
    expect(homepageSchema.safeParse({ featured_slugs: Array.from({ length: 9 }, (_, i) => `p${i}`) }).success).toBe(false);
  });

  it("order update: returned status, safe tracking numbers", () => {
    const base = { order_id: P1, status: "shipped", payment_status: "unpaid", note: "", courier: "TCS", tracking_number: "TCS-123/45", restock: true, reason: "" };
    expect(orderUpdateSchema.safeParse(base).success).toBe(true);
    expect(orderUpdateSchema.safeParse({ ...base, status: "returned" }).success).toBe(true);
    expect(orderUpdateSchema.safeParse({ ...base, tracking_number: "<script>" }).success).toBe(false);
    expect(ORDER_STATUSES).toContain("returned");
    expect(ORDER_STATUS_LABEL.returned).toBe("Returned");
  });

  it("newsletter: emails are normalised so duplicates match; unsubscribe needs a token", () => {
    const r = newsletterSchema.safeParse({ email: "  Rider@Example.COM " });
    expect(r.success && r.data.email).toBe("rider@example.com");
    expect(unsubscribeSchema.safeParse({ token: V1 }).success).toBe(true);
    expect(unsubscribeSchema.safeParse({ token: "anything" }).success).toBe(false);
  });

  it("explains ordering errors without internals", () => {
    expect(orderErrorMessage("ORDERING_DISABLED")).toMatch(/hasn't opened/);
    expect(orderErrorMessage("VARIANT_REQUIRED:Test Helmet")).toMatch(/option|size|choose/i);
  });
});
