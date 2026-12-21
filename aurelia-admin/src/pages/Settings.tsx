import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bell,
  Building2,
  Database,
  Download,
  Eye,
  EyeOff,
  Globe,
  History,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Shield,
  ShieldAlert,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import {
  ActivityLogRow,
  AdminProfile,
  ApiError,
  LoginActivity,
  SettingsData,
  SettingsSectionKey,
  SystemStatus,
  changePassword,
  exportEnquiriesBackup,
  exportSettingsBackup,
  exportSubscribersBackup,
  fetchMe,
  fetchSettings,
  fetchSettingsActivity,
  fetchSettingsStatus,
  logoutAllSessions,
  saveSettingsSection,
  sendTestEmail,
  updateProfile,
} from "../api/settings";
import { canManageUsers, getToken, login, session } from "../api/auth";
import { exportAll, logActivity, resetAll } from "../api/store";
import { useTheme } from "../lib/theme";
import { fmtDateTime } from "../lib/utils";
import { Badge, Button, Card, Confirm, PageHeader, Toggle } from "../components/ui";
import {
  Field,
  SectionCard,
  SectionFooter,
  StatusNotice,
  downloadFile,
  inputCls,
  passwordStrength,
  rowsToCsv,
} from "../components/settings/SettingsShell";

type TabId =
  | "account"
  | "security"
  | "website"
  | "markets"
  | "email"
  | "notifications"
  | "social"
  | "contact"
  | "seo"
  | "backup"
  | "activity";

const TABS: { id: TabId; label: string; icon: typeof User }[] = [
  { id: "account", label: "Admin Account", icon: User },
  { id: "security", label: "Security & Password", icon: Shield },
  { id: "website", label: "Website Configuration", icon: Globe },
  { id: "markets", label: "India & Dubai", icon: MapPin },
  { id: "email", label: "Email Configuration", icon: Mail },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "social", label: "Social Media", icon: Share2 },
  { id: "contact", label: "Contact Information", icon: Phone },
  { id: "seo", label: "SEO Settings", icon: Building2 },
  { id: "backup", label: "Backup & Data", icon: Database },
  { id: "activity", label: "Activity Logs", icon: History },
];

