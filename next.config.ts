import type { NextConfig } from "next";

// The original static site lives in public/legacy-site/. These rewrites keep it at its old addresses
// (/, /index.html, /Contact.html, /imgs/...). They only show when the owner puts the old site back from the Launch
// checklist: until then src/proxy.ts answers the first three with the new store pages.
const LEGACY = "/legacy-site";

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
        { source: "/", destination: `${LEGACY}/index.html` },
        { source: "/index.html", destination: `${LEGACY}/index.html` },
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
