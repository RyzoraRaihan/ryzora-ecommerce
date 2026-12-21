"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Banner = { id: string; title: string; subtitle: string | null; image_url: string; link_url: string | null };

export function HeroShowcase({ banners }: { banners: Banner[] }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (banners.length < 2) return;
    const timer = window.setInterval(() => setActive((value) => (value + 1) % banners.length), 5000);
    return () => window.clearInterval(timer);
  }, [banners.length]);
  if (!banners.length) return null;
  const current = banners[active];
  const promos = banners.filter((_, index) => index !== active).slice(0, 2);
  return <section className="home-showcase container" aria-label="Featured promotions">
    <div className="showcase-main">
      <Link href={current.link_url || "#featured"} className="showcase-slide" key={current.id}>
        <img src={current.image_url} alt={current.title} loading="eager" fetchPriority="high" decoding="async" />
        <span className="showcase-shade" />
        <span className="showcase-copy"><small>RYZORA FEATURED</small><strong>{current.title}</strong>{current.subtitle && <span>{current.subtitle}</span>}<b>EXPLORE NOW ↗</b></span>
      </Link>
      {banners.length > 1 && <div className="showcase-dots">{banners.map((banner, index) => <button key={banner.id} aria-label={`Show banner ${index + 1}`} aria-current={active === index} onClick={() => setActive(index)} />)}</div>}
      {banners.length > 1 && <div className="showcase-arrows"><button aria-label="Previous banner" onClick={() => setActive((active - 1 + banners.length) % banners.length)}>‹</button><button aria-label="Next banner" onClick={() => setActive((active + 1) % banners.length)}>›</button></div>}
    </div>
    <div className="showcase-promos">{promos.map((banner) => <Link href={banner.link_url || "#featured"} key={banner.id} className="showcase-promo"><img src={banner.image_url} alt={banner.title} loading="lazy" decoding="async" /><span>{banner.title} ↗</span></Link>)}</div>
  </section>;
}
