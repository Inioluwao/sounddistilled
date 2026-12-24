import Link from "next/link";
import { requireProductAccess } from "@/lib/auth";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Import products" };

export default async function ImportPage() {
  await requireProductAccess();
  return (
    <>
      <div className="breadcrumbs">
        <Link href="/admin/products">Products</Link>
      </div>
      <div className="page-head">
        <h1>Import products from a spreadsheet</h1>
      </div>
      <section className="card">
        <h2>How it works</h2>
        <ol>
          <li>
            <a href="/api/admin/products-csv?template=1">Download the template</a>, or{" "}
            <a href="/api/admin/products-csv">download all current products</a> to edit them.
          </li>
          <li>Fill it in with Excel or Google Sheets, one product per row, and save it as CSV.</li>
          <li>Upload it below. You&apos;ll see what will change before anything is saved.</li>
        </ol>
        <ul className="muted">
          <li>A row whose SKU matches an existing product updates that product. Other rows add new products.</li>
          <li>Prices are plain amounts, like 150000 or 150000.50. Status is draft or published.</li>
          <li>Source is official or non-official (the black market line).</li>
          <li>Categories use the full path, like Speakers &gt; Active &gt; Touring. Separate several with |.</li>
          <li>Options (colours, lengths and so on) are set on each product page, not in the spreadsheet. For a product with options, the stock column is ignored.</li>
          <li>Specifications go in one cell as Label: value pairs separated by ; like Power: 1000 W ; Weight: 18 kg.</li>
          <li>Brands and series that don&apos;t exist yet are created. Photos are added afterwards on each product.</li>
        </ul>
      </section>
      <ImportForm />
    </>
  );
}
