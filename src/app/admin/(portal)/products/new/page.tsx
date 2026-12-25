import Link from "next/link";
import { usesVercelBlob } from "@/lib/storage";
import { adminSourceLabels, getSettings } from "@/lib/settings";
import { createProduct } from "../actions";
import { getProductFormOptions } from "../form-data";
import { ProductForm } from "../ProductForm";

export const metadata = { title: "Add a product" };

export default async function NewProductPage() {
  const [options, settings] = await Promise.all([getProductFormOptions(), getSettings()]);
  return (
    <>
      <div className="breadcrumbs">
        <Link href="/admin/products">Products</Link>
      </div>
      <div className="page-head">
        <h1>Add a product</h1>
      </div>
      <ProductForm
        action={createProduct}
        initial={{
          name: "", slug: "", sku: "", description: "", specs: "", productType: "", brandId: "", seriesId: "",
          price: "", compareAtPrice: "", stock: "0", status: "DRAFT", featured: false, discountable: true, lowStockAlert: "", source: "OFFICIAL", categoryIds: [],
        }}
        {...options}
        currency={settings.currency}
        sourceLabels={adminSourceLabels(settings)}
        withImages={!usesVercelBlob()}
        submitLabel="Save product"
      />
    </>
  );
}
