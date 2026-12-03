/**
 * Global WhatsApp Integration for Aurelia Real Estate Website.
 * Standardized click-to-chat redirect for all inquiries and forms.
 */

export const AURELIA_PHONE_NUMBER = '+91 86239 80239';
export const AURELIA_WHATSAPP_NUMBER = '918623980239'; // International format without '+' or spaces
export const AURELIA_WHATSAPP_NUMBER_DUBAI = '971585150487'; // Dubai tab WhatsApp number
export const AURELIA_TEL_HREF = 'tel:+918623980239';

export interface WhatsAppPayload {
  type?: string;
  market?: string;
  propertyOrProject?: string;
  data: Record<string, any>;
}

/**
 * Builds a structured, beautifully formatted WhatsApp message and returns the click-to-chat URL.
 */
export function buildWhatsAppUrl({
  type = 'contact',
  market,
  propertyOrProject,
  data,
}: WhatsAppPayload): string {
  const lines: string[] = [];

  // Header banner
  lines.push('✨ *New Website Enquiry — Aurelia Real Estate* ✨\n');

  // Inquiry type
  const typeMap: Record<string, string> = {
    property: 'Property Enquiry',
    project: 'Project Enquiry',
    contact: 'Contact Us Enquiry',
    'list-property': 'List Property Submission',
    management: 'Property Management Enquiry',
    career: 'Career Application',
    newsletter: 'Newsletter Subscription',
  };
  const typeLabel = typeMap[type] || 'General Enquiry';
  lines.push(`📋 *Inquiry Type:* ${typeLabel}`);

  // Location / Market
  const loc =
    market === 'Pune'
      ? 'Pune, India'
      : market === 'Dubai'
        ? 'Dubai, UAE'
        : market || undefined;
  if (loc) {
    lines.push(`📍 *Location:* ${loc}`);
  }

  // Selected Property or Project
  if (propertyOrProject) {
    lines.push(`🏢 *Property / Project:* ${propertyOrProject}`);
  }

  // Customer Name
  const firstName = data['First name'] || data['firstName'];
  const lastName = data['Last name'] || data['lastName'];
  const fullName =
    data['Full name'] || data['fullName'] || data['Name'] || data['name'];
  const customerName =
    fullName ||
    (firstName || lastName
      ? `${firstName || ''} ${lastName || ''}`.trim()
      : undefined);
  if (customerName) {
    lines.push(`👤 *Customer Name:* ${customerName}`);
  }

  // Contact info
  const phone =
    data['Mobile'] ||
    data['Phone'] ||
    data['mobile'] ||
    data['phone'] ||
    data['Phone Number'];
  if (phone) {
    lines.push(`📞 *Phone Number:* ${phone}`);
  }

  const email = data['Email'] || data['email'];
  if (email) {
    lines.push(`✉️ *Email:* ${email}`);
  }

  // Specific form attributes
  const role =
    data['Role you’re applying for'] || data['Role'] || data['role'];
  if (role) {
    lines.push(`💼 *Role Applied For:* ${role}`);
  }

  const wantTo = data['I want to'];
  if (wantTo) lines.push(`🏷️ *I want to:* ${wantTo}`);

  const amA = data['I am a'];
  if (amA) lines.push(`🤝 *I am a:* ${amA}`);

  const propLoc = data['Property location'] || data['Property Location'];
  if (propLoc) lines.push(`📌 *Property Location:* ${propLoc}`);

  const propType = data['Property type'] || data['Property Type'];
  if (propType) lines.push(`🏠 *Property Type:* ${propType}`);

  const budget = data['Budget'] || data['budget'];
  if (budget) lines.push(`💰 *Budget:* ${budget}`);

  // Append any extra form fields dynamically that weren't captured above
  const handledKeys = new Set([
    'First name',
    'firstName',
    'Last name',
    'lastName',
    'Full name',
    'fullName',
    'Name',
    'name',
    'Mobile',
    'Phone',
    'mobile',
    'phone',
    'Phone Number',
    'Email',
    'email',
    'Role you’re applying for',
    'Role',
    'role',
    'I want to',
    'I am a',
    'Property type',
    'Property Type',
    'Property location',
    'Property Location',
    'Budget',
    'budget',
    'Message',
    'message',
    'Tell us about yourself',
    'Additional details (optional)',
  ]);

  for (const [key, value] of Object.entries(data)) {
    if (
      !handledKeys.has(key) &&
      value !== undefined &&
      value !== null &&
      String(value).trim()
    ) {
      lines.push(`*${key}:* ${String(value).trim()}`);
    }
  }

  // Message / Requirements block
  const message =
    data['Message'] ||
    data['message'] ||
    data['Tell us about yourself'] ||
    data['Additional details (optional)'];
  if (message) {
    lines.push(`\n💬 *Message / Requirements:*\n${message}`);
  }

  lines.push('\n_Sent via Aurelia Real Estate website_');

  const text = lines.join('\n');
  const number = market === 'Dubai' ? AURELIA_WHATSAPP_NUMBER_DUBAI : AURELIA_WHATSAPP_NUMBER;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens WhatsApp redirect reliably across desktop and mobile devices.
 */
export function openWhatsApp(url: string) {
  try {
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      // On mobile, direct navigation seamlessly opens native WhatsApp app
      window.location.href = url;
    } else {
      // On desktop, open in new tab to preserve current page, with fallback
      const w = window.open(url, '_blank', 'noopener,noreferrer');
      if (!w || w.closed || typeof w.closed === 'undefined') {
        window.location.href = url;
      }
    }
  } catch (e) {
    window.location.href = url;
  }
}
