export const STATUS_LABELS: Record<string, string> = {
  PENDING: "New",
  PROCESSING: "Being prepared",
  SHIPPED: "Sent out",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
export const PAYMENT_LABELS: Record<string, string> = { UNPAID: "Not paid", PAID: "Paid", REFUNDED: "Refunded" };

/** Item rows on the "Enter an order" form. */
export const MANUAL_ROWS = 8;
