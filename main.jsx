
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  const [page, setPage] = useState('home');
  const [service, setService] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [details, setDetails] = useState('');
  const [requests, setRequests] = useState([]);

  const services = [
    { icon: '🏦', name: 'الخدمات الإلكترونية والمصرفية', desc: 'المساعدة في المعاملات المصرفية والخدمات الإلكترونية.' },
    { icon: '🚗', name: 'التأمين وخدمات السيارات', desc: 'التأمين ومتابعة إجراءات السيارات.' },
    { icon: '🎓', name: 'التقديم للمنح الدراسية والتعليم', desc: 'التقديم للمنح والفرص التعليمية.' },
    { icon: '📦', name: 'الطرود والشحن والتوصيل', desc: 'الشحن ومتابعة الطرود والتوصيل.' },
    { icon: '✈️', name: 'حجز تذاكر الطيران', desc: 'المساعدة في حجز رحلات الطيران.' },
    { icon: '🏨', name: 'حجز الفنادق والسكن', desc: 'البحث وحجز أماكن الإقامة.' },
    { icon: '🛂', name: 'المساعدة في إجراءات التأشيرات', desc: 'المساعدة في متطلبات وإجراءات التأشيرات.' },
    { icon: '🚌', name: 'حجز تذاكر السفر البري', desc: 'المساعدة في حجوزات السفر البري.' },
    { icon: '🛍️', name: 'التجارة وبيع وشراء المنتجات', desc: 'عرض المنتجات وتسهيل عمليات البيع والشراء.' },
    { icon: '☀️', name: 'الأجهزة الكهربائية والطاقة الشمسية', desc: 'الأجهزة الكهربائية ومنتجات الطاقة الشمسية.' },
    { icon: '🏠', name: 'العقارات', desc: 'خدمات العقارات والبحث عن الخيارات المناسبة.' },
    { icon: '💼', name: 'التوظيف', desc: 'المساعدة في فرص العمل والتوظيف.' },
    { icon: '🎨', name: 'التصميم والطباعة', desc: 'التصميم الجرافيكي وخدمات الطباعة.' },
    { icon: '💻', name: 'صيانة الهواتف والحواسيب', desc: 'خدمات الصيانة والدعم التقني.' },
    { icon: '🛠️', name: 'الخدمات المنزلية والمهنية', desc: 'ربط العملاء بمقدمي الخدمات المهنية.' },
    { icon: '🩺', name: 'حجز المواعيد الطبية', desc: 'المساعدة في حجز المواعيد الطبية.' },
    { icon: '📊', name: 'خدمات المحاسبة والأعمال', desc: 'الخدمات المحاسبية والمساعدة في الأعمال.' }
  ];

  function goTo(pageName) {
    setPage(pageName);
    window.scrollTo(0, 0);
  }

  function submitRequest(e) {
    e.preventDefault();

    if (!name.trim() || !phone.trim() || !service) {
      alert('يرجى إدخال الاسم ورقم الهاتف واختيار الخدمة.');
      return;
    }

    const newRequest = {
      id: Date.now(),
      name,
      phone,
      service,
      details,
      status: 'طلب تجريبي - قيد المراجعة'
    };

    setRequests(previous => [newRequest, ...previous]);

    setName('');
    setPhone('');
    setService('');
    setDetails('');

    alert('تم تسجيل طلبك في النسخة التجريبية بنجاح.');
    goTo('requests');
  }

  const whatsapp = 'https://wa.me/249963932268';
  const whatsapp2 = 'https://wa.me/249125506969';

  return (
    <div dir="rtl" className="app">

      <style>{`
        * { box-sizing: border-box; }

        body {
          margin: 0;
          background: #f4f6fb;
          font-family: Arial, sans-serif;
          color: #172b4d;
        }

        .app { min-height: 100vh; }

        header {
          background: linear-gradient(135deg,#071d49,#0757a5);
          color: white;
          padding: 22px 18px;
          text-align: center;
        }

        .logo {
          font-size: 35px;
          font-weight: bold;
          letter-spacing: 2px;
          color: #f4d17b;
        }

        header p {
          margin: 8px 0 0;
          color: #e4edf9;
        }

        nav {
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 9px;
          padding: 13px 8px;
          background: white;
          box-shadow: 0 2px 8px #00000010;
        }

        nav button {
          border: 0;
          background: #edf3fa;
          color: #123b70;
          padding: 10px 15px;
          border-radius: 9px;
          font-weight: bold;
          cursor: pointer;
        }

        nav button:hover {
          background: #d9e8fa;
        }

        .hero {
          margin: 20px auto;
          padding: 35px 20px;
          max-width: 950px;
          border-radius: 18px;
          background: linear-gradient(135deg,#082454,#0873bd);
          color: white;
          text-align: center;
        }

        .hero h1 {
          font-size: 29px;
          margin: 5px 0 15px;
        }

        .hero p {
          line-height: 1.9;
          color: #e4efff;
        }

        .gold { color: #f4d17b; }

        .container {
          max-width: 950px;
          margin: auto;
          padding: 15px;
        }

        .heading {
          text-align: center;
          color: #092c5d;
          margin: 30px 0 20px;
        }

        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fit,minmax(220px,1fr));
          gap: 14px;
        }

        .card {
          background: white;
          padding: 20px;
          border-radius: 14px;
          border: 1px solid #e5eaf2;
          box-shadow: 0 4px 14px #152d4b0a;
        }

        .card .icon { font-size: 32px; }

        .card h3 {
          font-size: 17px;
          color: #10447e;
        }

        .card p {
          color: #65758b;
          line-height: 1.8;
          font-size: 14px;
        }

        .primary, .light {
          border: 0;
          padding: 12px 20px;
          border-radius: 9px;
          cursor: pointer;
          font-weight: bold;
          font-size: 15px;
        }

        .primary {
          background: #d6ad55;
          color: #102c50;
        }

        .light {
          background: #e9f1fb;
          color: #123b70;
          margin-top: 15px;
        }

        .form {
          background: white;
          padding: 22px;
          border-radius: 15px;
          max-width: 600px;
          margin: 20px auto;
        }

        input, select, textarea {
          display: block;
          width: 100%;
          padding: 13px;
          margin: 12px 0;
          border: 1px solid #d9e1ec;
          border-radius: 8px;
          font-size: 15px;
          background: #fff;
        }

        textarea {
          min-height: 100px;
          resize: vertical;
        }

        .request {
          background: white;
          padding: 17px;
          margin: 12px 0;
          border-radius: 12px;
          border-right: 4px solid #d6ad55;
          line-height: 1.8;
        }

        .contact {
          text-align: center;
          padding: 28px 15px;
          background: #eaf1fa;
          border-radius: 15px;
          margin: 25px 0;
        }

        footer {
          background: #071d49;
          color: white;
          text-align: center;
          padding: 25px 15px;
          margin-top: 35px;
          line-height: 1.8;
        }

        footer p { color: #c5d4e9; }

        a { text-decoration: none; }

        @media(max-width:480px) {
          .hero h1 { font-size: 23px; }
          .logo { font-size: 29px; }
        }
      `}</style>

      <header>
        <div className="logo">إنجاز ENGAZ</div>
        <p>من السودان إلى العالم</p>
      </header>

      <nav>
        <button onClick={() => goTo('home')}>الرئيسية</button>
        <button onClick={() => goTo('services')}>الخدمات</button>
        <button onClick={() => goTo('request')}>اطلب خدمة</button>
        <button onClick={() => goTo('requests')}>طلباتي</button>
        <button onClick={() => goTo('contact')}>تواصل معنا</button>
      </nav>

      <main className="container">

        {page === 'home' && (
          <>
            <section className="hero">
              <h1>أهلاً بك في <span className="gold">إنجاز</span></h1>
              <p>
                منصتك للخدمات والمعاملات الإلكترونية.
                <br />
                نعمل على تسهيل وصولك إلى الخدمات من مكان واحد.
              </p>

              <button
                className="primary"
                onClick={() => goTo('services')}
              >
                اكتشف خدماتنا
              </button>

              <button
                className="light"
                onClick={() => goTo('request')}
              >
                اطلب خدمتك الآن
              </button>
            </section>

            <h2 className="heading">لماذا إنجاز؟</h2>

            <div className="grid">
              <div className="card">
                <div className="icon">🌍</div>
                <h3>من السودان إلى العالم</h3>
                <p>رؤية لخدمات تتوسع تدريجياً إلى مختلف أنحاء العالم.</p>
              </div>

              <div className="card">
                <div className="icon">⚡</div>
                <h3>سهولة الوصول</h3>
                <p>خدمات متعددة من خلال منصة واحدة.</p>
              </div>

              <div className="card">
                <div className="icon">🤝</div>
                <h3>خدمة العملاء</h3>
                <p>متابعة الطلبات والتواصل مع فريق إنجاز.</p>
              </div>
            </div>
          </>
        )}

        {page === 'services' && (
          <>
            <h2 className="heading">خدمات إنجاز</h2>

            <div className="grid">
              {services.map((item) => (
                <div className="card" key={item.name}>
                  <div className="icon">{item.icon}</div>
                  <h3>{item.name}</h3>
                  <p>{item.desc}</p>

                  <button
                    className="primary"
                    onClick={() => {
                      setService(item.name);
                      goTo('request');
                    }}
                  >
                    اطلب الخدمة
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {page === 'request' && (
          <>
            <h2 className="heading">طلب خدمة جديدة</h2>

            <form className="form" onSubmit={submitRequest}>
              <label>الاسم الكامل</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="أدخل اسمك"
                required
              />

              <label>رقم الهاتف</label>
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="أدخل رقم التواصل"
                required
              />

              <label>اختر الخدمة</label>
              <select
                value={service}
                onChange={e => setService(e.target.value)}
                required
              >
                <option value="">اختر الخدمة المطلوبة</option>

                {services.map(item => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>

              <label>تفاصيل الطلب</label>
              <textarea
                value={details}
                onChange={e => setDetails(e.target.value)}
                placeholder="اكتب تفاصيل الخدمة التي تحتاجها"
              />

              <button className="primary" type="submit">
                إرسال الطلب التجريبي
              </button>
            </form>
          </>
        )}

        {page === 'requests' && (
          <>
            <h2 className="heading">طلباتي</h2>

            {requests.length === 0 ? (
              <div className="card">
                <p>لا توجد طلبات مسجلة في هذه الجلسة.</p>

                <button
                  className="primary"
                  onClick={() => goTo('request')}
                >
                  تقديم طلب جديد
                </button>
              </div>
            ) : (
              requests.map(p => (
                <article className="request" key={p.id}>
                  <b>{p.name}</b>
                  <p>الخدمة: {p.service}</p>
                  <p>الهاتف: {p.phone}</p>
                  <p>التفاصيل: {p.details || 'لا توجد تفاصيل إضافية'}</p>
                  <small>{p.status}</small>
                </article>
              ))
            )}

            <button
              className="light"
              onClick={() => goTo('home')}
            >
              الرئيسية
            </button>
          </>
        )}

        {page === 'contact' && (
          <>
            <h2 className="heading">تواصل مع إنجاز</h2>

            <div className="contact">
              <h3>نحن هنا لمساعدتك</h3>
              <p>للاستفسارات وطلبات الخدمات تواصل معنا عبر واتساب.</p>

              <p>0963932268</p>

              <a href={whatsapp} target="_blank" rel="noreferrer">
                <button className="primary">
                  تواصل عبر واتساب
                </button>
              </a>

              <p>0125506969</p>

              <a href={whatsapp2} target="_blank" rel="noreferrer">
                <button className="primary">
                  واتساب الرقم الثاني
                </button>
              </a>
            </div>
          </>
        )}

      </main>

      <footer>
        <b>إنجاز ENGAZ © 2026</b>
        <p>من السودان إلى العالم</p>
        <p>النسخة التجريبية</p>
        <p>جميع الحقوق محفوظة</p>
      </footer>

    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <App />
);
