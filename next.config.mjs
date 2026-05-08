/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        source: '/api/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET,OPTIONS' },
        ],
      },
    ]
  },
  async rewrites() {
    return [
      {
        source: '/sec-api/:path*',
        destination: 'https://api.sec.or.th/:path*',
      },
      {
        source: '/coingecko/:path*',
        destination: 'https://api.coingecko.com/api/v3/:path*',
      },
    ]
  },
}

export default nextConfig
