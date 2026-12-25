import type { NextConfig } from 'next';

const API = process.env.API_URL ?? 'http://127.0.0.1:5080';

/** เบราว์เซอร์คุยกับที่อยู่เดียว cookie จึงเป็นของเว็บนี้และไม่ต้องเปิด CORS */
const config: NextConfig = {
  reactStrictMode: true,
  turbopack: { root: __dirname },
  rewrites: async () => [{ source: '/api/:path*', destination: `${API}/api/:path*` }],
};
export default config;
