import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { ADMIN_PAGE_SIZE, AdminPager, pageFrom } from "@/components/AdminPager";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { moderateReview } from "./actions";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const show = params.show === "approved" ? "APPROVED" : "PENDING";
  const page = pageFrom(params);
  const where = { status: show };
  const [settings, total, reviews, waiting] = await Promise.all([
    getSettings(),
    db.review.count({ where }),
    db.review.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE, include: { product: { select: { name: true, slug: true } } } }),
    db.review.count({ where: { status: "PENDING" } }),
  ]);
  return (
    <>
      <div className="page-head">
        <h1>Reviews</h1>
      </div>
      <Flash params={params} />
      {settings.reviewsEnabled !== "yes" && (
        <p className="notice notice-info">
          Reviews are turned off, so shoppers can&apos;t write them and none show in the shop. Turn them on in <Link href="/admin/settings">Settings</Link>.
        </p>
      )}
      <nav className="actions" aria-label="Filter reviews" style={{ marginBottom: 16 }}>
        <Link href="/admin/reviews" aria-current={show === "PENDING" ? "page" : undefined} className="btn btn-small">
          Waiting for approval ({waiting})
        </Link>
        <Link href="/admin/reviews?show=approved" aria-current={show === "APPROVED" ? "page" : undefined} className="btn btn-small">
          Approved
        </Link>
      </nav>
      <AdminPager basePath="/admin/reviews" params={params} page={page} total={total} noun="reviews" />
      <section className="card">
        {reviews.length === 0 ? (
          <p className="muted">{show === "PENDING" ? "No reviews waiting." : "No approved reviews yet."}</p>
        ) : (
          <ul className="review-list">
            {reviews.map((r) => (
              <li key={r.id} className="review">
                <p>
                  <strong>
                    {r.rating} of 5 stars
                  </strong>{" "}
                  for <Link href={`/shop/product/${r.product.slug}`}>{r.product.name}</Link> by {r.name},{" "}
                  <span className="muted">{r.createdAt.toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric" })}</span>
                </p>
                <p>{r.body}</p>
                <div className="actions">
                  {r.status === "PENDING" ? (
                    <form action={moderateReview.bind(null, r.id, "approve")}>
                      <SubmitButton className="btn btn-small btn-primary" busyText="Approving">
                        Approve<span className="visually-hidden"> review by {r.name}</span>
                      </SubmitButton>
                    </form>
                  ) : (
                    <form action={moderateReview.bind(null, r.id, "hide")}>
                      <SubmitButton className="btn btn-small" busyText="Hiding">
                        Hide<span className="visually-hidden"> review by {r.name}</span>
                      </SubmitButton>
                    </form>
                  )}
                  <form action={moderateReview.bind(null, r.id, "delete")}>
                    <SubmitButton className="btn btn-small btn-danger" busyText="Deleting">
                      Delete<span className="visually-hidden"> review by {r.name}</span>
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
