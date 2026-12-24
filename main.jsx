
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { supabaseConfigured, signUpWithEmail, signInWithEmail, submitProviderApplication as saveProviderApplication, fetchApprovedProviders, fetchProviderApplicationsForReview, reviewProviderApplicationOnServer, fetchMyProfile, fetchPaymentAccounts, addPaymentAccount, setPaymentAccountActive, signOutLocal } from "./supabaseClient.js";

const USER_ROLES = {
  CUSTOMER: "customer",
  PROVIDER: "provider",
  ADMIN: "admin",
};

// مفاتيح التخزين الأصلية - لا تغيّرها
const STORAGE_KEY = "engaz_saved_requests_v1";
const COMMISSION_KEY = "engaz_commission_records_v1";
const PROVIDERS_KEY = "engaz_providers_v1";
// طلبات الانضمام التجريبية؛ لا تستبدل نظام المصادقة الحقيقي.
const PROVIDER_APPLICATIONS_KEY = "engaz_provider_applications_v1";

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
  { icon: "🌾", title: "الزراعة والإنتاج الحيواني", description: "ربط المزارعين بموردي المدخلات والمعدات والخدمات الزراعية والمنتجات المحلية." },
  { icon: "🚜", title: "تأجير المعدات والآليات", description: "عرض معدات البناء والزراعة والمولدات والآليات المتاحة للإيجار وفق اتفاق واضح." },
  { icon: "🤝", title: "الدلالة والوساطة", description: "الوساطة في السيارات والعقارات والمحلات والمنتجات والخدمات، مع توثيق الاتفاق والعمولة قبل إتمام العملية." },
  { icon: "📸", title: "التصوير والإنتاج الإعلامي", description: "التنسيق لخدمات التصوير الفوتوغرافي والفيديو والمونتاج وإنتاج المحتوى." },
  { icon: "🎉", title: "المناسبات والضيافة", description: "تنظيم المناسبات وتنسيق القاعات والضيافة والتجهيزات والخدمات المرتبطة بها." },
  { icon: "🌍", title: "الترجمة والخدمات اللغوية", description: "ربط العملاء بالمترجمين ومقدمي خدمات التدقيق والتحرير اللغوي." },
  { icon: "⚖️", title: "الخدمات القانونية", description: "الوصول إلى المحامين والمستشارين القانونيين المرخصين للاستشارات والإجراءات النظامية." },
  { icon: "🐄", title: "الخدمات البيطرية", description: "التنسيق للوصول إلى الأطباء البيطريين وخدمات رعاية الحيوانات ومستلزماتها." },
  { icon: "💧", title: "المياه والآبار", description: "التنسيق لخدمات حفر وصيانة الآبار ومضخات المياه وشبكات الإمداد." },
  { icon: "📦", title: "التخزين والتغليف", description: "ربط التجار والأفراد بخدمات تخزين البضائع وتجهيزها وتغليفها للنقل." },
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

