import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Store Policies",
  description: "RYZORA store policies for orders, delivery, returns, privacy and terms.",
  alternates: { canonical: "/policies" },
  openGraph: { url: "https://ryzorabd.com/policies" }
};

export default function PoliciesPage() {
  return <main className="policy-page"><div className="container policy-container">
    <p className="eyebrow">RYZORA CUSTOMER CARE</p>
    <h1>Store policies</h1>
    <p className="policy-intro">Clear information about shopping with RYZORA. If you need help with an order, contact <a href="mailto:info.ryzora@gmail.com">info.ryzora@gmail.com</a> and include your order number.</p>
    <section id="delivery"><h2>Delivery &amp; shipping</h2>
      <p>Available delivery options and any delivery charge are shown during checkout or confirmed by our team before dispatch. Delivery estimates are indicative and may change due to location, courier capacity, weather or other circumstances outside our control.</p>
      <p>Please provide a reachable phone number and a complete delivery address. Keep your phone available so the delivery team can coordinate handover. If an order cannot be delivered, our team will contact you to agree the next step.</p>
    </section>
    <section id="returns"><h2>Returns, exchanges &amp; refunds</h2>
      <p>If an item arrives damaged, defective, incorrect or incomplete, contact us as soon as reasonably possible with your order number and clear photos or video of the item and packaging. Please keep the product, accessories and packaging until the issue is reviewed.</p>
      <p>Returns or exchanges must be discussed with RYZORA before sending an item back. Eligibility depends on the product condition, the reason for the request and applicable consumer-protection requirements. Items showing misuse, accidental damage or unauthorized repair may not qualify, subject to applicable law.</p>
      <p>Where a refund is approved, the amount and method will be confirmed with you. Any statutory rights you have remain unaffected by this policy.</p>
    </section>
    <section id="payments"><h2>Payments</h2>
      <p>Cash on Delivery (COD) is available at checkout. Manual bKash, Nagad or Rocket options may be displayed while payment instructions are being configured; do not send money until RYZORA provides the official account details for your order. Any manual payment remains pending until our team verifies the transaction reference. Automatic online payment will be offered only when the secure payment gateway is enabled.</p>
    </section>
    <section id="privacy"><h2>Privacy</h2>
      <p>We use the information you provide, such as your name, phone number, email address, delivery address and order details, to process orders, arrange delivery, provide customer support and protect our services.</p>
      <p>We share only the information needed with service providers involved in operating the store, such as hosting, database and delivery partners. We do not display your account or order information publicly. We take reasonable measures to protect stored information, but no online service can guarantee absolute security.</p>
      <p>You may contact us to request access to or correction of your account information, or to ask a privacy question.</p>
    </section>
    <section id="terms"><h2>Terms of use</h2>
      <p>Product descriptions, images, prices and stock information are provided to help you make a purchase. Availability and final order details are subject to confirmation. We may correct an obvious listing error or contact you if an item is unavailable or an order detail needs clarification.</p>
      <p>Please provide accurate account and delivery information and use the website lawfully. You are responsible for keeping your sign-in credentials private. RYZORA may update these policies as the store and its services change. The version published here applies from its publication date, subject to applicable law.</p>
    </section>
    <div className="policy-contact"><b>Need help?</b><p>Contact RYZORA at <a href="mailto:info.ryzora@gmail.com">info.ryzora@gmail.com</a>.</p><Link href="/">Return to shopping →</Link></div>
  </div></main>;
}
