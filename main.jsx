import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

const STORAGE_KEY = "engaz_saved_requests_v1";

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
  { icon: "📊", title: "المحاسبة وخدمات الأعمال", description: "المساعدة في الخدمات المحاسبية والإدارية وخدمات أصحاب الأعمال." }
];

const featuredProviders = [
  {
    name: "شركة الشرق الأوسط للتأمين",
    category: "التأمين والمركبات",
    description: "شركة تأمين مدرجة ضمن الجهات التي يمكن الاستفسار عن خدماتها. يتم تأكيد التغطية والشروط مباشرة من الشركة."
  },
  {
    name: "محمد ود الفحل",
    category: "الطاقة الشمسية والأجهزة الكهربائية",
    description: "محل في عطبرة لمنتجات الأجهزة الكهربائية والطاقة الشمسية. تُضاف الصور ورقم التواصل بعد اعتماد بيانات المحل."
  }
];

const initialForm = { name: "", phone: "", service: services[0].title, details: "", location: "" };

function readRequests() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function App() {
  const [requests, setRequests] = useState(readRequests);
  const [form, setForm] = useState(initialForm);
  const [notice, setNotice] = useState("");
  const [activeTab, setActiveTab] = useState("home");
  const [search, setSearch] = useState("");
  const [trackingPhone, setTrackingPhone] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
    } catch {
      setNotice("تعذر حفظ البيانات على هذا الجهاز. تحقق من مساحة التخزين وإعدادات المتصفح.");
    }
  }, [requests]);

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
    return requests.filter((item) => (item.phone || "").replace(/\s+/g, "") === phone);
  }, [requests, trackingPhone]);

  function updateForm(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function submitRequest(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.details.trim()) {
      setNotice("يرجى إدخال الاسم ورقم الهاتف وتفاصيل الطلب.");
      return;
    }
    const request = {
      id: `ENG-${Date.now().toString().slice(-8)}`,
      ...form,
      createdAt: new Date().toLocaleString("ar-SD"),
      status: "قيد المراجعة"
    };
    setRequests((current) => [request, ...current]);
    setForm(initialForm);
    setNotice(`تم حفظ طلبك بنجاح. رقم الطلب: ${request.id}`);
    setActiveTab("requests");
    setTrackingPhone(request.phone);
  }

  function openWhatsApp(number, message = "مرحباً، أود الاستفسار عن خدمات منصة إنجاز.") {
    const clean = number.replace(/\D/g, "");
    const url = `https://wa.me/249${clean.replace(/^0/, "")}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const navItems = [
    ["home", "الرئيسية"],
    ["services", "الخدمات"],
    ["request", "اطلب خدمة"],
    ["requests", "طلباتي"],
    ["contact", "تواصل معنا"]
  ];

  return (
    <div dir="rtl" className="app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap');
        *{box-sizing:border-box} body{margin:0;background:#f4f6fa;color:#17243a;font-family:'Cairo',Arial,sans-serif}
        button,input,select,textarea{font:inherit} button{cursor:pointer}
        .app{min-height:100vh}.top{background:linear-gradient(135deg,#0b203d,#173d69);color:#fff;padding:22px 16px 0}
        .wrap{max-width:1100px;margin:auto}.brand{display:flex;align-items:center;gap:12px}
        .logo{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:#d6ad55;color:#102b50;font-size:25px;font-weight:800;border:3px solid #f4d17b}
        .brand h1{font-size:27px;margin:0;line-height:1.2}.brand small{color:#f4d17b;letter-spacing:1px}
        .hero{padding:38px 0 32px}.hero h2{font-size:clamp(25px,5vw,40px);margin:0 0 10px}.hero p{color:#d9e4f1;max-width:680px;line-height:1.9;margin:0}
        .gold{color:#f4d17b}.nav{display:flex;gap:6px;overflow:auto;padding:0 0 12px;scrollbar-width:none}
        .nav button{white-space:nowrap;border:1px solid #ffffff35;background:#ffffff0d;color:#fff;border-radius:10px;padding:9px 14px}
        .nav button.active,.nav button:hover{background:#d6ad55;color:#102b50;border-color:#d6ad55;font-weight:700}
        main{max-width:1100px;margin:auto;padding:25px 16px 48px}.section-head{margin:4px 0 18px}.section-head h2{margin:0 0 5px;font-size:25px;color:#102b50}.muted{color:#64748b;line-height:1.8}
        .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}.service,.panel,.provider{background:#fff;border:1px solid #e4eaf2;border-radius:16px;padding:18px;box-shadow:0 5px 18px #102b5009}
        .service .ico{font-size:28px}.service h3{font-size:17px;margin:9px 0 6px;color:#102b50}.service p,.provider p{font-size:13px;color:#64748b;line-height:1.8;margin:0}
        .btn{border:0;border-radius:10px;background:#102b50;color:#fff;padding:11px 17px;font-weight:700}.btn.goldbtn{background:#d6ad55;color:#102b50}.btn.light{background:#eaf0f7;color:#102b50}
        .actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.panel{padding:22px;margin-bottom:18px}
        .formgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.field{display:flex;flex-direction:column;gap:6px}.field.full{grid-column:1/-1}
        label{font-size:13px;font-weight:700;color:#34445c}input,select,textarea{width:100%;border:1px solid #d7e0eb;border-radius:10px;padding:11px 12px;background:#fff;color:#17243a;outline:none}
        input:focus,select:focus,textarea:focus{border-color:#c49a3a;box-shadow:0 0 0 3px #d6ad5525}textarea{min-height:110px;resize:vertical}
        .notice{padding:12px 14px;border-radius:10px;background:#fff7df;color:#70520c;border:1px solid #f0d98c;margin-bottom:16px}
        .request{border-right:4px solid #d6ad55}.request h3{margin:0 0 8px}.tag{display:inline-block;background:#edf2f8;color:#29415f;border-radius:20px;padding:4px 10px;font-size:12px;margin:4px 0}
        .provider h3{margin:8px 0 5px;color:#102b50}.footer{background:#0b203d;color:#d9e4f1;text-align:center;padding:25px 16px;font-size:13px;line-height:2}
        .footer strong{color:#f4d17b}.search{margin-bottom:16px}.empty{padding:25px;text-align:center;color:#64748b;background:#fff;border-radius:14px}
        @media(max-width:620px){.formgrid{grid-template-columns:1fr}.hero{padding:28px 0}.brand h1{font-size:23px}.panel{padding:16px}}
      `}</style>

      <header className="top">
        <div className="wrap">
          <div className="brand">
            <div className="logo">إ</div>
            <div><h1>إنجاز <span className="gold">| ENGAZ</span></h1><small>من السودان إلى العالم 🌍</small></div>
          </div>
          <div className="hero">
            <h2>خدماتك الرقمية، <span className="gold">في مكان واحد</span></h2>
            <p>منصة إنجاز تربط العملاء بمقدمي الخدمات والشركات والجهات المختصة، وتساعدك في الوصول إلى الخدمات الإلكترونية والمصرفية والسفر والشحن والتأمين وغيرها.</p>
          </div>
          <nav className="nav" aria-label="القائمة الرئيسية">
            {navItems.map(([key, label]) => <button key={key} className={activeTab === key ? "active" : ""} onClick={() => { setActiveTab(key); setNotice(""); }}>{label}</button>)}
          </nav>
        </div>
      </header>

      <main>
        {notice && <div className="notice" role="status">{notice}</div>}

        {activeTab === "home" && <>
          <section className="panel">
            <div className="section-head"><h2>مرحباً بك في إنجاز</h2><p className="muted">ابدأ باختيار الخدمة المناسبة أو أرسل طلبك مباشرة. المنصة وسيط لتنسيق الخدمات وليست جهة حكومية أو جهة إصدار رسمية.</p></div>
            <div className="actions">
              <button className="btn goldbtn" onClick={() => setActiveTab("services")}>استعرض الخدمات</button>
              <button className="btn" onClick={() => setActiveTab("request")}>اطلب خدمة الآن</button>
            </div>
          </section>
          <div className="section-head"><h2>خدمات مختارة</h2><p className="muted">مجالات متنوعة، وإطلاق الخدمات يتم بصورة تدريجية.</p></div>
          <div className="grid">{services.slice(0, 6).map((s) => <article className="service" key={s.title}><div className="ico">{s.icon}</div><h3>{s.title}</h3><p>{s.description}</p></article>)}</div>
        </>}

        {activeTab === "services" && <>
          <div className="section-head"><h2>مجالات خدمات إنجاز</h2><p className="muted">اختر المجال الذي تحتاج إليه، ثم أرسل تفاصيل طلبك.</p></div>
          <div className="search"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن خدمة..." aria-label="البحث عن خدمة" /></div>
          <div className="grid">{filteredServices.map((s) => <article className="service" key={s.title}><div className="ico">{s.icon}</div><h3>{s.title}</h3><p>{s.description}</p><div className="actions"><button className="btn light" onClick={() => { setForm((f) => ({ ...f, service: s.title })); setActiveTab("request"); }}>اطلب هذه الخدمة</button></div></article>)}</div>
          {!filteredServices.length && <div className="empty">لا توجد خدمة مطابقة لعبارة البحث.</div>}
          <div className="section-head" style={{marginTop:28}}><h2>جهات ومقدمو خدمات</h2><p className="muted">تُعرض البيانات للتعريف والتنسيق، ويجب تأكيد الأسعار والتوفر والشروط مع الجهة المعنية.</p></div>
          <div className="grid">{featuredProviders.map((p) => <article className="provider" key={p.name}><span className="tag">{p.category}</span><h3>{p.name}</h3><p>{p.description}</p></article>)}</div>
        </>}

        {activeTab === "request" && <>
          <div className="section-head"><h2>إرسال طلب خدمة</h2><p className="muted">أدخل بيانات التواصل ووصفاً واضحاً لما تحتاج إليه.</p></div>
          <form className="panel" onSubmit={submitRequest}>
            <div className="formgrid">
              <div className="field"><label htmlFor="name">الاسم</label><input id="name" name="name" value={form.name} onChange={updateForm} required placeholder="الاسم الكامل" /></div>
              <div className="field"><label htmlFor="phone">رقم الهاتف / واتساب</label><input id="phone" name="phone" value={form.phone} onChange={updateForm} required inputMode="tel" placeholder="مثال: 09XXXXXXXX" /></div>
              <div className="field"><label htmlFor="service">نوع الخدمة</label><select id="service" name="service" value={form.service} onChange={updateForm}>{services.map((s) => <option key={s.title}>{s.title}</option>)}</select></div>
              <div className="field"><label htmlFor="location">المدينة / المنطقة</label><input id="location" name="location" value={form.location} onChange={updateForm} placeholder="مثال: الدامر" /></div>
              <div className="field full"><label htmlFor="details">تفاصيل الطلب</label><textarea id="details" name="details" value={form.details} onChange={updateForm} required placeholder="اكتب تفاصيل الخدمة والمعلومات الضرورية..." /></div>
            </div>
            <div className="actions"><button className="btn goldbtn" type="submit">حفظ وإرسال الطلب</button><span className="muted">يُحفظ الطلب محلياً على هذا الجهاز في هذه النسخة التجريبية.</span></div>
          </form>
        </>}

        {activeTab === "requests" && <>
          <div className="section-head"><h2>طلباتي</h2><p className="muted">أدخل رقم الهاتف الذي استخدمته عند تقديم الطلب لعرض الطلبات المحفوظة على هذا الجهاز.</p></div>
          <div className="panel">
            <div className="field"><label htmlFor="track">رقم الهاتف</label><input id="track" value={trackingPhone} onChange={(e) => setTrackingPhone(e.target.value)} inputMode="tel" placeholder="أدخل رقم الهاتف" /></div>
          </div>
          {trackingPhone.trim() && myRequests.length === 0 && <div className="empty">لا توجد طلبات بهذا الرقم على هذا الجهاز.</div>}
          {myRequests.map((r) => <article className="panel request" key={r.id}><h3>{r.service}</h3><span className="tag">{r.status}</span><p className="muted">رقم الطلب: {r.id}</p><p>{r.details}</p><p className="muted">الاسم: {r.name} · الهاتف: {r.phone} · المنطقة: {r.location || "غير محددة"}</p><p className="muted">تاريخ التسجيل: {r.createdAt}</p></article>)}
          {!trackingPhone.trim() && <div className="empty">أدخل رقم هاتفك لعرض طلباتك.</div>}
          <p className="muted">تنبيه: الطلبات في هذه النسخة محفوظة داخل المتصفح على الجهاز نفسه، ولا تنتقل تلقائياً إلى جهاز آخر أو إلى إدارة مركزية.</p>
        </>}

        {activeTab === "contact" && <>
          <div className="section-head"><h2>تواصل معنا</h2><p className="muted">للاستفسارات والتنسيق حول الخدمات، يمكنك التواصل عبر واتساب.</p></div>
          <div className="grid">
            <article className="provider"><h3>واتساب 1</h3><p dir="ltr">0963932268</p><div className="actions"><button className="btn goldbtn" onClick={() => openWhatsApp("0963932268")}>تواصل عبر واتساب</button></div></article>
            <article className="provider"><h3>واتساب 2</h3><p dir="ltr">0125506969</p><div className="actions"><button className="btn goldbtn" onClick={() => openWhatsApp("0125506969")}>تواصل عبر واتساب</button></div></article>
          </div>
          <div className="panel" style={{marginTop:16}}><h3>ملاحظة مهمة</h3><p className="muted">إنجاز منصة خدمات خاصة تربط العملاء بمقدمي الخدمات. لسنا جهة حكومية، ولا نصدر التأشيرات أو الوثائق الرسمية أو وثائق التأمين؛ وتصدر هذه المستندات من الجهات المختصة وحدها.</p></div>
        </>}
      </main>

      <footer className="footer"><strong>إنجاز ENGAZ © 2026</strong><br />من السودان إلى العالم 🌍<br />النسخة التجريبية · جميع الحقوق محفوظة</footer>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