const initialForm = {
  name: "",
  phone: "",
  service: services[0].title,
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
    readStorage(STORAGE_KEY, [])
  );

  const [commissions, setCommissions] = useState(() =>
    readStorage(COMMISSION_KEY, [])
  );

  const [providers, setProviders] = useState(() =>
    readStorage(PROVIDERS_KEY, [
      "محمد ود الفحل",
      "شركة الشرق الأوسط للتأمين",
    ])
  );
  const [providerApplications, setProviderApplications] = useState(() =>
    readStorage(PROVIDER_APPLICATIONS_KEY, [])
  );
  const [providerApplication, setProviderApplication] = useState({
    fullName: "", phone: "", email: "", businessName: "",
    service: services[0].title, location: "", description: "",
  });
  const [providerAuthPassword, setProviderAuthPassword] = useState("");
  const [providerAuthBusy, setProviderAuthBusy] = useState(false);
  const [remoteApprovedProviders, setRemoteApprovedProviders] = useState([]);
  const [remoteProviderApplications, setRemoteProviderApplications] = useState([]);

  const [selectedProvider, setSelectedProvider] = useState("");
  const [newProvider, setNewProvider] = useState("");
  const [form, setForm] = useState(initialForm);
  const [search, setSearch] = useState("");
  const [providerLocationSearch, setProviderLocationSearch] = useState("");
  const [busBooking, setBusBooking] = useState({ departure: "الدامر", destination: "شندي", company: "الأرسنال", travelDate: "", passengers: "1" });
  const [busTrips, setBusTrips] = useState(() => readStorage("engaz_bus_trips_v1", []));
  const [busTripDraft, setBusTripDraft] = useState({ company: "الأرسنال", departure: "الدامر", destination: "شندي", travelDate: "", departureTime: "", price: "", contact: "", seats: "" });
  const [trackingPhone, setTrackingPhone] = useState("");
  const [notice, setNotice] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminLoginBusy, setAdminLoginBusy] = useState(false);
  const [serverAdminVerified, setServerAdminVerified] = useState(false);
  const [paymentAccounts, setPaymentAccounts] = useState([]);
  const [paymentAccountBusy, setPaymentAccountBusy] = useState(false);
  const [paymentAccountDraft, setPaymentAccountDraft] = useState({
    bankName: "بنك الخرطوم",
    accountHolder: "سامي حسن العوض الفحل",
    accountNumber: "",
    branchName: "",
  });

  const [agreementForm, setAgreementForm] = useState(initialAgreement);
  const [paymentRequestId, setPaymentRequestId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentEvidence, setPaymentEvidence] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
      localStorage.setItem(COMMISSION_KEY, JSON.stringify(commissions));
      localStorage.setItem(PROVIDERS_KEY, JSON.stringify(providers));
      localStorage.setItem(PROVIDER_APPLICATIONS_KEY, JSON.stringify(providerApplications));
      localStorage.setItem("engaz_bus_trips_v1", JSON.stringify(busTrips));
    } catch {
      setNotice("تعذر حفظ البيانات على هذا الجهاز.");
    }
  }, [requests, commissions, providers, providerApplications, busTrips]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    fetchApprovedProviders()
      .then((rows) => { if (active) setRemoteApprovedProviders(rows); })
      .catch((error) => { if (active) setNotice(`تعذر تحميل مقدمي الخدمة المعتمدين: ${error.message}`); });
    return () => { active = false; };
  }, []);

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return services;

    return services.filter((item) =>
      `${item.title} ${item.description}`.toLowerCase().includes(q)
    );
  }, [search]);

  // لا يظهر في دليل العملاء إلا مقدمو الخدمة الذين اعتمدتهم الإدارة.
  const approvedProviders = remoteApprovedProviders;
  const providersForService = (serviceTitle) => approvedProviders.filter(
    (item) => item.service_title === serviceTitle
  ).map((item) => ({
    id: item.id,
    businessName: item.business_name,
    location: item.location,
    description: item.description,
    publicPhone: item.public_phone,
  }));

  const myRequests = useMemo(() => {
    const phone = trackingPhone.replace(/\s+/g, "");
    if (!phone) return [];

    return requests.filter(
      (item) => (item.phone || "").replace(/\s+/g, "") === phone
    );
  }, [requests, trackingPhone]);

  const providerRequests = useMemo(() => {
    if (!selectedProvider) return [];

    return requests.filter(
      (item) => item.providerName === selectedProvider
    );
  }, [requests, selectedProvider]);

  const totalDue = commissions.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalCollected = commissions.reduce(
    (sum, item) => sum + Number(item.collected || 0),
    0
  );

  const totalRemaining = totalDue - totalCollected;

  function showNotice(message) {
    setNotice(message);

    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function submitAdminLogin(event) {
    event.preventDefault();
    if (!adminEmail.trim() || !adminPassword) {
      showNotice("أدخل البريد الإلكتروني وكلمة المرور.");
      return;
    }
    if (!supabaseConfigured) {
      showNotice("إعدادات Supabase غير مكتملة؛ تعذر التحقق من صلاحية الإدارة.");
      return;
    }
    setAdminLoginBusy(true);
    try {
      await signInWithEmail({ email: adminEmail.trim(), password: adminPassword });
      const profile = await fetchMyProfile();
      if (!profile || !["admin", "deputy_admin"].includes(profile.role)) {
        signOutLocal();
        setServerAdminVerified(false);
        showNotice("هذا الحساب لا يملك صلاحية إدارة معتمدة على الخادم.");
        return;
      }
      setServerAdminVerified(true);
      setRole(USER_ROLES.ADMIN);
      setActiveTab("dashboard");
      setAdminPassword("");
      try {
        setRemoteProviderApplications(await fetchProviderApplicationsForReview());
      } catch (reviewError) {
        setRemoteProviderApplications([]);
        showNotice(`تم التحقق من الإدارة، لكن تعذر تحميل طلبات مقدمي الخدمة: ${reviewError.message}`);
      }
      try {
        setPaymentAccounts(await fetchPaymentAccounts());
        showNotice("تم التحقق من صلاحية الإدارة من قاعدة البيانات وتحميل حسابات الاستقبال.");
      } catch (accountError) {
        setPaymentAccounts([]);
        showNotice(`تم التحقق من صلاحية الإدارة، لكن تعذر تحميل حسابات الاستقبال: ${accountError.message}. تحقق من تطبيق ترحيل الدفع.`);
      }
    } catch (error) {
      signOutLocal();
      setServerAdminVerified(false);
      showNotice(`تعذر تسجيل دخول الإدارة: ${error.message}`);
    } finally {
      setAdminLoginBusy(false);
    }
  }

  async function saveReceivingAccount(event) {
    event.preventDefault();
    if (!serverAdminVerified) {
      showNotice("يلزم تسجيل دخول إداري موثّق قبل إضافة حساب استقبال.");
      return;
    }
    const account = {
      ...paymentAccountDraft,
      bankName: paymentAccountDraft.bankName.trim(),
      accountHolder: paymentAccountDraft.accountHolder.trim(),
      accountNumber: paymentAccountDraft.accountNumber.replace(/\s+/g, ""),
    };
    if (!account.bankName || !account.accountHolder || !/^[0-9]{4,64}$/.test(account.accountNumber)) {
      showNotice("أدخل اسم البنك واسم صاحب الحساب ورقم حساب صحيحاً.");
      return;
    }
    setPaymentAccountBusy(true);
    try {
      await addPaymentAccount(account);
      setPaymentAccounts(await fetchPaymentAccounts());
      setPaymentAccountDraft((current) => ({ ...current, accountNumber: "" }));
      showNotice("تمت إضافة حساب الاستقبال في قاعدة البيانات. راجع حالته قبل إتاحته للعملاء.");
    } catch (error) {
      showNotice(`تعذرت إضافة الحساب: ${error.message}`);
    } finally {
      setPaymentAccountBusy(false);
    }
  }

  async function toggleReceivingAccount(account) {
    if (!serverAdminVerified) return;
    setPaymentAccountBusy(true);
    try {
      await setPaymentAccountActive(account.id, !account.is_active);
      setPaymentAccounts(await fetchPaymentAccounts());
      showNotice(account.is_active ? "تم إيقاف الحساب." : "تم تفعيل الحساب.");
    } catch (error) {
      showNotice(`تعذر تحديث الحساب: ${error.message}`);
    } finally {
      setPaymentAccountBusy(false);
    }
  }

  function adminSignOut() {
    signOutLocal();
    setServerAdminVerified(false);
    setRole(USER_ROLES.CUSTOMER);
    setActiveTab("home");
    setPaymentAccounts([]);
    setRemoteProviderApplications([]);
    showNotice("تم تسجيل الخروج من الإدارة.");
  }

  function switchRole(nextRole) {
    setRole(nextRole);
    setNotice("");
    setSearch("");

    if (nextRole === USER_ROLES.CUSTOMER) setActiveTab("home");
    if (nextRole === USER_ROLES.ADMIN) setActiveTab("dashboard");
    if (nextRole === USER_ROLES.PROVIDER) setActiveTab("provider");
  }

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function submitRequest(event) {
    event.preventDefault();

    if (!form.name.trim() || !form.phone.trim() || !form.details.trim()) {
      showNotice("يرجى إدخال الاسم ورقم الهاتف وتفاصيل الطلب.");
      return;
    }

    const request = {
      id: `ENG-${Date.now().toString().slice(-8)}`,
      ...form,
      createdAt: new Date().toLocaleString("ar-SD"),
      status: "قيد المراجعة",
      providerName: "",
    };

    setRequests((current) => [request, ...current]);
    setForm(initialForm);
    setTrackingPhone(request.phone);
    setActiveTab("requests");

    showNotice(`تم حفظ طلبك. رقم الطلب: ${request.id}`);
  }

  function updateRequest(requestId, changes) {
    setRequests((current) =>
      current.map((item) =>
        item.id === requestId ? { ...item, ...changes } : item
      )
    );
  }

  function saveCommission(request) {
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

  function createFinanceAgreement(event) {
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

    if (previous) {
      showNotice("يوجد اتفاق مسجل لهذا الطلب. استخدم سجل الاتفاق الحالي.");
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

    const record = {
      requestId: request.id,
      providerName: agreementForm.providerName,
      type,
      serviceValue: type === "نسبة مئوية" ? serviceValue : 0,
      rate: type === "نسبة مئوية" ? rate : 0,
      amount,
      collected: 0,
      remaining: amount,
      evidence: "",
      payments: [],
      agreementCreatedAt: now,
      updatedAt: now,
    };

    setCommissions((current) => [record, ...current]);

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
    showNotice("تم إنشاء اتفاق العمولة وربطه بالطلب.");
  }

  function registerFinancePayment(event) {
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
    const newCollected = oldCollected + amount;

    const payment = {
      id: `PAY-${Date.now()}`,
      amount,
      evidence,
      date: now,
    };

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
    showNotice(`تم تسجيل دفعة بقيمة ${money(amount)}.`);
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

  async function submitProviderApplication(event, authMode = "signup") {
    event.preventDefault();
    const data = Object.fromEntries(
      Object.entries(providerApplication).map(([key, value]) => [key, String(value || "").trim()])
    );
    if (!data.fullName || !data.phone || !data.email || !providerAuthPassword || !data.businessName || !data.location || !data.description) {
      showNotice("يرجى إدخال الاسم والهاتف والبريد وكلمة المرور وبيانات النشاط كاملة.");
      return;
    }
    if (!supabaseConfigured) {
      showNotice("الربط غير مفعّل بعد. أضف إعدادات Supabase إلى بيئة البناء أولاً.");
      return;
    }
    setProviderAuthBusy(true);
    try {
      if (authMode === "signin") {
        await signInWithEmail({ email: data.email, password: providerAuthPassword });
      } else {
        const auth = await signUpWithEmail({
          email: data.email,
          password: providerAuthPassword,
          fullName: data.fullName,
          phone: data.phone,
        });
        if (!auth.access_token) {
          showNotice("تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيده، ثم ارجع واختر «دخول وإرسال الطلب».");
          return;
        }
      }
      await saveProviderApplication(data);
      setProviderApplication({ fullName: "", phone: "", email: "", businessName: "", service: services[0].title, location: "", description: "" });
      setProviderAuthPassword("");
      setActiveTab("home");
      showNotice("تم إرسال طلب الانضمام إلى إنجاز بنجاح. سيظل قيد المراجعة حتى اعتماد الإدارة.");
    } catch (error) {
      showNotice(`تعذر إكمال العملية: ${error.message}`);
    } finally {
      setProviderAuthBusy(false);
    }
  }

  async function reviewProviderApplication(applicationId, decision) {
    if (!serverAdminVerified) {
      showNotice("يلزم تسجيل دخول إداري موثّق لمراجعة طلبات الانضمام.");
      return;
    }
    try {
      await reviewProviderApplicationOnServer(applicationId, decision);
      setRemoteProviderApplications(await fetchProviderApplicationsForReview());
      setRemoteApprovedProviders(await fetchApprovedProviders());
      showNotice(decision === "approved"
        ? "تم اعتماد مقدم الخدمة على الخادم وإضافته إلى الدليل المعتمد."
        : "تم رفض طلب الانضمام على الخادم.");
    } catch (error) {
      showNotice(`تعذرت مراجعة طلب الانضمام: ${error.message}`);
    }
  }

  function updateProviderStatus(request, status) {
    if (!["قيد التنفيذ", "مكتمل"].includes(status)) return;

    updateRequest(request.id, { status });
    showNotice("تم تحديث حالة الإحالة.");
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
    ["payment-accounts", "حسابات استقبال المدفوعات"],
    ["providers", "مقدمو الخدمات"],
    ["provider-applications", "طلبات الانضمام"],
    ["bus-trips", "إدارة رحلات البصات"],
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


.welcome-profile {
  display:flex; align-items:center; gap:16px; margin:0 0 22px;
  padding:14px 16px; border:1px solid #d6ad55; border-radius:18px;
  background:linear-gradient(110deg,#102b50,#173d70); color:#fff;
}
.welcome-profile img {
  width:104px; height:124px; object-fit:cover; object-position:center 24%;
  border:3px solid #d6ad55; border-radius:14px; flex:0 0 auto;
}
.welcome-profile-copy { min-width:0; }
.welcome-profile-copy strong { display:block; color:#f4dca1; font-size:19px; margin-bottom:7px; }
.welcome-profile-copy span { display:block; line-height:1.9; color:#fff; }
.welcome-flag { display:inline-flex; align-items:center; gap:8px; margin-top:8px; color:#f4dca1; font-weight:800; }
@media(max-width:520px){ .welcome-profile{gap:11px;padding:11px}.welcome-profile img{width:82px;height:104px}.welcome-profile-copy strong{font-size:16px}.welcome-profile-copy span{font-size:13px} }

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

          <div className="rolebox">
            <button
              className={role === USER_ROLES.CUSTOMER ? "selected" : ""}
              onClick={() => switchRole(USER_ROLES.CUSTOMER)}
            >
              واجهة العميل
            </button>
            <button
              className={role === USER_ROLES.PROVIDER ? "selected" : ""}
              onClick={() => switchRole(USER_ROLES.PROVIDER)}
            >
              مقدم الخدمة
            </button>
            <button
              className={role === USER_ROLES.ADMIN ? "selected" : ""}
              onClick={() => { setRole(USER_ROLES.CUSTOMER); setActiveTab("admin-login"); setNotice(""); }}
            >
              دخول الإدارة
            </button>
          </div>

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

        {role === USER_ROLES.CUSTOMER && activeTab === "admin-login" && (
          <section className="panel">
            <div className="section-head"><h2>دخول الإدارة الآمن</h2><p className="muted">يتم التحقق من الدور من ملف المستخدم في Supabase؛ لا يكفي اختيار وضع الإدارة من الواجهة.</p></div>
            <form onSubmit={submitAdminLogin}>
              <div className="field"><label>البريد الإلكتروني الإداري</label><input type="email" autoComplete="username" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required /></div>
              <div className="field"><label>كلمة المرور</label><input type="password" autoComplete="current-password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} required /></div>
              <div className="actions"><button className="btn goldbtn" type="submit" disabled={adminLoginBusy}>{adminLoginBusy ? "جارٍ التحقق..." : "تسجيل دخول الإدارة"}</button><button className="btn light" type="button" onClick={() => setActiveTab("home")}>رجوع</button></div>
            </form>
            <div className="warning">تتطلب هذه الشاشة تطبيق ترحيلات قاعدة البيانات وضبط إعدادات Supabase. الحسابات ذات دور customer أو provider لا يمكنها الدخول إلى الإدارة.</div>
          </section>
        )}

        {role === USER_ROLES.ADMIN && activeTab === "payment-accounts" && serverAdminVerified && (
          <>
            <div className="section-head"><h2>حسابات استقبال مدفوعات إنجاز</h2><p className="muted">إدارة الحسابات تتم عبر جلسة موثقة وصلاحية إدارية يتحقق منها الخادم.</p></div>
            <form className="panel" onSubmit={saveReceivingAccount}>
              <h3>إضافة حساب استقبال</h3>
              <div className="two">
                <div className="field"><label>اسم البنك</label><input value={paymentAccountDraft.bankName} onChange={(e) => setPaymentAccountDraft((v) => ({ ...v, bankName: e.target.value }))} required /></div>
                <div className="field"><label>اسم صاحب الحساب</label><input value={paymentAccountDraft.accountHolder} onChange={(e) => setPaymentAccountDraft((v) => ({ ...v, accountHolder: e.target.value }))} required /></div>
                <div className="field"><label>رقم الحساب</label><input inputMode="numeric" autoComplete="off" value={paymentAccountDraft.accountNumber} onChange={(e) => setPaymentAccountDraft((v) => ({ ...v, accountNumber: e.target.value }))} placeholder="أدخل رقم الحساب عند الإضافة" required /></div>
                <div className="field"><label>الفرع (اختياري)</label><input value={paymentAccountDraft.branchName} onChange={(e) => setPaymentAccountDraft((v) => ({ ...v, branchName: e.target.value }))} /></div>
              </div>
              <div className="warning">لا تحفظ رقم الحساب في ملفات التطبيق أو المستودع. سيُرسل مباشرة إلى قاعدة البيانات بعد تطبيق الترحيل. لا تفعّل الحساب إلا بعد التأكد من بياناته.</div>
              <div className="actions"><button className="btn goldbtn" type="submit" disabled={paymentAccountBusy}>{paymentAccountBusy ? "جارٍ الحفظ..." : "حفظ الحساب في قاعدة البيانات"}</button><button className="btn light" type="button" onClick={adminSignOut}>تسجيل خروج الإدارة</button></div>
            </form>
            <div className="panel"><h3>الحسابات المسجلة ({paymentAccounts.length})</h3>
              {!paymentAccounts.length && <div className="empty">لا توجد حسابات مسجلة. تأكد من تطبيق ترحيل حسابات الدفع أولاً.</div>}
              {paymentAccounts.map((account) => (
                <article className="record" key={account.id}>
                  <h3>{account.bank_name} · {account.account_holder}</h3>
                  <p>رقم الحساب: {account.account_number}</p><p>الفرع: {account.branch_name || "غير محدد"} · العملة: {account.currency || "SDG"}</p>
                  <p>الحالة: <span className="tag">{account.is_active ? "نشط" : "موقوف"}</span></p>
                  <button className="btn light" type="button" disabled={paymentAccountBusy} onClick={() => toggleReceivingAccount(account)}>{account.is_active ? "إيقاف الحساب" : "تفعيل الحساب"}</button>
                </article>
              ))}
            </div>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "bus-travel" && (
          <>
            <div className="section-head">
              <h2>النقل والسفريات البرية</h2>
              <p className="muted">اختر مدينة الانطلاق والوجهة وشركة النقل لإرسال طلب حجز أولي.</p>
            </div>
            <div className="panel">
              <div className="two">
                <div className="field">
                  <label>مدينة الانطلاق</label>
                  <select value={busBooking.departure} onChange={(e) => setBusBooking((v) => ({ ...v, departure: e.target.value }))}>
                    <option value="الدامر">الدامر</option>
                    <option value="عطبرة">عطبرة</option>
                  </select>
                </div>
                <div className="field">
                  <label>الوجهة</label>
                  <select value={busBooking.destination} onChange={(e) => setBusBooking((v) => ({ ...v, destination: e.target.value }))}>
                    {["شندي", "كسلا", "مدني", "القضارف", "الخرطوم", "بورتسودان"].map((city) => <option key={city} value={city}>{city}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>شركة النقل</label>
                  <select value={busBooking.company} onChange={(e) => setBusBooking((v) => ({ ...v, company: e.target.value }))}>
                    {["الأرسنال", "حدباي", "وطنية", "التوكل", "شركة أخرى"].map((company) => <option key={company} value={company}>{company}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>تاريخ السفر المطلوب</label>
                  <input type="date" value={busBooking.travelDate} onChange={(e) => setBusBooking((v) => ({ ...v, travelDate: e.target.value }))} />
                </div>
                <div className="field">
                  <label>عدد المسافرين</label>
                  <input type="number" min="1" max="10" value={busBooking.passengers} onChange={(e) => setBusBooking((v) => ({ ...v, passengers: e.target.value }))} />
                </div>
              </div>
              <div className="warning">
                الأسعار ومواعيد الرحلات وتوفر المقاعد تُعرض بعد تأكيدها من مكتب الشركة. إرسال الطلب لا يعني إصدار تذكرة أو تأكيد مقعد.
              </div>
              <div className="actions">
                <button className="btn goldbtn" type="button" onClick={() => {
                  const details = [
                    "طلب حجز سفر بري",
                    "الشركة: " + busBooking.company,
                    "المسار: " + busBooking.departure + " إلى " + busBooking.destination,
                    "تاريخ السفر: " + (busBooking.travelDate || "يرجى التنسيق"),
                    "عدد المسافرين: " + busBooking.passengers,
                    "يرجى تأكيد السعر والموعد وتوفر المقاعد قبل اعتماد الحجز."
                  ].join("\n");
                  setForm((current) => ({ ...current, service: "السفر البري", location: busBooking.departure, details }));
                  setActiveTab("request");
                  setNotice("أكمل اسمك ورقم هاتفك لإرسال طلب الحجز ومتابعته.");
                }}>متابعة طلب الحجز</button>
              </div>
            </div>
            <div className="section-head" style={{ marginTop: 24 }}>
              <h2>شركات النقل في الدليل</h2>
              <p className="muted">الشركات المدرجة مبدئياً، وتفاصيل المكاتب والأرقام والأسعار تخضع للتحقق قبل النشر.</p>
            </div>
            <div className="grid">
              {["الأرسنال", "حدباي", "وطنية", "التوكل"].map((company) => (
                <article className="provider" key={company}>
                  <h3>{company}</h3>
                  <p>نقطة الانطلاق المطلوبة: الدامر أو عطبرة.</p>
                  <p>الوجهات المضافة: شندي، كسلا، مدني، القضارف.</p>
                  <button className="btn light" type="button" onClick={() => setBusBooking((v) => ({ ...v, company }))}>اختيار الشركة</button>
                </article>
              ))}
            </div>
            <div className="panel" style={{ marginTop: 20 }}>
              <h3>الرحلات التي اعتمدتها الإدارة</h3>
              <p className="muted">لا تظهر هنا إلا الرحلات التي تمت مراجعتها واعتمادها. توافر المقاعد يظل رهناً بتأكيد المكتب.</p>
              {busTrips.filter((trip) => trip.status === "approved").map((trip) => (
                <article className="record" key={trip.id}>
                  <h3>{trip.company} · {trip.departure} إلى {trip.destination}</h3>
                  <p>التاريخ: {trip.travelDate || "يحدد مع المكتب"} · الزمن: {trip.departureTime || "يحدد مع المكتب"}</p>
                  <p>السعر المعلن: {trip.price ? money(trip.price) : "يرجى الاستفسار"} · المقاعد المعلنة: {trip.seats || "تؤكد من المكتب"}</p>
                  <p>الحجز والتواصل: {trip.contact || "عبر طلب الحجز في إنجاز"}</p>
                  <button className="btn goldbtn" type="button" onClick={() => {
                    setBusBooking((v) => ({ ...v, departure: trip.departure, destination: trip.destination, company: trip.company, travelDate: trip.travelDate || v.travelDate }));
                    setForm((current) => ({ ...current, service: "السفر البري", location: trip.departure, details: ["طلب حجز رحلة منشورة", "الشركة: " + trip.company, "المسار: " + trip.departure + " إلى " + trip.destination, "التاريخ: " + (trip.travelDate || "يرجى التنسيق"), "السعر المنشور: " + (trip.price ? money(trip.price) : "غير معلن"), "يرجى تأكيد السعر والموعد وتوفر المقاعد قبل اعتماد الحجز."].join(String.fromCharCode(10)) }));
                    setActiveTab("request");
                    setNotice("أكمل بياناتك لإرسال طلب الحجز. الطلب لا يصدر تذكرة تلقائياً.");
                  }}>اطلب حجز هذه الرحلة</button>
                </article>
              ))}
              {!busTrips.some((trip) => trip.status === "approved") && <div className="empty">لا توجد رحلات منشورة ومعتمدة حالياً. ستظهر الرحلات بعد مراجعة الإدارة.</div>}
            </div>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "provider-register" && (
          <>
            <div className="section-head">
              <h2>التسجيل كمقدم خدمة</h2>
              <p className="muted">أرسل بيانات نشاطك لمراجعتها من إدارة إنجاز.</p>
            </div>
            <form className="panel" onSubmit={submitProviderApplication}>
              <div className="two">
                <div className="field"><label>الاسم الكامل *</label><input value={providerApplication.fullName} onChange={(e) => setProviderApplication((v) => ({ ...v, fullName: e.target.value }))} required /></div>
                <div className="field"><label>رقم الهاتف *</label><input type="tel" value={providerApplication.phone} onChange={(e) => setProviderApplication((v) => ({ ...v, phone: e.target.value }))} required /></div>
                <div className="field"><label>البريد الإلكتروني *</label><input type="email" autoComplete="email" value={providerApplication.email} onChange={(e) => setProviderApplication((v) => ({ ...v, email: e.target.value }))} required /></div>
                <div className="field"><label>كلمة المرور *</label><input type="password" autoComplete="new-password" minLength="8" value={providerAuthPassword} onChange={(e) => setProviderAuthPassword(e.target.value)} required /></div>
                <div className="field"><label>اسم الشركة أو النشاط *</label><input value={providerApplication.businessName} onChange={(e) => setProviderApplication((v) => ({ ...v, businessName: e.target.value }))} required /></div>
                <div className="field"><label>مجال الخدمة *</label><select value={providerApplication.service} onChange={(e) => setProviderApplication((v) => ({ ...v, service: e.target.value }))}>{services.map((item) => <option key={item.title} value={item.title}>{item.title}</option>)}</select></div>
                <div className="field"><label>الولاية والمدينة *</label><input value={providerApplication.location} onChange={(e) => setProviderApplication((v) => ({ ...v, location: e.target.value }))} required /></div>
                <div className="field full"><label>وصف الخدمات والخبرة *</label><textarea rows="4" value={providerApplication.description} onChange={(e) => setProviderApplication((v) => ({ ...v, description: e.target.value }))} required /></div>
              </div>
              <div className="warning">يُنشأ الحساب بصلاحية عميل أولاً، ويُرسل طلب مقدم الخدمة بحالة «قيد المراجعة». لا تُمنح صلاحية مقدم خدمة قبل اعتماد الإدارة. استخدم البريد نفسه وكلمة المرور نفسها عند العودة لتسجيل الدخول.</div>
              <div className="actions"><button className="btn goldbtn" type="submit" disabled={providerAuthBusy}>{providerAuthBusy ? "جارٍ الإرسال..." : "إنشاء حساب وإرسال الطلب"}</button><button className="btn light" type="button" disabled={providerAuthBusy} onClick={(event) => submitProviderApplication(event, "signin")}>دخول وإرسال الطلب</button><button className="btn light" type="button" onClick={() => setActiveTab("home")}>رجوع</button></div>
            </form>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "home" && (
          <>
            <section className="panel welcome-panel">
              <div className="welcome-profile">
                <img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABkRExYTEBkWFBYcGxkeJT4pJSIiJUw3Oi0+WlBfXllQV1ZkcJB6ZGqIbFZXfap+iJSZoaKhYXiwva+cu5CeoZr/2wBDARscHCUhJUkpKUmaZ1dnmpqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampr/wAARCACSAHgDASIAAhEBAxEB/8QAGwAAAQUBAQAAAAAAAAAAAAAAAAIDBAUGAQf/xAAzEAACAgECBAUCAwgDAAAAAAABAgADEQQhBRIxURMiQWFxBjIUQoEVIzNSYpGhsUNy0f/EABgBAAMBAQAAAAAAAAAAAAAAAAECAwAE/8QAHxEBAQACAwADAQEAAAAAAAAAAAECERIhMQNBURMi/9oADAMBAAIRAxEAPwDTQEICEHE+yKiU+wRUwuEAiJKjlEUxCqzMQABkk+koOJfUVar4ei8zj85GwgZdXWpp62stsCooySZU3/UelQHw1ezHqBtM1qL7tTYbL7CzdjEJTY5/d1s3xM2l8/1NYGPhUIdtsneIH1LqOYB6K2B7HEpWotz/AA2HsBOCp8kFHA7Ym3B1V6v1CW/iUgZ6YMkabjGmttVWJQ53z0EzGGB8zRIYgEZ9xgTM9D02op1AbwbUfB35TmLs6rMFpNZdprPEpchhv8/Imn4fxurWslbqa7ffofiYFrCEJmdB23nCxHSM85zk9IC0ZkufTHUccoE7bYlNbWWNyqoyTGhjOfSVX1NqWr0iUKRiw+bvgRscqyp4vxW3X2stbFKFOFHTPvK9K/f5Igqjb/RkmhCWA/xGtNIlaPQI6c9vmHoJbVBKl5UUAe0jocVgD0nQxk+S0x6PWBW9BGDWvYRwHMVyZi27NJpDspRuqAyLboEfdRgy0NcPDglsG4yqNuF258hBjKi7SXoW5kKnI+JouXELdPVqaGqsHXofUHvKY5bSywn0tqdQt2lGor3UqWEJB4El1elso1ByEcqp9oSiKSFYPg55e8UKwFKncd4lGIznpmOMRnI2kKziDHlzt3md+pG5teqZ2VBNEjczYxhpmeOZPE3z1CgRsGiFSu+AN5YaenAyRvGNGmXzLDoMTZVfCOrsIoRstjcnAiG1VSfm5j2ETVqm5EtI6AZDr11JIBODJKamhtxYv94dUOULx7TuBiKBVhsQZ0rBptmWEbLcpj7LGLFmFL0Nw8TlJ+7p8wkbSb6msf1Ql8buObOaq1/DD+Yw8HG5fIG+8c5z/I0Ra5NTjlb7TNxhVLbZZZcxzlSentIOvqLsb2Yu2AMnsJPU4UuB7CQ7y/hOXGAZGW7dWUmnNAvlLSQ23WIoULUoHaO4BEOVDGdItlfieZn2HpGfB0o2stwT2ki7TeIpG4B7SN+zBkYPT+ZczStYG02lb7bm2jf4Bjul2RJi1VU0Oj6dWsZiedTjHxEaZWXPN+nvDb+UJjL7D/D67KhgtkSyLjl3kSjrOau8Iu0ns/HQ1esWkd5D/a1ZOGVhGrLVZwltTsSMgcpMa8PSWAEBq89CdhHk/U7b9VdcKsTUarKHPKMmEY+naGq1tp5uZTX1/WErj4lld3to4dYQjEUFqPXY1Q6q2w7iQ9bYDSwAI8wBzNBrtN4i+Kg86jf3EznE22UBskmR46ydHLeJ+k5RfiSKxkyDo3zWM+m0n1dIuRsfD4QERt0OegMfTGJ0gY3g0baL4IPURDVrnEkWWKoJHQRjJffHWAxdahRtGNXXzDeSq12ibkys0Cq99Or4Lc+QMBgxyJy2trdMumyi1g5yBvmWCVBkEDSBG5Utxh7gVPg1Pk5OwhH+GfbYPcQlsfHPl6gcC1t92tsqvtZxyZGZfTJ8Hfw+L0/1grNZDC0TK/Ula161SiheYZOBNVM59UJl0YdQo/3NRiDomG4lhWd5T6W0KxOdsSyRiGkcovhek5XgzFuh2jDOFQknYDMqNRxB22Ukb9IslprlIubivhEZGYirWUqMMd5RF77CR598Rs1X8/2sSpxsI/Av9L+NXTdW+67iKtZQNpmk1Op05IOQ/QZEafX6l7FZ7CcflHSDg3NpK25XwOhjrEYlFp+JEsA4GO8tlcsABuT0gssNMpYseHrilj3aEepTw6lTsN4S8mo5rd1kdM/ha7TWdrAP7zaTIHhmobBygIIPWa2vJrU+00ClSj46A1wX+j/2XTuqDLMo+TKDXWm+8scdMbQZeGwnbP4NdhVv0ljp7TygHcxnVUZOcSNVayP5vSJ7Dz/NWrksvK3qMbRunh6gFm3J/wATmn1AfHpJyNn4i9xSaqMtBrz6iS0FR/43UY/Kc7/rG7lcDmqIz2PrIf7SaolXpYH2hg3US7kBXyBm9mGJBfT8+xqQZ7R1eJC3YVWE+wkhM45mXl9pr025VQ2l8PVYGeU7S/4cOZy4O1ewyPWQKajrNSeQDbbPb3mi09S0VCtFOB/mPJvuo5XXUNWmywYFoX/rkQkr9IRk0JNI7n7lEnisrUF5z0xtK6nhSJg23W2HsGIEnIgQYUYEMjbZ3UPZ45WzcqcbzoEd4oFPEWPLg8o37xoSedV+OfYesOuJW6ig5x6jpLYRFtQcdN5OXStx2oQWqfeWem14CYbf0Eav0pOQc/MgtW9LEKM++JTrJHvFoBqKyoycZgxrZiMDMoF1DKOu87+Ks9TtmbiP9F0Hqr6YEi6zWYTkqOSep7SAbmfCjJyJacH4eLtV4mo3VRzY7/M0x7a53Sz4LTXpdIGuANjb/bvLA6tB0UxRRBjyjb2nGpDnIMppI22sOPKuIQbTt6EGEGmSTO4gBOiMCt4tpuesXKPNX19xKxTmaQjIwZR6zSHTXZUfu2+329pL5Mftb48vo2IsRAEWBmRXJesNI76fPpJeIETbDSqfRIT9k6mgQndZYlZzlh5UOMR006V/aoBkjS6tdJeosHks8pbsfSJaM3VeJWykZGI2N12XKbmmkHTuJ3lzusq+AatrqW09pzZT0J9V9Ja4x0nRLtz2ac5tsNt7wi8AjeEIOwhCBhI2vAOlsyPSEIL4bH1UJHIQnK6gekBCEAiJaEJmNwPSEI0LXOFbcVGNso00QhCdGHjnz9A9YQhHI//Z" alt="صورة مدير منصة إنجاز سامي حسن العوض الفحل" />
                <div className="welcome-profile-copy">
                  <strong>سامي حسن العوض الفحل</strong>
                  <span>مدير منصة إنجاز</span>
                  <span className="welcome-flag"><span aria-hidden="true">🇸🇩</span> من السودان إلى العالم</span>
                </div>
              </div>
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
                <button className="btn light" onClick={() => setActiveTab("provider-register")}>انضم كمقدم خدمة</button>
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
              <input
                value={providerLocationSearch}
                onChange={(e) => setProviderLocationSearch(e.target.value)}
                placeholder="صفِّ مقدمي الخدمة حسب الولاية أو المدينة..."
                aria-label="تصفية مقدمي الخدمة حسب الموقع"
              />
            </div>

            <div className="grid">
              {filteredServices.map((s) => {
                const locationQuery = providerLocationSearch.trim().toLowerCase();
                const matchingProviders = providersForService(s.title).filter((provider) =>
                  !locationQuery || String(provider.location || "").toLowerCase().includes(locationQuery)
                );
                return (
                  <article className="service" key={s.title}>
                    <div className="ico">{s.icon}</div>
                    <h3>{s.title}</h3>
                    <p>{s.description}</p>
                    <div className="approved-provider-list">
                      <strong>مقدمو الخدمة المعتمدون</strong>
                      {matchingProviders.length ? matchingProviders.map((provider) => (
                        <div className="item" key={provider.id}>
                          <b>{provider.businessName}</b>
                          <small>{provider.location} · {provider.description}</small>
                          <small>{provider.publicPhone ? `للتواصل: ${provider.publicPhone}` : "بيانات التواصل متاحة بعد التنسيق"}</small>
                          <button
                            className="btn light"
                            type="button"
                            onClick={() => {
                              setForm((current) => ({
                                ...current,
                                service: s.title,
                                details: "أرغب في التواصل مع " + provider.businessName + " بخصوص خدمة " + s.title + ".",
                                location: provider.location,
                              }));
                              setActiveTab("request");
                            }}
                          >
                            اطلب هذه الخدمة
                          </button>
                        </div>
                      )) : <p className="muted">لا يوجد مقدم معتمد لهذا المجال{locationQuery ? " في الموقع المحدد" : " حالياً"}.</p>}
                    </div>
                    <div className="actions">
                      <button
                        className="btn light"
                        onClick={() => {
                          setForm((f) => ({ ...f, service: s.title }));
                          setActiveTab("request");
                        }}
                      >
                        أرسل طلباً عاماً لهذه الخدمة
                      </button>
                    </div>
                  </article>
                );
              })}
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

                <div className="field">
                  <label htmlFor="location">المدينة / المنطقة</label>
                  <input id="location" name="location" value={form.location} onChange={updateForm} placeholder="مثال: الدامر" />
                </div>

                <div className="field full">
                  <label htmlFor="details">تفاصيل الطلب</label>
                  <textarea id="details" name="details" value={form.details} onChange={updateForm} required placeholder="اكتب تفاصيل الخدمة والمعلومات الضرورية..." />
                </div>
              </div>

              <div className="actions">
                <button className="btn goldbtn" type="submit">حفظ وإرسال الطلب</button>
                <span className="muted">يُحفظ الطلب محلياً على هذا الجهاز في هذه النسخة التجريبية.</span>
              </div>
            </form>
          </>
        )}

        {role === USER_ROLES.CUSTOMER && activeTab === "requests" && (
          <>
            <div className="section-head">
              <h2>طلباتي</h2>
              <p className="muted">
                أدخل رقم الهاتف الذي استخدمته عند تقديم الطلب لعرض الطلبات المحفوظة على هذا الجهاز.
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
              تنبيه: الطلبات في هذه النسخة محفوظة داخل المتصفح على الجهاز نفسه.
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

        {role === USER_ROLES.ADMIN && activeTab === "bus-trips" && (
          <>
            <div className="section-head">
              <h2>إدارة رحلات البصات</h2>
              <p className="muted">أضف بيانات الرحلة للمراجعة، ثم اعتمدها لتظهر للعملاء. هذه النسخة تحفظ البيانات محلياً على هذا الجهاز فقط.</p>
            </div>
            <form className="panel" onSubmit={(event) => {
              event.preventDefault();
              const trip = { ...busTripDraft, id: "BUS-" + Date.now().toString(36).toUpperCase(), status: "pending", createdAt: new Date().toISOString() };
              setBusTrips((items) => [trip, ...items]);
              setBusTripDraft({ company: "الأرسنال", departure: "الدامر", destination: "شندي", travelDate: "", departureTime: "", price: "", contact: "", seats: "" });
              setNotice("تم حفظ الرحلة بحالة قيد المراجعة. اعتمدها بعد التحقق من بيانات الشركة.");
            }}>
              <div className="two">
                <div className="field"><label>شركة النقل</label><select value={busTripDraft.company} onChange={(e) => setBusTripDraft((v) => ({ ...v, company: e.target.value }))}>{["الأرسنال", "حدباي", "وطنية", "التوكل", "شركة أخرى"].map((name) => <option key={name}>{name}</option>)}</select></div>
                <div className="field"><label>مدينة الانطلاق</label><select value={busTripDraft.departure} onChange={(e) => setBusTripDraft((v) => ({ ...v, departure: e.target.value }))}>{["الدامر", "عطبرة"].map((name) => <option key={name}>{name}</option>)}</select></div>
                <div className="field"><label>الوجهة</label><select value={busTripDraft.destination} onChange={(e) => setBusTripDraft((v) => ({ ...v, destination: e.target.value }))}>{["شندي", "كسلا", "مدني", "القضارف", "الخرطوم", "بورتسودان", "دنقلا", "مروي", "وجهة أخرى"].map((name) => <option key={name}>{name}</option>)}</select></div>
                <div className="field"><label>تاريخ الرحلة</label><input type="date" value={busTripDraft.travelDate} onChange={(e) => setBusTripDraft((v) => ({ ...v, travelDate: e.target.value }))} /></div>
                <div className="field"><label>زمن التحرك</label><input type="time" value={busTripDraft.departureTime} onChange={(e) => setBusTripDraft((v) => ({ ...v, departureTime: e.target.value }))} /></div>
                <div className="field"><label>سعر التذكرة بالجنيه (اختياري)</label><input type="number" min="0" value={busTripDraft.price} onChange={(e) => setBusTripDraft((v) => ({ ...v, price: e.target.value }))} /></div>
                <div className="field"><label>رقم المكتب (اختياري)</label><input type="tel" value={busTripDraft.contact} onChange={(e) => setBusTripDraft((v) => ({ ...v, contact: e.target.value }))} /></div>
                <div className="field"><label>عدد المقاعد المعلن (اختياري)</label><input type="number" min="0" value={busTripDraft.seats} onChange={(e) => setBusTripDraft((v) => ({ ...v, seats: e.target.value }))} /></div>
              </div>
              <div className="warning">لا تدخل سعراً أو رقماً أو مقاعد إلا بعد تأكيدها من مكتب الشركة. اعتماد الرحلة ينشر البيانات في واجهة العملاء على هذا الجهاز فقط؛ لا يوجد حتى الآن تزامن مركزي بين الأجهزة.</div>
              <div className="actions"><button className="btn goldbtn" type="submit">حفظ الرحلة للمراجعة</button></div>
            </form>
            <div className="panel">
              <h3>سجل الرحلات ({busTrips.length})</h3>
              {busTrips.map((trip) => (
                <article className="record" key={trip.id}>
                  <h3>{trip.company} · {trip.departure} إلى {trip.destination}</h3>
                  <p>التاريخ: {trip.travelDate || "غير محدد"} · الزمن: {trip.departureTime || "غير محدد"}</p>
                  <p>السعر: {trip.price ? money(trip.price) : "غير معلن"} · المكتب: {trip.contact || "غير مسجل"} · المقاعد: {trip.seats || "غير معلنة"}</p>
                  <p>الحالة: <span className="tag">{trip.status === "approved" ? "معتمدة ومنشورة" : trip.status === "rejected" ? "مرفوضة" : "قيد المراجعة"}</span></p>
                  <div className="actions">
                    {trip.status !== "approved" && <button className="btn goldbtn" type="button" onClick={() => { setBusTrips((items) => items.map((item) => item.id === trip.id ? { ...item, status: "approved" } : item)); setNotice("تم اعتماد الرحلة محلياً ونشرها في واجهة العميل على هذا الجهاز."); }}>اعتماد ونشر</button>}
                    {trip.status !== "rejected" && <button className="btn light" type="button" onClick={() => setBusTrips((items) => items.map((item) => item.id === trip.id ? { ...item, status: "rejected" } : item))}>رفض</button>}
                    <button className="btn light" type="button" onClick={() => setBusTrips((items) => items.filter((item) => item.id !== trip.id))}>حذف من السجل المحلي</button>
                  </div>
                </article>
              ))}
              {!busTrips.length && <div className="empty">لم تتم إضافة رحلات بعد.</div>}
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

                  <div className="two">
                    <div className="field">
                      <label>حالة الطلب</label>
                      <select
                        value={r.status}
                        onChange={(e) =>
                          updateRequest(r.id, { status: e.target.value })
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
                        value={r.providerName || previousCommission?.providerName || ""}
                        disabled={agreementLocked || Boolean(previousCommission)}
                        onChange={(e) =>
                          updateRequest(r.id, { providerName: e.target.value })
                        }
                      >
                        <option value="">لم يتم التحديد</option>
                        {providers.map((name) => (
                          <option key={name}>{name}</option>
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
                        disabled={agreementLocked || Boolean(previousCommission)}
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
                            disabled={agreementLocked || Boolean(previousCommission)}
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
                            disabled={agreementLocked || Boolean(previousCommission)}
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
                          disabled={agreementLocked || Boolean(previousCommission)}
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
                      disabled={Boolean(previousCommission)}
                    >
                      {previousCommission ? "الاتفاق مسجل" : "حفظ الاتفاق / تسجيل التحصيل"}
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
                <h2>إضافة اتفاق عمولة</h2>
                <p className="muted">
                  اربط الاتفاق بطلب ومقدم خدمة، وحدد طريقة الحساب والقيمة.
                </p>
              </div>

              {!unassignedRequests.length ? (
                <div className="empty">
                  لا توجد طلبات جديدة بلا اتفاق عمولة.
                  أضف طلباً أولاً أو راجع الاتفاقات الحالية.
                </div>
              ) : (
                <form onSubmit={createFinanceAgreement}>
                  <div className="two">
                    <div className="field">
                      <label>الطلب المرتبط بالاتفاق</label>
                      <select
                        value={agreementForm.requestId}
                        onChange={(e) =>
                          setAgreementForm((current) => ({
                            ...current,
                            requestId: e.target.value,
                          }))
                        }
                        required
                      >
                        <option value="">اختر الطلب</option>
                        {unassignedRequests.map((item) => (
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
                      حفظ اتفاق العمولة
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

        {role === USER_ROLES.ADMIN && activeTab === "provider-applications" && (
          <>
            <div className="section-head"><h2>طلبات انضمام مقدمي الخدمات</h2><p className="muted">هذه الطلبات تُقرأ من Supabase، وقرارات الاعتماد تُنفذ بصلاحية الإدارة على الخادم.</p></div>
            {!remoteProviderApplications.length && <div className="empty">لا توجد طلبات معلقة حالياً، أو تعذر تحميلها. أعد تسجيل الدخول بعد التحقق من ترحيل قاعدة البيانات.</div>}
            {remoteProviderApplications.map((application) => (
              <article className="panel request" key={application.id}>
                <h3>{application.business_name}</h3>
                <span className="tag">بانتظار المراجعة</span>
                <p>مقدم الطلب: {application.profiles?.full_name || "غير مسجل"}</p>
                <p>الهاتف: {application.public_phone || application.profiles?.phone || "غير مسجل"}</p>
                <p>مجال الخدمة: {application.service_title}</p><p>المنطقة: {application.location}</p><p>{application.description}</p>
                <div className="actions"><button className="btn goldbtn" onClick={() => reviewProviderApplication(application.id, "approved")}>اعتماد مقدم الخدمة</button><button className="btn light" onClick={() => reviewProviderApplication(application.id, "rejected")}>رفض الطلب</button></div>
              </article>
            ))}
            <div className="warning">لا تظهر بيانات الطلب إلا للإدارة ونائب المدير. الاعتماد لا يتم من المتصفح مباشرة؛ يتحقق الخادم من الدور والصلاحية.</div>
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
              <div className="field">
                <label>اسم مقدم الخدمة</label>
                <select
                  value={selectedProvider}
                  onChange={(e) => setSelectedProvider(e.target.value)}
                >
                  <option value="">اختر اسم مقدم الخدمة</option>
                  {providers.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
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
