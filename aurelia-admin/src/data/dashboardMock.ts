import type { Market } from "../lib/market";

export interface MockLead {
  id: string;
  name: string;
  avatar: string;
  phone: string;
  email: string;
  interest: string;
  property: string;
  budget: string;
  source: "Website" | "WhatsApp" | "Referral" | "Walk-in" | "Campaign";
  status: "Hot" | "Warm" | "Qualified" | "New";
  time: string;
  score: number;
}

export interface MockProperty {
  id: string;
  title: string;
  developer: string;
  location: string;
  price: string;
  numericPrice: number;
  type: string;
  bhk: string;
  status: "Active" | "Under Offer" | "New Launch" | "Sold Out";
  views: number;
  inquiries: number;
  image: string;
  growth: string;
}

export interface MockSiteVisit {
  id: string;
  clientName: string;
  clientPhone: string;
  property: string;
  date: string;
  time: string;
  agent: string;
  status: "Confirmed" | "Pending" | "Completed" | "Rescheduled";
  notes: string;
}

export interface MockActivity {
  id: string;
  agent: string;
  agentAvatar: string;
  action: string;
  target: string;
  time: string;
  type: "lead" | "visit" | "deal" | "property";
}

export const DASHBOARD_DATA: Record<
  Market,
  {
    heroVillaImage: string;
    metrics: {
      totalProperties: { value: number; change: string };
      totalProjects: { value: number; change: string };
      totalLeads: { value: number; change: string };
      totalClients: { value: number; change: string };
      activeInventoryValue: { value: string; change: string };
    };
    todayOverview: {
      freshLeads: number;
      scheduledVisits: number;
      pendingEnquiries: number;
      hotProspects: number;
      activeListings: number;
    };
    pipelineFunnel: { stage: string; count: number; percentage: number; color: string }[];
    monthlyInquiries: { month: string; leads: number; visits: number; deals: number }[];
    micromarkets: { name: string; count: number; share: number }[];
    recentLeads: MockLead[];
    recentProperties: MockProperty[];
    upcomingVisits: MockSiteVisit[];
    activities: MockActivity[];
  }
