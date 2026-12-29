"use client";

import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { useActionState } from "react";
import { importProducts, type ImportState } from "./actions";

export function ImportForm() {
  const [state, action] = useActionState<ImportState, FormData>(importProducts, {});
  const r = state.report;
  const errors = r?.rows.filter((x) => x.action === "error") ?? [];
  return (
    <>
      <form action={action} className="card">
        <h2>{state.fileText ? "Check the results, then import" : "Choose a file"}</h2>
        {state.error && (
          <div className="notice notice-error" role="alert">
            {state.error}
          </div>
        )}
        {state.fileText ? (
          <>
            <input type="hidden" name="fileText" value={state.fileText} />
            <input type="hidden" name="fileName" value={state.fileName} />
            <input type="hidden" name="mode" value="apply" />
            <p>
              File: <strong>{state.fileName}</strong>
            </p>
          </>
        ) : (
          <div className="field">
            <label htmlFor="csv-file">
              Spreadsheet saved as CSV <span className="hint">Up to 2,000 products, 4 MB</span>
            </label>
            <input id="csv-file" name="file" type="file" accept=".csv,text/csv" required />
            <input type="hidden" name="mode" value="check" />
          </div>
        )}
        <div className="actions">
          {state.fileText ? (
            <>
              <SubmitButton className="btn btn-primary" disabled={!r || r.created + r.updated === 0} busyText="Importing">
                {`Import ${r ? r.created + r.updated : 0} products`}
              </SubmitButton>
              <Link href="/admin/products/import" className="btn">
                Choose another file
              </Link>
            </>
          ) : (
            <SubmitButton className="btn btn-primary" busyText="Checking">
              Check file
            </SubmitButton>
          )}
        </div>
        <p className="muted">Nothing is saved until you press Import.</p>
      </form>

      {r && (
        <section className="card" aria-live="polite" aria-labelledby="result-heading">
          <h2 id="result-heading">{state.applied ? "Import finished" : "What will happen"}</h2>
          <ul>
            <li>
              {r.created} new {r.created === 1 ? "product" : "products"}
              {state.applied ? " added" : " to add"}
            </li>
            <li>
              {r.updated} existing {r.updated === 1 ? "product" : "products"} (matched by SKU){state.applied ? " updated" : " to update"}
            </li>
            {r.newBrands.length > 0 && <li>New brands: {r.newBrands.join(", ")}</li>}
            {r.newSeries.length > 0 && <li>New series: {r.newSeries.join(", ")}</li>}
            <li>{r.failed} {r.failed === 1 ? "row" : "rows"} with problems (skipped)</li>
          </ul>
          {errors.length > 0 && (
            <div className="table-wrap">
              <table>
                <caption className="visually-hidden">Rows with problems</caption>
                <thead>
                  <tr>
                    <th scope="col">Row</th>
                    <th scope="col">Product</th>
                    <th scope="col">Problem</th>
                  </tr>
                </thead>
                <tbody>
                  {errors.map((e) => (
                    <tr key={e.line}>
                      <td>{e.line}</td>
                      <td>{e.name || "(no name)"}</td>
                      <td>{e.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {state.applied && (
            <p>
              <Link href="/admin/products">Go to products</Link> to add photos.
            </p>
          )}
        </section>
      )}
    </>
  );
}
