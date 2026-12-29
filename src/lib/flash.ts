import { BANK_DETAILS_EDITOR_EMAIL } from "./bank-details";

// Fixed messages shown after an action redirects back with ?msg= or ?error=.
// Only known keys are shown, so nothing from the address bar is ever printed on the page.
const MESSAGES: Record<string, string> = {
  created: "Saved.",
  saved: "Changes saved.",
  deleted: "Deleted.",
  "product-created": "Product created. You can add more photos and details below.",
  "product-deleted": "Product deleted.",
  "prices-saved": "Location prices saved.",
  "user-created": "User added. They can now sign in with that email and password.",
  "user-deleted": "User removed.",
  "bulk-published": "The selected products are now published in the shop.",
  "bulk-drafted": "The selected products are now drafts and hidden from the shop.",
  "bulk-deleted": "The selected products were deleted.",
  "product-duplicated": "Copy made as a draft. Change the name, add photos, then publish it.",
  "rights-saved": "Permissions saved.",
  "role-saved": "Role saved.",
  "site-off": "The public site is off. Shop pages now show 404, and other users are signed out.",
  "site-on": "The public site is back on.",
  "home-new": "The new store home page is now the front page (other servers follow within about 15 seconds).",
  "home-old": "The old site is the front page again.",
  "user-disabled": "Account disabled. That person has been signed out and can't sign in.",
  "user-enabled": "Account turned back on. They can sign in again.",
  "review-approve": "Review approved. It now shows on the product page.",
  "review-hide": "Review hidden from the shop. It's back under Waiting for approval.",
  "review-delete": "Review deleted.",
  "order-entered": "Order saved, and its items taken out of stock.",
  "options-saved": "Options saved. The product's stock is now the total of its options.",
  "policy-saved": "Page saved. It now shows in the shop footer.",
  "policy-removed": "Page removed from the shop.",
  "password-changed": "Password changed. Anyone signed in with the old password has been signed out.",
};

const ERRORS: Record<string, string> = {
  "name-required": "Please enter a name.",
  "name-taken": "That name is already used. Choose another.",
  "has-children": "This category has sub-categories. Move or delete them first.",
  "has-products": "Products still use this. Move them to another one first.",
  "bad-parent": "A category can't be placed inside itself or one of its own sub-categories.",
  "code-required": "Please enter a short code.",
  "code-taken": "That code is already used.",
  "bad-price": "One of the prices isn't a valid amount. Use numbers like 150000 or 150000.50.",
  "not-found": "That item no longer exists.",
  "bad-email": "Please enter a valid email address.",
  "email-taken": "There is already a user with that email.",
  "short-password": "Use a password of at least 10 characters.",
  "password-mismatch": "The two passwords don't match.",
  "wrong-password": "Your current password isn't right.",
  "delete-self": "You can't remove your own account while signed in.",
  "last-user": "You can't remove the only user.",
  "none-selected": "Tick at least one product first.",
  "option-name": "Every option needs a name, like Black or 10 m.",
  "option-stock": "Option stock must be a whole number, 0 or more.",
  "option-sku": "Each option SKU must be different, and not used by another product.",
  "too-many-options": "A product can have up to 50 options.",
  "bad-url": "Social page addresses must start with https://, for example https://instagram.com/yourshop.",
  "policy-placeholders": "Fill in every part in [[double brackets]] first, then save again.",
  "not-allowed": "Your account doesn't have permission to do that. Ask the store owner.",
  "bank-locked": `Nothing was saved: your account can't change the bank details. Only ${BANK_DETAILS_EDITOR_EMAIL} can.`,
  "bank-account-owner-only": "Only the store owner can add or manage that account, because it can change the bank details.",
  "owner-only": "Only the store owner can do that.",
  "staff-only-products": "Your account is a Staff account, so it can only work on products, categories, brands and series, and enter sales.",
  "confirm-site-off": "Type TURN OFF in the box to turn the site off.",
  "outranks-you": "That user has a permission you don't have, so you can't change or remove them.",
  "bad-status": "That status isn't one of the choices.",
  "code-format": "Use 3 to 40 letters, numbers, - or _ for the code, with no spaces.",
  "bad-percent": "A percentage must be a whole number from 1 to 100.",
  "bad-max-uses": "The use limit must be a whole number, or empty for no limit.",
  "bad-date": "One of the dates isn't valid.",
};

export function flashFrom(params: Record<string, string | string[] | undefined>) {
  const msg = typeof params.msg === "string" ? MESSAGES[params.msg] : undefined;
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  return { msg, error };
}
