"use server";

import { cookies } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { checkLowStock } from "@/lib/low-stock";
import { ensureVisitorId, logEvents, visitorId } from "@/lib/suggestions";
import { randomBytes } from "node:crypto";
import { lineKey, loadCart, MAX_QTY, readCartCookie, writeCartCookie } from "@/lib/cart";
import { availableMethods, paymentTestMode, type PaymentMethod } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { sendOrderPlacedEmails } from "@/lib/email";
import { getCurrentCustomer } from "@/lib/customer";
import { codeProblem, discountAmount, DISCOUNT_COOKIE, discountsOn, normCode } from "@/lib/discounts";
import { getShopperRegion, REGION_COOKIE } from "@/lib/storefront";
import { orderForCustomer } from "@/lib/order-access";

/** Remember the shopper's location so prices for that place are shown. */
export async function setRegion(formData: FormData) {
  const code = String(formData.get("region") ?? "");
  const back = String(formData.get("back") ?? "/shop");
  const store = await cookies();
  const region = code ? await db.region.findFirst({ where: { code, active: true } }) : null;
  if (region) store.set(REGION_COOKIE, region.code, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  else store.delete(REGION_COOKIE);
  // Only go back to a page on this site.
  redirect(back.startsWith("/") && !back.startsWith("//") ? back : "/shop");
}

const safeBack = (back: FormDataEntryValue | null, fallback: string) => {
  const b = String(back ?? "");
  return b.startsWith("/") && !b.startsWith("//") ? b : fallback;
};

export async function addToCart(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const qty = Math.max(1, Math.min(MAX_QTY, Number.parseInt(String(formData.get("quantity") ?? "1"), 10) || 1));
  const variantId = String(formData.get("variantId") ?? "");
  const back = safeBack(formData.get("back"), "/shop");
  const product = await db.product.findFirst({
    where: { id: productId, status: "PUBLISHED" },
    select: { id: true, stock: true, variants: { select: { id: true, stock: true } } },
  });
  if (!product) redirect(back);
  // A product with options needs one chosen; its stock is that option's stock.
  const variant = product!.variants.length ? product!.variants.find((v) => v.id === variantId) : undefined;
  if (product!.variants.length && !variant) redirect(`${back}${back.includes("?") ? "&" : "?"}option=required`);
  const stock = variant ? variant.stock : product!.stock;
  if (stock <= 0) redirect(back);
  const entry = variant ? { p: productId, v: variant.id } : { p: productId };
  const cart = await readCartCookie();
  const line = cart.find((e) => lineKey(e) === lineKey(entry));
  if (line) line.q = Math.min(line.q + qty, MAX_QTY, stock);
  else cart.push({ ...entry, q: Math.min(qty, stock) });
  await writeCartCookie(cart);
  await logEvents(await ensureVisitorId(), "CART", [product!.id]);
  redirect("/shop/cart?added=1");
}

export async function updateCart(formData: FormData) {
  const cart = await readCartCookie();
  const next = cart
    .map((e) => ({ ...e, q: Math.min(MAX_QTY, Number.parseInt(String(formData.get(`qty-${lineKey(e)}`) ?? e.q), 10)) }))
    .filter((e) => Number.isInteger(e.q) && e.q > 0);
  await writeCartCookie(next);
  redirect("/shop/cart");
}

export async function removeFromCart(key: string) {
  await writeCartCookie((await readCartCookie()).filter((e) => lineKey(e) !== key));
  redirect("/shop/cart");
}

export type CheckoutState = { error?: string; values?: Record<string, string> };

const FIELDS = ["customerName", "email", "phone", "address", "city", "notes", "paymentMethod"] as const;

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(formData.get(f) ?? "").trim()])) as Record<(typeof FIELDS)[number], string>;
  const fail = (error: string): CheckoutState => ({ error, values });
  if (!values.customerName || !values.phone || !values.address || !values.city) return fail("Please fill in your name, phone number and delivery address.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) return fail("Please enter a valid email address, so we can send your order details.");
  if (!/^[+\d][\d\s()-]{6,19}$/.test(values.phone)) return fail("Please enter a valid phone number.");

  const [settings, region, customer] = await Promise.all([getSettings(), getShopperRegion(), getCurrentCustomer()]);
  const methods = availableMethods(settings);
  const method = values.paymentMethod as PaymentMethod;
  if (!methods.includes(method)) return fail("Please choose how you'd like to pay.");

  const cart = await loadCart(region?.id ?? null);
  if (cart.lines.length === 0) return fail("Your cart is empty.");
  const short = cart.lines.find((l) => l.quantity > l.stock);
  if (short) return fail(short.stock > 0 ? `Only ${short.stock} of "${short.name}" left. Please lower the quantity.` : `"${short.name}" is now out of stock. Please remove it from your cart.`);

  // Discount code on the cart, checked again now. A code that stopped working is dropped with a message.
  // Codes switched off in Settings: any saved code is ignored.
  const typedCode = discountsOn(settings) ? normCode((await cookies()).get(DISCOUNT_COOKIE)?.value ?? "") : "";
  const code = typedCode ? await db.discountCode.findUnique({ where: { code: typedCode } }) : null;
  if (typedCode) {
    const problem = codeProblem(code, cart.eligibleSubtotal, settings.currency);
    if (problem) return fail(`${problem} Remove it in your cart to continue.`);
  }
  const discount = code ? discountAmount(code, cart.eligibleSubtotal) : 0;
  const deliveryFee = region?.deliveryFee ?? 0;

  // CARD-PAYMENTS-SWITCH: card payment test mode (only with CARD_PAYMENTS=on, never on the live site): show the payment step without saving an order or moving stock.
  if (paymentTestMode() && (method === "PAYSTACK" || method === "FLUTTERWAVE")) redirect(`/shop/pay/test?method=${method}`);

  let order;
  try {
    order = await db.$transaction(async (tx) => {
      // Count the use; a code with a limit can't be used by more orders than allowed.
      if (code) {
        const used = await tx.discountCode.updateMany({
          where: { id: code.id, active: true, ...(code.maxUses !== null ? { uses: { lt: code.maxUses } } : {}) },
          data: { uses: { increment: 1 } },
        });
        if (used.count !== 1) throw new Error("CODE");
      }
      // Take the items out of stock as the order is placed, so two people can't buy the last one.
      for (const l of cart.lines) {
        if (l.variantId) {
          // Option stock is checked; the product's total goes down with it.
          const updated = await tx.productVariant.updateMany({ where: { id: l.variantId, productId: l.productId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
          if (updated.count !== 1) throw new Error(`STOCK:${l.name}`);
          await tx.product.updateMany({ where: { id: l.productId }, data: { stock: { decrement: l.quantity } } });
        } else {
          const updated = await tx.product.updateMany({ where: { id: l.productId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
          if (updated.count !== 1) throw new Error(`STOCK:${l.name}`);
        }
      }
      return tx.order.create({
        data: {
          accessToken: randomBytes(18).toString("base64url"),
          customerId: customer?.id ?? null,
          paymentMethod: method,
          customerName: values.customerName.slice(0, 120),
          email: values.email.toLowerCase().slice(0, 200),
          phone: values.phone.slice(0, 30),
          address: values.address.slice(0, 500),
          city: values.city.slice(0, 120),
          regionId: region?.id ?? null,
          regionName: region?.name ?? null,
          notes: values.notes.slice(0, 1000) || null,
          currency: settings.currency,
          subtotal: cart.subtotal,
          // The location's delivery fee when the shop has set one; otherwise agreed with the customer later.
          deliveryFee,
          deliveryConfirmed: region?.deliveryFee != null,
          discountCode: code?.code ?? null,
          discount,
          total: cart.subtotal - discount + deliveryFee,
          items: {
            create: cart.lines.map((l) => ({ productId: l.productId, variantId: l.variantId, name: l.name, sku: l.sku, unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.lineTotal })),
          },
        },
        include: { items: true },
      });
    });
  } catch (e) {
    if (e instanceof Error && e.message === "CODE") return fail("That discount code has just been used up. Remove it in your cart to continue.");
    if (e instanceof Error && e.message.startsWith("STOCK:")) return fail(`"${e.message.slice(6)}" just sold out or has fewer left. Please check your cart.`);
    throw e;
  }
  await writeCartCookie([]);
  if (typedCode) (await cookies()).delete(DISCOUNT_COOKIE);
  // Remember a signed-in shopper's address for next time, if they hadn't saved one.
  if (customer && (!customer.address || !customer.phone)) {
    await db.customer.update({
      where: { id: customer.id },
      data: { address: customer.address ?? order.address, city: customer.city ?? order.city, phone: customer.phone ?? order.phone },
    });
  }
  const placed = order;
  after(() => sendOrderPlacedEmails(placed));
  after(() => checkLowStock(placed.items.map((i) => i.productId)));
  await logEvents(await visitorId(), "ORDER", placed.items.map((i) => i.productId));
  const orderUrl = `/shop/order/${order.id}?t=${order.accessToken}`;
  if (method === "BANK_TRANSFER") redirect(orderUrl);
  redirect(`/api/payments/start?order=${order.id}&t=${order.accessToken}`);
}

/** Save a discount code on the cart, or show why it can't be used. */
export async function applyDiscount(formData: FormData) {
  const typed = normCode(String(formData.get("code") ?? ""));
  const store = await cookies();
  if (!typed) {
    store.delete(DISCOUNT_COOKIE);
    redirect("/shop/cart");
  }
  const [settings, region] = await Promise.all([getSettings(), getShopperRegion()]);
  if (!discountsOn(settings)) redirect("/shop/cart");
  const cart = await loadCart(region?.id ?? null);
  const code = await db.discountCode.findUnique({ where: { code: typed } });
  const problem = codeProblem(code, cart.eligibleSubtotal, settings.currency);
  // Keep a code that only needs a bigger cart, so it starts working once they add more.
  if (problem && codeProblem(code, Number.MAX_SAFE_INTEGER, settings.currency)) redirect(`/shop/cart?code=invalid`);
  store.set(DISCOUNT_COOKIE, typed, { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
  redirect("/shop/cart?code=applied");
}

export async function removeDiscount() {
  (await cookies()).delete(DISCOUNT_COOKIE);
  redirect("/shop/cart");
}

/** "Buy again" on an order page: puts the order's items that can still be bought back in the cart. */
export async function buyAgain(formData: FormData) {
  const order = await orderForCustomer(String(formData.get("orderId") ?? ""), String(formData.get("t") ?? ""));
  if (!order) redirect("/shop/cart");
  const cart = await readCartCookie();
  for (const item of order!.items) {
    if (!item.productId) continue;
    const product = await db.product.findFirst({
      where: { id: item.productId, status: "PUBLISHED" },
      select: { stock: true, variants: { select: { id: true, stock: true } } },
    });
    if (!product) continue;
    const variant = product.variants.length ? product.variants.find((v) => v.id === item.variantId) : undefined;
    if (product.variants.length ? !variant : item.variantId) continue;
    const stock = variant ? variant.stock : product.stock;
    if (stock <= 0) continue;
    const entry = variant ? { p: item.productId, v: variant.id } : { p: item.productId };
    const line = cart.find((e) => lineKey(e) === lineKey(entry));
    if (line) line.q = Math.min(line.q + item.quantity, MAX_QTY, stock);
    else cart.push({ ...entry, q: Math.min(item.quantity, MAX_QTY, stock) });
  }
  await writeCartCookie(cart);
  redirect("/shop/cart?added=again");
}
