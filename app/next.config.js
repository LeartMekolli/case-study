/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: { root: __dirname },
  reactStrictMode: true,
  allowedDevOrigins: ["*.ngrok-free.dev"],
};

module.exports = nextConfig;
