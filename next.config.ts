import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // importar webinário com inscritos manda o JSON inteiro numa server action
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
  serverExternalPackages: ["@node-rs/argon2", "nodemailer"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
