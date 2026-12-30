
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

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

const insuranceDirectory = [
  ["شركة الشرق الأوسط للتأمين", "تأمين المركبات والخدمات التأمينية"],
  ["شركة شيكان للتأمين", "الاستفسار عن التأمين والتغطيات"],
  ["الشركة السودانية للتأمين", "الاستفسار عن المنتجات التأمينية"],
  ["شركة النيلين للتأمين", "الاستفسار عن الخدمات والشروط"],
  ["شركة أفريقانو للتأمين", "الاستفسار عن التغطيات المتاحة"],
  ["جهاز الرقابة على التأمين", "جهة رقابية ومعلوماتية؛ ليست شركة تأمين"],
];

const busDirectory = [
  ["السفيرية", "قسم للتعريف بالبصات السفرية وخطوطها"],
  ["أرسنال", "الاستفسار عن الرحلات والحجز"],
  ["وطنية", "الاستفسار عن الرحلات والحجز"],
  ["حدباي", "الاستفسار عن الرحلات والحجز"],
  ["التوكل", "الاستفسار عن الرحلات والحجز"],
];

const airlineDirectory = [
  ["سودانير", "رحلات داخلية ودولية — التوفر يحتاج تأكيداً"],
  ["بدر للطيران", "رحلات داخلية ودولية — التوفر يحتاج تأكيداً"],
  ["تاركو للطيران", "رحلات داخلية ودولية — التوفر يحتاج تأكيداً"],
  ["نوفا للطيران", "الاستفسار عن الوجهات والرحلات"],
  ["مصر للطيران", "الاستفسار عن الوجهات والرحلات"],
  ["الخطوط الإثيوبية", "الاستفسار عن الوجهات والرحلات"],
  ["الخطوط القطرية", "الاستفسار عن الوجهات والرحلات"],
  ["الخطوط التركية", "الاستفسار عن الوجهات والرحلات"],
  ["سلام إير", "الاستفسار عن الوجهات والرحلات"],
];

const marketplaceDirectory = [
  ["دلالة السيارات", "قسم للإعلانات والعروض بعد مراجعتها"],
  ["دلالة العقارات", "بيع وإيجار الأراضي والعقارات بعد مراجعة الإعلان"],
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

  const [selectedProvider, setSelectedProvider] = useState("");
  const [newProvider, setNewProvider] = useState("");
  const [form, setForm] = useState(initialForm);
  const [search, setSearch] = useState("");
  const [trackingPhone, setTrackingPhone] = useState("");
  const [notice, setNotice] = useState("");

  const [agreementForm, setAgreementForm] = useState(initialAgreement);
  const [paymentRequestId, setPaymentRequestId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentEvidence, setPaymentEvidence] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
      localStorage.setItem(COMMISSION_KEY, JSON.stringify(commissions));
      localStorage.setItem(PROVIDERS_KEY, JSON.stringify(providers));
    } catch {
      setNotice("تعذر حفظ البيانات على هذا الجهاز.");
    }
  }, [requests, commissions, providers]);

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
 
