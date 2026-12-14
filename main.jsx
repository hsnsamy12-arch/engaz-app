
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

const USER_ROLES = {
  CUSTOMER: "customer",
  PROVIDER: "provider",
  ADMIN: "admin",
};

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

const initialForm = {
  name: "",
  phone: "",
  service: services[0].title,
  details: "",
  location: "",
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
    const type = request.commissionType || "مبلغ ثابت";
    const serviceValue = Number(request.serviceValue || 0);
    const rate = Number(request.commissionRate || 0);
    const fixedAmount = Number(request.commissionAmount || 0);
    const collected = Number(request.commissionCollected || 0);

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

    const previous = commissions.find(
      (item) => item.requestId === request.id
    );

    const previousCollected = Number(previous?.collected || 0);
    const hasPreviousPayment = previousCollected > 0;

    // بعد تسجيل أول دفعة، لا يسمح بتغيير الاتفاق أو مقدم الخدمة.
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
          "هذا الاتفاق عليه تحصيل سابق. لا يمكن تغيير قيمته أو مقدم الخدمة. يلزم تصحيح إداري موثق."
        );
        return;
      }
    }

    if (collected < previousCollected) {
      showNotice(
        "لا يمكن تخفيض إجمالي التحصيل المسجل. راجع السجل قبل التعديل."
      );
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
      evidence: newPayment > 0
        ? evidence
        : previous?.evidence || evidence,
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

* {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  background: var(--ivory);
  color: var(--text);
  font-family: 'Cairo', Arial, sans-serif;
}

button,input,select,textarea {
  font: inherit;
}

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

/* رأس المنصة */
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
  letter-spacing: .3px;
}

.brand small {
  color: var(--gold-light);
  letter-spacing: 1px;
  font-size: 12px;
}

.gold {
  color: var(--gold-light);
}

/* الواجهة الترحيبية */
.hero {
  padding: 45px 0 38px;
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

/* اختيار الواجهة */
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

/* القائمة */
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
  padding: 10px 16px;
  font-size: 13px;
}

.nav button.active,
.nav button:hover {
  background: var(--gold);
  color: var(--navy);
  border-color: var(--gold);
  font-weight: 800;
}

/* المحتوى */
main {
  padding: 30px 18px 55px;
}

.section-head {
  margin: 7px 0 20px;
}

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

/* بطاقات الخدمات */
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(225px, 1fr));
  gap: 17px;
}

.service,
.panel,
.provider {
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

.service:hover::before {
  height: 100%;
}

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

.service p,
.provider p {
  font-size: 13px;
  color: var(--muted);
  line-height: 1.9;
  margin: 0;
}

/* البطاقات العامة */
.panel {
  padding: 24px;
  margin-bottom: 19px;
  border-radius: 20px;
}

.provider {
  transition: .25s;
}

.provider:hover {
  transform: translateY(-3px);
  border-color: var(--gold);
}

.provider h3 {
  margin: 9px 0 7px;
  color: var(--navy);
  font-weight: 900;
}

/* الأزرار */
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

/* النماذج */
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

.field.full {
  grid-column: 1 / -1;
}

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

/* الإشعارات */
.notice {
  padding: 14px 17px;
  border-radius: 13px;
  background: #fff8e6;
  color: #70520c;
  border: 1px solid #ecd18a;
  margin-bottom: 18px;
  box-shadow: 0 5px 15px #70520c0a;
}

/* حالات الطلبات */
.request {
  border-right: 5px solid var(--gold);
}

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

/* لوحة المؤشرات */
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

/* السجلات */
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

.search {
  margin-bottom: 20px;
}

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

/* التذييل */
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

/* الهواتف */
@media(max-width:620px) {
  .top {
    padding: 19px 14px 0;
  }

  .brand h1 {
    font-size: 23px;
  }

  .logo {
    width: 53px;
    height: 53px;
    border-radius: 17px;
    font-size: 25px;
  }

  .hero {
    padding: 30px 0 25px;
  }

  .hero h2 {
    font-size: 27px;
  }

  .hero p {
    font-size: 13px;
  }

  main {
    padding: 23px 13px 40px;
  }

  .formgrid,.two {
    grid-template-columns: 1fr;
  }

  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .service,.provider {
    padding: 14px;
    border-radius: 15px;
  }

  .service h3 {
    font-size: 14px;
  }

  .service p,.provider p {
    font-size: 12px;
  }

  .panel {
    padding: 17px;
    border-radius: 16px;
  }

  .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }

  .stat {
    padding: 13px;
  }

  .stat strong {
    font-size: 17px;
  }

  .nav button {
    padding: 9px 12px;
  }
}

@media(max-width:360px) {
  .grid {
    grid-template-columns: 1fr;
  }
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
                  : "منصة إنجاز تربط العملاء بمقدمي الخدمات والشركات والجهات المختصة."}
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
        {notice && <div className="notice" role="status">{notice}</div>}

        {role === USER_ROLES.CUSTOMER && activeTab === "home" && (
          <>
            <section className="panel">
              <div className="section-head">
                <h2>مرحباً بك في إنجاز</h2>
                <p className="muted">
                  ابدأ باختيار الخدمة المناسبة أو أرسل طلبك مباشرة.
                  المنصة وسيط لتنسيق الخدمات وليست جهة حكومية أو جهة إصدار رسمية.
                </p>
              </div>
              <div className="actions">
                <button className="btn goldbtn" onClick={() => setActiveTab("services")}>
                  استعرض الخدمات
                </button>
                <button className="btn" onClick={() => setActiveTab("request")}>
                  اطلب خدمة الآن
                </button>
              </div>
            </section>

            <div className="section-head">
              <h2>خدمات مختارة</h2>
              <p className="muted">مجالات متنوعة، وإطلاق الخدمات يتم بصورة تدريجية.</p>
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

              const selectedType = r.commissionType || "مبلغ ثابت";

              const previewAmount =
                selectedType === "نسبة مئوية"
                  ? Math.round(
                      (Number(r.serviceValue || 0) *
                        Number(r.commissionRate || 0)) / 100
                    )
                  : Number(r.commissionAmount || 0);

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
                        value={r.providerName || ""}
                        disabled={agreementLocked}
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
                      لا يمكن تغييرها من هذه الشاشة.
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
                            value={r.serviceValue ?? ""}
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
                            value={r.commissionRate ?? ""}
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
                          <input
                            value={money(previewAmount)}
                            readOnly
                          />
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
                          value={r.commissionAmount ?? ""}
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
                        value={r.commissionCollected ?? ""}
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
                    </div>
                  )}

                  <div className="actions">
                    <button
                      className="btn goldbtn"
                      onClick={() => saveCommission(r)}
                    >
                      حفظ الاتفاق / تسجيل التحصيل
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
              <p className="muted">سجل العمولات والدفعات المحفوظة لكل طلب.</p>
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
                  <p>المتبقي: {money(Number(c.amount) - Number(c.collected))}</p>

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
                  <p className="muted">آخر تحديث: {c.updatedAt}</p>
                </div>
              ))}
            </div>

            <div className="warning">
              هذا سجل تجريبي محلي. كتابة رقم إيصال أو مرجع لا تعني التحقق من صحة التحصيل.
              يجب الاحتفاظ بإثبات فعلي ومراجعة الحسابات.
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
                  <option value="">اختر اسمك</option>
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
        النسخة التجريبية · جميع الحقوق محفوظة
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
