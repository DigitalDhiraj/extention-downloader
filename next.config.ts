import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Some previews show the site in an anonymous frame. The browser then treats the site's own API
        // as another website and hides the answers. The API only returns public data and never uses
        // cookies, so letting those frames read it is safe. Other websites still can't.
        source: "/api/:path*",
        has: [{ type: "header", key: "origin", value: "null" }],
        headers: [
          { key: "Access-Control-Allow-Origin", value: "null" },
          { key: "Access-Control-Expose-Headers", value: "Content-Disposition" },
        ],
      },
    ];
  },
};

export default nextConfig;