.owner-welcome{display:grid;grid-template-columns:170px 1fr;align-items:center;gap:24px;margin:22px 0;background:linear-gradient(125deg,#fff,#f5f0e3);border:1px solid #e6d5aa}
.owner-photo-frame{width:100%;max-width:190px;min-height:190px;justify-self:center;border-radius:22px;overflow:hidden;border:3px solid #d6ad55;background:#102747;box-shadow:0 12px 25px #10274725;position:relative}
.owner-photo-frame img{display:block;width:100%;height:190px;object-fit:cover;object-position:center 28%}
.owner-photo-frame span{display:block;text-align:center;padding:7px 5px;background:linear-gradient(90deg,#102747,#183b50);color:#f4dca1;font-size:12px;font-weight:800}
.owner-copy h2{margin:7px 0;color:#102747;font-size:24px}
.owner-copy h3{margin:0 0 8px;color:#9b742e;font-size:19px}
.owner-copy p{margin:0;color:#526176}
.owner-copy small{display:inline-block;margin-top:8px;color:#28734b;font-weight:800}
.sudan-flag{width:76px;height:48px;display:flex;flex-direction:column;overflow:hidden;border-radius:6px;box-shadow:0 3px 9px #0002;margin-bottom:10px;position:relative}
.sudan-flag span{display:block;flex:1}
.sudan-flag span:nth-child(1){background:#d71920}
.sudan-flag span:nth-child(2){background:#fff}
.sudan-flag span:nth-child(3){background:#111}
.sudan-flag:after{content:"";position:absolute;left:0;top:0;border-top:24px solid transparent;border-bottom:24px solid transparent;border-left:29px solid #168447}
.directory-section{margin:28px 0}
.directory-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:13px}
.directory-card{background:#fff;border:1px solid #e6eaf0;border-radius:16px;padding:17px;box-shadow:0 8px 22px #1027470c;transition:.2s}
.directory-card:hover{transform:translateY(-3px);border-color:#d6ad55}
.directory-card>span{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#f7f2e6;font-size:23px}
.directory-card h3{font-size:15px;color:#102747;margin:11px 0 6px}
.directory-card p{font-size:12px;color:#718096;line-height:1.8;margin:0}
@media(max-width:520px){.owner-welcome{grid-template-columns:1fr;gap:16px}.owner-photo-frame{max-width:170px}.owner-photo-frame img{height:170px}.directory-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.directory-card{padding:13px}}
\n      `}</style>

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
              onClick={() => switchRole(USER_ROLES.ADMIN)}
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

            <section className="owner-welcome panel">
              <div className="owner-photo-frame"><img src="data:image/webp;base64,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" alt="سامي حسن العوض الفحل، مدير منصة إنجاز" /><span>مدير المنصة</span></div>
              <div className="owner-copy">
                <div className="sudan-flag" role="img" aria-label="علم السودان"><span></span><span></span><span></span></div>
                <span className="welcome-label">نتشرف بخدمتكم</span>
                <h2>مدير المنصة</h2>
                <h3>سامي حسن العوض الفحل</h3>
                <p>إنجاز — من السودان إلى العالم 🌍</p>
                <small>الإيجابية شعارنا</small>
              </div>
            </section>

            <section className="directory-section">
              <div className="section-head"><h2>دليل التأمين</h2><p className="muted">بيانات تعريفية للاستفسار؛ يرجى تأكيد التغطية والأسعار والاعتماد مباشرة مع الجهة.</p></div>
              <div className="directory-grid">{insuranceDirectory.map(([name, description]) => <article className="directory-card" key={name}><span>🛡️</span><h3>{name}</h3><p>{description}</p></article>)}</div>
            </section>

            <section className="directory-section">
              <div className="section-head"><h2>البصات السفرية</h2><p className="muted">دليل استرشادي لشركات النقل؛ لا يمثل تأكيداً لرحلة أو مقعد أو سعر.</p></div>
              <div className="directory-grid">{busDirectory.map(([name, description]) => <article className="directory-card" key={name}><span>🚌</span><h3>{name}</h3><p>{description}</p></article>)}</div>
            </section>

            <section className="directory-section">
              <div className="section-head"><h2>شركات الطيران</h2><p className="muted">استفسر عن الوجهات ومواعيد التشغيل والتذاكر من الشركة قبل إتمام الحجز.</p></div>
              <div className="directory-grid">{airlineDirectory.map(([name, description]) => <article className="directory-card" key={name}><span>✈️</span><h3>{name}</h3><p>{description}</p></article>)}</div>
            </section>

            <section className="directory-section">
              <div className="section-head"><h2>الدلالة والإعلانات</h2><p className="muted">تُنشر الإعلانات بعد المراجعة، ويجب التحقق من الملكية والتفاصيل قبل أي اتفاق.</p></div>
              <div className="directory-grid">{marketplaceDirectory.map(([name, description]) => <article className="directory-card" key={name}><span>🏷️</span><h3>{name}</h3><p>{description}</p></article>)}</div>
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
