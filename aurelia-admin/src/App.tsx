import { Route, Routes } from "react-router-dom";
import AdminLayout from "./layouts/AdminLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Banners from "./pages/Banners";
import Services from "./pages/Services";
import Stats from "./pages/Stats";
import Offices from "./pages/Offices";
import SocialLinks from "./pages/SocialLinks";
import SeoPages from "./pages/SeoPages";
import Testimonials from "./pages/Testimonials";
import Blog from "./pages/Blog";
import Faqs from "./pages/Faqs";
import Projects from "./pages/Projects";
import Properties from "./pages/Properties";
import Enquiries from "./pages/Enquiries";
import Customers from "./pages/Customers";
import SiteVisits from "./pages/SiteVisits";
import Clients from "./pages/Clients";
import Team from "./pages/Team";
import Settings from "./pages/Settings";
import Locations from "./pages/Locations";
import Subscribers from "./pages/Subscribers";
import MediaLibrary from "./pages/MediaLibrary";
import PagesContent from "./pages/PagesContent";
import EmailLogs from "./pages/EmailLogs";
import AdminUsers from "./pages/AdminUsers";
import Developers from "./pages/Developers";
import PageSections from "./pages/PageSections";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<AdminLayout />}>
        {/* Main */}
        <Route index element={<Dashboard />} />
        {/* Property management */}
        <Route path="properties" element={<Properties />} />
        <Route path="projects" element={<Projects />} />
        <Route path="locations" element={<Locations />} />
        {/* Customer management */}
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="customers" element={<Customers />} />
        <Route path="clients" element={<Clients />} />
        <Route path="site-visits" element={<SiteVisits />} />
        <Route path="subscribers" element={<Subscribers />} />
        {/* Website management */}
        <Route path="media" element={<MediaLibrary />} />
        <Route path="banners" element={<Banners />} />
        <Route path="content" element={<PagesContent />} />
        <Route path="team" element={<Team />} />
        {/* Legacy content routes — still reachable from Pages & Content */}
        <Route path="services" element={<Services />} />
        <Route path="stats" element={<Stats />} />
        <Route path="offices" element={<Offices />} />
        <Route path="social" element={<SocialLinks />} />
        <Route path="seo" element={<SeoPages />} />
        <Route path="testimonials" element={<Testimonials />} />
        <Route path="blog" element={<Blog />} />
        <Route path="faqs" element={<Faqs />} />
        <Route path="developers" element={<Developers />} />
        <Route path="pages" element={<PageSections />} />
        {/* System */}
        <Route path="email-logs" element={<EmailLogs />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
