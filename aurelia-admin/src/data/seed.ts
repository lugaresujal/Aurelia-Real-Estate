// Sample data for both markets (Pune + Dubai) so every screen has something to show.
// Names, numbers and contacts are placeholders: edit or delete freely from the CMS.
import type { Row } from "../api/store";

const now = new Date().toISOString();
const r = (id: string, d: Record<string, any>): Row => ({ id, createdAt: now, ...d });
const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

// Simple skyline placeholder image (no external files needed)
const ph = (c1: string, c2: string, n: number) => {
  const bars = Array.from({ length: 9 }, (_, i) => {
    const h = 90 + ((i * 53 + n * 37) % 150);
    return `<rect x="${30 + i * 62}" y="${330 - h}" width="48" height="${h}" rx="3" fill="#fff" fill-opacity="${0.12 + ((i + n) % 4) * 0.07}"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="600" height="400" fill="url(#g)"/><circle cx="500" cy="80" r="38" fill="#fff" fill-opacity=".25"/>${bars}<rect y="330" width="600" height="70" fill="#000" fill-opacity=".18"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};
const P = (n: number) => ph("#B8903A", "#6E4F14", n);   // Pune tones
const D = (n: number) => ph("#2A8FA3", "#10353F", n);   // Dubai tones

const plan = (a: [string, string, string][]) => a.map(([label, percent, when]) => ({ label, percent, when }));

export const SEED: { lists: Record<string, Row[]>; docs: Record<string, any> } = {
  lists: {
    banners: [
      r("b1", { city: "Pune", title: "Find your next home in Pune", subtitle: "Off-plan launches, ready apartments and rentals across the city", image: P(1), ctaLabel: "Explore Pune projects", ctaLink: "/projects", order: 1, active: true }),
      r("b2", { city: "Pune", title: "Invest early, grow steadily", subtitle: "Handpicked projects with clear payment plans", image: P(4), ctaLabel: "Talk to an advisor", ctaLink: "/contact", order: 2, active: true }),
      r("b3", { city: "Dubai", title: "Own a piece of Dubai", subtitle: "Off-plan towers, villas and high-yield rentals", image: D(2), ctaLabel: "Explore Dubai projects", ctaLink: "/projects", order: 1, active: true }),
      r("b4", { city: "Dubai", title: "Flexible payment plans, prime locations", subtitle: "From marina views to community villas", image: D(5), ctaLabel: "View listings", ctaLink: "/properties", order: 2, active: true }),
    ],
    projects: [
      r("p1", { city: "Pune", name: "Rohan Ekam", developer: "Rohan Lifescapes", status: "Off-plan", type: "Apartments", startingPrice: 8500000, currency: "INR", handover: "Dec 2028", location: "Pune", image: P(1), photosUrl: "", description: "Sample description. Replace with the project's real overview, floor plans and highlights.", amenities: ["Clubhouse", "Swimming pool", "Gym", "Kids play area"], paymentPlan: plan([["On booking", "10", "Immediately"], ["On agreement", "20", "Within 30 days"], ["Slab stages", "60", "As per construction"], ["On possession", "10", "At handover"]]), featured: true, active: true }),
      r("p2", { city: "Pune", name: "Greenfield Heights", developer: "Sample Developer", status: "Under construction", type: "Apartments", startingPrice: 6200000, currency: "INR", handover: "Jun 2027", location: "Wakad", image: P(2), photosUrl: "", description: "2 and 3 BHK homes close to the IT corridor.", amenities: ["Garden", "Gym", "Co-working lounge"], paymentPlan: plan([["On booking", "10", "Immediately"], ["Construction linked", "80", "Stage wise"], ["On possession", "10", "At handover"]]), featured: true, active: true }),
      r("p3", { city: "Pune", name: "Riverside Villas", developer: "Sample Developer", status: "Ready", type: "Villas", startingPrice: 24000000, currency: "INR", handover: "Ready to move", location: "Baner", image: P(3), photosUrl: "", description: "Gated villa community with private gardens.", amenities: ["Private garden", "Clubhouse", "24x7 security"], paymentPlan: [], featured: false, active: true }),
      r("p4", { city: "Pune", name: "Skyline Business Park", developer: "Sample Developer", status: "Off-plan", type: "Commercial", startingPrice: 15000000, currency: "INR", handover: "Mar 2029", location: "Hinjewadi", image: P(5), photosUrl: "", description: "Office and retail units.", amenities: ["Food court", "Parking"], paymentPlan: [], featured: false, active: false }),
      r("p5", { city: "Dubai", name: "Marina Crest Residences", developer: "Sample Developer", status: "Off-plan", type: "Apartments", startingPrice: 1450000, currency: "AED", handover: "Q4 2028", location: "Dubai Marina", image: D(1), photosUrl: "", description: "Waterfront apartments with marina views.", amenities: ["Infinity pool", "Gym", "Beach access", "Concierge"], paymentPlan: plan([["On booking", "20", "Immediately"], ["During construction", "50", "Instalments"], ["On handover", "30", "At handover"]]), featured: true, active: true }),
      r("p6", { city: "Dubai", name: "Palm Haven Villas", developer: "Sample Developer", status: "Under construction", type: "Villas", startingPrice: 4800000, currency: "AED", handover: "Q2 2027", location: "Palm Jumeirah", image: D(2), photosUrl: "", description: "Beachfront villas with private pools.", amenities: ["Private pool", "Beach", "Smart home"], paymentPlan: plan([["On booking", "10", "Immediately"], ["During construction", "60", "Instalments"], ["On handover", "30", "At handover"]]), featured: true, active: true }),
      r("p7", { city: "Dubai", name: "Downtown Edge Tower", developer: "Sample Developer", status: "Off-plan", type: "Penthouses", startingPrice: 3200000, currency: "AED", handover: "Q1 2029", location: "Downtown Dubai", image: D(3), photosUrl: "", description: "Skyline penthouses near Burj Khalifa.", amenities: ["Sky lounge", "Pool", "Spa"], paymentPlan: [], featured: false, active: true }),
      r("p8", { city: "Dubai", name: "Creek Harbour Gardens", developer: "Sample Developer", status: "Ready", type: "Townhouses", startingPrice: 2100000, currency: "AED", handover: "Ready to move", location: "Dubai Creek Harbour", image: D(4), photosUrl: "", description: "Family townhouses next to parks.", amenities: ["Parks", "School nearby", "Cycling track"], paymentPlan: [], featured: false, active: true }),
    ],
    properties: [
      r("l1", { city: "Pune", title: "3 BHK with city view", area: "Baner", listingType: "For Sale", propertyType: "Apartment", price: 11500000, currency: "INR", beds: 3, baths: 3, sqft: 1450, image: P(1), description: "Spacious corner apartment, two parking slots.", featured: true, active: true }),
      r("l2", { city: "Pune", title: "2 BHK near IT park", area: "Hinjewadi", listingType: "For Rent", propertyType: "Apartment", price: 32000, currency: "INR", beds: 2, baths: 2, sqft: 1050, image: P(2), description: "Semi-furnished, society with gym and pool.", featured: true, active: true }),
      r("l3", { city: "Pune", title: "4 BHK row house", area: "Koregaon Park", listingType: "For Sale", propertyType: "Villa", price: 52000000, currency: "INR", beds: 4, baths: 4, sqft: 3200, image: P(3), description: "Private terrace and garden.", featured: false, active: true }),
      r("l4", { city: "Pune", title: "1 BHK studio", area: "Kharadi", listingType: "For Rent", propertyType: "Apartment", price: 21000, currency: "INR", beds: 1, baths: 1, sqft: 620, image: P(4), description: "Fully furnished, walkable to offices.", featured: false, active: true }),
      r("l5", { city: "Pune", title: "Retail shop on main road", area: "Aundh", listingType: "For Sale", propertyType: "Shop", price: 18500000, currency: "INR", beds: 0, baths: 1, sqft: 780, image: P(6), description: "High footfall location.", featured: false, active: false }),
      r("l6", { city: "Dubai", title: "1 BR with marina view", area: "Dubai Marina", listingType: "For Sale", propertyType: "Apartment", price: 1350000, currency: "AED", beds: 1, baths: 2, sqft: 780, image: D(1), description: "High floor, vacant on transfer.", featured: true, active: true }),
      r("l7", { city: "Dubai", title: "2 BR furnished apartment", area: "Business Bay", listingType: "For Rent", propertyType: "Apartment", price: 125000, currency: "AED", beds: 2, baths: 3, sqft: 1250, image: D(2), description: "Annual rent, canal view.", featured: true, active: true }),
      r("l8", { city: "Dubai", title: "5 BR signature villa", area: "Palm Jumeirah", listingType: "For Sale", propertyType: "Villa", price: 28000000, currency: "AED", beds: 5, baths: 6, sqft: 7200, image: D(3), description: "Private beach access and pool.", featured: false, active: true }),
      r("l9", { city: "Dubai", title: "Studio in JVC", area: "Jumeirah Village Circle", listingType: "For Rent", propertyType: "Apartment", price: 48000, currency: "AED", beds: 0, baths: 1, sqft: 450, image: D(4), description: "Great for investors, strong yield.", featured: false, active: true }),
      r("l10", { city: "Dubai", title: "3 BR townhouse", area: "Arabian Ranches", listingType: "For Sale", propertyType: "Townhouse", price: 3900000, currency: "AED", beds: 3, baths: 4, sqft: 2600, image: D(6), description: "Family community with parks.", featured: false, active: true }),
    ],
    enquiries: [
      r("e1", { city: "Pune", name: "Aarav Kulkarni", phone: "+91 90000 00001", email: "aarav@example.com", interest: "Off-plan project", source: "Website form", status: "New", assignedTo: "Neha Joshi", message: "Interested in Rohan Ekam 3 BHK. Please share price list.", notes: "" }),
      r("e2", { city: "Pune", name: "Sneha Deshmukh", phone: "+91 90000 00002", email: "sneha@example.com", interest: "Rent", source: "WhatsApp", status: "Contacted", assignedTo: "Neha Joshi", message: "Looking for 2 BHK rent in Baner.", notes: "Called once, will revisit on weekend." }),
      r("e3", { city: "Pune", name: "Rohit Pawar", phone: "+91 90000 00003", email: "", interest: "Buy", source: "Walk-in", status: "Site visit", assignedTo: "Vikram Shah", message: "Wants a villa under 3 Cr.", notes: "" }),
      r("e4", { city: "Pune", name: "Meera Iyer", phone: "+91 90000 00004", email: "meera@example.com", interest: "Invest & Grow", source: "Referral", status: "Negotiation", assignedTo: "Vikram Shah", message: "Investor, wants two units.", notes: "Asked for discount on booking amount." }),
      r("e5", { city: "Pune", name: "Karan Bhosale", phone: "+91 90000 00005", email: "", interest: "Buy", source: "Social media", status: "Lost", assignedTo: "", message: "Budget too low for current inventory.", notes: "" }),
      r("e6", { city: "Dubai", name: "Omar Al Mansoori", phone: "+971 50 000 0001", email: "omar@example.com", interest: "Off-plan project", source: "Website form", status: "New", assignedTo: "Layla Hassan", message: "Interested in Marina Crest, 2 BR.", notes: "" }),
      r("e7", { city: "Dubai", name: "Priya Nair", phone: "+971 50 000 0002", email: "priya@example.com", interest: "Rent", source: "WhatsApp", status: "Contacted", assignedTo: "Layla Hassan", message: "Needs 1 BR in Business Bay from January.", notes: "" }),
      r("e8", { city: "Dubai", name: "James Carter", phone: "+971 50 000 0003", email: "james@example.com", interest: "Invest & Grow", source: "Referral", status: "Site visit", assignedTo: "Imran Qureshi", message: "Wants high-yield studios.", notes: "" }),
      r("e9", { city: "Dubai", name: "Fatima Khan", phone: "+971 50 000 0004", email: "", interest: "Buy", source: "Phone call", status: "Won", assignedTo: "Imran Qureshi", message: "Booked a townhouse.", notes: "Token received." }),
      r("e10", { city: "Dubai", name: "Ivan Petrov", phone: "+971 50 000 0005", email: "ivan@example.com", interest: "Property Management", source: "Website form", status: "Negotiation", assignedTo: "Layla Hassan", message: "Owns 3 units, wants management.", notes: "" }),
    ],
    siteVisits: [
      r("v1", { city: "Pune", client: "Rohit Pawar", phone: "+91 90000 00003", property: "Riverside Villas", date: day(2), time: "11:00", agent: "Vikram Shah", status: "Scheduled", notes: "" }),
      r("v2", { city: "Pune", client: "Aarav Kulkarni", phone: "+91 90000 00001", property: "Rohan Ekam", date: day(4), time: "16:30", agent: "Neha Joshi", status: "Scheduled", notes: "Wants to see sample flat." }),
      r("v3", { city: "Pune", client: "Meera Iyer", phone: "+91 90000 00004", property: "Greenfield Heights", date: day(-3), time: "10:00", agent: "Vikram Shah", status: "Completed", notes: "" }),
      r("v4", { city: "Dubai", client: "James Carter", phone: "+971 50 000 0003", property: "Creek Harbour Gardens", date: day(1), time: "15:00", agent: "Imran Qureshi", status: "Scheduled", notes: "" }),
      r("v5", { city: "Dubai", client: "Omar Al Mansoori", phone: "+971 50 000 0001", property: "Marina Crest Residences", date: day(5), time: "12:00", agent: "Layla Hassan", status: "Scheduled", notes: "Sales gallery visit." }),
      r("v6", { city: "Dubai", client: "Fatima Khan", phone: "+971 50 000 0004", property: "Arabian Ranches townhouse", date: day(-6), time: "17:00", agent: "Imran Qureshi", status: "Completed", notes: "" }),
    ],
    clients: [
      r("c1", { city: "Pune", name: "Meera Iyer", type: "Investor", phone: "+91 90000 00004", email: "meera@example.com", budget: "₹2 Cr", notes: "" }),
      r("c2", { city: "Pune", name: "Anil Gaikwad", type: "Owner", phone: "+91 90000 00011", email: "", budget: "", notes: "Owns 2 flats in Kothrud." }),
      r("c3", { city: "Pune", name: "Pooja Sharma", type: "Tenant", phone: "+91 90000 00012", email: "pooja@example.com", budget: "₹35k / month", notes: "" }),
      r("c4", { city: "Pune", name: "Sanjay Patil", type: "Buyer", phone: "+91 90000 00013", email: "", budget: "₹1.2 Cr", notes: "" }),
      r("c5", { city: "Dubai", name: "Fatima Khan", type: "Buyer", phone: "+971 50 000 0004", email: "", budget: "AED 4M", notes: "" }),
      r("c6", { city: "Dubai", name: "James Carter", type: "Investor", phone: "+971 50 000 0003", email: "james@example.com", budget: "AED 3M", notes: "" }),
      r("c7", { city: "Dubai", name: "Ivan Petrov", type: "Owner", phone: "+971 50 000 0005", email: "ivan@example.com", budget: "", notes: "3 units in JVC." }),
      r("c8", { city: "Dubai", name: "Sara Ali", type: "Tenant", phone: "+971 50 000 0021", email: "", budget: "AED 90k / year", notes: "" }),
    ],
    team: [
      r("t1", { city: "Pune", name: "Neha Joshi", role: "Senior consultant", phone: "+91 90000 10001", email: "neha@example.com", photo: "", active: true }),
      r("t2", { city: "Pune", name: "Vikram Shah", role: "Sales manager", phone: "+91 90000 10002", email: "vikram@example.com", photo: "", active: true }),
      r("t3", { city: "Pune", name: "Tanvi Kale", role: "Leasing executive", phone: "+91 90000 10003", email: "", photo: "", active: true }),
      r("t4", { city: "Dubai", name: "Layla Hassan", role: "Senior consultant", phone: "+971 50 100 0001", email: "layla@example.com", photo: "", active: true }),
      r("t5", { city: "Dubai", name: "Imran Qureshi", role: "Sales manager", phone: "+971 50 100 0002", email: "imran@example.com", photo: "", active: true }),
      r("t6", { city: "Dubai", name: "Chloe Martin", role: "Property manager", phone: "+971 50 100 0003", email: "", photo: "", active: true }),
    ],
    services: [
      r("s1", { city: "Both", title: "Buy", description: "Find the right home or investment with expert guidance.", icon: "Home", link: "/properties", order: 1, active: true }),
      r("s2", { city: "Both", title: "Rent", description: "Verified rentals with transparent terms.", icon: "Key", link: "/properties", order: 2, active: true }),
      r("s3", { city: "Both", title: "Invest & Grow", description: "Off-plan and high-yield opportunities.", icon: "TrendingUp", link: "/projects", order: 3, active: true }),
      r("s4", { city: "Both", title: "Property Management", description: "We look after your property end to end.", icon: "Building", link: "/contact", order: 4, active: true }),
      r("s5", { city: "Pune", title: "RERA-assisted paperwork", description: "Help with agreements, registration and RERA checks in Maharashtra.", icon: "FileText", link: "/contact", order: 5, active: true }),
      r("s6", { city: "Dubai", title: "Golden visa guidance", description: "Property-linked residency guidance for eligible investors.", icon: "ShieldCheck", link: "/contact", order: 5, active: true }),
    ],
    stats: [
      r("st1", { city: "Both", value: "500+", label: "Happy clients", order: 1, active: true }),
      r("st2", { city: "Both", value: "75+", label: "Projects", order: 2, active: true }),
      r("st3", { city: "Both", value: "2", label: "Markets", order: 3, active: true }),
      r("st4", { city: "Both", value: "₹2,500 Cr+", label: "Property value", order: 4, active: true }),
      r("st5", { city: "Both", value: "12+", label: "Years", order: 5, active: true }),
      r("st6", { city: "Pune", value: "40+", label: "Pune projects (sample)", order: 6, active: true }),
      r("st7", { city: "Dubai", value: "35+", label: "Dubai projects (sample)", order: 6, active: true }),
    ],
    offices: [
      r("o1", { city: "Pune", address: "Sample address, Baner, Pune, Maharashtra", phone: "+91 20 0000 0000", email: "pune@example.com", whatsapp: "+91 90000 00000", hours: "Mon–Sat, 10am–7pm", mapLink: "", active: true }),
      r("o2", { city: "Dubai", address: "Sample address, Business Bay, Dubai, UAE", phone: "+971 4 000 0000", email: "dubai@example.com", whatsapp: "+971 50 000 0000", hours: "Sun–Fri, 9am–6pm", mapLink: "", active: true }),
    ],
    socials: [
      r("so1", { city: "Both", platform: "Instagram", url: "https://instagram.com/", active: true }),
      r("so2", { city: "Both", platform: "Facebook", url: "https://facebook.com/", active: true }),
      r("so3", { city: "Both", platform: "LinkedIn", url: "https://linkedin.com/", active: true }),
      r("so4", { city: "Dubai", platform: "WhatsApp", url: "https://wa.me/", active: true }),
    ],
    seo: [
      r("se1", { city: "Pune", page: "Home", title: "Real estate in Pune | Aurelia Real Estate Company", description: "Off-plan projects, ready homes and rentals in Pune from Aurelia Real Estate Company.", keywords: "real estate pune, flats in pune, off-plan pune" }),
      r("se2", { city: "Dubai", page: "Home", title: "Real estate in Dubai | Aurelia Real Estate Company", description: "Off-plan towers, villas and rentals in Dubai from Aurelia Real Estate Company.", keywords: "real estate dubai, off-plan dubai, dubai villas" }),
      r("se3", { city: "Both", page: "Contact", title: "Contact Aurelia | Pune & Dubai", description: "Talk to our team in Pune or Dubai.", keywords: "contact aurelia real estate" }),
    ],
    testimonials: [
      r("tm1", { city: "Pune", name: "Sanjay Patil", role: "Home buyer, Pune", rating: 5, photo: "", text: "Clear guidance from the first visit to registration. No surprises on paperwork.", active: true }),
      r("tm2", { city: "Pune", name: "Pooja Sharma", role: "Tenant, Baner", rating: 5, photo: "", text: "Found a verified flat within a week and the agreement was handled for us.", active: true }),
      r("tm3", { city: "Dubai", name: "James Carter", role: "Investor, Dubai", rating: 5, photo: "", text: "Honest advice on yields and payment plans. I bought two units through Aurelia.", active: true }),
      r("tm4", { city: "Dubai", name: "Sara Ali", role: "Tenant, Business Bay", rating: 4, photo: "", text: "Quick viewings and a smooth move-in.", active: true }),
    ],
    blog: [
      r("bg1", { city: "Pune", title: "What to check before booking an under-construction flat in Pune", category: "Buying guide", date: day(-9), status: "Published", image: P(2), excerpt: "A short checklist on RERA, approvals and payment slabs.", content: "Sample article body." }),
      r("bg2", { city: "Pune", title: "Pune micro-markets to watch this year", category: "Market update", date: day(-3), status: "Draft", image: P(5), excerpt: "Where demand is rising and why.", content: "Sample article body." }),
      r("bg3", { city: "Dubai", title: "Off-plan vs ready: which suits your goals in Dubai?", category: "Investment", date: day(-6), status: "Published", image: D(2), excerpt: "Costs, risks and returns compared.", content: "Sample article body." }),
      r("bg4", { city: "Dubai", title: "New launches in Dubai Marina", category: "Project launch", date: day(-1), status: "Published", image: D(5), excerpt: "A look at what is opening for sale.", content: "Sample article body." }),
    ],
    faqs: [
      r("f1", { city: "Both", question: "Can I invest from abroad?", answer: "Yes. We guide NRIs and international buyers through every step remotely.", active: true }),
      r("f2", { city: "Both", question: "Do you help with property management?", answer: "Yes. We handle tenants, rent collection and maintenance.", active: true }),
      r("f3", { city: "Pune", question: "Are your Pune projects RERA registered?", answer: "We only list projects with valid RERA registration. Numbers are shown on each project page.", active: true }),
      r("f4", { city: "Dubai", question: "What are the costs when buying in Dubai?", answer: "Typically a transfer fee and agency fee apply, along with mortgage charges if financing. We share a full breakdown up front.", active: true }),
    ],
    tasks: [
      r("tk1", { city: "Pune", title: "Add real photos to Rohan Ekam", done: false, due: day(3) }),
      r("tk2", { city: "Pune", title: "Follow up with Aarav on price list", done: false, due: day(1) }),
      r("tk3", { city: "Dubai", title: "Update Marina Crest payment plan", done: false, due: day(2) }),
      r("tk4", { city: "Dubai", title: "Send tenancy draft to Sara Ali", done: true, due: "" }),
    ],
  },
  docs: {},
};
