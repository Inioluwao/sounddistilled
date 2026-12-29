import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";
import { Flash } from "@/components/Flash";
import { CURRENCIES, getSettings, SOCIAL_LINKS } from "@/lib/settings";
import { saveSettings } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const settings = await getSettings();
  return (
    <>
      <div className="page-head">
        <h1>Settings</h1>
      </div>
      <Flash params={params} />
      <form action={saveSettings} className="card">
        <h2>Basic</h2>
        <p className="card-note">What most shops change: money, payment and what shoppers see on every page.</p>
        <h3>Currency</h3>
        <p className="card-note">
          Prices are typed and shown in this currency. Switching it doesn&apos;t convert prices you have already entered.
        </p>
        <div className="field">
          <label htmlFor="currency">Shop currency</label>
          <select id="currency" name="currency" defaultValue={settings.currency}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <h3>Shop announcement</h3>
        <div className="field">
          <label htmlFor="announcement">
            Line at the top of every shop page <span className="hint">Optional, up to 120 characters. Leave empty to show nothing.</span>
          </label>
          <input id="announcement" name="announcement" type="text" maxLength={120} defaultValue={settings.announcement} placeholder="e.g. Free delivery in Lagos this week" />
        </div>
        <h3 id="social">Social pages</h3>
        <p className="card-note">Shown as links in the shop footer. Leave empty to hide.</p>
        <div className="field-row">
          {SOCIAL_LINKS.map((s) => (
            <div className="field" key={s.key}>
              <label htmlFor={s.key}>{s.label} address</label>
              <input id={s.key} name={s.key} type="url" inputMode="url" maxLength={120} defaultValue={settings[s.key]} placeholder="https://" />
            </div>
          ))}
        </div>
        <h3>Bank transfer details</h3>
        <p className="card-note">
          Shown to customers who choose bank transfer at checkout. Leave the account number empty to turn bank transfer off.
        </p>
        <div className="field-row">
          <div className="field">
            <label htmlFor="bankName">Bank</label>
            <input id="bankName" name="bankName" type="text" defaultValue={settings.bankName} />
          </div>
          <div className="field">
            <label htmlFor="bankAccountName">Account name</label>
            <input id="bankAccountName" name="bankAccountName" type="text" defaultValue={settings.bankAccountName} />
          </div>
          <div className="field">
            <label htmlFor="bankAccountNumber">Account number</label>
            <input id="bankAccountNumber" name="bankAccountNumber" type="text" inputMode="numeric" defaultValue={settings.bankAccountNumber} />
          </div>
        </div>
        <details className="accordion settings-advanced">
          <summary>Advanced</summary>
          <div className="accordion-body">
            <p className="card-note">Things you rarely need to change.</p>
        <h3>Product source labels</h3>
        <p className="card-note">What the shop shows for where a product comes from.</p>
        <div className="field-row">
          <div className="field">
            <label htmlFor="officialLabel">Products from official stores</label>
            <input id="officialLabel" name="officialLabel" type="text" defaultValue={settings.officialLabel} />
          </div>
          <div className="field">
            <label htmlFor="nonOfficialLabel">
              Products not from official stores <span className="hint">The admin adds "(black market)" after this; the shop shows it as written.</span>
            </label>
            <input id="nonOfficialLabel" name="nonOfficialLabel" type="text" defaultValue={settings.nonOfficialLabel} />
          </div>
        </div>
        <h3>Customer reviews</h3>
        <div className="field field-check">
          <input id="reviewsEnabled" name="reviewsEnabled" type="checkbox" value="yes" defaultChecked={settings.reviewsEnabled === "yes"} />
          <label htmlFor="reviewsEnabled">
            Let shoppers review products <span className="hint">Reviews show on the product page only after you approve them in Reviews.</span>
          </label>
        </div>
        <h3>Discount codes</h3>
        <div className="field field-check">
          <input id="discountsEnabled" name="discountsEnabled" type="checkbox" value="yes" defaultChecked={settings.discountsEnabled === "yes"} />
          <label htmlFor="discountsEnabled">
            Use discount codes{" "}
            <span className="hint">
              Shows the discount code box in the cart and the Discounts page here. Untick to hide both; codes you made are kept for when you turn it back on. Each
              product can also be left out of codes (product form, More settings).
            </span>
          </label>
        </div>
        <h3>Low stock alerts</h3>
        <div className="field">
          <label htmlFor="lowStockDefault">
            Email the shop when a product falls to this many or fewer{" "}
            <span className="hint">0 = no alert unless a product sets its own level. Products and options can set their own level. The dashboard lists them too.</span>
          </label>
          <input id="lowStockDefault" name="lowStockDefault" type="number" min={0} max={10000} inputMode="numeric" defaultValue={settings.lowStockDefault} className="input-short" />
        </div>
          </div>
        </details>
        <SubmitButton className="btn btn-primary">
          Save settings
        </SubmitButton>
      </form>
    </>
  );
}
