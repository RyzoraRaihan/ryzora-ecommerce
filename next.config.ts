import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb"
    }
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "assets.gadgetandgear.com" },
      { protocol: "https", hostname: "bf1af2.akinoncloudcdn.com" },
      { protocol: "https", hostname: "brandbazaarbd.com" },
      { protocol: "https", hostname: "cdn.shopz.com.bd" },
      { protocol: "https", hostname: "cdn.zochil.shop" },
      { protocol: "https", hostname: "down-br.img.susercontent.com" },
      { protocol: "https", hostname: "down-id.img.susercontent.com" },
      { protocol: "https", hostname: "down-br.img.susercontent.com" },
      { protocol: "https", hostname: "down-vn.img.susercontent.com" },
      { protocol: "https", hostname: "extremegadgets.com.bd" },
      { protocol: "https", hostname: "images.rawpixel.com" },
      { protocol: "https", hostname: "images.squarespace-cdn.com" },
      { protocol: "https", hostname: "img.bobshop.co.za" },
      { protocol: "https", hostname: "img.drz.lazcdn.com" },
      { protocol: "https", hostname: "makhsoom.com" },
      { protocol: "https", hostname: "pinpoint-production-bucket.s3.amazonaws.com" },
      { protocol: "https", hostname: "sl-dev-s3.s3.amazonaws.com" },
      { protocol: "https", hostname: "static-01.daraz.com.bd" },
      { protocol: "https", hostname: "trustitsolutionbd.com" },
      { protocol: "https", hostname: "www.4gsm.pl" },
      { protocol: "https", hostname: "www.bai-link.com.cn" }
    ]
  }
};

export default nextConfig;
