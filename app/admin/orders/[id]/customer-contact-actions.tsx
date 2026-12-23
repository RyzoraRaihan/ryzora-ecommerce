"use client";

function toWhatsAppNumber(value: string) {
  const digits = value.replace(/\\D/g, "");
  if (/^01\\d{9}$/.test(digits)) return "88" + digits;
  if (/^8801\\d{9}$/.test(digits)) return digits;
  if (/^1\\d{9}$/.test(digits)) return "880" + digits;
  return null;
}

export default function CustomerContactActions({ phone }: { phone: string }) {
  const whatsappNumber = toWhatsAppNumber(phone);
  return (
    <div className="customer-contact-actions">
      <a href={`tel:${phone.replace(/[^+\\d]/g, "")}`}>Call customer</a>
      {whatsappNumber ? (
        <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
      ) : null}
    </div>
  );
}
