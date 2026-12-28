
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { isSupabaseConfigured } from "./src/lib/supabase";
import { getCurrentUserProfile, onAuthStateChange, sendPasswordResetEmail, signInWithEmail, signOut, signUpCustomer, updatePassword } from "./src/lib/auth";
import { createServiceRequest, listMyServiceRequests, listAssignedProviderRequests, updateAssignedRequestStatus, listAdminServiceRequests, listApprovedProviders, assignRequestToProvider as assignRemoteRequestToProvider, updateAdminRequestStatus as updateRemoteAdminRequestStatus, uploadServiceRequestAttachments, listServiceRequestAttachments, reviewServiceRequestAttachment, createServiceRequestAttachmentUrl } from "./src/lib/requests";
import { listCommissionAgreements, createCommissionAgreement, updateCommissionAgreement, addCommissionPayment } from "./src/lib/commissions";
import { submitProviderApplication as submitRemoteProviderApplication, listApprovedProviders as listRemoteApprovedProviders, listProviderApplicationsForReview, reviewProviderApplication as reviewRemoteProviderApplication } from "./src/lib/provider-applications";
import { listApprovedBusTrips, submitBusTrip as submitRemoteBusTrip, listBusTripsForReview, reviewBusTrip as reviewRemoteBusTrip, createBusBookingRequest, listPendingBusBookingRequests, reviewBusBookingRequest as reviewRemoteBusBookingRequest } from "./src/lib/bus-travel";
import { listReceivingAccounts, addReceivingAccount, setReceivingAccountActive, submitTransferNotification, listMyTransferNotifications, listTransferNotifications, reviewTransferNotification } from "./src/lib/payment-accounts";

const USER_ROLES = {
  CUSTOMER: "customer",
  PROVIDER: "provider",
  ADMIN: "admin",
};

// مفاتيح التخزين الأصلية - لا تغيّرها
const STORAGE_KEY = "engaz_saved_requests_v1";
const COMMISSION_KEY = "engaz_commission_records_v1";
const PROVIDERS_KEY = "engaz_providers_v1";

const REQUEST_STATUSES = [
  "قيد المراجعة",
  "تم قبول الطلب",
  "تم تحويله لمقدم الخدمة",
  "قيد التنفيذ",
  "مكتمل",
  "مرفوض",
];

const COMMISSION_TYPES = [
  "نسبة مئوية",
  "مبلغ ثابت",
  "رسوم خدمة",
];

const services = [
  { icon: "🏦", title: "الخدمات الإلكترونية والمصرفية", description: "المساعدة في المعاملات الإلكترونية والمصرفية وتحديث البيانات وإجراءات طلب نسخة باللغة الإنجليزية من الرقم الوطني عبر الجهات المختصة." },
  { icon: "🚗", title: "التأمين والمركبات", description: "المساعدة في تأمين المركبات، التأمين ضد الغير والتأمين الشامل، وإجراءات الترخيص بعد استكمال المستندات المطلوبة." },
  { icon: "🎓", title: "المنح الدراسية والتعليم", description: "المساعدة في البحث عن فرص المنح والتقديم ومتابعة إجراءات القبول." },
  { icon: "📦", title: "الشحن والتوصيل", description: "خدمات الشحن والتوصيل داخل السودان وخارجه، مع تنسيق نقل البضائع والطرود." },
  { icon: "🚛", title: "النقل البري والبضائع", description: "التنسيق لطلبات النقل عبر الدفارات والجامبو واللواري وغيرها حسب الوجهة والتوفر." },
  { icon: "✈️", title: "حجز تذاكر الطيران", description: "المساعدة في حجز تذاكر الطيران للرحلات الداخلية والدولية." },
  { icon: "🚢", title: "السفر البحري", description: "المساعدة في الاستفسار وتنسيق تذاكر السفر البحري، بما في ذلك خط بورتسودان – جدة، وفق الجداول المتاحة." },
  { icon: "🚌", title: "السفر البري", description: "المساعدة في الاستفسار عن رحلات السفر البري والشركات والوجهات المتاحة." },
  { icon: "🏨", title: "الفنادق والإقامة", description: "المساعدة في البحث عن خيارات الإقامة والحجوزات." },
  { icon: "🛂", title: "التأشيرات والزيارات", description: "المساعدة في إجراءات التأشيرات والزيارات، ومعلومات العمرة والحج وتوثيق التأشيرات وفق المتطلبات الرسمية." },
  { icon: "🛍️", title: "التجارة والشراء والبيع", description: "عرض المنتجات وربط العملاء بالبائعين ومقدمي الخدمات." },
  { icon: "☀️", title: "الطاقة الشمسية والأجهزة الكهربائية", description: "التنسيق لطلب الأجهزة الكهربائية وأنظمة الطاقة الشمسية من المحلات ومقدمي الخدمة." },
  { icon: "🏠", title: "العقارات", description: "المساعدة في الوصول إلى عروض العقارات والإيجار والبيع." },
  { icon: "💼", title: "التوظيف وفرص العمل", description: "عرض فرص العمل وربط الباحثين عن عمل بالجهات المعلنة." },
  { icon: "🎨", title: "التصميم والطباعة", description: "تنسيق خدمات التصميم والإعلانات والطباعة." },
  { icon: "🔧", title: "صيانة الهواتف والحاسوب", description: "ربط العملاء بفنيي الصيانة وخدمات الدعم التقني." },
  { icon: "🧰", title: "الخدمات المنزلية والمهنية", description: "الوصول إلى مقدمي الخدمات المنزلية والمهنية حسب المنطقة." },
  { icon: "🩺", title: "حجز المواعيد الطبية", description: "المساعدة في الاستفسار وتنسيق مواعيد الزيارة لدى مقدمي الخدمات الصحية." },
  { icon: "📊", title: "المحاسبة وخدمات الأعمال", description: "المساعدة في الخدمات المحاسبية والإدارية وخدمات أصحاب الأعمال." },
];

const featuredProviders = [
  {
    name: "شركة الشرق الأوسط للتأمين",
    category: "التأمين والمركبات",
    description: "جهة تأمين يمكن الاستفسار عن خدماتها، مع تأكيد التغطية والشروط مباشرة من الشركة.",
  },
  {
    name: "محمد ود الفحل",
    category: "الطاقة الشمسية والأجهزة الكهربائية",
    description: "محل في عطبرة لمنتجات الأجهزة الكهربائية والطاقة الشمسية.",
  },
];

const skillCategories = [
  ["🪚", "النجارة والحدادة"],
  ["⚡", "الكهرباء والطاقة الشمسية"],
  ["🧵", "الخياطة والتصميم"],
  ["💻", "البرمجة والخدمات التقنية"],
  ["🎨", "الرسم والتصميم الإبداعي"],
  ["🍲", "الطبخ والمنتجات المنزلية"],
  ["📷", "التصوير والإنتاج"],
  ["🔧", "الصيانة والحرف المهنية"],
];

const opportunityCategories = [
  ["💼", "الوظائف المهنية", "فرص العمل في الشركات والمؤسسات."],
  ["🔧", "العمل الحرفي", "فرص للفنيين وأصحاب الحرف والصناعات."],
  ["🏠", "المشروعات المنزلية", "التعريف بالمنتجات والمشروعات الصغيرة."],
  ["🤝", "التعاون المهني", "ربط أصحاب الخبرات بالمشروعات والجهات."],
];

const learningCategories = [
  ["📘", "التدريب المهني", "التعرف على برامج التدريب واكتساب المهارات العملية."],
  ["🌐", "التعلم عن بُعد", "التعرف على فرص التعلم الإلكتروني."],
  ["🎓", "التأهيل الأكاديمي", "البحث عن برامج تعليمية ومنح دراسية."],
  ["🧑‍🏫", "تبادل الخبرات", "مساحة مستقبلية للاستفادة من خبرات الآخرين."],
];

const INSURANCE_COMPANIES = [
  "شركة الشرق الأوسط للتأمين",
  "شركة شيكان للتأمين",
  "شركة التأمين السودانية",
  "شركة النيلين للتأمين",
  "شركة أفريكان للتأمين",
  "شركة السلامة للتأمين المحدودة",
];
const BUS_COMPANIES = ["أرسنال", "وطنية", "حدباي"];
// قائمة أولية وفق أحدث بيانات شهادات المشغلين المتاحة؛ لا تؤكد توفر رحلات.
const AIRLINE_COMPANIES = [
  "سودانير – الخطوط الجوية السودانية",
  "بدر للطيران",
  "تاركو للطيران",
];
const OTHER_ENTITY_OPTION = "__other__";

const initialForm = {
  name: "",
  phone: "",
  service: services[0].title,
  selectedEntity: "",
  otherEntityName: "",
  details: "",
  location: "",
};

const initialAgreement = {
  requestId: "",
  providerName: "",
  type: "مبلغ ثابت",
  serviceValue: "",
  rate: "",
  amount: "",
};

