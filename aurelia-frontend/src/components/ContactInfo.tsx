import React from 'react';
import { MapPin, Phone, Mail } from 'lucide-react';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

export const ContactInfo = () => {
  const { market, locationInfo, isPune } = useLocationContext();
  const { loaded, getOffices } = useSiteContent();
  const office = loaded.offices ? getOffices(market)[0] : undefined;

  const address = office?.address || locationInfo.address;
  const phoneDisplay = office?.phone || locationInfo.phone.display;
  const phoneHref = office?.phone
    ? `tel:${office.phone.replace(/[^+\d]/g, '')}`
    : locationInfo.phone.href;
  const email = office?.email || locationInfo.email;

  return (
    <div className="info">
      <p>
        <MapPin size={18} />
        <span>
          <b>{isPune ? 'Pune Office' : 'Dubai Office'}</b>
          {address}
        </span>
      </p>

      <p>
        <Phone size={18} />
        <span>
          <b>Phone</b>
          <a href={phoneHref}>{phoneDisplay}</a>
        </span>
      </p>

      <p>
        <Mail size={18} />
        <span>
          <b>Email</b>
          <a href={`mailto:${email}`}>{email}</a>
        </span>
      </p>
    </div>
  );
};
