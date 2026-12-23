"use client";

import Image from "next/image";
import { useState } from "react";

type GalleryImage = { image_url: string; alt_text?: string | null; is_primary?: boolean | null };

export function ProductGallery({ images, productName }: { images: GalleryImage[]; productName: string }) {
  const ordered = [...images].sort((a,b) => Number(Boolean(b.is_primary))-Number(Boolean(a.is_primary)));
  const [active, setActive] = useState(0);
  const selected = ordered[active];
  if (!selected?.image_url) return <div className="detail-image"><div className="image-placeholder">R</div></div>;
  const alt = selected.alt_text?.trim() || `${productName} product image - RYZORA Bangladesh`;
  const move = (step:number) => setActive((current)=>(current+step+ordered.length)%ordered.length);
  return <section className="product-gallery" aria-label={`${productName} images`}>
    <div className="detail-image product-gallery-main">
      <Image src={selected.image_url} alt={alt} width={1200} height={1200} sizes="(max-width: 900px) 100vw, 50vw" quality={82} priority />
      {ordered.length > 1 && <><button className="gallery-arrow gallery-prev" type="button" onClick={()=>move(-1)} aria-label="Previous product image">‹</button><button className="gallery-arrow gallery-next" type="button" onClick={()=>move(1)} aria-label="Next product image">›</button><span className="gallery-count" aria-live="polite">{active+1} / {ordered.length}</span></>}
    </div>
    {ordered.length > 1 && <div className="product-gallery-thumbs" aria-label="Choose product image">
      {ordered.map((item,index) => <button key={item.image_url + index} type="button" className={index===active?"gallery-thumb is-active":"gallery-thumb"} onClick={()=>setActive(index)} aria-label={`View image ${index+1} of ${ordered.length}`} aria-pressed={index===active}>
        <Image src={item.image_url} alt="" width={120} height={120} sizes="76px" quality={65}/>
      </button>)}
    </div>}
  </section>;
}