const ROLE_TONES: Record<string, string> = { "Super Admin": "gold", Editor: "blue", Viewer: "gray" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

const EMPTY_SETTINGS: SettingsData = {
  website: {
    name: "",
    logoUrl: "",
    faviconUrl: "",
    contactEmail: "",
    contactPhone: "",
    defaultMarket: "Pune",
    maintenanceMode: false,
    footerCopyright: "",
  },
  markets: {
    india: { contactEmail: "", whatsapp: "", phone: "", address: "", displayName: "", tagline: "" },
    dubai: { contactEmail: "", whatsapp: "", phone: "", address: "", displayName: "", tagline: "" },
  },
  email: {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    user: "",
    fromEmail: "",
    fromName: "",
    indiaRecipient: "",
    dubaiRecipient: "",
    smtpPassSet: false,
    smtpPassSource: "none",
  },
  notifications: {
    newEnquiryEmail: true,
    newsletterEmail: true,
    customerConfirmation: true,
  },
  social: { instagram: "", facebook: "", linkedin: "", youtube: "", others: [] },
  contact: {
    supportEmail: "",
    supportPhone: "",
    businessName: "",
    businessHours: "",
    indiaAddress: "",
    dubaiAddress: "",
  },
  seo: {
    metaTitle: "",
    metaDescription: "",
    keywords: "",
    ogImage: "",
    favicon: "",
    gaId: "",
    searchConsole: "",
  },
};

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const me = session();
  const isSuperAdmin = canManageUsers();

  const [activeTab, setActiveTab] = useState<TabId>("account");
  const [loading, setLoading] = useState(true);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthEmail, setReauthEmail] = useState(me?.email || "");
  const [reauthPw, setReauthPw] = useState("");
  const [reauthErr, setReauthErr] = useState("");
  const [reauthBusy, setReauthBusy] = useState(false);

  const [banner, setBanner] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(
    null,
  );

  // Server-loaded state
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [loginActivity, setLoginActivity] = useState<LoginActivity | null>(null);
  const [savedSettings, setSavedSettings] = useState<SettingsData>(EMPTY_SETTINGS);
  const [draft, setDraft] = useState<SettingsData>(EMPTY_SETTINGS);
  const [statusInfo, setStatusInfo] = useState<SystemStatus | null>(null);
  const [activities, setActivities] = useState<ActivityLogRow[]>([]);

  // Account & Security form states
  const [profUsername, setProfUsername] = useState(me?.username || me?.name || "");
  const [profEmail, setProfEmail] = useState(me?.email || "");
  const [profCurrentPw, setProfCurrentPw] = useState("");
  const [profSaving, setProfSaving] = useState(false);

  const [secCurrentPw, setSecCurrentPw] = useState("");
  const [secNewPw, setSecNewPw] = useState("");
  const [secConfirmPw, setSecConfirmPw] = useState("");
  const [showSecPw, setShowSecPw] = useState(false);
  const [secSaving, setSecSaving] = useState(false);
  const [logoutAllBusy, setLogoutAllBusy] = useState(false);

  // Email password (never prefilled from API) + test email
  const [smtpPassword, setSmtpPassword] = useState("");
  const [showSmtpPw, setShowSmtpPw] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [testBusy, setTestBusy] = useState(false);

  // Saving & confirmation modals
  const [savingSection, setSavingSection] = useState<SettingsSectionKey | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    text: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [resetLocalOpen, setResetLocalOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setBanner(null);

    if (!getToken()) {
      setNeedsReauth(true);
      setLoading(false);
      return;
    }

    try {
      const [meRes, statusRes, activityRes] = await Promise.all([
        fetchMe(),
        fetchSettingsStatus(),
        fetchSettingsActivity(),
      ]);

      setAdminProfile(meRes.admin);
      setLoginActivity(meRes.loginActivity);
      setProfUsername(meRes.admin.username);
      setProfEmail(meRes.admin.email);
      setStatusInfo(statusRes.status);
      setActivities(activityRes.activities);

      try {
        const sRes = await fetchSettings();
        setSavedSettings(sRes.settings);
        setDraft(sRes.settings);
        setTestTo((prev) => prev || sRes.settings.email.indiaRecipient || meRes.admin.email);
      } catch (err) {
        if (err instanceof ApiError && err.status === 503) {
          setBanner({
            tone: "info",
            text: "Database is currently disconnected. Account status is limited until MongoDB Atlas is connected.",
          });
        } else {
          throw err;
        }
      }

      setNeedsReauth(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsReauth(true);
        setBanner({ tone: "error", text: err.message });
      } else {
        setBanner({
          tone: "error",
          text: err instanceof Error ? err.message : "Could not load Settings.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleReauth = async (e: FormEvent) => {
    e.preventDefault();
    if (reauthBusy) return;
    setReauthBusy(true);
    setReauthErr("");
    try {
      const ok = await login(reauthEmail, reauthPw);
      if (!ok || !getToken()) {
        setReauthErr("Could not verify credentials against the backend.");
        return;
      }
      setReauthPw("");
      setNeedsReauth(false);
      await loadAll();
    } finally {
      setReauthBusy(false);
    }
  };

  // Dirty tracking per section
  const isDirty = useMemo(() => {
    const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    return {
      account:
        Boolean(adminProfile) &&
        (profUsername.trim() !== adminProfile!.username ||
          profEmail.trim().toLowerCase() !== adminProfile!.email),
      website: !eq(draft.website, savedSettings.website),
      markets: !eq(draft.markets, savedSettings.markets),
      email: !eq(draft.email, savedSettings.email) || smtpPassword.length > 0,
      notifications: !eq(draft.notifications, savedSettings.notifications),
      social: !eq(draft.social, savedSettings.social),
      contact: !eq(draft.contact, savedSettings.contact),
      seo: !eq(draft.seo, savedSettings.seo),
    };
  }, [adminProfile, profUsername, profEmail, draft, savedSettings, smtpPassword]);

  const refreshActivityAndStatus = async () => {
    try {
      const [statusRes, activityRes] = await Promise.all([
        fetchSettingsStatus(),
        fetchSettingsActivity(),
      ]);
      setStatusInfo(statusRes.status);
      setActivities(activityRes.activities);
    } catch {
      // Non-fatal
    }
  };

  // ---------------------------------------------------------------- Account
  const validateAndConfirmProfile = () => {
    setBanner(null);
    const uname = profUsername.trim();
    const uemail = profEmail.trim().toLowerCase();
    if (uname.length < 2) {
      setBanner({ tone: "error", text: "Username must be at least 2 characters." });
      return;
    }
    if (!EMAIL_RE.test(uemail)) {
      setBanner({ tone: "error", text: "Enter a valid email address." });
      return;
    }
    if (!profCurrentPw) {
      setBanner({ tone: "error", text: "Enter your current password to save profile changes." });
      return;
    }
    setConfirmAction({
      title: "Update admin account?",
      text: "Changing your username or email takes effect immediately for future sign-ins.",
      confirmLabel: "Update profile",
      onConfirm: () => {
        setConfirmAction(null);
        void submitProfile();
      },
    });
  };

  const submitProfile = async () => {
    setProfSaving(true);
    setBanner(null);
    try {
      const res = await updateProfile({
        currentPassword: profCurrentPw,
        username: profUsername.trim(),
        email: profEmail.trim().toLowerCase(),
      });
      setAdminProfile(res.admin);
      setProfUsername(res.admin.username);
      setProfEmail(res.admin.email);
      setProfCurrentPw("");
      setBanner({ tone: "success", text: res.message || "Profile updated." });
      await refreshActivityAndStatus();
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not update profile.",
      });
    } finally {
      setProfSaving(false);
    }
  };

  // --------------------------------------------------------------- Security
  const pwStrength = passwordStrength(secNewPw);

  const validateAndConfirmPassword = () => {
    setBanner(null);
    if (!secCurrentPw) {
      setBanner({ tone: "error", text: "Enter your current password." });
      return;
    }
    if (!pwStrength.valid) {
      setBanner({ tone: "error", text: pwStrength.hint });
      return;
    }
    if (secNewPw !== secConfirmPw) {
      setBanner({ tone: "error", text: "New password and confirmation do not match." });
      return;
    }
    if (secNewPw === secCurrentPw) {
      setBanner({
        tone: "error",
        text: "Your new password must be different from your current password.",
      });
      return;
    }
    setConfirmAction({
      title: "Change admin password?",
      text: "Your password will be updated immediately and all other active sessions will be signed out.",
      confirmLabel: "Change password",
      onConfirm: () => {
        setConfirmAction(null);
        void submitPasswordChange();
      },
    });
  };

  const submitPasswordChange = async () => {
    setSecSaving(true);
    setBanner(null);
    try {
      const res = await changePassword({
        currentPassword: secCurrentPw,
        newPassword: secNewPw,
      });
      setAdminProfile(res.admin);
      setSecCurrentPw("");
      setSecNewPw("");
      setSecConfirmPw("");
      setBanner({ tone: "success", text: res.message });
      await refreshActivityAndStatus();
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not change password.",
      });
    } finally {
      setSecSaving(false);
    }
  };

  const handleLogoutAll = async () => {
    setConfirmAction(null);
    setLogoutAllBusy(true);
    setBanner(null);
    try {
      const res = await logoutAllSessions();
      setBanner({ tone: "success", text: res.message });
      await refreshActivityAndStatus();
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not end other sessions.",
      });
    } finally {
      setLogoutAllBusy(false);
    }
  };

  // ------------------------------------------------------- Global sections
  const validateClientSection = (section: SettingsSectionKey): string => {
    if (section === "website") {
      if (!draft.website.name.trim()) return "Website name is required.";
      if (draft.website.logoUrl.trim() && !URL_RE.test(draft.website.logoUrl.trim())) {
        return "Logo URL must start with http:// or https://.";
      }
      if (draft.website.faviconUrl.trim() && !URL_RE.test(draft.website.faviconUrl.trim())) {
        return "Favicon URL must start with http:// or https://.";
      }
      if (draft.website.contactEmail.trim() && !EMAIL_RE.test(draft.website.contactEmail.trim())) {
        return "Website contact email is not valid.";
      }
    }
    if (section === "markets") {
      for (const [k, label] of [
        ["india", "India / Pune"],
        ["dubai", "Dubai"],
      ] as const) {
        const m = draft.markets[k];
        if (m.contactEmail.trim() && !EMAIL_RE.test(m.contactEmail.trim())) {
          return `${label} contact email is not valid.`;
        }
      }
    }
    if (section === "email") {
      const port = Number(draft.email.port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        return "SMTP port must be between 1 and 65535.";
      }
      if (draft.email.user.trim() && !EMAIL_RE.test(draft.email.user.trim())) {
        return "SMTP username must be a valid email address.";
      }
      if (smtpPassword && smtpPassword.length < 6) {
        return "SMTP password must be at least 6 characters.";
      }
      if (draft.email.fromEmail.trim() && !EMAIL_RE.test(draft.email.fromEmail.trim())) {
        return "Sender email is not valid.";
      }
      if (draft.email.indiaRecipient.trim() && !EMAIL_RE.test(draft.email.indiaRecipient.trim())) {
        return "India enquiry recipient email is not valid.";
      }
      if (draft.email.dubaiRecipient.trim() && !EMAIL_RE.test(draft.email.dubaiRecipient.trim())) {
        return "Dubai enquiry recipient email is not valid.";
      }
    }
    if (section === "social") {
      for (const k of ["instagram", "facebook", "linkedin", "youtube"] as const) {
        const val = draft.social[k].trim();
        if (val && !URL_RE.test(val)) return `${k} URL must start with http:// or https://.`;
      }
      for (const item of draft.social.others) {
        if ((item.label.trim() && !item.url.trim()) || (!item.label.trim() && item.url.trim())) {
          return "Each custom social link needs both a label and URL.";
        }
        if (item.url.trim() && !URL_RE.test(item.url.trim())) {
          return "Custom social link URL must start with http:// or https://.";
        }
      }
    }
    if (section === "contact") {
      if (draft.contact.supportEmail.trim() && !EMAIL_RE.test(draft.contact.supportEmail.trim())) {
        return "Support email is not valid.";
      }
    }
    if (section === "seo") {
      if (draft.seo.ogImage.trim() && !URL_RE.test(draft.seo.ogImage.trim())) {
        return "Open Graph image URL must start with http:// or https://.";
      }
      if (draft.seo.favicon.trim() && !URL_RE.test(draft.seo.favicon.trim())) {
        return "Favicon URL must start with http:// or https://.";
      }
      if (
        draft.seo.gaId.trim() &&
        !/^(G-[A-Z0-9]{4,}|UA-\d{1,6}-\d{1,6})$/i.test(draft.seo.gaId.trim())
      ) {
        return "Google Analytics ID must look like G-XXXXXXX or UA-XXXXXXX-Y.";
      }
    }
    return "";
  };

  const commitSectionSave = async (section: SettingsSectionKey) => {
    setSavingSection(section);
    setBanner(null);
    try {
      const payload =
        section === "email"
          ? {
              ...draft.email,
              ...(smtpPassword ? { password: smtpPassword } : {}),
            }
          : draft[section];

      const res = await saveSettingsSection(section, payload as Record<string, unknown>);
      setSavedSettings(res.settings);
      setDraft(res.settings);
      if (section === "email") setSmtpPassword("");
      setBanner({ tone: "success", text: res.message });
      await refreshActivityAndStatus();
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not save settings.",
      });
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveSection = (section: SettingsSectionKey) => {
    setBanner(null);
    const err = validateClientSection(section);
    if (err) {
      setBanner({ tone: "error", text: err });
      return;
    }

    const smtpCredsChanged =
      section === "email" &&
      (smtpPassword.length > 0 ||
        draft.email.host !== savedSettings.email.host ||
        Number(draft.email.port) !== Number(savedSettings.email.port) ||
        Boolean(draft.email.secure) !== Boolean(savedSettings.email.secure) ||
        draft.email.user !== savedSettings.email.user);

    const maintenanceTurningOn =
      section === "website" &&
      draft.website.maintenanceMode &&
      !savedSettings.website.maintenanceMode;

    if (smtpCredsChanged) {
      setConfirmAction({
        title: "Verify & update SMTP configuration?",
        text: "The backend will verify connectivity against the SMTP server before saving. Enquiry emails will use these settings immediately.",
        confirmLabel: "Verify & save",
        onConfirm: () => {
          setConfirmAction(null);
          void commitSectionSave(section);
        },
      });
      return;
    }

    if (maintenanceTurningOn) {
      setConfirmAction({
        title: "Enable maintenance mode flag?",
        text: "This updates the maintenance mode setting in MongoDB. Confirm before saving.",
        confirmLabel: "Save changes",
        onConfirm: () => {
          setConfirmAction(null);
          void commitSectionSave(section);
        },
      });
      return;
    }

    void commitSectionSave(section);
  };

  const resetSectionDraft = (section: SettingsSectionKey) => {
    setBanner(null);
    setDraft((prev) => ({ ...prev, [section]: savedSettings[section] }));
    if (section === "email") setSmtpPassword("");
  };

  const handleSendTestEmail = async () => {
    setBanner(null);
    const to = testTo.trim().toLowerCase();
    if (to && !EMAIL_RE.test(to)) {
      setBanner({ tone: "error", text: "Enter a valid test recipient email address." });
      return;
    }
    setTestBusy(true);
    try {
      const res = await sendTestEmail(to);
      setBanner({ tone: res.dev ? "info" : "success", text: res.message });
      await refreshActivityAndStatus();
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Test email failed.",
      });
    } finally {
      setTestBusy(false);
    }
  };

  const handleExport = async (kind: "settings" | "enquiries-json" | "enquiries-csv" | "subscribers-json" | "subscribers-csv") => {
    setBanner(null);
    setExportBusy(kind);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      if (kind === "settings") {
        const res = await exportSettingsBackup();
        downloadFile(JSON.stringify(res, null, 2), `aurelia-settings-${stamp}.json`);
        setBanner({ tone: "success", text: "Settings JSON exported (secrets excluded)." });
      } else if (kind === "enquiries-json" || kind === "enquiries-csv") {
        const res = await exportEnquiriesBackup();
        if (kind === "enquiries-json") {
          downloadFile(JSON.stringify(res, null, 2), `aurelia-enquiries-${stamp}.json`);
        } else {
          downloadFile(rowsToCsv(res.enquiries), `aurelia-enquiries-${stamp}.csv`, "text/csv");
        }
        setBanner({ tone: "success", text: `Exported ${res.count} enquiry record(s).` });
      } else {
        const res = await exportSubscribersBackup();
        if (kind === "subscribers-json") {
          downloadFile(JSON.stringify(res, null, 2), `aurelia-subscribers-${stamp}.json`);
        } else {
          downloadFile(rowsToCsv(res.subscribers), `aurelia-subscribers-${stamp}.csv`, "text/csv");
        }
        setBanner({ tone: "success", text: `Exported ${res.count} subscriber record(s).` });
      }
      await refreshActivityAndStatus();
    } catch (err) {
      setBanner({
        tone: "error",
        text: err instanceof Error ? err.message : "Export failed.",
      });
    } finally {
      setExportBusy(null);
    }
  };

  if (needsReauth) {
    return (
      <>
        <PageHeader
          title="Settings"
          subtitle="Authenticate your admin session to manage Aurelia configurations."
        />
        <Card className="mx-auto max-w-md p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-gold to-gold-dark text-white">
              <Lock size={18} />
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50">
                Verify admin session
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sign in with your backend admin account to access Settings.
              </p>
            </div>
          </div>
          {banner && <div className="mb-4"><StatusNotice tone={banner.tone} message={banner.text} /></div>}
          <form onSubmit={handleReauth} className="space-y-4">
            <Field label="Admin Email">
              <input
                type="email"
                className={inputCls}
                value={reauthEmail}
                onChange={(e) => setReauthEmail(e.target.value)}
                required
              />
            </Field>
            <Field label="Password">
              <input
                type="password"
                className={inputCls}
                value={reauthPw}
                onChange={(e) => setReauthPw(e.target.value)}
                required
              />
            </Field>
            {reauthErr && <StatusNotice tone="error" message={reauthErr} />}
            <Button type="submit" className="w-full" disabled={reauthBusy}>
              {reauthBusy ? "Verifying…" : "Continue to Settings"}
            </Button>
          </form>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Manage admin security, website settings, India & Dubai markets, SMTP email, notifications, SEO, and backups."
        actions={
          <Button variant="outline" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} /> Refresh
          </Button>
        }
      />

      {banner && (
        <div className="mb-5">
          <StatusNotice tone={banner.tone} message={banner.text} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Settings sub-navigation */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="p-2.5">
            <nav aria-label="Settings sections" className="flex gap-1 overflow-x-auto lg:flex-col">
              {TABS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                const dirty =
                  id !== "security" &&
                  id !== "backup" &&
                  id !== "activity" &&
                  Boolean(isDirty[id as keyof typeof isDirty]);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setBanner(null);
                    }}
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-all ${
                      active
                        ? "bg-gradient-to-r from-ink to-ink-2 text-white shadow-md dark:from-gold dark:to-gold-dark dark:text-ink"
                        : "text-slate-600 hover:bg-sand/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={16} className={active ? "text-gold-light dark:text-ink" : "text-gold-dark dark:text-gold-light"} />
                      <span>{label}</span>
                    </span>
                    {dirty && (
                      <span
                        title="Unsaved changes"
                        className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </Card>
        </aside>

        {/* Active Settings panel */}
        <div className="min-w-0 space-y-5">
          {loading ? (
            <Card className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Loading Settings from Aurelia backend…
            </Card>
          ) : (
            <>
              {/* 1. Admin Account */}
              {activeTab === "account" && (
                <>
                  <SectionCard
                    icon={<User size={17} />}
                    title="Admin Account"
                    subtitle="Manage your administrator profile and view account metadata."
                    dirty={isDirty.account}
                    badge={
                      <Badge tone={ROLE_TONES[adminProfile?.role ?? me?.role ?? "Viewer"] ?? "gray"}>
                        {adminProfile?.role ?? me?.role}
                      </Badge>
                    }
                  >
                    <div className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-slate-100 bg-sand/40 p-4 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Username</p>
                        <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                          {adminProfile?.username || me?.name}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Account Created</p>
                        <p className="mt-0.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                          {fmtDateTime(adminProfile?.createdAt)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Last Login</p>
                        <p className="mt-0.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                          {fmtDateTime(adminProfile?.lastLogin || undefined)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Username">
                        <input
                          type="text"
                          className={inputCls}
                          value={profUsername}
                          onChange={(e) => setProfUsername(e.target.value)}
                          maxLength={80}
                        />
                      </Field>
                      <Field label="Email Address">
                        <input
                          type="email"
                          className={inputCls}
                          value={profEmail}
                          onChange={(e) => setProfEmail(e.target.value)}
                          maxLength={200}
                        />
                      </Field>
                      <Field
                        label="Current Password (required to confirm changes)"
                        hint="For your security, verify your current password before updating username or email."
                        span2
                      >
                        <input
                          type="password"
                          className={inputCls}
                          placeholder="Enter your current password"
                          value={profCurrentPw}
                          onChange={(e) => setProfCurrentPw(e.target.value)}
                          autoComplete="current-password"
                        />
                      </Field>
                    </div>

                    <SectionFooter
                      dirty={isDirty.account}
                      saving={profSaving}
                      onCancel={() => {
                        if (adminProfile) {
                          setProfUsername(adminProfile.username);
                          setProfEmail(adminProfile.email);
                        }
                        setProfCurrentPw("");
                        setBanner(null);
                      }}
                      onSave={validateAndConfirmProfile}
                      saveLabel="Update profile"
                    />
                  </SectionCard>

                  {/* Console Appearance (preserved) */}
                  <SectionCard
                    icon={<Sun size={17} />}
                    title="Console Appearance"
                    subtitle="Choose your preferred theme for this browser."
                  >
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setTheme("light")}
                        className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                          theme === "light"
                            ? "border-gold bg-gold/15 text-gold-dark shadow-sm ring-1 ring-gold/40 dark:text-gold-light"
                            : "border-slate-200 bg-white text-slate-700 hover:border-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        }`}
                      >
                        <Sun size={16} /> Light
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme("dark")}
                        className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${
                          theme === "dark"
                            ? "border-gold bg-gold/15 text-gold-dark shadow-sm ring-1 ring-gold/40 dark:text-gold-light"
                            : "border-slate-200 bg-white text-slate-700 hover:border-gold dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        }`}
                      >
                        <Moon size={16} /> Dark
                      </button>
                    </div>
                  </SectionCard>
                </>
              )}

              {/* 2. Security & Password */}
              {activeTab === "security" && (
                <>
                  <SectionCard
                    icon={<KeyRound size={17} />}
                    title="Security & Password"
                    subtitle="Update your password using bcrypt hashing and strong password rules."
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Current Password" span2>
                        <div className="relative">
                          <input
                            type={showSecPw ? "text" : "password"}
                            className={`${inputCls} pr-10`}
                            placeholder="Enter current password"
                            value={secCurrentPw}
                            onChange={(e) => setSecCurrentPw(e.target.value)}
                            autoComplete="current-password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSecPw((s) => !s)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            aria-label={showSecPw ? "Hide passwords" : "Show passwords"}
                          >
                            {showSecPw ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </Field>

                      <Field label="New Password">
                        <input
                          type={showSecPw ? "text" : "password"}
                          className={inputCls}
                          placeholder="At least 8 characters (letters & numbers)"
                          value={secNewPw}
                          onChange={(e) => setSecNewPw(e.target.value)}
                          autoComplete="new-password"
                        />
                        {secNewPw && (
                          <div className="mt-2 space-y-1">
                            <div className="flex gap-1">
                              {[1, 2, 3, 4].map((step) => (
                                <span
                                  key={step}
                                  className={`h-1.5 flex-1 rounded-full ${
                                    pwStrength.score >= step ? pwStrength.tone : "bg-slate-200 dark:bg-slate-700"
                                  }`}
                                />
                              ))}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              Strength: <strong>{pwStrength.label}</strong> — {pwStrength.hint}
                            </p>
                          </div>
                        )}
                      </Field>

                      <Field label="Confirm New Password">
                        <input
                          type={showSecPw ? "text" : "password"}
                          className={inputCls}
                          placeholder="Re-enter new password"
                          value={secConfirmPw}
                          onChange={(e) => setSecConfirmPw(e.target.value)}
                          autoComplete="new-password"
                        />
                        {secConfirmPw && secConfirmPw !== secNewPw && (
                          <span className="mt-1 block text-xs font-medium text-red-600">
                            Passwords do not match.
                          </span>
                        )}
                      </Field>
                    </div>

                    <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={secSaving || (!secCurrentPw && !secNewPw && !secConfirmPw)}
                        onClick={() => {
                          setSecCurrentPw("");
                          setSecNewPw("");
                          setSecConfirmPw("");
                          setBanner(null);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        disabled={secSaving}
                        onClick={validateAndConfirmPassword}
                      >
                        {secSaving ? "Updating…" : "Change password"}
                      </Button>
                    </div>
                  </SectionCard>

                  <SectionCard
                    icon={<ShieldAlert size={17} />}
                    title="Session Management & Login Activity"
                    subtitle="Control active JWT sessions and review recent login attempts."
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-sand/40 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-50">
                          Log out from all other sessions
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          Increments your account token version ({adminProfile?.tokenVersion ?? 0}) so every other device must sign in again.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={logoutAllBusy}
                        onClick={() =>
                          setConfirmAction({
                            title: "Sign out all other sessions?",
                            text: "Every other browser or device signed into this admin account will be signed out immediately. Your current session will remain active.",
                            confirmLabel: "Sign out others",
                            onConfirm: () => void handleLogoutAll(),
                          })
                        }
                      >
                        {logoutAllBusy ? "Signing out…" : "Log out other sessions"}
                      </Button>
                    </div>

                    <div className="mt-5">
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          Recent Failed Login History
                        </h3>
                        <span className="text-xs text-slate-500">
                          Last successful login: {fmtDateTime(loginActivity?.lastLogin || undefined)}
                        </span>
                      </div>
                      {!loginActivity?.failedLogins?.length ? (
                        <p className="rounded-xl border border-slate-100 px-4 py-3 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                          No failed login attempts recorded for this account.
                        </p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-sand/50 text-xs font-bold uppercase text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                              <tr>
                                <th className="px-4 py-2.5">Timestamp</th>
                                <th className="px-4 py-2.5">IP Address</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {loginActivity.failedLogins.map((f, i) => (
                                <tr key={`${f.at}-${i}`}>
                                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-200">
                                    {fmtDateTime(f.at)}
                                  </td>
                                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                                    {f.ip || "—"}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </SectionCard>
                </>
              )}

              {/* 3. Website Configuration */}
              {activeTab === "website" && (
                <SectionCard
                  icon={<Globe size={17} />}
                  title="Website Configuration"
                  subtitle="Brand identity, default market, maintenance flag, and footer details."
                  dirty={isDirty.website}
                  readOnly={!isSuperAdmin}
                >
                  <div className="mb-4">
                    <StatusNotice
                      tone="info"
                      message="Changes here are validated and saved persistently in MongoDB. Because the public website currently uses static data files (kept unchanged by strict scope), public frontend integration is required before these fields render dynamically on the public site."
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Website Name *">
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.website.name}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, website: { ...d.website, name: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field label="Default Country / Market">
                      <select
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.website.defaultMarket}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            website: {
                              ...d.website,
                              defaultMarket: e.target.value === "Dubai" ? "Dubai" : "Pune",
                            },
                          }))
                        }
                      >
                        <option value="Pune">India (Pune)</option>
                        <option value="Dubai">Dubai (UAE)</option>
                      </select>
                    </Field>
                    <Field label="Website Logo URL" hint="Full https:// URL to logo asset">
                      <input
                        type="url"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="https://..."
                        value={draft.website.logoUrl}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, website: { ...d.website, logoUrl: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field label="Favicon URL" hint="Full https:// URL to favicon">
                      <input
                        type="url"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="https://..."
                        value={draft.website.faviconUrl}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, website: { ...d.website, faviconUrl: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field label="Website Contact Email">
                      <input
                        type="email"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.website.contactEmail}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            website: { ...d.website, contactEmail: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Website Phone Number">
                      <input
                        type="tel"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="+91 86239 80239"
                        value={draft.website.contactPhone}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            website: { ...d.website, contactPhone: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Footer Copyright Text" span2>
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.website.footerCopyright}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            website: { ...d.website, footerCopyright: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <div className="sm:col-span-2 rounded-2xl border border-slate-100 bg-sand/40 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            Maintenance Mode
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Stores a maintenance flag in MongoDB (requires public frontend middleware to enforce).
                          </p>
                        </div>
                        <Toggle
                          checked={draft.website.maintenanceMode}
                          onChange={(v) => {
                            if (!isSuperAdmin) return;
                            setDraft((d) => ({
                              ...d,
                              website: { ...d.website, maintenanceMode: v },
                            }));
                          }}
                          label={draft.website.maintenanceMode ? "Enabled" : "Disabled"}
                        />
                      </div>
                    </div>
                  </div>
                  <SectionFooter
                    dirty={isDirty.website}
                    saving={savingSection === "website"}
                    disabled={!isSuperAdmin}
                    onCancel={() => resetSectionDraft("website")}
                    onSave={() => handleSaveSection("website")}
                  />
                </SectionCard>
              )}

              {/* 4. India & Dubai Configuration */}
              {activeTab === "markets" && (
                <SectionCard
                  icon={<MapPin size={17} />}
                  title="India & Dubai Configuration"
                  subtitle="Manage market-specific display details, office addresses, and contact numbers."
                  dirty={isDirty.markets}
                  readOnly={!isSuperAdmin}
                >
                  <div className="mb-4">
                    <StatusNotice
                      tone="info"
                      message="Enquiry email recipient routing (India vs Dubai) is live in Email Configuration. Market display information and WhatsApp display numbers saved here are stored in MongoDB without altering the existing public website WhatsApp integration until public frontend integration is added."
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    {(
                      [
                        { key: "india", title: "India / Pune", tone: "gold" },
                        { key: "dubai", title: "Dubai (UAE)", tone: "blue" },
                      ] as const
                    ).map(({ key, title, tone }) => {
                      const m = draft.markets[key];
                      const updateMarket = (patch: Partial<typeof m>) =>
                        setDraft((d) => ({
                          ...d,
                          markets: { ...d.markets, [key]: { ...d.markets[key], ...patch } },
                        }));
                      return (
                        <div
                          key={key}
                          className="rounded-2xl border border-slate-200/80 bg-sand/20 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                        >
                          <div className="mb-3 flex items-center justify-between">
                            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
                              {title}
                            </h3>
                            <Badge tone={tone}>{key === "india" ? "Pune" : "Dubai"}</Badge>
                          </div>
                          <div className="space-y-3">
                            <Field label="Market Display Name">
                              <input
                                className={inputCls}
                                disabled={!isSuperAdmin}
                                value={m.displayName}
                                onChange={(e) => updateMarket({ displayName: e.target.value })}
                              />
                            </Field>
                            <Field label="Contact Email">
                              <input
                                type="email"
                                className={inputCls}
                                disabled={!isSuperAdmin}
                                value={m.contactEmail}
                                onChange={(e) => updateMarket({ contactEmail: e.target.value })}
                              />
                            </Field>
                            <Field label="WhatsApp Number">
                              <input
                                type="tel"
                                className={inputCls}
                                disabled={!isSuperAdmin}
                                placeholder={key === "india" ? "+91 86239 80239" : "+971 585150487"}
                                value={m.whatsapp}
                                onChange={(e) => updateMarket({ whatsapp: e.target.value })}
                              />
                            </Field>
                            <Field label="Contact Phone">
                              <input
                                type="tel"
                                className={inputCls}
                                disabled={!isSuperAdmin}
                                value={m.phone}
                                onChange={(e) => updateMarket({ phone: e.target.value })}
                              />
                            </Field>
                            <Field label="Office Address">
                              <textarea
                                rows={2}
                                className={inputCls}
                                disabled={!isSuperAdmin}
                                value={m.address}
                                onChange={(e) => updateMarket({ address: e.target.value })}
                              />
                            </Field>
                            <Field label="Market Tagline">
                              <input
                                className={inputCls}
                                disabled={!isSuperAdmin}
                                value={m.tagline}
                                onChange={(e) => updateMarket({ tagline: e.target.value })}
                              />
                            </Field>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <SectionFooter
                    dirty={isDirty.markets}
                    saving={savingSection === "markets"}
                    disabled={!isSuperAdmin}
                    onCancel={() => resetSectionDraft("markets")}
                    onSave={() => handleSaveSection("markets")}
                  />
                </SectionCard>
              )}

              {/* 5. Email Configuration */}
              {activeTab === "email" && (
                <>
                  <SectionCard
                    icon={<Mail size={17} />}
                    title="Email Configuration (SMTP & Routing)"
                    subtitle="Live SMTP settings and India/Dubai enquiry routing. SMTP passwords are AES-256-GCM encrypted and never returned."
                    dirty={isDirty.email}
                    readOnly={!isSuperAdmin}
                    badge={
                      <Badge tone={draft.email.smtpPassSet ? "green" : "gray"}>
                        {draft.email.smtpPassSource === "settings"
                          ? "SMTP saved in DB"
                          : draft.email.smtpPassSource === "env"
                            ? "SMTP active via .env"
                            : "SMTP password unset"}
                      </Badge>
                    }
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="SMTP Host">
                        <input
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          value={draft.email.host}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, email: { ...d.email, host: e.target.value } }))
                          }
                        />
                      </Field>
                      <Field label="SMTP Port">
                        <input
                          type="number"
                          min={1}
                          max={65535}
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          value={draft.email.port}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              email: { ...d.email, port: Number(e.target.value) || 587 },
                            }))
                          }
                        />
                      </Field>
                      <Field label="SMTP Username (Email)">
                        <input
                          type="email"
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          value={draft.email.user}
                          onChange={(e) =>
                            setDraft((d) => ({ ...d, email: { ...d.email, user: e.target.value } }))
                          }
                        />
                      </Field>
                      <Field
                        label="SMTP Password / App Password"
                        hint={
                          draft.email.smtpPassSet
                            ? "Password is stored securely (masked). Leave blank to keep existing credentials."
                            : "Enter your SMTP password or Gmail App Password."
                        }
                      >
                        <div className="relative">
                          <input
                            type={showSmtpPw ? "text" : "password"}
                            className={`${inputCls} pr-10`}
                            disabled={!isSuperAdmin}
                            placeholder={draft.email.smtpPassSet ? "•••••••••••• (saved)" : "Enter SMTP password"}
                            value={smtpPassword}
                            onChange={(e) => setSmtpPassword(e.target.value)}
                            autoComplete="new-password"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSmtpPw((s) => !s)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                            aria-label={showSmtpPw ? "Hide SMTP password" : "Show SMTP password"}
                          >
                            {showSmtpPw ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </Field>
                      <Field label="Sender Email (From)">
                        <input
                          type="email"
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          value={draft.email.fromEmail}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              email: { ...d.email, fromEmail: e.target.value },
                            }))
                          }
                        />
                      </Field>
                      <Field label="Sender Display Name">
                        <input
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          placeholder="Aurelia Website"
                          value={draft.email.fromName}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              email: { ...d.email, fromName: e.target.value },
                            }))
                          }
                        />
                      </Field>
                      <Field label="India (Pune) Enquiry Recipient" hint="All India/Pune form submissions route here">
                        <input
                          type="email"
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          value={draft.email.indiaRecipient}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              email: { ...d.email, indiaRecipient: e.target.value },
                            }))
                          }
                        />
                      </Field>
                      <Field label="Dubai Enquiry Recipient" hint="All Dubai form submissions route here">
                        <input
                          type="email"
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          value={draft.email.dubaiRecipient}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              email: { ...d.email, dubaiRecipient: e.target.value },
                            }))
                          }
                        />
                      </Field>
                      <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-sand/40 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            Use TLS / SSL (SMTP Secure)
                          </p>
                          <p className="text-xs text-slate-500">Enable for port 465; keep disabled for STARTTLS on port 587.</p>
                        </div>
                        <Toggle
                          checked={draft.email.secure}
                          onChange={(v) => {
                            if (!isSuperAdmin) return;
                            setDraft((d) => ({ ...d, email: { ...d.email, secure: v } }));
                          }}
                          label={draft.email.secure ? "SSL (465)" : "STARTTLS (587)"}
                        />
                      </div>
                    </div>

                    <SectionFooter
                      dirty={isDirty.email}
                      saving={savingSection === "email"}
                      disabled={!isSuperAdmin}
                      onCancel={() => resetSectionDraft("email")}
                      onSave={() => handleSaveSection("email")}
                    />
                  </SectionCard>

                  <SectionCard
                    icon={<Send size={17} />}
                    title="Send Test Email"
                    subtitle="Sends a live test email using the currently saved SMTP configuration."
                    readOnly={!isSuperAdmin}
                  >
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="min-w-[240px] flex-1">
                        <Field label="Test Recipient Email">
                          <input
                            type="email"
                            className={inputCls}
                            disabled={!isSuperAdmin || testBusy}
                            placeholder="recipient@example.com"
                            value={testTo}
                            onChange={(e) => setTestTo(e.target.value)}
                          />
                        </Field>
                      </div>
                      <Button
                        type="button"
                        disabled={!isSuperAdmin || testBusy}
                        onClick={() => void handleSendTestEmail()}
                      >
                        <Send size={15} /> {testBusy ? "Sending…" : "Send test email"}
                      </Button>
                    </div>
                  </SectionCard>
                </>
              )}

              {/* 6. Notifications */}
              {activeTab === "notifications" && (
                <SectionCard
                  icon={<Bell size={17} />}
                  title="Notification Settings"
                  subtitle="Control live email notifications triggered by website forms."
                  dirty={isDirty.notifications}
                  readOnly={!isSuperAdmin}
                >
                  <div className="space-y-3">
                    {[
                      {
                        key: "newEnquiryEmail" as const,
                        title: "New Enquiry Email Notifications",
                        desc: "Email the configured India or Dubai recipient whenever a website enquiry is submitted (enquiries are always saved in MongoDB).",
                      },
                      {
                        key: "newsletterEmail" as const,
                        title: "Newsletter Subscription Notifications",
                        desc: "Notify the country recipient when a visitor subscribes from the website footer.",
                      },
                      {
                        key: "customerConfirmation" as const,
                        title: "Customer Confirmation Emails",
                        desc: "Send an Aurelia-branded acknowledgement email to the customer after their enquiry.",
                      },
                    ].map(({ key, title, desc }) => (
                      <div
                        key={key}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-sand/30 p-4 dark:border-slate-800 dark:bg-slate-800/30"
                      >
                        <div className="max-w-xl">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{title}</p>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{desc}</p>
                        </div>
                        <Toggle
                          checked={draft.notifications[key]}
                          onChange={(v) => {
                            if (!isSuperAdmin) return;
                            setDraft((d) => ({
                              ...d,
                              notifications: { ...d.notifications, [key]: v },
                            }));
                          }}
                          label={draft.notifications[key] ? "Enabled" : "Disabled"}
                        />
                      </div>
                    ))}
                  </div>
                  {!draft.notifications.newEnquiryEmail && (
                    <div className="mt-4">
                      <StatusNotice
                        tone="info"
                        message="Internal enquiry emails are currently toggled off. Enquiries will still be saved to MongoDB, but staff will not receive email alerts unless re-enabled."
                      />
                    </div>
                  )}
                  <SectionFooter
                    dirty={isDirty.notifications}
                    saving={savingSection === "notifications"}
                    disabled={!isSuperAdmin}
                    onCancel={() => resetSectionDraft("notifications")}
                    onSave={() => handleSaveSection("notifications")}
                  />
                </SectionCard>
              )}

              {/* 7. Social Media */}
              {activeTab === "social" && (
                <SectionCard
                  icon={<Share2 size={17} />}
                  title="Social Media"
                  subtitle="Manage official Aurelia social links with URL validation."
                  dirty={isDirty.social}
                  readOnly={!isSuperAdmin}
                >
                  <div className="mb-4">
                    <StatusNotice
                      tone="info"
                      message="Social URLs are validated and persisted in MongoDB. Public website integration is required before the website footer consumes these dynamic URLs."
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {(
                      [
                        ["instagram", "Instagram URL"],
                        ["facebook", "Facebook URL"],
                        ["linkedin", "LinkedIn URL"],
                        ["youtube", "YouTube URL"],
                      ] as const
                    ).map(([key, label]) => (
                      <Field key={key} label={label}>
                        <input
                          type="url"
                          className={inputCls}
                          disabled={!isSuperAdmin}
                          placeholder="https://..."
                          value={draft.social[key]}
                          onChange={(e) =>
                            setDraft((d) => ({
                              ...d,
                              social: { ...d.social, [key]: e.target.value },
                            }))
                          }
                        />
                      </Field>
                    ))}
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        Additional Social Links
                      </span>
                      {isSuperAdmin && draft.social.others.length < 8 && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              social: {
                                ...d.social,
                                others: [...d.social.others, { label: "", url: "" }],
                              },
                            }))
                          }
                        >
                          <Plus size={14} /> Add link
                        </Button>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      {draft.social.others.map((item, idx) => (
                        <div key={idx} className="flex flex-wrap items-center gap-2">
                          <input
                            className={`${inputCls} flex-1 min-w-[140px]`}
                            disabled={!isSuperAdmin}
                            placeholder="Platform (e.g. X / Threads)"
                            value={item.label}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                social: {
                                  ...d.social,
                                  others: d.social.others.map((x, i) =>
                                    i === idx ? { ...x, label: e.target.value } : x,
                                  ),
                                },
                              }))
                            }
                          />
                          <input
                            type="url"
                            className={`${inputCls} flex-[2] min-w-[200px]`}
                            disabled={!isSuperAdmin}
                            placeholder="https://..."
                            value={item.url}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                social: {
                                  ...d.social,
                                  others: d.social.others.map((x, i) =>
                                    i === idx ? { ...x, url: e.target.value } : x,
                                  ),
                                },
                              }))
                            }
                          />
                          {isSuperAdmin && (
                            <Button
                              type="button"
                              variant="ghost"
                              aria-label="Remove social link"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  social: {
                                    ...d.social,
                                    others: d.social.others.filter((_, i) => i !== idx),
                                  },
                                }))
                              }
                            >
                              <Trash2 size={15} className="text-red-500" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <SectionFooter
                    dirty={isDirty.social}
                    saving={savingSection === "social"}
                    disabled={!isSuperAdmin}
                    onCancel={() => resetSectionDraft("social")}
                    onSave={() => handleSaveSection("social")}
                  />
                </SectionCard>
              )}

              {/* 8. Contact Information */}
              {activeTab === "contact" && (
                <SectionCard
                  icon={<Phone size={17} />}
                  title="Contact Information"
                  subtitle="Manage global support contact details and office addresses."
                  dirty={isDirty.contact}
                  readOnly={!isSuperAdmin}
                >
                  <div className="mb-4">
                    <StatusNotice
                      tone="info"
                      message="Saved persistently in MongoDB. Public website integration is required for the live Contact Us page and footer to display these values dynamically."
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Business Name">
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.contact.businessName}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            contact: { ...d.contact, businessName: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Support Email">
                      <input
                        type="email"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.contact.supportEmail}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            contact: { ...d.contact, supportEmail: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Support Phone Number">
                      <input
                        type="tel"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.contact.supportPhone}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            contact: { ...d.contact, supportPhone: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Business Hours">
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="Mon–Sat, 9:30 AM – 7:00 PM"
                        value={draft.contact.businessHours}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            contact: { ...d.contact, businessHours: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="India (Pune) Office Address">
                      <textarea
                        rows={2}
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.contact.indiaAddress}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            contact: { ...d.contact, indiaAddress: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Dubai Office Address">
                      <textarea
                        rows={2}
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        value={draft.contact.dubaiAddress}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            contact: { ...d.contact, dubaiAddress: e.target.value },
                          }))
                        }
                      />
                    </Field>
                  </div>
                  <SectionFooter
                    dirty={isDirty.contact}
                    saving={savingSection === "contact"}
                    disabled={!isSuperAdmin}
                    onCancel={() => resetSectionDraft("contact")}
                    onSave={() => handleSaveSection("contact")}
                  />
                </SectionCard>
              )}

              {/* 9. SEO Settings */}
              {activeTab === "seo" && (
                <SectionCard
                  icon={<Building2 size={17} />}
                  title="SEO Settings"
                  subtitle="Metadata, Open Graph defaults, and analytics verification fields."
                  dirty={isDirty.seo}
                  readOnly={!isSuperAdmin}
                >
                  <div className="mb-4">
                    <StatusNotice
                      tone="info"
                      message="SEO fields are saved securely in MongoDB. Public frontend integration is required before meta tags, Open Graph tags, and Google Analytics IDs take effect on the live website."
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label={`Website Meta Title (${draft.seo.metaTitle.length}/120)`}
                      span2
                    >
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        maxLength={120}
                        value={draft.seo.metaTitle}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, seo: { ...d.seo, metaTitle: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field
                      label={`Meta Description (${draft.seo.metaDescription.length}/300)`}
                      span2
                    >
                      <textarea
                        rows={3}
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        maxLength={300}
                        value={draft.seo.metaDescription}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            seo: { ...d.seo, metaDescription: e.target.value },
                          }))
                        }
                      />
                    </Field>
                    <Field label="Default Keywords" span2>
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="luxury real estate, Pune, Dubai properties"
                        maxLength={500}
                        value={draft.seo.keywords}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, seo: { ...d.seo, keywords: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field label="Open Graph Image URL">
                      <input
                        type="url"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="https://..."
                        value={draft.seo.ogImage}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, seo: { ...d.seo, ogImage: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field label="SEO Favicon URL">
                      <input
                        type="url"
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="https://..."
                        value={draft.seo.favicon}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, seo: { ...d.seo, favicon: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field label="Google Analytics ID" hint="Format: G-XXXXXXX or UA-XXXXXXX-Y">
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="G-XXXXXXXXXX"
                        value={draft.seo.gaId}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, seo: { ...d.seo, gaId: e.target.value } }))
                        }
                      />
                    </Field>
                    <Field label="Google Search Console Verification">
                      <input
                        className={inputCls}
                        disabled={!isSuperAdmin}
                        placeholder="Verification token"
                        value={draft.seo.searchConsole}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            seo: { ...d.seo, searchConsole: e.target.value },
                          }))
                        }
                      />
                    </Field>
                  </div>
                  <SectionFooter
                    dirty={isDirty.seo}
                    saving={savingSection === "seo"}
                    disabled={!isSuperAdmin}
                    onCancel={() => resetSectionDraft("seo")}
                    onSave={() => handleSaveSection("seo")}
                  />
                </SectionCard>
              )}

              {/* 10. Backup & Data Management */}
              {activeTab === "backup" && (
                <>
                  <SectionCard
                    icon={<Database size={17} />}
                    title="Database Status & Exports"
                    subtitle="Live MongoDB health, record counts, and safe non-destructive exports."
                    badge={
                      <Badge tone={statusInfo?.database === "connected" ? "green" : "red"}>
                        {statusInfo?.database === "connected" ? "MongoDB Connected" : "Disconnected"}
                      </Badge>
                    }
                  >
                    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-4">
                      <div className="rounded-2xl border border-slate-100 bg-sand/40 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                        <p className="text-xs font-semibold uppercase text-slate-500">Database</p>
                        <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                          {statusInfo?.databaseName || "—"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-100 bg-sand/40 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                        <p className="text-xs font-semibold uppercase text-slate-500">Enquiries</p>
                        <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                          {statusInfo?.counts ? statusInfo.counts.enquiries : "—"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-100 bg-sand/40 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                        <p className="text-xs font-semibold uppercase text-slate-500">Subscribers</p>
                        <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                          {statusInfo?.counts ? statusInfo.counts.subscribers : "—"}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-100 bg-sand/40 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                        <p className="text-xs font-semibold uppercase text-slate-500">Last Export</p>
                        <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {statusInfo?.lastBackup ? fmtDateTime(statusInfo.lastBackup) : "Never"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!isSuperAdmin || exportBusy !== null}
                        onClick={() => void handleExport("settings")}
                      >
                        <Download size={15} />
                        {exportBusy === "settings" ? "Exporting…" : "Export Settings (JSON)"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          downloadFile(
                            exportAll(),
                            `aurelia-cms-local-backup-${new Date().toISOString().slice(0, 10)}.json`,
                          )
                        }
                      >
                        <Download size={15} /> Export Local CMS Cache (JSON)
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!isSuperAdmin || exportBusy !== null}
                        onClick={() => void handleExport("enquiries-json")}
                      >
                        <Download size={15} />
                        {exportBusy === "enquiries-json" ? "Exporting…" : "Export Enquiries (JSON)"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!isSuperAdmin || exportBusy !== null}
                        onClick={() => void handleExport("enquiries-csv")}
                      >
                        <Download size={15} />
                        {exportBusy === "enquiries-csv" ? "Exporting…" : "Export Enquiries (CSV)"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!isSuperAdmin || exportBusy !== null}
                        onClick={() => void handleExport("subscribers-json")}
                      >
                        <Download size={15} />
                        {exportBusy === "subscribers-json" ? "Exporting…" : "Export Subscribers (JSON)"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!isSuperAdmin || exportBusy !== null}
                        onClick={() => void handleExport("subscribers-csv")}
                      >
                        <Download size={15} />
                        {exportBusy === "subscribers-csv" ? "Exporting…" : "Export Subscribers (CSV)"}
                      </Button>
                    </div>
                  </SectionCard>

                  <SectionCard
                    icon={<RefreshCw size={17} />}
                    title="Local Browser Cache Reset"
                    subtitle="Clears only local browser session cache and UI preferences. MongoDB records (Settings, Enquiries, Subscribers, Admin accounts, CMS content) are never deleted."
                    readOnly={!isSuperAdmin}
                  >
                    {isSuperAdmin ? (
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => setResetLocalOpen(true)}
                      >
                        Reset local browser cache
                      </Button>
                    ) : (
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        Only Super Admins can reset local console data.
                      </p>
                    )}
                  </SectionCard>
                </>
              )}

              {/* 11. Activity Logs */}
              {activeTab === "activity" && (
                <SectionCard
                  icon={<Activity size={17} />}
                  title="Settings Activity Logs"
                  subtitle="Audit trail of account, security, email, and configuration updates (secrets are never logged)."
                  badge={
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void refreshActivityAndStatus()}
                    >
                      <RefreshCw size={14} /> Refresh
                    </Button>
                  }
                >
                  {activities.length === 0 ? (
                    <p className="rounded-xl border border-slate-100 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      No Settings activity recorded yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <thead className="bg-sand/50 text-xs font-bold uppercase text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                          <tr>
                            <th className="px-4 py-3">Administrator</th>
                            <th className="px-4 py-3">Action</th>
                            <th className="px-4 py-3">Section</th>
                            <th className="px-4 py-3">Details</th>
                            <th className="px-4 py-3">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {activities.map((a) => (
                            <tr key={a._id} className="hover:bg-gold/5 dark:hover:bg-gold/10">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-slate-900 dark:text-slate-100">
                                  {a.adminName || "Admin"}
                                </p>
                                <p className="text-xs text-slate-500">{a.adminEmail}</p>
                              </td>
                              <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                                {a.action}
                              </td>
                              <td className="px-4 py-3">
                                <Badge tone="gold">{a.section || "settings"}</Badge>
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                                {a.detail || "—"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                                {fmtDateTime(a.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </SectionCard>
              )}
            </>
          )}
        </div>
      </div>

      <Confirm
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ""}
        text={confirmAction?.text || ""}
        confirmLabel={confirmAction?.confirmLabel || "Confirm"}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => confirmAction?.onConfirm()}
      />

      <Confirm
        open={resetLocalOpen}
        title="Reset local browser cache?"
        text="Every locally edited CMS list returns to starter content. MongoDB database collections are not affected."
        confirmLabel="Reset cache"
        onCancel={() => setResetLocalOpen(false)}
        onConfirm={() => {
          logActivity("reset", "console data", "system");
          resetAll();
          setResetLocalOpen(false);
          location.reload();
        }}
      />
    </>
  );
}
