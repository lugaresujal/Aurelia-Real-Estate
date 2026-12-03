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
import SiteVisits from "./pages/SiteVisits";
import Clients from "./pages/Clients";
import Team from "./pages/Team";
import Settings from "./pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="banners" element={<Banners />} />
        <Route path="services" element={<Services />} />
        <Route path="stats" element={<Stats />} />
        <Route path="offices" element={<Offices />} />
        <Route path="social" element={<SocialLinks />} />
        <Route path="seo" element={<SeoPages />} />
        <Route path="testimonials" element={<Testimonials />} />
        <Route path="blog" element={<Blog />} />
        <Route path="faqs" element={<Faqs />} />
        <Route path="projects" element={<Projects />} />
        <Route path="properties" element={<Properties />} />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="site-visits" element={<SiteVisits />} />
        <Route path="clients" element={<Clients />} />
        <Route path="team" element={<Team />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
