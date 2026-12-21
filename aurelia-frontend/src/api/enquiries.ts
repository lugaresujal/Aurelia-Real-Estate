import { post } from './client';

export type EnquiryType =
    | 'project'
    | 'property'
    | 'contact'
    | 'list-property'
    | 'management'
    | 'career'
    | 'schedule-visit';

export interface EnquiryMeta {
    /** Selected country tab: 'Pune' (India) or 'Dubai'. */
    market?: string;
    /** 'India' or 'Dubai'. */
    country?: string;
    /** Property / project name (+ location) when submitted from a detail page. */
    propertyOrProject?: string;
    /** CMS id of the project/property — lets the backend email include dynamic details. */
    contentId?: string;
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
        contentId: meta.contentId,
        page: location.hash,
        at: new Date().toISOString(),
    });