> = {
  Pune: {
    heroVillaImage: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80",
    metrics: {
      totalProperties: { value: 48, change: "+8% this month" },
      totalProjects: { value: 20, change: "4 new launches" },
      totalLeads: { value: 184, change: "+14.2% fresh" },
      totalClients: { value: 92, change: "+12 this month" },
      activeInventoryValue: { value: "₹385 Cr", change: "94% verified" },
    },
    todayOverview: {
      freshLeads: 4,
      scheduledVisits: 2,
      pendingEnquiries: 7,
      hotProspects: 3,
      activeListings: 42,
    },
    pipelineFunnel: [
      { stage: "New Leads", count: 42, percentage: 100, color: "#6366F1" },
      { stage: "Contacted", count: 31, percentage: 74, color: "#8B5CF6" },
      { stage: "Site Visit", count: 19, percentage: 45, color: "#3B82F6" },
      { stage: "Negotiation", count: 11, percentage: 26, color: "#F59E0B" },
      { stage: "Booked", count: 8, percentage: 19, color: "#10B981" },
    ],
    monthlyInquiries: [
      { month: "Jun", leads: 65, visits: 22, deals: 5 },
      { month: "Jul", leads: 78, visits: 28, deals: 6 },
      { month: "Aug", leads: 92, visits: 34, deals: 8 },
      { month: "Sep", leads: 110, visits: 41, deals: 10 },
      { month: "Oct", leads: 145, visits: 52, deals: 12 },
      { month: "Nov", leads: 184, visits: 64, deals: 15 },
    ],
    micromarkets: [
      { name: "Baner", count: 18, share: 38 },
      { name: "Balewadi", count: 12, share: 25 },
      { name: "Koregaon Park", count: 8, share: 17 },
      { name: "Hinjewadi IT", count: 6, share: 12 },
      { name: "Wakad", count: 4, share: 8 },
    ],
    recentLeads: [
      {
        id: "l-pune-1",
        name: "Dr. Rajesh Deshmukh",
        avatar: "RD",
        phone: "+91 98220 41567",
        email: "dr.deshmukh@sahyadri.org",
        interest: "Luxury 4 BHK Penthouse",
        property: "Lodha Massimo, Baner",
        budget: "₹3.85 Cr",
        source: "Website",
        status: "Hot",
        time: "15 mins ago",
        score: 96,
      },
      {
        id: "l-pune-2",
        name: "Pooja Kulkarni",
        avatar: "PK",
        phone: "+91 94220 88219",
        email: "pooja.k@tcs.com",
        interest: "3 BHK Riverside Apartment",
        property: "Rohan Ekam, Balewadi",
        budget: "₹1.85 Cr",
        source: "WhatsApp",
        status: "Qualified",
        time: "42 mins ago",
        score: 88,
      },
      {
        id: "l-pune-3",
        name: "Sunil Shah (NRI)",
        avatar: "SS",
        phone: "+44 7700 900142",
        email: "sunil.shah@londoncapital.uk",
        interest: "4 BHK Ultra-luxury Deck",
        property: "24K Manor, Pimple Nilakh",
        budget: "₹4.10 Cr",
        source: "Referral",
        status: "Hot",
        time: "2 hours ago",
        score: 94,
      },
      {
        id: "l-pune-4",
        name: "Vikramaditya Joshi",
        avatar: "VJ",
        phone: "+91 99231 55091",
        email: "vikram@joshienterprises.in",
        interest: "Grade-A Corporate Floor",
        property: "Kohinoor Business Tower",
        budget: "₹4.20 Cr",
        source: "Walk-in",
        status: "Warm",
        time: "3 hours ago",
        score: 75,
      },
      {
        id: "l-pune-5",
        name: "Ananya Dixit",
        avatar: "AD",
        phone: "+91 98811 34900",
        email: "ananya.dixit@infosys.com",
        interest: "3 BHK Premium Tower",
        property: "Godrej River Crest",
        budget: "₹2.10 Cr",
        source: "Campaign",
        status: "New",
        time: "5 hours ago",
        score: 62,
      },
    ],
    recentProperties: [
      {
        id: "prop-p1",
        title: "Lodha Massimo Sky Suite",
        developer: "Lodha Group",
        location: "Baner Hill, Pune",
        price: "₹3.85 Cr",
        numericPrice: 38500000,
        type: "Penthouse",
        bhk: "4.5 BHK",
        status: "Active",
        views: 1420,
        inquiries: 38,
        image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80",
        growth: "+18%",
      },
      {
        id: "prop-p2",
        title: "Rohan Ekam Cascade Residence",
        developer: "Rohan Builders",
        location: "Balewadi Riverside, Pune",
        price: "₹1.85 Cr",
        numericPrice: 18500000,
        type: "Apartment",
        bhk: "3 BHK",
        status: "New Launch",
        views: 2150,
        inquiries: 64,
        image: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=600&q=80",
        growth: "+24%",
      },
      {
        id: "prop-p3",
        title: "24K Manor Presidential Deck",
        developer: "Kolte-Patil",
        location: "Pimple Nilakh, Pune",
        price: "₹4.20 Cr",
        numericPrice: 42000000,
        type: "Luxury Deck",
        bhk: "4 BHK",
        status: "Active",
        views: 980,
        inquiries: 29,
        image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=600&q=80",
        growth: "+12%",
      },
      {
        id: "prop-p4",
        title: "Kohinoor Business Landmark",
        developer: "Kohinoor Group",
        location: "Baner Main Road, Pune",
        price: "₹3.67 Cr",
        numericPrice: 36700000,
        type: "Commercial Office",
        bhk: "4,200 sq.ft.",
        status: "Under Offer",
        views: 840,
        inquiries: 22,
        image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80",
        growth: "+9%",
      },
    ],
    upcomingVisits: [
      {
        id: "v-pune-1",
        clientName: "Dr. Rajesh Deshmukh",
        clientPhone: "+91 98220 41567",
        property: "Lodha Massimo (Tower 3 - 18th Floor)",
        date: "Today",
        time: "04:30 PM",
        agent: "Neha Joshi",
        status: "Confirmed",
        notes: "Client requires sample flat walk-through and private terrace inspection.",
      },
      {
        id: "v-pune-2",
        clientName: "Pooja Kulkarni",
        clientPhone: "+91 94220 88219",
        property: "Rohan Ekam (Riverside Wing)",
        date: "Today",
        time: "06:00 PM",
        agent: "Vikram Shah",
        status: "Confirmed",
        notes: "Family visit, interested in Vastu compliance of 3 BHK layout.",
      },
      {
        id: "v-pune-3",
        clientName: "Sunil & Anita Shah",
        clientPhone: "+44 7700 900142",
        property: "24K Manor (Virtual Video Walkthrough)",
        date: "Tomorrow",
        time: "11:30 AM",
        agent: "Neha Joshi",
        status: "Pending",
        notes: "Zoom live video call for NRI power-of-attorney registration overview.",
      },
    ],
    activities: [
      {
        id: "act-1",
        agent: "Neha Joshi",
        agentAvatar: "NJ",
        action: "scheduled a site visit with",
        target: "Dr. Rajesh Deshmukh (Lodha Massimo)",
        time: "12 mins ago",
        type: "visit",
      },
      {
        id: "act-2",
        agent: "Vikram Shah",
        agentAvatar: "VS",
        action: "generated formal booking proposal for",
        target: "Pooja Kulkarni (Unit 1402)",
        time: "35 mins ago",
        type: "deal",
      },
      {
        id: "act-3",
        agent: "Rahul Patil",
        agentAvatar: "RP",
        action: "updated pricing & unit availability for",
        target: "24K Manor (Phase 2)",
        time: "1 hour ago",
        type: "property",
      },
      {
        id: "act-4",
        agent: "CRM Automations",
        agentAvatar: "AI",
        action: "captured verified NRI inquiry from",
        target: "Sunil Shah via London Campaign",
        time: "2 hours ago",
        type: "lead",
      },
    ],
  },
  Dubai: {
    heroVillaImage: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80",
    metrics: {
      totalProperties: { value: 64, change: "+12% this month" },
      totalProjects: { value: 28, change: "6 luxury launches" },
      totalLeads: { value: 246, change: "+18.5% global" },
      totalClients: { value: 115, change: "+16 this month" },
      activeInventoryValue: { value: "AED 620M", change: "100% Freehold" },
    },
    todayOverview: {
      freshLeads: 6,
      scheduledVisits: 3,
      pendingEnquiries: 9,
      hotProspects: 5,
      activeListings: 58,
    },
    pipelineFunnel: [
      { stage: "New Leads", count: 58, percentage: 100, color: "#6366F1" },
      { stage: "Contacted", count: 44, percentage: 76, color: "#8B5CF6" },
      { stage: "Site Visit", count: 28, percentage: 48, color: "#3B82F6" },
      { stage: "Negotiation", count: 16, percentage: 28, color: "#F59E0B" },
      { stage: "Booked", count: 12, percentage: 21, color: "#10B981" },
    ],
    monthlyInquiries: [
      { month: "Jun", leads: 95, visits: 32, deals: 8 },
      { month: "Jul", leads: 118, visits: 44, deals: 11 },
      { month: "Aug", leads: 142, visits: 53, deals: 14 },
      { month: "Sep", leads: 175, visits: 66, deals: 17 },
      { month: "Oct", leads: 210, visits: 78, deals: 21 },
      { month: "Nov", leads: 246, visits: 92, deals: 26 },
    ],
    micromarkets: [
      { name: "Downtown Dubai", count: 22, share: 34 },
      { name: "Business Bay", count: 16, share: 25 },
      { name: "Palm Jebel Ali", count: 12, share: 19 },
      { name: "Dubai Harbour", count: 8, share: 13 },
      { name: "Dubailand", count: 6, share: 9 },
    ],
    recentLeads: [
      {
        id: "l-dxb-1",
        name: "Tariq Al-Mansoor",
        avatar: "TM",
        phone: "+971 50 489 1234",
        email: "tariq.mansoor@almansoor.ae",
        interest: "Sky Mansion / Hypertower Suite",
        property: "Burj Binghatti Jacob & Co",
        budget: "AED 14.5M",
        source: "Website",
        status: "Hot",
        time: "10 mins ago",
        score: 98,
      },
      {
        id: "l-dxb-2",
        name: "Elena Rostova",
        avatar: "ER",
        phone: "+971 52 890 4455",
        email: "elena.rostova@geneva-inv.ch",
        interest: "Beachfront Coral Villa",
        property: "Palm Jebel Ali",
        budget: "AED 22.0M",
        source: "Referral",
        status: "Hot",
        time: "30 mins ago",
        score: 95,
      },
      {
        id: "l-dxb-3",
        name: "Sameer Merchant",
        avatar: "SM",
        phone: "+971 55 312 9081",
        email: "sameer@merchanttech.com",
        interest: "Full Floor Executive HQ",
        property: "Lumena by Omniyat",
        budget: "AED 18.0M",
        source: "WhatsApp",
        status: "Qualified",
        time: "1 hour ago",
        score: 89,
      },
      {
        id: "l-dxb-4",
        name: "Marcus & Sophie Vance",
        avatar: "MV",
        phone: "+65 9123 4567",
        email: "marcus.vance@singtel.sg",
        interest: "Eco-luxury Forest Townhouse",
        property: "Ghaf Woods, Dubailand",
        budget: "AED 3.8M",
        source: "Campaign",
        status: "Warm",
        time: "4 hours ago",
        score: 79,
      },
      {
        id: "l-dxb-5",
        name: "Karim Benali",
        avatar: "KB",
        phone: "+33 6 12 34 56 78",
        email: "karim.benali@pariscapital.fr",
        interest: "Waterfront 2 BR Canal View",
        property: "Binghatti Aquarise",
        budget: "AED 2.9M",
        source: "Walk-in",
        status: "New",
        time: "6 hours ago",
        score: 68,
      },
    ],
    recentProperties: [
      {
        id: "prop-d1",
        title: "Burj Binghatti Jacob & Co Suite",
        developer: "Binghatti Developers",
        location: "Business Bay, Dubai",
        price: "AED 14.5M",
        numericPrice: 14500000,
        type: "Sky Villa",
        bhk: "3 BR",
        status: "New Launch",
        views: 3820,
        inquiries: 88,
        image: "https://images.unsplash.com/photo-1582407947304-fd86f028f716?auto=format&fit=crop&w=600&q=80",
        growth: "+32%",
      },
      {
        id: "prop-d2",
        title: "Palm Jebel Ali Beachfront Villa",
        developer: "Nakheel",
        location: "Jebel Ali, Dubai",
        price: "AED 24.0M",
        numericPrice: 24000000,
        type: "Signature Villa",
        bhk: "6 BR",
        status: "Active",
        views: 2940,
        inquiries: 62,
        image: "https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=600&q=80",
        growth: "+28%",
      },
      {
        id: "prop-d3",
        title: "Lumena Full Executive Floor",
        developer: "Omniyat",
        location: "Business Bay, Dubai",
        price: "AED 18.2M",
        numericPrice: 18200000,
        type: "Commercial HQ",
        bhk: "6,800 sq.ft.",
        status: "Active",
        views: 1650,
        inquiries: 41,
        image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80",
        growth: "+15%",
      },
      {
        id: "prop-d4",
        title: "Ghaf Woods Eco-Townhouse",
        developer: "Majid Al Futtaim",
        location: "Dubailand, Dubai",
        price: "AED 3.8M",
        numericPrice: 3800000,
        type: "Townhouse",
        bhk: "3 BR",
        status: "Under Offer",
        views: 2410,
        inquiries: 54,
        image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80",
        growth: "+19%",
      },
    ],
    upcomingVisits: [
      {
        id: "v-dxb-1",
        clientName: "Tariq Al-Mansoor",
        clientPhone: "+971 50 489 1234",
        property: "Burj Binghatti Sales Gallery (Downtown)",
        date: "Today",
        time: "03:00 PM",
        agent: "Layla Hassan",
        status: "Confirmed",
        notes: "Private VIP presentation for top-tier Sky Villa floor allocations.",
      },
      {
        id: "v-dxb-2",
        clientName: "Elena Rostova",
        clientPhone: "+971 52 890 4455",
        property: "Palm Jebel Ali Yacht Tour & Site Inspection",
        date: "Today",
        time: "05:30 PM",
        agent: "Rahul Patil",
        status: "Confirmed",
        notes: "Yacht departure from Dubai Marina to island frond site.",
      },
      {
        id: "v-dxb-3",
        clientName: "Sameer Merchant",
        clientPhone: "+971 55 312 9081",
        property: "Lumena by Omniyat (Executive Mockup Floor)",
        date: "Tomorrow",
        time: "02:00 PM",
        agent: "Layla Hassan",
        status: "Pending",
        notes: "Commercial space planning & Golden Visa qualification review.",
      },
    ],
    activities: [
      {
        id: "act-dxb-1",
        agent: "Layla Hassan",
        agentAvatar: "LH",
        action: "received signed SPA & deposit from",
        target: "Tariq Al-Mansoor (Burj Binghatti)",
        time: "18 mins ago",
        type: "deal",
      },
      {
        id: "act-dxb-2",
        agent: "Rahul Patil",
        agentAvatar: "RP",
        action: "arranged luxury private site visit for",
        target: "Elena Rostova (Palm Jebel Ali)",
        time: "45 mins ago",
        type: "visit",
      },
      {
        id: "act-dxb-3",
        agent: "Layla Hassan",
        agentAvatar: "LH",
        action: "verified Golden Visa eligibility for",
        target: "Sameer Merchant",
        time: "2 hours ago",
        type: "lead",
      },
      {
        id: "act-dxb-4",
        agent: "Inventory Team",
        agentAvatar: "IT",
        action: "released 4 new penthouses in",
        target: "Mercedes-Benz Places by Binghatti",
        time: "3 hours ago",
        type: "property",
      },
    ],
  },
};
