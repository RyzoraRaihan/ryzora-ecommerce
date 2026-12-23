"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

type Banner = { id: string; title: string; subtitle: string | null; image_url: string; link_url: string | null };

export function HeroShowcase({ banners }: { banners: Banner[] }) {
  const [active, setActive] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  useEffect(() => {
    if (banners.length < 2 || isPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((value) => (value + 1) % banners.length), 5000);
    return () => window.clearInterval(timer);
  }, [banners.length, isPaused]);
  if (!banners.length) return null;
  const current = banners[active];
  const promos = banners.filter((_, index) => index !== active).slice(0, 2);
  return <section className="home-showcase container" aria-label="Featured promotions">
    <div className="showcase-main">
      <Link href={current.link_url || "#featured"} className="showcase-slide" key={current.id}>
        <Image src={current.image_url} alt={current.title} fill sizes="(max-width: 768px) 100vw, 72vw" quality={78} priority />
        <span className="showcase-shade" />
        <span className="showcase-copy"><small>RYZORA FEATURED</small><strong>{current.title}</strong>{current.subtitle && <span>{current.subtitle}</span>}<b>EXPLORE NOW ↗</b></span>
      </Link>
      {banners.length > 1 && <div className="showcase-dots">{banners.map((banner, index) => <button key={banner.id} aria-label={`Show banner ${index + 1}`} aria-current={active === index} onClick={() => setActive(index)} />)}</div>}
      {banners.length > 1 && <div className="showcase-arrows"><button aria-label={isPaused ? "Play automatic banner rotation" : "Pause automatic banner rotation"} onClick={() => setIsPaused((paused) => !paused)}>{isPaused ? "▶" : "Ⅱ"}</button><button aria-label="Previous banner" onClick={() => setActive((active - 1 + banners.length) % banners.length)}>‹</button><button aria-label="Next banner" onClick={() => setActive((active + 1) % banners.length)}>›</button></div>}
    </div>
    <div className="showcase-promos">{promos.map((banner) => <Link href={banner.link_url || "#featured"} key={banner.id} className="showcase-promo"><Image src={banner.image_url} alt={banner.title} fill sizes="(max-width: 768px) 50vw, 28vw" quality={72} loading="lazy" /><span>EXPLORE OFFER ↗</span></Link>)}</div>
  </section>;
  <style jsx global>{`
    .home-showcase{align-items:stretch}
    .showcase-main{min-width:0}
    .showcase-slide{isolation:isolate}
    .showcase-slide>img,.showcase-promo img{transition:transform .45s ease}
    .showcase-slide:hover>img,.showcase-promo:hover img{transform:scale(1.025)}
    .showcase-copy{right:auto}
    .showcase-arrows button{display:grid;place-items:center;line-height:1}
    .showcase-promo{display:block}
    @media(max-width:850px){
      .home-showcase{grid-template-columns:minmax(0,1fr);gap:12px}
      .showcase-slide{aspect-ratio:1.9/1}
      .showcase-promos{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;gap:12px}
      .showcase-promo{aspect-ratio:1.65/1}
    }
    @media(max-width:600px){
      .home-showcase{width:calc(100% - 24px);padding-top:10px;gap:10px}
      .showcase-slide{aspect-ratio:1.42/1;border-radius:13px}
      .showcase-slide>img{object-position:center}
      .showcase-shade{background:linear-gradient(90deg,#0009 0%,#0005 55%,#0000 100%)}
      .showcase-copy{left:5%;max-width:73%;gap:5px}
      .showcase-copy small{font-size:7px;letter-spacing:1.25px}
      .showcase-copy strong{font-size:clamp(20px,6.2vw,27px);line-height:1.08;letter-spacing:-.7px}
      .showcase-copy>span{font-size:9px;line-height:1.35}
      .showcase-copy>b{font-size:8px;padding:7px 9px;margin-top:2px}
      .showcase-dots{left:7%;bottom:10px;transform:none;gap:5px}
      .showcase-dots button{width:6px;height:6px}
      .showcase-dots button[aria-current=true]{width:17px}
      .showcase-arrows{right:8px;bottom:7px;gap:4px}
      .showcase-arrows button{width:25px;height:25px;font-size:14px}
      .showcase-promos{gap:8px}
      .showcase-promo{aspect-ratio:1.18/1;border-radius:10px}
      .showcase-promo img{object-position:center}
      .showcase-promo span{right:5px;bottom:5px;max-width:calc(100% - 10px);padding:5px 7px;font-size:7px;letter-spacing:.1px}
    }
    @media(max-width:380px){
      .showcase-slide{aspect-ratio:1.3/1}
      .showcase-copy{max-width:78%}
      .showcase-copy strong{font-size:20px}
      .showcase-copy>span{font-size:8px}
      .showcase-copy>b{font-size:7px;padding:6px 8px}
      .showcase-promos{gap:7px}
      .showcase-promo{aspect-ratio:1.08/1}
      .showcase-promo span{font-size:6px;padding:4px 6px}
    }
    @media(prefers-reduced-motion:reduce){
      .showcase-slide>img,.showcase-promo img{transition:none}
    }
  `}</style>;
}
