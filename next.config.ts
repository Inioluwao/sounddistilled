import type { NextConfig } from "next";

// The original static site lives in public/legacy-site/. These rewrites keep it
// at the same addresses it has today (/, /index.html, /Contact.html, /imgs/...)
// until the new storefront replaces it.
const LEGACY = "/legacy-site";

// Launch switch: set USE_NEW_HOME_PAGE=true in Vercel and redeploy to make the new store
// home page (now at /home) the front page. Until then "/" shows the original site.
const NEW_HOME = process.env.USE_NEW_HOME_PAGE === "true";

const nextConfig: NextConfig = {
  // The admin Help page reads the client's guide from docs/ at request time.
  outputFileTracingIncludes: { "/admin/help": ["./docs/ADMIN-GUIDE.md"] },
  experimental: {
    serverActions: {
      // Local development uploads photos through server actions. On Vercel,
      // photos go straight to Vercel Blob instead (Vercel caps requests at 4.5 MB).
      bodySizeLimit: "60mb",
    },
  },
  async rewrites() {
    return {
      beforeFiles: [
        ...(NEW_HOME
          ? [
              { source: "/", destination: "/home" },
              { source: "/index.html", destination: "/home" },
            ]
          : [
              { source: "/", destination: `${LEGACY}/index.html` },
              { source: "/index.html", destination: `${LEGACY}/index.html` },
            ]),
        { source: "/Contact.html", destination: `${LEGACY}/Contact.html` },
        { source: "/style.css", destination: `${LEGACY}/style.css` },
        { source: "/imgs/:path*", destination: `${LEGACY}/imgs/:path*` },
        { source: "/favicon_io/:path*", destination: `${LEGACY}/favicon_io/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
