/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/+$/, "");
    if (!apiProxyTarget) {
      return [];
    }

    return [
      {
        source: "/api/:path*",
        destination: `${apiProxyTarget}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