function readStorage(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function money(value) {
  return `${Number(value || 0).toLocaleString("ar-SD")} جنيه`;
}

function App() {
  const [role, setRole] = useState(USER_ROLES.CUSTOMER);
  const [activeTab, setActiveTab] = useState("home");

  const [requests, setRequests] = useState(() =>
    isSupabaseConfigured ? [] : readStorage(STORAGE_KEY, [])
  );

  const [commissions, setCommissions] = useState(() =>
    isSupabaseConfigured ? [] : readStorage(COMMISSION_KEY, [])
  );

  const [providers, setProviders] = useState(() =>
    isSupabaseConfigured ? [] : readStorage(PROVIDERS_KEY, [
      "محمد ود الفحل",
      "شركة الشرق الأوسط للتأمين",
    ])
  );

  const [selectedProvider, setSelectedProvider] = useState("");
  const [remoteProviders, setRemoteProviders] = useState([]);
  const [newProvider, setNewProvider] = useState("");
  const [form, setForm] = useState(initialForm);
  const [selectedAttachments, setSelectedAttachments] = useState([]);
  const [attachmentsByRequest, setAttachmentsByRequest] = useState({});
  const [pendingAttachmentRequest, setPendingAttachmentRequest] = useState(null);
  const [search, setSearch] = useState("");
  const [trackingPhone, setTrackingPhone] = useState("");
  const [notice, setNotice] = useState("");
  const [authMode, setAuthMode] = useState("signin");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authFullName, setAuthFullName] = useState("");
  const [authPhone, setAuthPhone] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [authProfile, setAuthProfile] = useState(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [providerApplicationDraft, setProviderApplicationDraft] = useState({ businessName: "", service: services[0].title, location: "", description: "", phone: "" });
  const [providerReviewRows, setProviderReviewRows] = useState([]);
  const [approvedProviderRows, setApprovedProviderRows] = useState([]);
  const [providerBusy, setProviderBusy] = useState(false);
  const [busTrips, setBusTrips] = useState([]);
  const [busTripDraft, setBusTripDraft] = useState({ company: "", departure: "الدامر", destination: "", travelDate: "", departureTime: "", price: "", contact: "", seats: "" });
  const [busBookingDraft, setBusBookingDraft] = useState({ tripId: "", customerName: "", phone: "", passengers: "1", note: "" });
  const [busReviewRows, setBusReviewRows] = useState([]);
  const [busBookingReviewRows, setBusBookingReviewRows] = useState([]);
  const [busBusy, setBusBusy] = useState(false);
  const [receivingAccounts, setReceivingAccounts] = useState([]);
  const [receivingAccountDraft, setReceivingAccountDraft] = useState({ bankName: "", accountHolder: "", accountNumber: "", branchName: "" });
  const [transferDraft, setTransferDraft] = useState({ paymentAccountId: "", senderName: "", amount: "", transferReference: "", note: "" });
  const [myTransferRows, setMyTransferRows] = useState([]);
  const [transferReviewRows, setTransferReviewRows] = useState([]);
  const [paymentBusy, setPaymentBusy] = useState(false);


  const [agreementForm, setAgreementForm] = useState(initialAgreement);
  const [paymentRequestId, setPaymentRequestId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentEvidence, setPaymentEvidence] = useState("");

  useEffect(() => {
    return onAuthStateChange(({ event }) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setAuthPassword("");
        setNotice("أدخل كلمة المرور الجديدة لإكمال استعادة حسابك.");
      }
    });
  }, []);


  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    let active = true;
    Promise.all([listRemoteApprovedProviders(), listApprovedBusTrips()])
      .then(([providerRows, tripRows]) => {
        if (!active) return;
        setApprovedProviderRows(providerRows);
        setBusTrips(tripRows);
      })
      .catch((error) => { if (active) setNotice(error.message || "تعذر تحميل دليل مقدمي الخدمات والرحلات."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || role !== USER_ROLES.ADMIN) return undefined;
    let active = true;
    const load = async () => {
      try {
        if (activeTab === "provider-applications") {
          setProviderReviewRows(await listProviderApplicationsForReview());
        } else if (activeTab === "bus-trips") {
          const [trips, bookings] = await Promise.all([listBusTripsForReview(), listPendingBusBookingRequests()]);
          if (active) { setBusReviewRows(trips); setBusBookingReviewRows(bookings); }
        } else if (activeTab === "payment-accounts") {
          setReceivingAccounts(await listReceivingAccounts());
        } else if (activeTab === "transfer-review") {
          setTransferReviewRows(await listTransferNotifications());
        }
      } catch (error) { if (active) showNotice(error.message || "تعذر تحميل بيانات القسم."); }
    };
    void load();
    return () => { active = false; };
  }, [role, activeTab]);

  useEffect(() => {
    if (!isSupabaseConfigured || !authUser || role !== USER_ROLES.CUSTOMER || activeTab !== "transfer-notify") return undefined;
    let active = true;
    Promise.all([listReceivingAccounts(), listMyTransferNotifications()])
      .then(([accounts, transfers]) => {
        if (!active) return;
        setReceivingAccounts(accounts);
        setMyTransferRows(transfers);
      })
      .catch((error) => { if (active) showNotice(error.message || "تعذر تحميل بيانات التحويل."); });
    return () => { active = false; };
  }, [role, activeTab, authUser]);

  useEffect(() => {
    // Remote account data must never be written into shared legacy device keys.
    // Keep all three keys intact for a later reviewed migration.
    if (isSupabaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
      localStorage.setItem(COMMISSION_KEY, JSON.stringify(commissions));
      localStorage.setItem(PROVIDERS_KEY, JSON.stringify(providers));
    } catch {
      setNotice("تعذر حفظ البيانات على هذا الجهاز.");
    }
  }, [requests, commissions, providers]);

  useEffect(() => {
    if (!isSupabaseConfigured || role !== USER_ROLES.ADMIN || activeTab !== "manage") return undefined;
    let active = true;
    const loadAttachments = async () => {
      try {
        const entries = await Promise.all(
          requests.filter((request) => request.databaseId).map(async (request) => [
            request.id,
            await listServiceRequestAttachments(request.databaseId),
          ])
        );
        if (active) setAttachmentsByRequest(Object.fromEntries(entries));
      } catch (error) {
        if (active) showNotice(error.message || "تعذر تحميل مرفقات الطلبات.");
      }
    };
    void loadAttachments();
    return () => { active = false; };
  }, [role, activeTab, requests]);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;

    return services.filter((item) =>
      `${item.title} ${item.description}`.toLowerCase().includes(q)
    );
  }, [search]);

  const myRequests = useMemo(() => {
    const phone = trackingPhone.replace(/\s+/g, "");
    if (!phone) return [];

    return requests.filter(
      (item) => (item.phone || "").replace(/\s+/g, "") === phone
    );
  }, [requests, trackingPhone]);

  const providerRequests = useMemo(() => {
    if (role === USER_ROLES.PROVIDER && isSupabaseConfigured) {
      // The provider request list is already scoped by provider_id and RLS.
      return requests.filter((item) => Boolean(item.databaseId));
    }
    if (!selectedProvider) return [];
    return requests.filter((item) => item.providerName === selectedProvider);
  }, [requests, selectedProvider, role]);

  const totalDue = commissions.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalCollected = commissions.reduce(
    (sum, item) => sum + Number(item.collected || 0),
    0
  );

  const totalRemaining = totalDue - totalCollected;

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    getCurrentUserProfile().then(async (account) => {
      if (!active || !account) return;
      setAuthUser(account.user);
      setAuthProfile(account.profile);
      try {
        const remoteRequests = await listMyServiceRequests();
        if (active && remoteRequests.length) {
          setRequests((current) => {
            const localOnly = current.filter((item) => !remoteRequests.some((remote) => remote.id === item.id));
            return [...remoteRequests, ...localOnly];
          });
        }
      } catch {
        if (active) setNotice("تعذر تحميل طلبات الحساب من الخادم حالياً.");
      }
      const accountRole = account.profile.role;
      if (accountRole === "admin" || accountRole === "deputy_admin") {
        setRole(USER_ROLES.ADMIN);
        setActiveTab("dashboard");
        try {
          const [adminRequests, approvedProviders] = await Promise.all([
            listAdminServiceRequests(),
            listApprovedProviders(),
          ]);
          if (active) {
            setRequests(adminRequests);
            setRemoteProviders(approvedProviders);
            setProviders(approvedProviders.map((provider) => provider.business_name));
          }
          try {
            const remoteCommissions = await listCommissionAgreements();
            if (active) {
              setCommissions((current) => {
                const localOnly = current.filter((item) => !remoteCommissions.some((remote) => remote.requestId === item.requestId));
                return [...remoteCommissions, ...localOnly];
              });
            }
          } catch {
            if (active) setNotice("تم تحميل الطلبات، لكن سجل العمولات يحتاج إلى تطبيق ترحيل قاعدة البيانات.");
          }
        } catch {
          if (active) setNotice("تعذر تحميل الطلبات أو مقدمي الخدمة من قاعدة البيانات.");
        }
      } else if (accountRole === "provider" && account.providerProfile?.approval_status === "approved") {
        setRole(USER_ROLES.PROVIDER);
        setActiveTab("provider");
        setSelectedProvider(account.providerProfile.business_name || "");
        try {
          const assignedRequests = await listAssignedProviderRequests();
          if (active) {
            setRequests(assignedRequests);
          }
        } catch {
          if (active) setNotice("تعذر تحميل الإحالات المسندة إلى حساب مقدم الخدمة.");
        }
      } else if (accountRole === "provider") {
        setRole(USER_ROLES.CUSTOMER);
        setActiveTab("home");
        setNotice("حساب مقدم الخدمة قيد المراجعة أو لم يُعتمد بعد. ستظهر بوابة مقدم الخدمة بعد اعتماد الحساب.");
      }
    }).catch(() => {
      // A missing profile must not grant access to privileged screens.
    });
    return () => { active = false; };
  }, []);

  function showNotice(message) {
    setNotice(message);

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }


  async function handleProviderApplicationSubmit(event) {
    event.preventDefault();
    if (!authUser) { showNotice("سجّل الدخول بحسابك أولاً قبل إرسال طلب الانضمام."); return; }
    setProviderBusy(true);
    try {
      await submitRemoteProviderApplication(providerApplicationDraft);
      setProviderApplicationDraft({ businessName: "", service: services[0].title, location: "", description: "", phone: "" });
      showNotice("تم إرسال طلب الانضمام. سيظل قيد المراجعة حتى اعتماد الإدارة.");
    } catch (error) { showNotice(error.message || "تعذر إرسال طلب الانضمام."); }
    finally { setProviderBusy(false); }
  }

  async function handleProviderReview(providerId, decision) {
    setProviderBusy(true);
    try {
      await reviewRemoteProviderApplication(providerId, decision);
      setProviderReviewRows(await listProviderApplicationsForReview());
      setApprovedProviderRows(await listRemoteApprovedProviders());
      showNotice(decision === "approved" ? "تم اعتماد مقدم الخدمة." : "تم رفض طلب الانضمام.");
    } catch (error) { showNotice(error.message || "تعذرت مراجعة طلب الانضمام."); }
    finally { setProviderBusy(false); }
  }

  async function handleBusTripSubmit(event) {
    event.preventDefault(); setBusBusy(true);
    try {
      await submitRemoteBusTrip(busTripDraft);
      setBusTripDraft({ company: "", departure: "الدامر", destination: "", travelDate: "", departureTime: "", price: "", contact: "", seats: "" });
      setBusReviewRows(await listBusTripsForReview());
      showNotice("تم إرسال الرحلة للمراجعة، ولن تظهر للعملاء قبل اعتمادها.");
    } catch (error) { showNotice(error.message || "تعذر حفظ الرحلة."); }
    finally { setBusBusy(false); }
  }

  async function handleBusTripReview(tripId, decision) {
    setBusBusy(true);
    try {
      await reviewRemoteBusTrip(tripId, decision);
      const [pending, approved] = await Promise.all([listBusTripsForReview(), listApprovedBusTrips()]);
      setBusReviewRows(pending); setBusTrips(approved);
      showNotice(decision === "approved" ? "تم اعتماد الرحلة وإظهارها للعملاء." : "تم رفض الرحلة.");
    } catch (error) { showNotice(error.message || "تعذرت مراجعة الرحلة."); }
    finally { setBusBusy(false); }
  }

  async function handleBusBookingSubmit(event) {
    event.preventDefault();
    if (!authUser) { showNotice("سجّل الدخول أولاً لإرسال طلب الحجز."); return; }
    setBusBusy(true);
    try {
      await createBusBookingRequest(busBookingDraft);
      setBusBookingDraft({ tripId: "", customerName: "", phone: "", passengers: "1", note: "" });
      showNotice("تم إرسال طلب الحجز للمتابعة. هذا الطلب ليس تذكرة مؤكدة؛ ستتواصل الشركة لتأكيد التوفر.");
    } catch (error) { showNotice(error.message || "تعذر إرسال طلب الحجز."); }
    finally { setBusBusy(false); }
  }

  async function handleBusBookingReview(bookingId, decision) {
    setBusBusy(true);
    try {
      await reviewRemoteBusBookingRequest(bookingId, decision);
      setBusBookingReviewRows(await listPendingBusBookingRequests());
      showNotice("تم تحديث حالة طلب الحجز.");
    } catch (error) { showNotice(error.message || "تعذر تحديث طلب الحجز."); }
    finally { setBusBusy(false); }
  }

  async function handleReceivingAccountSubmit(event) {
    event.preventDefault(); setPaymentBusy(true);
    try {
      await addReceivingAccount(receivingAccountDraft);
      setReceivingAccountDraft({ bankName: "", accountHolder: "", accountNumber: "", branchName: "" });
      setReceivingAccounts(await listReceivingAccounts());
      showNotice("تم حفظ حساب الاستقبال.");
    } catch (error) { showNotice(error.message || "تعذرت إضافة حساب الاستقبال."); }
    finally { setPaymentBusy(false); }
  }

  async function handleReceivingAccountToggle(account) {
    setPaymentBusy(true);
    try {
      await setReceivingAccountActive(account.id, !account.is_active);
      setReceivingAccounts(await listReceivingAccounts());
      showNotice(account.is_active ? "تم إيقاف الحساب." : "تم تفعيل الحساب.");
    } catch (error) { showNotice(error.message || "تعذر تحديث الحساب."); }
    finally { setPaymentBusy(false); }
  }

  async function handleTransferSubmit(event) {
    event.preventDefault(); setPaymentBusy(true);
    try {
      await submitTransferNotification(transferDraft);
      setTransferDraft({ paymentAccountId: "", senderName: "", amount: "", transferReference: "", note: "" });
      setMyTransferRows(await listMyTransferNotifications());
      showNotice("تم إرسال إشعار التحويل للمراجعة. الإشعار لا يثبت وصول الأموال.");
    } catch (error) { showNotice(error.message || "تعذر إرسال إشعار التحويل."); }
    finally { setPaymentBusy(false); }
  }

  async function handleTransferReview(submissionId, decision) {
    setPaymentBusy(true);
    try {
      await reviewTransferNotification(submissionId, decision);
      setTransferReviewRows(await listTransferNotifications());
      showNotice(decision === "verified" ? "تم توثيق التحويل بعد التحقق." : "تم رفض إشعار التحويل.");
    } catch (error) { showNotice(error.message || "تعذرت مراجعة إشعار التحويل."); }
    finally { setPaymentBusy(false); }
  }

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "service" ? { selectedEntity: "", otherEntityName: "" } : {}),
      ...(name === "selectedEntity" && value !== OTHER_ENTITY_OPTION ? { otherEntityName: "" } : {}),
    }));
  }

  async function handleAttachmentChange(event) {
    const incoming = Array.from(event.target.files || []);
    event.target.value = "";
    if (!incoming.length) return;

    const allowedMimeTypes = {
      jpg: ["image/jpeg"],
      jpeg: ["image/jpeg"],
      png: ["image/png"],
      webp: ["image/webp"],
      pdf: ["application/pdf"],
    };
    const maxSize = 10 * 1024 * 1024;
    const accepted = [];

    for (const file of incoming) {
      const extension = file.name.split(".").pop()?.toLowerCase() || "";
      if (!Object.prototype.hasOwnProperty.call(allowedMimeTypes, extension)) {
        showNotice("نوع الملف غير مدعوم. المسموح: JPG وPNG وWebP وPDF فقط.");
        continue;
      }
      if (file.size <= 0) {
        showNotice("الملف فارغ ولا يمكن إضافته.");
        continue;
      }
      if (file.size > maxSize) {
        showNotice("حجم الملف يتجاوز الحد المسموح (10 ميغابايت).");
        continue;
      }
      if (file.type && !allowedMimeTypes[extension].includes(file.type.toLowerCase())) {
        showNotice("امتداد الملف لا يتطابق مع نوعه المعلن. اختر الملف الصحيح بصيغة مدعومة.");
        continue;
      }

      try {
        const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
        const startsWith = (...signature) => signature.every((byte, index) => bytes[index] === byte);
        const isPdf = extension === "pdf" && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2D;
        const isJpeg = ["jpg", "jpeg"].includes(extension) && startsWith(0xFF, 0xD8, 0xFF);
        const isPng = extension === "png" && startsWith(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A);
        const isWebp = extension === "webp" && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;

        if (!(isPdf || isJpeg || isPng || isWebp)) {
          showNotice("محتوى الملف لا يطابق صيغة JPG أو PNG أو WebP أو PDF المسموحة.");
          continue;
        }
      } catch {
        showNotice("تعذر قراءة بداية الملف للتحقق من صيغته.");
        continue;
      }

      accepted.push(file);
    }

    setSelectedAttachments((current) => {
      const combined = [...current, ...accepted];
      const unique = combined.filter((file, index) =>
        combined.findIndex((candidate) =>
          candidate.name === file.name &&
          candidate.size === file.size &&
          candidate.lastModified === file.lastModified
        ) === index
      );
      if (unique.length > 5) {
        showNotice("الحد الأقصى خمسة ملفات لكل طلب.");
        return unique.slice(0, 5);
      }
      return unique;
    });
  }

  function removeAttachment(indexToRemove) {
    setSelectedAttachments((current) =>
      current.filter((_, index) => index !== indexToRemove)
    );
  }

  async function submitRequest(event) {
    event.preventDefault();

    if (!form.name.trim() || !form.phone.trim() || !form.details.trim()) {
      showNotice("يرجى إدخال الاسم ورقم الهاتف وتفاصيل الطلب.");
      return;
    }

    if (isSupabaseConfigured && !authUser) {
      showNotice("سجّل الدخول أولاً حتى يُحفظ طلبك في حسابك.");
      return;
    }

    if (pendingAttachmentRequest) {
      if (!selectedAttachments.length) {
        showNotice("أعد اختيار الملفات التي تعذر رفعها لإكمال طلبك المحفوظ.");
        return;
      }
      try {
        await uploadServiceRequestAttachments(pendingAttachmentRequest, selectedAttachments);
        setSelectedAttachments([]);
        setPendingAttachmentRequest(null);
        setForm(initialForm);
        showNotice(`اكتمل رفع المرفقات للطلب المحفوظ رقم ${pendingAttachmentRequest.id}. وهي الآن بانتظار مراجعة الإدارة.`);
      } catch (attachmentError) {
        showNotice(attachmentError.message || "تعذر إكمال رفع المرفقات. لم يتم إنشاء طلب جديد.");
      }
      return;
    }

    if (selectedAttachments.length && !isSupabaseConfigured) {
      showNotice("رفع المرفقات يتطلب تفعيل اتصال Supabase أولاً. لم يتم رفع الملفات.");
      return;
    }

    const needsInsuranceCompany = form.service === "التأمين والمركبات";
    const needsBusCompany = form.service === "السفر البري";
    const needsAirline = form.service === "حجز تذاكر الطيران";
    const entityOptions = needsInsuranceCompany
      ? INSURANCE_COMPANIES
      : needsBusCompany
        ? BUS_COMPANIES
        : needsAirline
          ? AIRLINE_COMPANIES
          : [];
    const needsEntityChoice = entityOptions.length > 0;
    const selectedEntity = form.selectedEntity === OTHER_ENTITY_OPTION
      ? form.otherEntityName.trim()
      : form.selectedEntity;

    if (needsEntityChoice && (!form.selectedEntity || !selectedEntity)) {
      showNotice("يرجى اختيار الجهة المناسبة أو كتابة اسمها في خيار جهة أخرى.");
      return;
    }

    const requestDetails = selectedEntity
      ? `${form.details.trim()}\n\nالجهة المختارة: ${selectedEntity}`
      : form.details.trim();

    const request = {
      id: `ENG-${Date.now().toString().slice(-8)}`,
      ...form,
      selectedEntity,
      details: requestDetails,
      createdAt: new Date().toLocaleString("ar-SD"),
      status: "قيد المراجعة",
      providerName: "",
    };

    try {
      const savedRequest = isSupabaseConfigured
        ? await createServiceRequest(request)
        : request;
      setRequests((current) => [savedRequest, ...current]);
      setTrackingPhone(savedRequest.phone);
      setActiveTab("requests");

      if (selectedAttachments.length) {
        try {
          await uploadServiceRequestAttachments(savedRequest, selectedAttachments);
          setSelectedAttachments([]);
          setForm(initialForm);
          showNotice(`تم حفظ الطلب ورفع المرفقات بأمان إلى مساحة المراجعة. ستظل مخفية عن مقدم الخدمة حتى اعتمادها. رقم الطلب: ${savedRequest.id}`);
        } catch (attachmentError) {
          setPendingAttachmentRequest(savedRequest);
          showNotice(`تم حفظ الطلب رقم ${savedRequest.id}، لكن تعذر إكمال رفع المرفقات: ${attachmentError.message || "خطأ غير معروف"}. اضغط «حفظ وإرسال الطلب» مرة أخرى لإعادة محاولة رفع الملفات دون إنشاء طلب مكرر.`);
          return;
        }
      } else {
        setForm(initialForm);
        showNotice(isSupabaseConfigured
          ? `تم حفظ طلبك في حسابك على الخادم. رقم الطلب: ${savedRequest.id}`
          : `تم حفظ طلبك محلياً. رقم الطلب: ${savedRequest.id}`);
      }
    } catch (error) {
      showNotice(error.message || "تعذر حفظ الطلب في قاعدة البيانات.");
    }
  }

  async function openRequestAttachment(attachment) {
    try {
      const signedUrl = await createServiceRequestAttachmentUrl(attachment);
      window.open(signedUrl, "_blank", "noopener,noreferrer");
    } catch (error) {
      showNotice(error.message || "تعذر فتح المرفق. تحقق من صلاحيات الحساب.");
    }
  }

  async function setAttachmentReview(attachment, reviewStatus) {
    try {
      const updated = await reviewServiceRequestAttachment(attachment.id, reviewStatus);
      const parentRequest = requests.find((request) => request.databaseId === updated.request_id);
      if (parentRequest) {
        setAttachmentsByRequest((current) => ({
          ...current,
          [parentRequest.id]: (current[parentRequest.id] || []).map((item) =>
            item.id === updated.id ? { ...item, ...updated } : item
          ),
        }));
      }
      showNotice(reviewStatus === "approved" ? "تم اعتماد المرفق." : "تم رفض المرفق.");
    } catch (error) {
      showNotice(error.message || "تعذرت مراجعة المرفق.");
    }
  }

  function updateRequest(requestId, changes) {
    setRequests((current) =>
      current.map((item) =>
        item.id === requestId ? { ...item, ...changes } : item
      )
    );
  }

  function saveCommission(request) {
    if (isSupabaseConfigured) {
      const previous = commissions.find((item) => item.requestId === request.id);
      if (Number(previous?.collected || 0) > 0 || (previous?.payments || []).length > 0) {
        showNotice("هذا الاتفاق مقفل بعد أول دفعة ولا يمكن تعديله.");
        return;
      }
      setAgreementForm({
        requestId: request.id,
        providerName: request.providerName || previous?.providerName || "",
        type: request.commissionType || previous?.type || "مبلغ ثابت",
        serviceValue: request.serviceValue || previous?.serviceValue || "",
        rate: request.commissionRate || previous?.rate || "",
        amount: request.commissionAmount || (previous && previous.type !== "نسبة مئوية" ? previous.amount : "") || "",
      });
      setActiveTab("finance");
      showNotice("يمكن تحديث الاتفاق قبل أول دفعة من صفحة العمولات والتحصيل.");
      return;
    }
    const previous = commissions.find(
      (item) => item.requestId === request.id
    );

    const type = request.commissionType || previous?.type || "مبلغ ثابت";
    const serviceValue = Number(request.serviceValue || previous?.serviceValue || 0);
    const rate = Number(request.commissionRate || previous?.rate || 0);
    const fixedAmount = Number(request.commissionAmount || previous?.amount || 0);
    const collectedInput = request.commissionCollected;
    const collected =
      collectedInput === "" || collectedInput === undefined || collectedInput === null
        ? Number(previous?.collected || 0)
        : Number(collectedInput);

    if (!request.providerName) {
      showNotice("حدد مقدم الخدمة أولاً.");
      return;
    }

    if (!COMMISSION_TYPES.includes(type)) {
      showNotice("اختر طريقة حساب عمولة صحيحة.");
      return;
    }

    if (
      type === "نسبة مئوية" &&
      (serviceValue <= 0 || rate <= 0 || rate > 100)
    ) {
      showNotice("أدخل قيمة الخدمة ونسبة صحيحة بين 0 و100.");
      return;
    }

    if (type !== "نسبة مئوية" && fixedAmount <= 0) {
      showNotice("أدخل قيمة العمولة أو رسوم الخدمة.");
      return;
    }

    const amount =
      type === "نسبة مئوية"
        ? Math.round((serviceValue * rate) / 100)
        : fixedAmount;

    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice("قيمة العمولة غير صحيحة.");
      return;
    }

    if (collected < 0 || collected > amount) {
      showNotice("المبلغ المحصل لا يجوز أن يتجاوز العمولة المستحقة.");
      return;
    }

    const previousCollected = Number(previous?.collected || 0);
    const hasPreviousPayment = previousCollected > 0;

    if (hasPreviousPayment) {
      const agreementChanged =
        previous.providerName !== request.providerName ||
        previous.type !== type ||
        Number(previous.amount) !== amount ||
        Number(previous.serviceValue || 0) !==
          (type === "نسبة مئوية" ? serviceValue : 0) ||
        Number(previous.rate || 0) !==
          (type === "نسبة مئوية" ? rate : 0);

      if (agreementChanged) {
        showNotice(
          "هذا الاتفاق عليه تحصيل سابق. لا يمكن تغيير قيمته أو مقدم الخدمة من هذه الشاشة."
        );
        return;
      }
    }

    if (collected < previousCollected) {
      showNotice("لا يمكن تخفيض إجمالي التحصيل المسجل.");
      return;
    }

    const newPayment = collected - previousCollected;
    const evidence = (request.commissionEvidence || "").trim();

    if (newPayment > 0 && !evidence) {
      showNotice("أدخل مرجع أو وصف إثبات التحصيل قبل تسجيل الدفعة.");
      return;
    }

    const payments = previous?.payments || [];

    const updatedPayments =
      newPayment > 0
        ? [
            ...payments,
            {
              id: `PAY-${Date.now()}`,
              amount: newPayment,
              evidence,
              date: new Date().toLocaleString("ar-SD"),
            },
          ]
        : payments;

    const record = {
      requestId: request.id,
      providerName: request.providerName,
      type,
      serviceValue: type === "نسبة مئوية" ? serviceValue : 0,
      rate: type === "نسبة مئوية" ? rate : 0,
      amount,
      collected,
      remaining: amount - collected,
      evidence: newPayment > 0 ? evidence : previous?.evidence || evidence,
      payments: updatedPayments,
      updatedAt: new Date().toLocaleString("ar-SD"),
      agreementCreatedAt:
        previous?.agreementCreatedAt ||
        new Date().toLocaleString("ar-SD"),
    };

    setCommissions((current) => {
      const exists = current.some(
        (item) => item.requestId === request.id
      );

      return exists
        ? current.map((item) =>
            item.requestId === request.id ? record : item
          )
        : [record, ...current];
    });

    showNotice(
      newPayment > 0
        ? `تم حفظ الاتفاق وتسجيل دفعة بقيمة ${money(newPayment)}.`
        : previous
          ? "تم تحديث بيانات الاتفاق دون تسجيل دفعة جديدة."
          : "تم حفظ اتفاق العمولة بنجاح."
    );
  }

  async function createFinanceAgreement(event) {
    event.preventDefault();

    const request = requests.find(
      (item) => item.id === agreementForm.requestId
    );

    if (!request) {
      showNotice("اختر الطلب المرتبط بالاتفاق.");
      return;
    }

    if (!agreementForm.providerName) {
      showNotice("اختر مقدم الخدمة.");
      return;
    }

    const previous = commissions.find(
      (item) => item.requestId === request.id
    );

    if (previous && (Number(previous.collected || 0) > 0 || (previous.payments || []).length > 0)) {
      showNotice("هذا الاتفاق عليه دفعة سابقة ولا يمكن تعديله.");
      return;
    }
    if (previous && isSupabaseConfigured && !previous.agreementId) {
      showNotice("الاتفاق المحلي غير مرتبط بسجل الخادم؛ لا يمكن تعديله من هذه الشاشة.");
      return;
    }

    const type = agreementForm.type;
    const serviceValue = Number(agreementForm.serviceValue || 0);
    const rate = Number(agreementForm.rate || 0);
    const fixedAmount = Number(agreementForm.amount || 0);

    if (
      type === "نسبة مئوية" &&
      (serviceValue <= 0 || rate <= 0 || rate > 100)
    ) {
      showNotice("أدخل قيمة الخدمة ونسبة العمولة بصورة صحيحة.");
      return;
    }

    if (type !== "نسبة مئوية" && fixedAmount <= 0) {
      showNotice("أدخل قيمة العمولة أو رسوم الخدمة.");
      return;
    }

    const amount =
      type === "نسبة مئوية"
        ? Math.round((serviceValue * rate) / 100)
        : fixedAmount;

    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice("قيمة الاتفاق غير صحيحة.");
      return;
    }

    const now = new Date().toLocaleString("ar-SD");
    let remoteAgreement = null;
    if (isSupabaseConfigured) {
      try {
        const payload = {
          providerName: agreementForm.providerName,
          type,
          serviceValue: type === "نسبة مئوية" ? serviceValue : 0,
          rate: type === "نسبة مئوية" ? rate : 0,
          amount,
        };
        remoteAgreement = previous
          ? await updateCommissionAgreement(previous, payload)
          : await createCommissionAgreement(request, payload);
      } catch (error) {
        showNotice(error.message || "تعذر حفظ اتفاق العمولة على الخادم.");
        return;
      }
    }

    const collected = Number(previous?.collected || 0);
    const record = {
      requestId: request.id,
      databaseRequestId: request.databaseId || previous?.databaseRequestId || null,
      agreementId: remoteAgreement?.id || previous?.agreementId || null,
      providerName: agreementForm.providerName,
      type,
      serviceValue: type === "نسبة مئوية" ? serviceValue : 0,
      rate: type === "نسبة مئوية" ? rate : 0,
      amount,
      collected,
      remaining: amount - collected,
      evidence: previous?.evidence || "",
      payments: previous?.payments || [],
      agreementCreatedAt: previous?.agreementCreatedAt || now,
      updatedAt: now,
    };

    setCommissions((current) => previous
      ? current.map((item) => item.requestId === request.id ? record : item)
      : [record, ...current]);

    setRequests((current) =>
      current.map((item) =>
        item.id === request.id
          ? {
              ...item,
              providerName: agreementForm.providerName,
              commissionType: type,
              serviceValue: type === "نسبة مئوية" ? String(serviceValue) : "",
              commissionRate: type === "نسبة مئوية" ? String(rate) : "",
              commissionAmount: type === "نسبة مئوية" ? "" : String(amount),
              commissionCollected: "0",
            }
          : item
      )
    );

    setAgreementForm(initialAgreement);
    showNotice(previous
      ? "تم تحديث اتفاق العمولة قبل تسجيل أول دفعة."
      : isSupabaseConfigured
        ? "تم حفظ اتفاق العمولة على قاعدة البيانات وربطه بالطلب."
        : "تم إنشاء اتفاق العمولة محلياً على هذا الجهاز فقط.");
  }

  async function registerFinancePayment(event) {
    event.preventDefault();

    const record = commissions.find(
      (item) => item.requestId === paymentRequestId
    );

    if (!record) {
      showNotice("اختر اتفاق عمولة مسجلاً.");
      return;
    }

    const amount = Number(paymentAmount || 0);
    const evidence = paymentEvidence.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      showNotice("أدخل مبلغ دفعة صحيحاً.");
      return;
    }

    if (!evidence) {
      showNotice("أدخل مرجع أو وصف إثبات الدفعة.");
      return;
    }

    const oldCollected = Number(record.collected || 0);
    const remaining = Number(record.amount || 0) - oldCollected;

    if (amount > remaining) {
      showNotice(`المبلغ أكبر من المتبقي. المتبقي هو ${money(remaining)}.`);
      return;
    }

    const now = new Date().toLocaleString("ar-SD");
    let payment;
    if (isSupabaseConfigured) {
      try {
        payment = await addCommissionPayment(record, amount, evidence);
      } catch (error) {
        showNotice(error.message || "تعذر تسجيل الدفعة على الخادم.");
        return;
      }
    } else {
      payment = { id: `PAY-${Date.now()}`, amount, evidence, date: now };
    }
    const newCollected = oldCollected + amount;

    setCommissions((current) =>
      current.map((item) =>
        item.requestId === paymentRequestId
          ? {
              ...item,
              collected: newCollected,
              remaining: Number(item.amount || 0) - newCollected,
              evidence,
              payments: [...(item.payments || []), payment],
              updatedAt: now,
            }
          : item
      )
    );

    setRequests((current) =>
      current.map((item) =>
        item.id === paymentRequestId
          ? {
              ...item,
              commissionCollected: String(newCollected),
              commissionEvidence: evidence,
            }
          : item
      )
    );

    setPaymentAmount("");
    setPaymentEvidence("");
    showNotice(isSupabaseConfigured
      ? `تم تسجيل دفعة بقيمة ${money(amount)} على قاعدة البيانات.`
      : `تم تسجيل دفعة بقيمة ${money(amount)} محلياً على هذا الجهاز فقط.`);
  }

  function addProvider(event) {
    event.preventDefault();

    const name = newProvider.trim();

    if (!name) {
      showNotice("اكتب اسم مقدم الخدمة.");
      return;
    }

    if (providers.includes(name)) {
      showNotice("مقدم الخدمة موجود بالفعل.");
      return;
    }

    setProviders((current) => [...current, name]);
    setNewProvider("");
    showNotice("تمت إضافة مقدم الخدمة إلى القائمة التجريبية.");
  }

  async function updateAdminRequestStatus(request, status) {
    if (!isSupabaseConfigured) {
      updateRequest(request.id, { status });
      showNotice("تم تحديث الحالة محلياً على هذا الجهاز فقط.");
      return;
    }

    try {
      const savedRequest = await updateRemoteAdminRequestStatus(request, status);
      setRequests((current) =>
        current.map((item) =>
          item.id === request.id ? { ...item, ...savedRequest } : item
        )
      );
      showNotice("تم تحديث حالة الطلب على قاعدة البيانات.");
    } catch (error) {
      showNotice(error.message || "تعذر تحديث حالة الطلب على الخادم.");
    }
  }

  async function assignRequestToProvider(request, provider) {
    if (!provider) return;

    try {
      const savedRequest = await assignRemoteRequestToProvider(request, provider);
      setRequests((current) =>
        current.map((item) =>
          item.id === request.id ? { ...item, ...savedRequest } : item
        )
      );
      showNotice("تم إسناد الطلب إلى مقدم الخدمة المعتمد على قاعدة البيانات.");
    } catch (error) {
      showNotice(error.message || "تعذر إسناد الطلب. تحقق من صلاحيات الإدارة والترحيل.");
    }
  }

  async function updateProviderStatus(request, status) {
    if (!["قيد التنفيذ", "مكتمل"].includes(status)) return;

    if (!isSupabaseConfigured) {
      updateRequest(request.id, { status });
      showNotice("تم تحديث الحالة محلياً على هذا الجهاز فقط.");
      return;
    }

    try {
      const savedRequest = await updateAssignedRequestStatus(request, status);
      setRequests((current) =>
        current.map((item) =>
          item.id === request.id ? { ...item, ...savedRequest } : item
        )
      );
      showNotice("تم تحديث حالة الإحالة على قاعدة البيانات بنجاح.");
    } catch (error) {
      showNotice(error.message || "تعذر تحديث حالة الإحالة على الخادم.");
    }
  }

  function openWhatsApp(
    number,
    message = "مرحباً، أود الاستفسار عن خدمات منصة إنجاز."
  ) {
    const clean = number.replace(/\D/g, "");
    const url = `https://wa.me/249${clean.replace(/^0/, "")}?text=${encodeURIComponent(message)}`;

    window.open(url, "_blank", "noopener,noreferrer");
  }

  const customerNav = [
    ["home", "الرئيسية"],
    ["services", "الخدمات"],
    ["bus-travel", "النقل والسفريات"],
    ["provider-register", "انضم كمقدم خدمة"],
    ["transfer-notify", "إشعار تحويل"],
    ["opportunities", "فرص العمل"],
    ["skills", "المهارات والإبداع"],
    ["learning", "التدريب والتعلم"],
    ["request", "اطلب خدمة"],
    ["requests", "طلباتي"],
    ["contact", "تواصل معنا"],
  ];

  const adminNav = [
    ["dashboard", "لوحة التحكم"],
    ["manage", "إدارة الطلبات"],
    ["finance", "العمولات والتحصيل"],
    ["providers", "مقدمو الخدمات"],
    ["provider-applications", "طلبات الانضمام"],
    ["bus-trips", "إدارة رحلات البصات"],
    ["payment-accounts", "حسابات الاستقبال"],
    ["transfer-review", "مراجعة التحويلات"],
  ];

  const providerNav = [
    ["provider", "إحالاتي"],
  ];

  const navItems =
    role === USER_ROLES.ADMIN
      ? adminNav
      : role === USER_ROLES.PROVIDER
        ? providerNav
        : customerNav;

  const unassignedRequests = requests.filter(
    (item) => !commissions.some((c) => c.requestId === item.id)
  );
  const agreementCandidates = requests.filter((item) => {
    const existing = commissions.find((commission) => commission.requestId === item.id);
    return !existing || (Number(existing.collected || 0) === 0 && !(existing.payments || []).length);
  });

  const paymentOptions = commissions.filter(
    (item) => Number(item.amount || 0) > Number(item.collected || 0)
  );

  return (
    <div dir="rtl" className="app">
      <style>{`
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap');

:root {
  --navy: #102747;
  --navy-deep: #091a30;
  --navy-light: #183b50;
  --gold: #d6ad55;
  --gold-light: #f4dca1;
  --ivory: #f7f8fa;
  --white: #ffffff;
  --text: #1d2b40;
  --muted: #718096;
  --border: #e6eaf0;
  --shadow: 0 12px 35px rgba(16,39,71,.07);
}

* { box-sizing: border-box; }

html { scroll-behavior: smooth; }

body {
  margin: 0;
  background: var(--ivory);
  color: var(--text);
  font-family: 'Cairo', Arial, sans-serif;
}

button,input,select,textarea { font: inherit; }

button {
  cursor: pointer;
  transition: .25s ease;
}

.app {
  min-height: 100vh;
  background:
    radial-gradient(circle at 90% 10%, rgba(214,173,85,.06), transparent 28%),
    var(--ivory);
}

.top {
  position: relative;
  overflow: hidden;
  background:
    radial-gradient(circle at 85% 20%, rgba(214,173,85,.17), transparent 28%),
    linear-gradient(135deg, #091a30, #102747 55%, #183b50);
  color: white;
  padding: 25px 18px 0;
  border-bottom: 3px solid var(--gold);
}

.top::before {
  content: "";
  position: absolute;
  width: 280px;
  height: 280px;
  border: 1px solid rgba(244,220,161,.12);
  border-radius: 50%;
  left: -100px;
  top: -130px;
  pointer-events: none;
}

.wrap, main {
  max-width: 1160px;
  margin: auto;
  position: relative;
}

.brand {
  display: flex;
  align-items: center;
  gap: 15px;
}

.logo {
  width: 62px;
  height: 62px;
  flex-shrink: 0;
  border-radius: 20px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #f4dca1, #c59636);
  color: var(--navy);
  font-size: 30px;
  font-weight: 900;
  border: 2px solid #fff0c9;
  box-shadow: 0 5px 20px #0004;
}

.brand h1 {
  font-size: 29px;
  margin: 0;
  line-height: 1.3;
  font-weight: 900;
}

.brand small {
  color: var(--gold-light);
  letter-spacing: 1px;
  font-size: 12px;
}

.gold { color: var(--gold-light); }

.hero {
  padding: 40px 0 32px;
  max-width: 760px;
}

.hero h2 {
  font-size: clamp(27px, 5vw, 43px);
  margin: 0 0 13px;
  line-height: 1.5;
  font-weight: 900;
}

.hero p {
  color: #d7e1ed;
  max-width: 650px;
  line-height: 2;
  margin: 0;
  font-size: 15px;
}

.rolebox {
  display: flex;
  gap: 9px;
  flex-wrap: wrap;
  margin: 0 0 20px;
}

.rolebox button {
  border: 1px solid #ffffff35;
  background: #ffffff0c;
  color: white;
  border-radius: 12px;
  padding: 9px 16px;
  font-size: 13px;
}

.rolebox button:hover,
.rolebox button.selected {
  background: linear-gradient(135deg, #f4dca1, #d6ad55);
  color: var(--navy);
  border-color: var(--gold);
  font-weight: 800;
}

.nav {
  display: flex;
  gap: 7px;
  overflow-x: auto;
  padding: 0 0 14px;
  scrollbar-width: thin;
}

.nav button {
  white-space: nowrap;
  border: 1px solid #ffffff30;
  background: #ffffff0d;
  color: white;
  border-radius: 11px;
  padding: 10px 14px;
  font-size: 13px;
}

.nav button.active,
.nav button:hover {
  background: var(--gold);
  color: var(--navy);
  border-color: var(--gold);
  font-weight: 800;
}

main { padding: 30px 18px 55px; }

.section-head { margin: 7px 0 20px; }

.section-head h2 {
  margin: 0 0 7px;
  font-size: 25px;
  color: var(--navy);
  font-weight: 900;
}

.section-head h2::after {
  content: "";
  display: block;
  width: 48px;
  height: 3px;
  background: var(--gold);
  border-radius: 5px;
  margin-top: 8px;
}

.muted {
  color: var(--muted);
  line-height: 1.9;
  font-size: 13px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(225px, 1fr));
  gap: 17px;
}

.service,.panel,.provider {
  background: var(--white);
  border: 1px solid var(--border);
  border-radius: 19px;
  padding: 21px;
  box-shadow: var(--shadow);
}

.service {
  position: relative;
  overflow: hidden;
  transition: transform .25s, box-shadow .25s, border-color .25s;
}

.service::before {
  content: "";
  position: absolute;
  top: 0;
  right: 0;
  width: 4px;
  height: 0;
  background: var(--gold);
  transition: height .25s;
}

.service:hover {
  transform: translateY(-5px);
  border-color: #d6ad5570;
  box-shadow: 0 15px 35px #10274715;
}

.service:hover::before { height: 100%; }

.service .ico {
  width: 55px;
  height: 55px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: #f7f2e6;
  font-size: 28px;
}

.service h3 {
  font-size: 16px;
  margin: 13px 0 8px;
  color: var(--navy);
  font-weight: 800;
}

.service p,.provider p {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.9;
  margin: 0;
}

.provider { transition: .25s; }

.provider:hover {
  transform: translateY(-3px);
  border-color: var(--gold);
}

.provider h3 {
  margin: 9px 0 7px;
  color: var(--navy);
  font-weight: 900;
}

.btn {
  border: 1px solid transparent;
  border-radius: 12px;
  background: linear-gradient(135deg, #183b50, #102747);
  color: white;
  padding: 11px 18px;
  font-weight: 800;
  box-shadow: 0 4px 12px #10274718;
}

.btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 7px 17px #10274725;
}

.btn.goldbtn {
  background: linear-gradient(135deg, #f4dca1, #d6ad55);
  color: var(--navy);
  border-color: #d6ad55;
}

.btn.light {
  background: #f4f6f9;
  color: var(--navy);
  border-color: var(--border);
}

.btn:disabled {
  opacity: .55;
  cursor: not-allowed;
  transform: none;
}

.actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
  margin-top: 16px;
}

.formgrid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 13px;
}

.field.full { grid-column: 1 / -1; }

label {
  font-size: 13px;
  font-weight: 800;
  color: var(--navy);
}

input,select,textarea {
  width: 100%;
  border: 1px solid #dce3ec;
  border-radius: 12px;
  padding: 12px 14px;
  background: white;
  color: var(--text);
  outline: none;
  transition: .2s;
}

input:focus,select:focus,textarea:focus {
  border-color: var(--gold);
  box-shadow: 0 0 0 4px #d6ad5520;
}

input:disabled,select:disabled {
  background: #f0f2f5;
  color: #667085;
}

textarea {
  min-height: 105px;
  resize: vertical;
}

.notice {
  padding: 14px 17px;
  border-radius: 13px;
  background: #fff8e6;
  color: #70520c;
  border: 1px solid #ecd18a;
  margin-bottom: 18px;
  box-shadow: 0 5px 15px #70520c0a;
}

.request { border-right: 5px solid var(--gold); }

.request h3 {
  margin: 0 0 9px;
  color: var(--navy);
  font-weight: 900;
}

.tag {
  display: inline-block;
  background: #f7f2e6;
  color: #755719;
  border: 1px solid #ead8a8;
  border-radius: 30px;
  padding: 5px 12px;
  font-size: 12px;
  margin: 4px 0;
  font-weight: 700;
}

.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}

.stat {
  background: linear-gradient(145deg, #fff, #fbfaf6);
  border: 1px solid #e9e4d8;
  border-radius: 17px;
  padding: 19px;
  box-shadow: var(--shadow);
  border-bottom: 3px solid var(--gold);
}

.stat small {
  display: block;
  color: var(--muted);
  font-size: 12px;
}

.stat strong {
  display: block;
  color: var(--navy);
  font-size: 21px;
  margin-top: 9px;
  font-weight: 900;
  overflow-wrap: anywhere;
}

.record {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 17px;
  margin-top: 13px;
  background: #fff;
}

.record h3 {
  margin: 0 0 9px;
  color: var(--navy);
}

.record p {
  line-height: 1.9;
  margin: 5px 0;
  font-size: 13px;
}

.two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.warning {
  background: #fff8e6;
  border: 1px solid #ecd18a;
  color: #70520c;
  padding: 14px;
  border-radius: 12px;
  line-height: 1.9;
  font-size: 13px;
  margin: 12px 0;
}

.payment {
  border-right: 4px solid var(--gold);
  padding: 12px 14px;
  margin-top: 10px;
  background: #f8f9fb;
  border-radius: 10px;
}

.subheading {
  color: var(--navy);
  margin: 22px 0 10px;
}

.search { margin-bottom: 20px; }

.search input {
  border-radius: 15px;
  padding: 15px;
  box-shadow: var(--shadow);
}

.empty {
  padding: 30px 18px;
  text-align: center;
  color: var(--muted);
  background: white;
  border: 1px dashed #d9e0e9;
  border-radius: 16px;
  margin: 12px 0;
}

.welcome-panel {
  background:
    radial-gradient(circle at 10% 10%, #d6ad5520, transparent 35%),
    linear-gradient(135deg, #102747, #183b50);
  color: white;
  border: 1px solid #d6ad5570;
  padding: 30px;
}

.welcome-panel h2 {
  color: white;
  font-size: 27px;
  font-weight: 900;
}

.welcome-panel p {
  color: #e0e8f1;
  line-height: 2;
}

.welcome-label {
  color: #f4dca1;
  font-weight: 800;
}

.welcome-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}

.opportunity-card { border-top: 4px solid var(--gold); }

.opportunity-icon {
  font-size: 32px;
  margin-bottom: 10px;
}

.daily-message {
  background: #fff8e6;
  border: 1px solid #ead8a8;
  border-radius: 16px;
  padding: 20px;
  line-height: 2;
  color: #70520c;
  margin: 18px 0;
}

.footer {
  background: linear-gradient(135deg, #091a30, #102747);
  color: #d9e4f1;
  text-align: center;
  padding: 30px 16px;
  font-size: 13px;
  line-height: 2.2;
  border-top: 3px solid var(--gold);
}

.footer strong {
  color: var(--gold-light);
  font-size: 15px;
}

@media(max-width:620px) {
  .top { padding: 19px 14px 0; }

  .brand h1 { font-size: 23px; }

  .logo {
    width: 53px;
    height: 53px;
    border-radius: 17px;
    font-size: 25px;
  }

  .hero { padding: 30px 0 25px; }
  .hero h2 { font-size: 27px; }
  .hero p { font-size: 13px; }

  main { padding: 23px 13px 40px; }

  .formgrid,.two { grid-template-columns: 1fr; }

  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .service,.provider {
    padding: 14px;
    border-radius: 15px;
  }

  .service h3 { font-size: 14px; }
  .service p,.provider p { font-size: 12px; }

  .panel {
    padding: 17px;
    border-radius: 16px;
  }

  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }

  .stat { padding: 13px; }
  .stat strong { font-size: 17px; }

  .nav button { padding: 9px 12px; }

  .welcome-panel { padding: 20px; }
  .welcome-panel h2 { font-size: 22px; }
}

@media(max-width:360px) {
  .grid { grid-template-columns: 1fr; }
}
      `}</style>

      <header className="top">
        <div className="wrap">
          <div className="brand">
            <div className="logo">إ</div>
            <div>
              <h1>إنجاز <span className="gold">| ENGAZ</span></h1>
              <small>من السودان إلى العالم 🌍</small>
            </div>
          </div>

          <div className="hero">
            <h2>
              {role === USER_ROLES.ADMIN
                ? "إدارة منصة إنجاز"
                : role === USER_ROLES.PROVIDER
                  ? "بوابة مقدم الخدمة"
                  : <>خدماتك الرقمية، <span className="gold">في مكان واحد</span></>}
            </h2>
            <p>
              {role === USER_ROLES.ADMIN
                ? "إدارة الطلبات ومقدمي الخدمات والعمولات والتحصيل."
                : role === USER_ROLES.PROVIDER
                  ? "تابع الإحالات المسندة إليك وحدّث حالة تنفيذ الخدمات."
                  : "منصة تربط العملاء بمقدمي الخدمات، وتفتح أبواب العمل والمهارات والإبداع."}
            </p>
          </div>

          <div
            role="note"
            aria-label="رسالة ترحيب من صاحب منصة إنجاز"
            style={{
              maxWidth: 760,
              margin: "0 auto 20px",
              padding: "14px 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              flexWrap: "wrap",
              textAlign: "center",
              border: "1px solid rgba(244,220,161,.45)",
              borderRadius: 15,
              background: "rgba(255,255,255,.08)",
              color: "#f4dca1",
              lineHeight: 1.9
            }}
          >
            <span aria-hidden="true" style={{fontSize: 27}}>🇸🇩</span>
            <span>نتشرف بخدمتكم</span>
            <strong style={{color: "#ffffff", fontSize: 17}}>مدير المنصة / سامي حسن العوض الفحل</strong>
          </div>

          <section style={{maxWidth: 620, margin: "18px auto", padding: 16, border: "1px solid rgba(244,220,161,.35)", borderRadius: 16, background: "rgba(255,255,255,.08)"}}>
            {recoveryMode ? (
              <form onSubmit={async(event)=>{event.preventDefault();if(newPassword.length<8){showNotice("يجب ألا تقل كلمة المرور عن 8 أحرف.");return;}if(newPassword!==confirmNewPassword){showNotice("كلمتا المرور غير متطابقتين.");return;}setAuthBusy(true);try{await updatePassword({password:newPassword});setRecoveryMode(false);setNewPassword("");setConfirmNewPassword("");showNotice("تم تحديث كلمة المرور بنجاح. يمكنك متابعة استخدام حسابك.");}catch(e){showNotice(e.message||"تعذر تحديث كلمة المرور.");}finally{setAuthBusy(false);}}} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:9,alignItems:"center"}}>
                <strong style={{gridColumn:"1/-1"}}>استعادة كلمة المرور</strong>
                <input required type="password" minLength={8} value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="كلمة المرور الجديدة (8 أحرف على الأقل)" autoComplete="new-password" />
                <input required type="password" minLength={8} value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)} placeholder="تأكيد كلمة المرور الجديدة" autoComplete="new-password" />
                <button className="btn goldbtn" type="submit" disabled={authBusy}>{authBusy?"جارٍ الحفظ…":"حفظ كلمة المرور الجديدة"}</button>
              </form>
            ) : authUser ? (
              <div style={{display:"flex",gap:12,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}>
                <div>
                  <strong>{authProfile?.full_name || authUser.email}</strong>
                  <div style={{fontSize:12,opacity:.8}}>حساب موثق · {authProfile?.role || "customer"}</div>
                </div>
                <button className="btn light" onClick={async()=>{try{await signOut();setAuthUser(null);setAuthProfile(null);setRole(USER_ROLES.CUSTOMER);setActiveTab("home");showNotice("تم تسجيل الخروج.");}catch(e){showNotice(e.message);}}}>تسجيل الخروج</button>
              </div>
            ) : (
              <form onSubmit={async(event)=>{event.preventDefault();if(!isSupabaseConfigured){showNotice("الاتصال بقاعدة البيانات غير مهيأ بعد. أضف إعدادات Supabase العامة إلى بيئة البناء.");return;}setAuthBusy(true);try{if(authMode==="signup"){const result=await signUpCustomer({email:authEmail,password:authPassword,fullName:authFullName,phone:authPhone});if(!result.session){showNotice("تم إنشاء الحساب. راجع بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.");setAuthMode("signin");}else{const account=await getCurrentUserProfile();setAuthUser(account.user);setAuthProfile(account.profile);setRole(account.profile.role==="provider"?USER_ROLES.PROVIDER:USER_ROLES.CUSTOMER);const remoteRequests=await listMyServiceRequests();setRequests(current=>[...remoteRequests,...current.filter(item=>!remoteRequests.some(remote=>remote.id===item.id))]);setAuthPassword("");showNotice("تم إنشاء حساب العميل بنجاح.");}}else{await signInWithEmail({email:authEmail,password:authPassword});const account=await getCurrentUserProfile();setAuthUser(account.user);setAuthProfile(account.profile);const remoteRequests=await listMyServiceRequests();setRequests(current=>[...remoteRequests,...current.filter(item=>!remoteRequests.some(remote=>remote.id===item.id))]);const accountRole=account.profile.role;if(accountRole==="admin"||accountRole==="deputy_admin"){setRole(USER_ROLES.ADMIN);setActiveTab("dashboard");const [adminRequests,approvedProviders]=await Promise.all([listAdminServiceRequests(),listApprovedProviders()]);setRequests(adminRequests);setRemoteProviders(approvedProviders);setProviders(approvedProviders.map(provider=>provider.business_name));}else if(accountRole==="provider"&&account.providerProfile?.approval_status==="approved"){setRole(USER_ROLES.PROVIDER);setActiveTab("provider");setSelectedProvider(account.providerProfile.business_name||"");const assignedRequests=await listAssignedProviderRequests();setRequests(assignedRequests);}else if(accountRole==="provider"){setRole(USER_ROLES.CUSTOMER);setActiveTab("home");showNotice("حساب مقدم الخدمة قيد المراجعة أو لم يُعتمد بعد.");}else{setRole(USER_ROLES.CUSTOMER);setActiveTab("home");}setAuthPassword("");showNotice("تم تسجيل الدخول بنجاح.");}}catch(e){showNotice(e.message||"تعذر إكمال المصادقة.");}finally{setAuthBusy(false);}}} style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:9,alignItems:"center"}}>
                <strong style={{gridColumn:"1/-1"}}>{authMode==="signup"?"إنشاء حساب عميل جديد":"دخول آمن إلى حسابك"}</strong>
                {authMode==="signup"&&<input required value={authFullName} onChange={e=>setAuthFullName(e.target.value)} placeholder="الاسم الكامل" autoComplete="name" />}
                <input required type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} placeholder="البريد الإلكتروني" autoComplete="email" />
                <input required type="password" minLength={8} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} placeholder="كلمة المرور (8 أحرف على الأقل)" autoComplete={authMode==="signup"?"new-password":"current-password"} />
                {authMode==="signup"&&<input value={authPhone} onChange={e=>setAuthPhone(e.target.value)} placeholder="رقم الهاتف (اختياري)" inputMode="tel" />}
                <button className="btn goldbtn" type="submit" disabled={authBusy}>{authBusy?"جارٍ المعالجة…":authMode==="signup"?"إنشاء الحساب":"تسجيل الدخول"}</button>
                <button className="btn light" type="button" onClick={()=>setAuthMode(authMode==="signup"?"signin":"signup")}>{authMode==="signup"?"لدي حساب بالفعل":"إنشاء حساب جديد"}</button>
                {authMode==="signin"&&<button className="btn light" type="button" disabled={authBusy} onClick={async()=>{if(!isSupabaseConfigured){showNotice("الاتصال بقاعدة البيانات غير مهيأ بعد.");return;}setAuthBusy(true);try{await sendPasswordResetEmail({email:authEmail});showNotice("إذا كان البريد مسجلاً، فستصلك رسالة آمنة لاستعادة كلمة المرور. تحقق من صندوق الوارد والرسائل غير المرغوب فيها.");}catch(e){showNotice(e.message||"تعذر إرسال رسالة الاستعادة.");}finally{setAuthBusy(false);}}}>نسيت كلمة المرور؟</button>}
                <small style={{gridColumn:"1/-1",opacity:.8}}>{isSupabaseConfigured?"اتصال الحسابات مهيأ. صلاحيات الإدارة تُقرأ من قاعدة البيانات ولا يمكن اختيارها يدوياً.":"واجهة المصادقة جاهزة؛ يلزم ضبط VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY لتفعيلها."}</small>
              </form>
            )}
          </section>

          <nav className="nav" aria-label="القائمة الرئيسية">
            {navItems.map(([key, label]) => (
              <button
                key={key}
                className={activeTab === key ? "active" : ""}
                onClick={() => {
                  setActiveTab(key);
                  setNotice("");
                }}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main>
        {notice && (
          <div className="notice" role="status">
            {notice}
          </div>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "home" && (
          <>
            <section className="panel welcome-panel">
              <span className="welcome-label">الإيجابية شعارنا</span>
              <h2>مرحباً بك في إنجاز</h2>
              <p>
                من السودان إلى العالم. منصة تجمع الخدمات والمهارات
                والفرص، وتفتح المجال لكل إنسان ليقدم ما يعرفه ويبدع فيه.
              </p>
              <p>
                طرق مختلفة… وهدف واحد. بالعمل والتعاون تتسع الفرص
                ويصبح لكل مهارة مكان.
              </p>
              <div className="welcome-actions">
                <button className="btn goldbtn" onClick={() => setActiveTab("services")}>
                  استعرض الخدمات
                </button>
                <button className="btn light" onClick={() => setActiveTab("opportunities")}>
                  اكتشف الفرص
                </button>
                <button className="btn light" onClick={() => setActiveTab("request")}>
                  اطلب خدمة
                </button>
              </div>
            </section>

            <div className="daily-message">
              <strong>رسالة إنجاز</strong>
              <p>
                لا تترك مهارتك بلا فرصة. اختلاف قدراتنا قوة،
                وتكاملنا يصنع إنجازاً.
              </p>
            </div>

            <div className="section-head">
              <h2>خدمات مختارة</h2>
              <p className="muted">خدمات متنوعة، وإطلاق تدريجي وفق الجاهزية.</p>
            </div>

            <div className="grid">
              {services.slice(0, 6).map((s) => (
                <article className="service" key={s.title}>
                  <div className="ico">{s.icon}</div>
                  <h3>{s.title}</h3>
                  <p>{s.description}</p>
                </article>
              ))}
            </div>

            <div className="section-head" style={{ marginTop: 28 }}>
              <h2>أبواب الفرص</h2>
              <p className="muted">
                إنجاز ليست للخدمات فقط؛ بل مساحة للمهارات والعمل والإبداع.
              </p>
            </div>

            <div className="grid">
              <article className="provider opportunity-card">
                <div className="opportunity-icon">💼</div>
                <h3>فرص العمل</h3>
                <p>اكتشف مجالات العمل والإحالات المهنية.</p>
                <button className="btn light" onClick={() => setActiveTab("opportunities")}>استكشف</button>
              </article>

              <article className="provider opportunity-card">
                <div className="opportunity-icon">🛠️</div>
                <h3>المهارات والإبداع</h3>
                <p>اعرض مهارتك وحرفتك وتعرّف على مجالات الإبداع.</p>
                <button className="btn light" onClick={() => setActiveTab("skills")}>استكشف</button>
              </article>

              <article className="provider opportunity-card">
                <div className="opportunity-icon">📚</div>
                <h3>التدريب والتعلم</h3>
                <p>طوّر معرفتك وابحث عن فرص التدريب والتأهيل.</p>
                <button className="btn light" onClick={() => setActiveTab("learning")}>استكشف</button>
              </article>
            </div>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "services" && (
          <>
            <div className="section-head">
              <h2>مجالات خدمات إنجاز</h2>
              <p className="muted">اختر المجال الذي تحتاج إليه، ثم أرسل تفاصيل طلبك.</p>
            </div>

            <div className="search">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن خدمة..."
                aria-label="البحث عن خدمة"
              />
            </div>

            <div className="grid">
              {filteredServices.map((s) => (
                <article className="service" key={s.title}>
                  <div className="ico">{s.icon}</div>
                  <h3>{s.title}</h3>
                  <p>{s.description}</p>
                  <div className="actions">
                    <button
                      className="btn light"
                      onClick={() => {
                        setForm((f) => ({ ...f, service: s.title }));
                        setActiveTab("request");
                      }}
                    >
                      اطلب هذه الخدمة
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {!filteredServices.length && (
              <div className="empty">لا توجد خدمة مطابقة لعبارة البحث.</div>
            )}

            <div className="section-head" style={{ marginTop: 28 }}>
              <h2>جهات ومقدمو خدمات</h2>
              <p className="muted">
                تُعرض البيانات للتعريف والتنسيق، ويجب تأكيد الأسعار والتوفر والشروط مع الجهة المعنية.
              </p>
            </div>

            <div className="grid">
              {featuredProviders.map((p) => (
                <article className="provider" key={p.name}>
                  <span className="tag">{p.category}</span>
                  <h3>{p.name}</h3>
                  <p>{p.description}</p>
                </article>
              ))}
            </div>

            {approvedProviderRows.length > 0 && (
              <>
                <div className="section-head" style={{ marginTop: 24 }}>
                  <h2>مقدمو الخدمات المعتمدون</h2>
                  <p className="muted">هذه الأنشطة اجتازت مراجعة الإدارة في إنجاز.</p>
                </div>
                <div className="grid">
                  {approvedProviderRows.map((provider) => (
                    <article className="provider" key={provider.id}>
                      <span className="tag">{provider.service_title}</span>
                      <h3>{provider.business_name}</h3>
                      <p>{provider.description}</p>
                      <p className="muted">{provider.location}</p>
                      {provider.public_phone && <p>التواصل: {provider.public_phone}</p>}
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "opportunities" && (
          <>
            <div className="section-head">
              <h2>فرص العمل</h2>
              <p className="muted">
                مساحة للتعريف بالفرص وربط الباحثين عن عمل بالجهات المعلنة.
              </p>
            </div>

            <div className="panel">
              <h3>كل مهارة يمكن أن تفتح باباً</h3>
              <p className="muted">
                نسعى إلى بناء شبكة تربط أصحاب المهارات بالحرفيين
                والشركات وأصحاب الأعمال.
              </p>
              <div className="warning">
                قسم الفرص في هذه النسخة تعريفي وتجريبي.
                لا توجد وظائف مؤكدة أو طلبات توظيف فعلية منشورة حتى الآن.
              </div>
            </div>

            <div className="grid">
              {opportunityCategories.map(([icon, title, description]) => (
                <article className="provider opportunity-card" key={title}>
                  <div className="opportunity-icon">{icon}</div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "skills" && (
          <>
            <div className="section-head">
              <h2>المهارات والإبداع</h2>
              <p className="muted">
                لكل إنسان قدرة يمكن أن تتحول إلى قيمة وفرصة.
              </p>
            </div>

            <div className="panel">
              <h3>لا تترك مهارتك بلا فرصة</h3>
              <p className="muted">
                نعمل على إعداد مساحة تجمع أصحاب الحرف والمواهب
                والخبرات، وتساعد العملاء على الوصول إليهم.
              </p>
            </div>

            <div className="grid">
              {skillCategories.map(([icon, title]) => (
                <article className="provider" key={title}>
                  <div className="opportunity-icon">{icon}</div>
                  <h3>{title}</h3>
                  <p>مجال مقترح لإتاحة الفرص والتعريف بأصحاب المهارات.</p>
                </article>
              ))}
            </div>

            <div className="warning">
              عرض المهارات والتسجيل الفعلي لأصحابها سيُفعّل في مرحلة لاحقة
              بعد تجهيز آلية المراجعة واعتماد مقدمي الخدمات.
            </div>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "learning" && (
          <>
            <div className="section-head">
              <h2>التدريب والتعلم</h2>
              <p className="muted">
                التعلم المستمر يساعد على تطوير المهارات وتوسيع الفرص.
              </p>
            </div>

            <div className="grid">
              {learningCategories.map(([icon, title, description]) => (
                <article className="provider opportunity-card" key={title}>
                  <div className="opportunity-icon">{icon}</div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>

            <div className="warning">
              هذه المجالات تعريفية في الوقت الحالي؛ لا تُعرض دورة أو شهادة
              باعتبارها معتمدة إلا بعد التحقق من الجهة المقدمة.
            </div>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "request" && (
          <>
            <div className="section-head">
              <h2>إرسال طلب خدمة</h2>
              <p className="muted">أدخل بيانات التواصل ووصفاً واضحاً لما تحتاج إليه.</p>
            </div>

            <form className="panel" onSubmit={submitRequest}>
              <div className="formgrid">
                <div className="field">
                  <label htmlFor="name">الاسم</label>
                  <input id="name" name="name" value={form.name} onChange={updateForm} required placeholder="الاسم الكامل" />
                </div>

                <div className="field">
                  <label htmlFor="phone">رقم الهاتف / واتساب</label>
                  <input id="phone" name="phone" value={form.phone} onChange={updateForm} required inputMode="tel" placeholder="مثال: 09XXXXXXXX" />
                </div>

                <div className="field">
                  <label htmlFor="service">نوع الخدمة</label>
                  <select id="service" name="service" value={form.service} onChange={updateForm}>
                    {services.map((s) => <option key={s.title}>{s.title}</option>)}
                  </select>
                </div>

                {(form.service === "التأمين والمركبات" || form.service === "السفر البري" || form.service === "حجز تذاكر الطيران") && (
                  <>
                    <div className="field">
                      <label htmlFor="selectedEntity">
                        {form.service === "التأمين والمركبات"
                          ? "شركة التأمين"
                          : form.service === "السفر البري"
                            ? "شركة الباص"
                            : "شركة الطيران"}
                      </label>
                      <select
                        id="selectedEntity"
                        name="selectedEntity"
                        value={form.selectedEntity}
                        onChange={updateForm}
                        required
                      >
                        <option value="">
                          اختر {form.service === "التأمين والمركبات"
                            ? "شركة التأمين"
                            : form.service === "السفر البري"
                              ? "شركة الباص"
                              : "شركة الطيران"}
                        </option>
                        {(form.service === "التأمين والمركبات"
                          ? INSURANCE_COMPANIES
                          : form.service === "السفر البري"
                            ? BUS_COMPANIES
                            : AIRLINE_COMPANIES
                        ).map((company) => (
                          <option key={company} value={company}>{company}</option>
                        ))}
                        <option value={OTHER_ENTITY_OPTION}>جهة أخرى (اكتب الاسم)</option>
                      </select>
                    </div>
                    {form.selectedEntity === OTHER_ENTITY_OPTION && (
                      <div className="field">
                        <label htmlFor="otherEntityName">اسم الجهة الأخرى</label>
                        <input
                          id="otherEntityName"
                          name="otherEntityName"
                          value={form.otherEntityName}
                          onChange={updateForm}
                          required
                          placeholder="اكتب اسم شركة التأمين أو الباص أو الطيران"
                        />
                      </div>
                    )}
                  </>
                )}

                <div className="field">
                  <label htmlFor="location">المدينة / المنطقة</label>
                  <input id="location" name="location" value={form.location} onChange={updateForm} placeholder="مثال: الدامر" />
                </div>

                <div className="field full">
                  <label htmlFor="details">تفاصيل الطلب</label>
                  <textarea id="details" name="details" value={form.details} onChange={updateForm} required placeholder="اكتب تفاصيل الخدمة والمعلومات الضرورية..." />
                </div>

                <div className="field full">
                  <label htmlFor="requestAttachments">مرفقات الطلب (صور أو PDF)</label>
                  <input
                    id="requestAttachments"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                    multiple
                    onChange={handleAttachmentChange}
                    aria-describedby="attachmentHelp"
                  />
                  <small id="attachmentHelp" className="muted">
                    سيتم رفع الملفات إلى مساحة خاصة عند إرسال الطلب، وتظل بانتظار مراجعة الإدارة قبل إتاحتها لمقدم الخدمة. الحد الأقصى 5 ملفات، و10 ميغابايت للملف.
                  </small>
                  {selectedAttachments.length > 0 && (
                    <ul style={{margin:"10px 0 0",paddingRight:20}}>
                      {selectedAttachments.map((file,index) => (
                        <li key={file.name + "-" + file.lastModified + "-" + index} style={{marginBottom:6}}>
                          <span>{file.name} — {(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                          <button type="button" className="btn light" style={{marginRight:8,padding:"3px 9px"}} onClick={() => removeAttachment(index)}>
                            إزالة
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="actions">
                <button className="btn goldbtn" type="submit">حفظ وإرسال الطلب</button>
                <span className="muted">{isSupabaseConfigured ? "سيُحفظ الطلب في حسابك بعد تسجيل الدخول." : "يُحفظ الطلب محلياً على هذا الجهاز في النسخة التجريبية."}</span>
              </div>
            </form>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "requests" && (
          <>
            <div className="section-head">
              <h2>طلباتي</h2>
              <p className="muted">
                {isSupabaseConfigured ? "طلبات حسابك تُحمّل من الخادم؛ استخدم رقم الهاتف لتصفية القائمة." : "أدخل رقم الهاتف الذي استخدمته لعرض الطلبات المحفوظة على هذا الجهاز."}
              </p>
            </div>

            <div className="panel">
              <div className="field">
                <label htmlFor="track">رقم الهاتف</label>
                <input id="track" value={trackingPhone} onChange={(e) => setTrackingPhone(e.target.value)} inputMode="tel" placeholder="أدخل رقم الهاتف" />
              </div>
            </div>

            {trackingPhone.trim() && myRequests.length === 0 && (
              <div className="empty">لا توجد طلبات بهذا الرقم على هذا الجهاز.</div>
            )}

            {myRequests.map((r) => (
              <article className="panel request" key={r.id}>
                <h3>{r.service}</h3>
                <span className="tag">{r.status}</span>
                <p className="muted">رقم الطلب: {r.id}</p>
                <p>{r.details}</p>
                <p className="muted">
                  الاسم: {r.name} · الهاتف: {r.phone} · المنطقة: {r.location || "غير محددة"}
                </p>
                <p className="muted">تاريخ التسجيل: {r.createdAt}</p>
              </article>
            ))}

            {!trackingPhone.trim() && <div className="empty">أدخل رقم هاتفك لعرض طلباتك.</div>}

            <p className="muted">
              {isSupabaseConfigured ? "الطلبات المرتبطة بحسابك تُقرأ من قاعدة البيانات، وتظل بيانات الطلبات القديمة المحلية محفوظة على الجهاز." : "تنبيه: الطلبات في هذه النسخة محفوظة داخل المتصفح على الجهاز نفسه."}
            </p>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "contact" && (
          <>
            <div className="section-head">
              <h2>تواصل معنا</h2>
              <p className="muted">للاستفسارات والتنسيق حول الخدمات، يمكنك التواصل عبر واتساب.</p>
            </div>

            <div className="grid">
              <article className="provider">
                <h3>واتساب 1</h3>
                <p dir="ltr">0963932268</p>
                <div className="actions">
                  <button className="btn goldbtn" onClick={() => openWhatsApp("0963932268")}>
                    تواصل عبر واتساب
                  </button>
                </div>
              </article>

              <article className="provider">
                <h3>واتساب 2</h3>
                <p dir="ltr">0125506969</p>
                <div className="actions">
                  <button className="btn goldbtn" onClick={() => openWhatsApp("0125506969")}>
                    تواصل عبر واتساب
                  </button>
                </div>
              </article>
            </div>

            <div className="panel" style={{ marginTop: 16 }}>
              <h3>ملاحظة مهمة</h3>
              <p className="muted">
                إنجاز منصة خدمات خاصة تربط العملاء بمقدمي الخدمات. لسنا جهة حكومية،
                ولا نصدر التأشيرات أو الوثائق الرسمية أو وثائق التأمين؛ وتصدر هذه المستندات من الجهات المختصة وحدها.
              </p>
            </div>
          </>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "dashboard" && (
          <>
            <div className="section-head">
              <h2>لوحة المدير</h2>
              <p className="muted">ملخص الطلبات والعمولات المسجلة في النسخة التجريبية.</p>
            </div>

            <div className="stats">
              <div className="stat">
                <small>إجمالي الطلبات</small>
                <strong>{requests.length}</strong>
              </div>
              <div className="stat">
                <small>الإحالات المسندة</small>
                <strong>{requests.filter((r) => r.providerName).length}</strong>
              </div>
              <div className="stat">
                <small>إجمالي العمولات المتفق عليها</small>
                <strong>{money(totalDue)}</strong>
              </div>
              <div className="stat">
                <small>المبالغ المحصلة</small>
                <strong>{money(totalCollected)}</strong>
              </div>
              <div className="stat">
                <small>المتبقي للتحصيل</small>
                <strong>{money(totalRemaining)}</strong>
              </div>
            </div>

            <div className="panel">
              <h3>آخر الطلبات</h3>

              {requests.slice(0, 5).map((r) => (
                <div className="record" key={r.id}>
                  <h3>{r.service}</h3>
                  <p>رقم الطلب: {r.id}</p>
                  <p>العميل: {r.name} · {r.phone}</p>
                  <span className="tag">{r.status}</span>
                  <p>مقدم الخدمة: {r.providerName || "لم يتم التحديد"}</p>
                </div>
              ))}

              {!requests.length && <div className="empty">لا توجد طلبات حتى الآن.</div>}
            </div>
          </>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "manage" && (
          <>
            <div className="section-head">
              <h2>إدارة الطلبات والإحالات</h2>
              <p className="muted">حدد مقدم الخدمة وحالة الطلب واتفاق العمولة لكل إحالة.</p>
            </div>

            {!requests.length && <div className="empty">لا توجد طلبات لإدارتها حالياً.</div>}

            {requests.map((r) => {
              const previousCommission = commissions.find(
                (item) => item.requestId === r.id
              );

              const agreementLocked =
                Number(previousCommission?.collected || 0) > 0;

              const selectedType = r.commissionType || previousCommission?.type || "مبلغ ثابت";

              const previewAmount =
                selectedType === "نسبة مئوية"
                  ? Math.round(
                      (Number(r.serviceValue || previousCommission?.serviceValue || 0) *
                        Number(r.commissionRate || previousCommission?.rate || 0)) / 100
                    )
                  : Number(r.commissionAmount || previousCommission?.amount || 0);

              return (
                <article className="panel request" key={r.id}>
                  <h3>{r.service}</h3>
                  <span className="tag">{r.status}</span>
                  <p className="muted">رقم الطلب: {r.id}</p>
                  <p>العميل: {r.name} · الهاتف: {r.phone}</p>
                  <p>المنطقة: {r.location || "غير محددة"}</p>
                  <p>{r.details}</p>

                  {isSupabaseConfigured && (
                    <div className="panel" style={{marginTop:12}}>
                      <h4>مرفقات الطلب ومراجعتها</h4>
                      {(attachmentsByRequest[r.id] || []).length === 0 && (
                        <p className="muted">لا توجد مرفقات مسجلة لهذا الطلب.</p>
                      )}
                      {(attachmentsByRequest[r.id] || []).map((attachment) => (
                        <div key={attachment.id} style={{display:"flex",gap:8,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",padding:"8px 0",borderBottom:"1px solid #e6e9ef"}}>
                          <div>
                            <strong>{attachment.original_name}</strong>
                            <p className="muted">{(attachment.size_bytes / (1024 * 1024)).toFixed(2)} MB · {
                              attachment.review_status === "pending" ? "بانتظار المراجعة" :
                              attachment.review_status === "approved" ? "معتمد" : "مرفوض"
                            }</p>
                          </div>
                          <div className="actions">
                            <button type="button" className="btn light" onClick={() => void openRequestAttachment(attachment)}>معاينة آمنة</button>
                            {attachment.review_status === "pending" && (
                              <>
                                <button type="button" className="btn goldbtn" onClick={() => void setAttachmentReview(attachment, "approved")}>اعتماد</button>
                                <button type="button" className="btn light" onClick={() => void setAttachmentReview(attachment, "rejected")}>رفض</button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="two">
                    <div className="field">
                      <label>حالة الطلب</label>
                      <select
                        value={r.status}
                        onChange={(e) =>
                          void updateAdminRequestStatus(r, e.target.value)
                        }
                      >
                        {REQUEST_STATUSES.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label>مقدم الخدمة المسؤول</label>
                      <select
                        value={isSupabaseConfigured ? (r.providerId || "") : (r.providerName || previousCommission?.providerName || "")}
                        disabled={agreementLocked}
                        onChange={(e) => {
                          if (isSupabaseConfigured) {
                            const provider = remoteProviders.find((item) => item.id === e.target.value);
                            if (provider) void assignRequestToProvider(r, provider);
                          } else {
                            updateRequest(r.id, { providerName: e.target.value });
                          }
                        }}
                      >
                        <option value="">لم يتم التحديد</option>
                        {isSupabaseConfigured
                          ? remoteProviders.map((provider) => (
                              <option key={provider.id} value={provider.id}>{provider.business_name}</option>
                            ))
                          : providers.map((name) => (
                              <option key={name} value={name}>{name}</option>
                            ))}
                      </select>
                    </div>
                  </div>

                  <h4>اتفاق العمولة</h4>

                  {agreementLocked && (
                    <div className="warning">
                      يوجد تحصيل سابق لهذا الاتفاق. تم تثبيت مقدم الخدمة وطريقة الحساب وقيمة الاتفاق.
                    </div>
                  )}

                  <div className="two">
                    <div className="field">
                      <label>طريقة الحساب</label>
                      <select
                        value={selectedType}
                        disabled={agreementLocked}
                        onChange={(e) =>
                          updateRequest(r.id, {
                            commissionType: e.target.value,
                          })
                        }
                      >
                        {COMMISSION_TYPES.map((type) => (
                          <option key={type}>{type}</option>
                        ))}
                      </select>
                    </div>

                    {selectedType === "نسبة مئوية" ? (
                      <>
                        <div className="field">
                          <label>قيمة الخدمة بالجنيه</label>
                          <input
                            type="number"
                            min="1"
                            disabled={agreementLocked}
                            value={r.serviceValue ?? previousCommission?.serviceValue ?? ""}
                            onChange={(e) =>
                              updateRequest(r.id, {
                                serviceValue: e.target.value,
                              })
                            }
                            placeholder="مثال: 100000"
                          />
                        </div>

                        <div className="field">
                          <label>نسبة العمولة %</label>
                          <input
                            type="number"
                            min="0.01"
                            max="100"
                            step="0.01"
                            disabled={agreementLocked}
                            value={r.commissionRate ?? previousCommission?.rate ?? ""}
                            onChange={(e) =>
                              updateRequest(r.id, {
                                commissionRate: e.target.value,
                              })
                            }
                            placeholder="مثال: 5"
                          />
                        </div>

                        <div className="field">
                          <label>العمولة المحسوبة</label>
                          <input value={money(previewAmount)} readOnly />
                        </div>
                      </>
                    ) : (
                      <div className="field">
                        <label>
                          {selectedType === "رسوم خدمة"
                            ? "قيمة رسوم الخدمة بالجنيه"
                            : "قيمة العمولة بالجنيه"}
                        </label>
                        <input
                          type="number"
                          min="1"
                          disabled={agreementLocked}
                          value={r.commissionAmount ?? previousCommission?.amount ?? ""}
                          onChange={(e) =>
                            updateRequest(r.id, {
                              commissionAmount: e.target.value,
                            })
                          }
                          placeholder="أدخل المبلغ المتفق عليه"
                        />
                      </div>
                    )}

                    <div className="field">
                      <label>إجمالي المبلغ المحصل بالجنيه</label>
                      <input
                        type="number"
                        min={previousCommission?.collected || 0}
                        max={previewAmount}
                        value={
                          r.commissionCollected === undefined
                            ? previousCommission?.collected ?? ""
                            : r.commissionCollected
                        }
                        onChange={(e) =>
                          updateRequest(r.id, {
                            commissionCollected: e.target.value,
                          })
                        }
                        placeholder="مثال: 2000"
                      />
                    </div>

                    <div className="field">
                      <label>مرجع أو وصف إثبات التحصيل</label>
                      <input
                        value={r.commissionEvidence || ""}
                        onChange={(e) =>
                          updateRequest(r.id, {
                            commissionEvidence: e.target.value,
                          })
                        }
                        placeholder="رقم الإيصال أو مرجع التحويل"
                      />
                    </div>
                  </div>

                  {previousCommission && (
                    <div className="warning">
                      المسجل سابقاً: {money(previousCommission.collected)}.
                      المتبقي: {money(
                        Number(previousCommission.amount || 0) -
                        Number(previousCommission.collected || 0)
                      )}.
                      <br />
                      يمكن تسجيل الدفعة التالية من صفحة العمولات والتحصيل.
                    </div>
                  )}

                  <div className="actions">
                    <button
                      className="btn goldbtn"
                      onClick={() => saveCommission(r)}
                      disabled={agreementLocked}
                    >
                      {agreementLocked
                        ? "الاتفاق مقفل بعد أول تحصيل"
                        : previousCommission
                          ? "تحديث الاتفاق / تسجيل التحصيل"
                          : "حفظ الاتفاق / تسجيل التحصيل"}
                    </button>
                  </div>
                </article>
              );
            })}
          </>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "finance" && (
          <>
            <div className="section-head">
              <h2>العمولات والتحصيل</h2>
              <p className="muted">
                مركز متابعة الاتفاقات المالية والدفعات والمستحقات لكل طلب ومقدم خدمة.
              </p>
            </div>

            <div className="stats">
              <div className="stat">
                <small>إجمالي المستحق</small>
                <strong>{money(totalDue)}</strong>
              </div>
              <div className="stat">
                <small>إجمالي المحصل</small>
                <strong>{money(totalCollected)}</strong>
              </div>
              <div className="stat">
                <small>إجمالي المتبقي</small>
                <strong>{money(totalRemaining)}</strong>
              </div>
              <div className="stat">
                <small>عدد الاتفاقات</small>
                <strong>{commissions.length}</strong>
              </div>
            </div>

            <div className="panel">
              <div className="section-head">
                <h2>إضافة أو تعديل اتفاق عمولة</h2>
                <p className="muted">
                  اربط الاتفاق بطلب ومقدم خدمة، وحدد طريقة الحساب والقيمة.
                </p>
              </div>

              {!agreementCandidates.length ? (
                <div className="empty">
                  لا توجد طلبات جديدة أو اتفاقات قابلة للتعديل قبل أول دفعة.
                </div>
              ) : (
                <form onSubmit={createFinanceAgreement}>
                  <div className="two">
                    <div className="field">
                      <label>الطلب المرتبط بالاتفاق</label>
                      <select
                        value={agreementForm.requestId}
                        onChange={(e) => {
                          const selectedRequest = requests.find((item) => item.id === e.target.value);
                          const existing = commissions.find((item) => item.requestId === e.target.value);
                          setAgreementForm({
                            requestId: e.target.value,
                            providerName: existing?.providerName || selectedRequest?.providerName || "",
                            type: existing?.type || "مبلغ ثابت",
                            serviceValue: existing?.serviceValue ? String(existing.serviceValue) : "",
                            rate: existing?.rate ? String(existing.rate) : "",
                            amount: existing && existing.type !== "نسبة مئوية" ? String(existing.amount) : "",
                          });
                        }}
                        required
                      >
                        <option value="">اختر الطلب</option>
                        {agreementCandidates.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.id} - {item.service} - {item.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label>مقدم الخدمة</label>
                      <select
                        value={agreementForm.providerName}
                        onChange={(e) =>
                          setAgreementForm((current) => ({
                            ...current,
                            providerName: e.target.value,
                          }))
                        }
                        required
                      >
                        <option value="">اختر مقدم الخدمة</option>
                        {providers.map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label>طريقة حساب العمولة</label>
                      <select
                        value={agreementForm.type}
                        onChange={(e) =>
                          setAgreementForm((current) => ({
                            ...current,
                            type: e.target.value,
                          }))
                        }
                      >
                        {COMMISSION_TYPES.map((type) => (
                          <option key={type}>{type}</option>
                        ))}
                      </select>
                    </div>

                    {agreementForm.type === "نسبة مئوية" ? (
                      <>
                        <div className="field">
                          <label>قيمة الخدمة بالجنيه</label>
                          <input
                            type="number"
                            min="1"
                            value={agreementForm.serviceValue}
                            onChange={(e) =>
                              setAgreementForm((current) => ({
                                ...current,
                                serviceValue: e.target.value,
                              }))
                            }
                            required
                          />
                        </div>

                        <div className="field">
                          <label>نسبة العمولة %</label>
                          <input
                            type="number"
                            min="0.01"
                            max="100"
                            step="0.01"
                            value={agreementForm.rate}
                            onChange={(e) =>
                              setAgreementForm((current) => ({
                                ...current,
                                rate: e.target.value,
                              }))
                            }
                            required
                          />
                        </div>

                        <div className="field">
                          <label>قيمة العمولة المحسوبة</label>
                          <input
                            readOnly
                            value={money(
                              Math.round(
                                Number(agreementForm.serviceValue || 0) *
                                Number(agreementForm.rate || 0) / 100
                              )
                            )}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="field">
                        <label>
                          {agreementForm.type === "رسوم خدمة"
                            ? "رسوم الخدمة بالجنيه"
                            : "قيمة العمولة بالجنيه"}
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={agreementForm.amount}
                          onChange={(e) =>
                            setAgreementForm((current) => ({
                              ...current,
                              amount: e.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    )}
                  </div>

                  <div className="actions">
                    <button className="btn goldbtn" type="submit">
                      {commissions.some((item) => item.requestId === agreementForm.requestId)
                        ? "تحديث الاتفاق قبل أول دفعة"
                        : "حفظ اتفاق العمولة"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="panel">
              <div className="section-head">
                <h2>تسجيل دفعة جديدة</h2>
                <p className="muted">
                  كل دفعة تحفظ كسجل مستقل ولا تحذف الدفعات السابقة.
                </p>
              </div>

              {!paymentOptions.length ? (
                <div className="empty">لا توجد اتفاقات عليها مبالغ متبقية للتحصيل.</div>
              ) : (
                <form onSubmit={registerFinancePayment}>
                  <div className="two">
                    <div className="field">
                      <label>اتفاق العمولة</label>
                      <select
                        value={paymentRequestId}
                        onChange={(e) => setPaymentRequestId(e.target.value)}
                        required
                      >
                        <option value="">اختر الاتفاق</option>
                        {paymentOptions.map((item) => (
                          <option key={item.requestId} value={item.requestId}>
                            {item.requestId} - {item.providerName} - المتبقي: {money(Number(item.amount || 0) - Number(item.collected || 0))}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label>مبلغ الدفعة بالجنيه</label>
                      <input
                        type="number"
                        min="1"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        required
                      />
                    </div>

                    <div className="field full">
                      <label>مرجع أو وصف إثبات التحصيل</label>
                      <input
                        value={paymentEvidence}
                        onChange={(e) => setPaymentEvidence(e.target.value)}
                        placeholder="رقم الإيصال أو مرجع التحويل أو وصف الإثبات"
                        required
                      />
                    </div>
                  </div>

                  <div className="actions">
                    <button className="btn goldbtn" type="submit">
                      تسجيل الدفعة
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="panel">
              <h3>ملخص حساب كل مقدم خدمة</h3>

              {providers.map((name) => {
                const providerRecords = commissions.filter(
                  (item) => item.providerName === name
                );

                const due = providerRecords.reduce(
                  (sum, item) => sum + Number(item.amount || 0),
                  0
                );

                const collected = providerRecords.reduce(
                  (sum, item) => sum + Number(item.collected || 0),
                  0
                );

                if (!providerRecords.length) return null;

                return (
                  <div className="record" key={name}>
                    <h3>{name}</h3>
                    <p>عدد الاتفاقات: {providerRecords.length}</p>
                    <p>المستحق: {money(due)}</p>
                    <p>المحصل: {money(collected)}</p>
                    <p>المتبقي: {money(due - collected)}</p>
                  </div>
                );
              })}

              {!commissions.length && (
                <div className="empty">لا توجد حسابات مالية مسجلة بعد.</div>
              )}
            </div>

            <div className="panel">
              <h3>سجل الاتفاقات والدفعات</h3>

              {!commissions.length && (
                <div className="empty">لم يتم تسجيل اتفاقات عمولة بعد.</div>
              )}

              {commissions.map((c) => (
                <div className="record" key={c.requestId}>
                  <h3>طلب رقم {c.requestId}</h3>
                  <p>مقدم الخدمة: {c.providerName}</p>
                  <p>طريقة الحساب: {c.type}</p>

                  {c.type === "نسبة مئوية" && (
                    <>
                      <p>قيمة الخدمة: {money(c.serviceValue)}</p>
                      <p>النسبة المتفق عليها: {c.rate}%</p>
                    </>
                  )}

                  <p>العمولة المتفق عليها: {money(c.amount)}</p>
                  <p>المحصل: {money(c.collected)}</p>
                  <p>المتبقي: {money(Number(c.amount || 0) - Number(c.collected || 0))}</p>

                  <h4 className="subheading">سجل الدفعات</h4>

                  {(!c.payments || !c.payments.length) && (
                    <p className="muted">لا توجد دفعات مسجلة.</p>
                  )}

                  {(c.payments || []).map((payment, index) => (
                    <div className="payment" key={payment.id || index}>
                      <p>الدفعة: {money(payment.amount)}</p>
                      <p>الإثبات: {payment.evidence || "غير مسجل"}</p>
                      <p className="muted">التاريخ: {payment.date}</p>
                    </div>
                  ))}

                  <p className="muted">
                    تاريخ الاتفاق: {c.agreementCreatedAt || "غير مسجل"}
                  </p>
                  <p className="muted">آخر تحديث: {c.updatedAt || "غير مسجل"}</p>
                </div>
              ))}
            </div>

            <div className="warning">
              هذا سجل تجريبي محلي. كتابة رقم إيصال أو مرجع لا تعني التحقق من صحة التحصيل.
              لا تحذف الدفعات؛ عند وجود خطأ مالي يجب توثيق تسوية أو عكس محاسبي معتمد.
            </div>
          </>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "providers" && (
          <>
            <div className="section-head">
              <h2>مقدمو الخدمات</h2>
              <p className="muted">إضافة أسماء مقدمي الخدمات إلى قائمة الإحالات التجريبية.</p>
            </div>

            <form className="panel" onSubmit={addProvider}>
              <div className="field">
                <label htmlFor="newProvider">اسم مقدم الخدمة</label>
                <input
                  id="newProvider"
                  value={newProvider}
                  onChange={(e) => setNewProvider(e.target.value)}
                  placeholder="اكتب اسم مقدم الخدمة أو الشركة"
                />
              </div>

              <button className="btn goldbtn" type="submit">
                إضافة مقدم خدمة
              </button>
            </form>

            <div className="grid">
              {providers.map((name) => (
                <article className="provider" key={name}>
                  <h3>{name}</h3>
                  <p>
                    عدد الإحالات:
                    {" "}{requests.filter((r) => r.providerName === name).length}
                  </p>
                  <p>
                    عدد اتفاقات العمولة:
                    {" "}{commissions.filter((c) => c.providerName === name).length}
                  </p>
                </article>
              ))}
            </div>
          </>
        )}

        {role === USER_ROLES.PROVIDER && activeTab === "provider" && (
          <>
            <div className="section-head">
              <h2>بوابة مقدم الخدمة</h2>
              <p className="muted">
                اختر اسم مقدم الخدمة لعرض الإحالات المسندة إليه في هذه النسخة التجريبية.
              </p>
            </div>

            <div className="panel">
              <strong>الحساب المعتمد</strong>
              <p>{authProfile?.full_name || authUser?.email}</p>
              <p className="muted">{selectedProvider}</p>
              <small className="muted">تظهر هنا الإحالات المسندة إلى حساب مقدم الخدمة الحالي فقط.</small>
            </div>

            {selectedProvider && providerRequests.length === 0 && (
              <div className="empty">لا توجد إحالات مسندة لهذا الاسم حالياً.</div>
            )}

            {providerRequests.map((r) => {
              const commission = commissions.find(
                (c) => c.requestId === r.id
              );

              return (
                <article className="panel request" key={r.id}>
                  <h3>{r.service}</h3>
                  <span className="tag">{r.status}</span>
                  <p className="muted">رقم الإحالة: {r.id}</p>
                  <p>المنطقة: {r.location || "غير محددة"}</p>
                  <p>تفاصيل الخدمة: {r.details}</p>

                  <div className="field">
                    <label>تحديث حالة التنفيذ</label>
                    <select
                      value={r.status}
                      onChange={(e) => updateProviderStatus(r, e.target.value)}
                    >
                      <option value={r.status}>{r.status}</option>
                      <option value="قيد التنفيذ">قيد التنفيذ</option>
                      <option value="مكتمل">مكتمل</option>
                    </select>
                  </div>

                  {commission && (
                    <div className="warning">
                      اتفاق العمولة المسجل لهذا الطلب: {money(commission.amount)}.
                      هذه بيانات عرض تجريبية، وتخضع الاتفاقات النهائية لاعتماد الإدارة.
                    </div>
                  )}
                </article>
              );
            })}
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "provider-register" && (
          <section className="panel">
            <div className="section-head"><h2>طلب الانضمام كمقدم خدمة</h2><p className="muted">تحتاج إلى حساب مسجل. لا يظهر نشاطك في الدليل إلا بعد اعتماد الإدارة.</p></div>
            {!authUser ? <div className="warning">سجّل الدخول بحسابك أولاً، ثم افتح هذا القسم لإرسال الطلب.</div> : (
              <form onSubmit={handleProviderApplicationSubmit}>
                <div className="formgrid">
                  <div className="field"><label>اسم النشاط / الشركة</label><input value={providerApplicationDraft.businessName} onChange={(e) => setProviderApplicationDraft(v => ({...v,businessName:e.target.value}))} required /></div>
                  <div className="field"><label>رقم التواصل العام</label><input value={providerApplicationDraft.phone} onChange={(e) => setProviderApplicationDraft(v => ({...v,phone:e.target.value}))} required inputMode="tel" /></div>
                  <div className="field"><label>الخدمة</label><select value={providerApplicationDraft.service} onChange={(e) => setProviderApplicationDraft(v => ({...v,service:e.target.value}))}>{services.map(x => <option key={x.title}>{x.title}</option>)}</select></div>
                  <div className="field"><label>المدينة / المنطقة</label><input value={providerApplicationDraft.location} onChange={(e) => setProviderApplicationDraft(v => ({...v,location:e.target.value}))} required /></div>
                  <div className="field full"><label>وصف النشاط</label><textarea value={providerApplicationDraft.description} onChange={(e) => setProviderApplicationDraft(v => ({...v,description:e.target.value}))} required /></div>
                </div>
                <button className="btn goldbtn" disabled={providerBusy}>{providerBusy ? "جارٍ الإرسال..." : "إرسال طلب الانضمام"}</button>
              </form>
            )}
          </section>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "provider-applications" && (
          <section>
            <div className="section-head"><h2>طلبات انضمام مقدمي الخدمات</h2><p className="muted">لا يُنشر أي مقدم خدمة قبل اعتماد الإدارة.</p></div>
            {!providerReviewRows.length && <div className="empty">لا توجد طلبات معلقة حالياً.</div>}
            {providerReviewRows.map(row => <article className="panel request" key={row.id}>
              <h3>{row.business_name}</h3><p>{row.applicant?.full_name || "اسم غير متاح"} · {row.public_phone || row.applicant?.phone || ""}</p>
              <p>{row.service_title} · {row.location}</p><p>{row.description}</p>
              <div className="actions"><button className="btn goldbtn" disabled={providerBusy} onClick={() => handleProviderReview(row.id,"approved")}>اعتماد</button><button className="btn light" disabled={providerBusy} onClick={() => handleProviderReview(row.id,"rejected")}>رفض</button></div>
            </article>)}
          </section>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "bus-travel" && (
          <section>
            <div className="section-head"><h2>رحلات البصات</h2><p className="muted">الرحلات المعتمدة من الدامر وعطبرة. طلب الحجز متابعة أولية وليس تذكرة مؤكدة.</p></div>
            {!busTrips.length && <div className="empty">لا توجد رحلات معتمدة معروضة حالياً.</div>}
            {busTrips.map(trip => <article className="panel request" key={trip.id}>
              <h3>{trip.company_name}</h3><p>{trip.departure_city} ← {trip.destination_city}</p>
              <p>التاريخ: {trip.travel_date || "يحدد لاحقاً"} · الزمن: {trip.departure_time || "غير محدد"}</p>
              <p>السعر: {trip.ticket_price == null ? "يحدد من الشركة" : Number(trip.ticket_price).toLocaleString("ar-SD") + " " + trip.currency}</p>
              {trip.office_phone && <p>التواصل: {trip.office_phone}</p>}
              <button className="btn goldbtn" onClick={() => setBusBookingDraft(v => ({...v,tripId:trip.id}))}>اختيار الرحلة للحجز</button>
            </article>)}
            <form className="panel" onSubmit={handleBusBookingSubmit}>
              <h3>إرسال طلب حجز</h3>
              <div className="field"><label>الرحلة المختارة</label><select value={busBookingDraft.tripId} onChange={(e) => setBusBookingDraft(v => ({...v,tripId:e.target.value}))} required><option value="">اختر رحلة</option>{busTrips.map(t => <option key={t.id} value={t.id}>{t.company_name} — {t.departure_city} إلى {t.destination_city}</option>)}</select></div>
              <div className="formgrid">
                <div className="field"><label>الاسم</label><input value={busBookingDraft.customerName} onChange={(e) => setBusBookingDraft(v => ({...v,customerName:e.target.value}))} required /></div>
                <div className="field"><label>رقم التواصل</label><input value={busBookingDraft.phone} onChange={(e) => setBusBookingDraft(v => ({...v,phone:e.target.value}))} required /></div>
                <div className="field"><label>عدد المسافرين</label><input type="number" min="1" max="8" value={busBookingDraft.passengers} onChange={(e) => setBusBookingDraft(v => ({...v,passengers:e.target.value}))} required /></div>
              </div>
              <div className="field"><label>ملاحظات</label><textarea value={busBookingDraft.note} onChange={(e) => setBusBookingDraft(v => ({...v,note:e.target.value}))} /></div>
              <button className="btn goldbtn" disabled={busBusy || !busTrips.length}>{busBusy ? "جارٍ الإرسال..." : "إرسال طلب الحجز"}</button>
            </form>
          </section>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "bus-trips" && (
          <section>
            <div className="section-head"><h2>إدارة رحلات البصات</h2><p className="muted">تُراجع الرحلات وطلبات الحجز قبل اعتمادها أو تأكيدها.</p></div>
            <form className="panel" onSubmit={handleBusTripSubmit}>
              <h3>إضافة رحلة للمراجعة</h3>
              <div className="formgrid">
                <div className="field"><label>الشركة</label><input value={busTripDraft.company} onChange={(e) => setBusTripDraft(v => ({...v,company:e.target.value}))} required /></div>
                <div className="field"><label>من</label><select value={busTripDraft.departure} onChange={(e) => setBusTripDraft(v => ({...v,departure:e.target.value}))}><option>الدامر</option><option>عطبرة</option></select></div>
                <div className="field"><label>إلى</label><input value={busTripDraft.destination} onChange={(e) => setBusTripDraft(v => ({...v,destination:e.target.value}))} required /></div>
                <div className="field"><label>تاريخ الرحلة</label><input type="date" value={busTripDraft.travelDate} onChange={(e) => setBusTripDraft(v => ({...v,travelDate:e.target.value}))} /></div>
                <div className="field"><label>زمن المغادرة</label><input type="time" value={busTripDraft.departureTime} onChange={(e) => setBusTripDraft(v => ({...v,departureTime:e.target.value}))} /></div>
                <div className="field"><label>سعر التذكرة بالجنيه</label><input type="number" min="0" value={busTripDraft.price} onChange={(e) => setBusTripDraft(v => ({...v,price:e.target.value}))} /></div>
                <div className="field"><label>هاتف المكتب</label><input value={busTripDraft.contact} onChange={(e) => setBusTripDraft(v => ({...v,contact:e.target.value}))} /></div>
                <div className="field"><label>المقاعد المعلنة</label><input type="number" min="0" value={busTripDraft.seats} onChange={(e) => setBusTripDraft(v => ({...v,seats:e.target.value}))} /></div>
              </div>
              <button className="btn goldbtn" disabled={busBusy}>{busBusy ? "جارٍ الحفظ..." : "إرسال للمراجعة"}</button>
            </form>
            <h3>الرحلات المعلقة</h3>
            {!busReviewRows.length && <div className="empty">لا توجد رحلات معلقة.</div>}
            {busReviewRows.map(t => <article className="panel request" key={t.id}><h3>{t.company_name}</h3><p>{t.departure_city} إلى {t.destination_city} · {t.travel_date || "دون تاريخ"}</p><div className="actions"><button className="btn goldbtn" disabled={busBusy} onClick={() => handleBusTripReview(t.id,"approved")}>اعتماد</button><button className="btn light" disabled={busBusy} onClick={() => handleBusTripReview(t.id,"rejected")}>رفض</button></div></article>)}
            <h3>طلبات الحجز المعلقة</h3>
            {!busBookingReviewRows.length && <div className="empty">لا توجد طلبات حجز معلقة.</div>}
            {busBookingReviewRows.map(b => <article className="panel request" key={b.id}><h3>{b.customer_name}</h3><p>{b.contact_phone} · عدد المسافرين: {b.passengers}</p><p>الرحلة: {b.trip_id}</p><p>الحالة: {b.status === "contacted" ? "تم التواصل" : "قيد المراجعة"}</p><div className="actions">{b.status === "pending" && <button className="btn goldbtn" disabled={busBusy} onClick={() => handleBusBookingReview(b.id,"contacted")}>تم التواصل</button>}<button className="btn light" disabled={busBusy} onClick={() => handleBusBookingReview(b.id,"confirmed")}>تأكيد الحجز</button><button className="btn light" disabled={busBusy} onClick={() => handleBusBookingReview(b.id,"rejected")}>رفض</button></div></article>)}
          </section>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "payment-accounts" && (
          <section>
            <div className="section-head"><h2>حسابات استقبال المدفوعات</h2><p className="muted">تُعرض الحسابات النشطة للعملاء فقط، وتظل بيانات الإدارة محمية بتسجيل الدخول والصلاحيات.</p></div>
            <form className="panel" onSubmit={handleReceivingAccountSubmit}>
              <div className="formgrid">
                <div className="field"><label>البنك</label><input value={receivingAccountDraft.bankName} onChange={(e) => setReceivingAccountDraft(v => ({...v,bankName:e.target.value}))} required /></div>
                <div className="field"><label>صاحب الحساب</label><input value={receivingAccountDraft.accountHolder} onChange={(e) => setReceivingAccountDraft(v => ({...v,accountHolder:e.target.value}))} required /></div>
                <div className="field"><label>رقم الحساب</label><input inputMode="numeric" value={receivingAccountDraft.accountNumber} onChange={(e) => setReceivingAccountDraft(v => ({...v,accountNumber:e.target.value}))} required /></div>
                <div className="field"><label>الفرع</label><input value={receivingAccountDraft.branchName} onChange={(e) => setReceivingAccountDraft(v => ({...v,branchName:e.target.value}))} /></div>
              </div>
              <button className="btn goldbtn" disabled={paymentBusy}>{paymentBusy ? "جارٍ الحفظ..." : "إضافة حساب استقبال"}</button>
            </form>
            {receivingAccounts.map(a => <article className="panel request" key={a.id}><h3>{a.bank_name} — {a.account_holder}</h3><p>الحساب: {a.account_number} · الفرع: {a.branch_name || "—"}</p><p>الحالة: {a.is_active ? "نشط" : "موقوف"}</p><button className="btn light" disabled={paymentBusy} onClick={() => handleReceivingAccountToggle(a)}>{a.is_active ? "إيقاف الحساب" : "تفعيل الحساب"}</button></article>)}
          </section>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "transfer-notify" && (
          <section>
            <div className="section-head"><h2>إشعار تحويل</h2><p className="muted">إرسال بيانات التحويل للمراجعة لا يعني تأكيد استلام المبلغ.</p></div>
            {!authUser ? <div className="warning">سجّل الدخول أولاً لعرض حسابات الاستقبال وإرسال إشعار التحويل.</div> : <>
            <form className="panel" onSubmit={handleTransferSubmit}>
              <div className="field"><label>حساب الاستقبال</label><select value={transferDraft.paymentAccountId} onChange={(e) => setTransferDraft(v => ({...v,paymentAccountId:e.target.value}))} required><option value="">اختر حساباً نشطاً</option>{receivingAccounts.map(a => <option key={a.id} value={a.id}>{a.bank_name} — {a.account_holder} — {a.account_number}</option>)}</select></div>
              <div className="formgrid">
                <div className="field"><label>اسم المحوّل</label><input value={transferDraft.senderName} onChange={(e) => setTransferDraft(v => ({...v,senderName:e.target.value}))} required /></div>
                <div className="field"><label>المبلغ</label><input type="number" min="0.01" step="0.01" value={transferDraft.amount} onChange={(e) => setTransferDraft(v => ({...v,amount:e.target.value}))} required /></div>
                <div className="field"><label>مرجع التحويل</label><input value={transferDraft.transferReference} onChange={(e) => setTransferDraft(v => ({...v,transferReference:e.target.value}))} required /></div>
              </div>
              <div className="field"><label>ملاحظات</label><textarea value={transferDraft.note} onChange={(e) => setTransferDraft(v => ({...v,note:e.target.value}))} /></div>
              <button className="btn goldbtn" disabled={paymentBusy || !receivingAccounts.length}>{paymentBusy ? "جارٍ الإرسال..." : "إرسال إشعار التحويل"}</button>
            </form>
            <h3>إشعاراتي السابقة</h3>
            {myTransferRows.map(x => <article className="panel request" key={x.id}><p>المبلغ: {money(x.amount)} · المرجع: {x.transfer_reference}</p><p>الحالة: {x.status === "pending" ? "قيد المراجعة" : x.status === "verified" ? "تم التحقق" : "مرفوض"}</p><p>{x.admin_note || ""}</p></article>)}
            </>}
          </section>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "transfer-review" && (
          <section>
            <div className="section-head"><h2>مراجعة إشعارات التحويل</h2><p className="muted">لا تعتمد أي إشعار إلا بعد التحقق من كشف الحساب أو القناة المصرفية.</p></div>
            {!transferReviewRows.length && <div className="empty">لا توجد إشعارات تحويل.</div>}
            {transferReviewRows.map(x => <article className="panel request" key={x.id}><h3>{x.sender_name} — {money(x.amount)}</h3><p>مرجع التحويل: {x.transfer_reference}</p><p>ملاحظة العميل: {x.customer_note || "—"}</p><div className="actions"><button className="btn goldbtn" disabled={paymentBusy} onClick={() => handleTransferReview(x.id,"verified")}>تم التحقق من الاستلام</button><button className="btn light" disabled={paymentBusy} onClick={() => handleTransferReview(x.id,"rejected")}>رفض</button></div></article>)}
          </section>
        )}

      </main>

      <footer className="footer">
        <strong>إنجاز ENGAZ © 2026</strong>
        <br />
        من السودان إلى العالم 🌍
        <br />
        الإيجابية شعارنا · النسخة التجريبية · جميع الحقوق محفوظة
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
