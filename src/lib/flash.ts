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
