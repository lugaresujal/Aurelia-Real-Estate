import { post } from './client';

export type EnquiryType =
    | 'project'
    | 'property'
    | 'contact'
    | 'list-property'
    | 'management'
    | 'career';

export interface EnquiryMeta {
    /** Selected country tab: 'Pune' (India) or 'Dubai'. */
    market?: string;
    /** 'India' or 'Dubai'. */
    country?: string;
    /** Property / project name (+ location) when submitted from a detail page. */
    propertyOrProject?: string;
}

/** Sends any website form to the backend: POST {VITE_API_URL}/enquiries */
export const submitEnquiry = (
    type: EnquiryType,
    data: Record<string, string>,
    meta: EnquiryMeta = {},
) =>
    post('/enquiries', {
        type,
        ...data,
        market: meta.market,
        country: meta.country,
        propertyOrProject: meta.propertyOrProject,
        page: location.hash,
        at: new Date().toISOString(),
    });
