import type { NextConfig } from "next";

// Jimmy's Split now lives inside Jimmy's Journal under /lift (owner asked, Dec 2026). Every old link goes there.
const J = "https://jimmys-journal.vercel.app";
const LIFT_PAGES = "workout|split|history|notes|calendar|settings";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/", destination: `${J}/lift`, permanent: false },
      { source: `/:page(${LIFT_PAGES})`, destination: `${J}/lift/:page`, permanent: false },
      { source: `/:page(${LIFT_PAGES})/:rest*`, destination: `${J}/lift/:page/:rest*`, permanent: false },
      { source: "/l/:token", destination: `${J}/lift/l/:token`, permanent: false },
      { source: "/conditions", destination: `${J}/lift`, permanent: false },
      { source: "/:path*", destination: `${J}/:path*`, permanent: false },
    ];
  },
};

export default nextConfig;
