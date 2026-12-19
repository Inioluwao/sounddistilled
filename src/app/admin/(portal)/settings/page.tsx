import { Flash } from "@/components/Flash";
import { getSettings } from "@/lib/settings";
import { saveSettings } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const settings = await getSettings();
  return (
    <>
      <div className="page-head">
        <h1>Settings</h1>
      </div>
      <Flash params={params} />
      <form action={saveSettings} className="card">
        <h2>Product source labels</h2>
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
        <button type="submit" className="btn btn-primary">
          Save settings
        </button>
      </form>
    </>
  );
}
