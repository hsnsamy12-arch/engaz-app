
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const services = [
  'الخدمات الإلكترونية والمصرفية',
  'التأمين وخدمات السيارات',
  'التقديم للمنح الدراسية والتعليم',
  'الطرود والشحن والتوصيل',
  'حجز تذاكر الطيران الداخلي والدولي',
  'حجز الفنادق والسكن',
  'المساعدة في إجراءات التأشيرات',
  'حجز تذاكر السفر البري',
  'التجارة وبيع وشراء المنتجات',
  'الأجهزة الكهربائية والطاقة الشمسية',
  'العقارات',
  'التوظيف',
  'التصميم والطباعة',
  'صيانة الهواتف والحواسيب',
  'الخدمات المنزلية والمهنية',
  'حجز المواعيد الطبية',
  'خدمات المحاسبة والأعمال'
];

function readData(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function App() {
  const [page, setPage] = useState('home');
  const [service, setService] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [details, setDetails] = useState('');
  const [tracking, setTracking] = useState('');
  const [requests, setRequests] = useState(() => readData('engaz_requests'));
  const [provider, setProvider] = useState('');
  const [providers, setProviders] = useState(() => readData('engaz_providers'));

  useEffect(() => {
    localStorage.setItem('engaz_requests', JSON.stringify(requests));
  }, [requests]);

  useEffect(() => {
    localStorage.setItem('engaz_providers', JSON.stringify(providers));
  }, [providers]);

  function submitRequest(e) {
    e.preventDefault();

    const newRequest = {
      id: Date.now(),
      name: name.trim(),
      phone: phone.trim(),
      service,
      details: details.trim(),
      status: 'قيد المراجعة'
    };

    setRequests(old => [...old, newRequest]);
    setName('');
    setPhone('');
    setDetails('');
    setPage('requests');
  }

  function applyProvider(e) {
    e.preventDefault();

    if (!provider.trim()) return;

    setProviders(old => [
      ...old,
      {
        id: Date.now(),
        name: provider.trim(),
        status: 'بانتظار موافقة الإدارة'
      }
    ]);

    setProvider('');
    setPage('provider');
  }

  const trackedRequest = requests.find(
    r => String(r.id).slice(-6) === tracking.trim()
  );

  return (
    <div className="app" dir="rtl">
      <header>
        <div className="brand">
          إنجاز
          <span>من السودان إلى العالم</span>
        </div>
        <button className="menu" onClick={() => setPage('home')}>
          الرئيسية
        </button>
      </header>

      {page === 'home' && (
        <>
          <section className="hero">
            <small>منصة إنجاز للخدمات الرقمية</small>
            <h1>خدماتك في مكان واحد</h1>
            <p>
              اطلب خدماتك الإلكترونية بسهولة وتابع معاملاتك
              من أي مكان في السودان.
            </p>
            <button onClick={() => setPage('new')}>
              اطلب خدمة الآن
            </button>
          </section>

          <h2>خدماتنا المتاحة</h2>

          <div className="grid">
            {services.map((s, i) => (
              <button
                className="service"
                key={s}
                onClick={() => {
                  setService(s);
                  setPage('new');
                }}
              >
                <b>{String(i + 1).padStart(2, '0')}</b>
                {s}
                <small>اضغط لطلب الخدمة</small>
              </button>
            ))}
          </div>

          <div className="actions">
            <button onClick={() => setPage('requests')}>
              متابعة طلباتي
            </button>
            <button className="light" onClick={() => setPage('track')}>
              تتبع طلب برقم الطلب
            </button>
            <button className="light" onClick={() => setPage('provider')}>
              التسجيل كمقدم خدمة
            </button>
          </div>
        </>
      )}

      {page === 'new' && (
        <section className="panel">
          <h2>طلب خدمة جديدة</h2>

          <form onSubmit={submitRequest}>
            <label>الخدمة المطلوبة</label>
            <select
              required
              value={service}
              onChange={e => setService(e.target.value)}
            >
              <option value="">اختر الخدمة</option>
              {services.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <label>الاسم الكامل</label>
            <input
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="اكتب اسمك"
            />

            <label>رقم الهاتف</label>
            <input
              required
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="رقم الهاتف"
            />

            <label>تفاصيل الطلب</label>
            <textarea
              value={details}
              onChange={e => setDetails(e.target.value)}
              placeholder="اكتب تفاصيل الخدمة المطلوبة"
            />

            <button type="submit">إرسال الطلب</button>
          </form>
        </section>
      )}

      {page === 'requests' && (
        <section className="panel">
          <h2>طلباتي</h2>

          {requests.length === 0 ? (
            <p>لا توجد طلبات مسجلة حتى الآن.</p>
          ) : (
            requests.map(r => (
              <article className="item" key={r.id}>
                <b>{r.service}</b>
                <p>{r.name} — {r.phone}</p>
                <small>
                  الحالة: {r.status}
                </small>
                <small>
                  رقم الطلب: {String(r.id).slice(-6)}
                </small>
              </article>
            ))
          )}

          <p className="note">
            الطلبات محفوظة محلياً على هذا الجهاز في هذه النسخة التجريبية.
          </p>
        </section>
      )}

      {page === 'track' && (
        <section className="panel">
          <h2>تتبع طلبك</h2>
          <form onSubmit={e => e.preventDefault()}>
            <label>أدخل آخر 6 أرقام من رقم الطلب</label>
            <input
              value={tracking}
              onChange={e => setTracking(e.target.value)}
              placeholder="مثال: 123456"
              maxLength="6"
            />
          </form>

          {tracking.length === 6 && (
            trackedRequest ? (
              <article className="item">
                <b>{trackedRequest.service}</b>
                <p>الاسم: {trackedRequest.name}</p>
                <p>الحالة: {trackedRequest.status}</p>
              </article>
            ) : (
              <p>لم يتم العثور على طلب بهذا الرقم على هذا الجهاز.</p>
            )
          )}
        </section>
      )}

      {page === 'provider' && (
        <section className="panel">
          <h2>التسجيل كمقدم خدمة</h2>
          <p>
            مرحباً بك في منصة إنجاز. جميع طلبات الانضمام
            تخضع لمراجعة الإدارة قبل التفعيل.
          </p>

          <form onSubmit={applyProvider}>
            <label>اسم مقدم الخدمة أو النشاط</label>
            <input
              required
              value={provider}
              onChange={e => setProvider(e.target.value)}
              placeholder="اسم النشاط أو الشركة"
            />
            <button type="submit">إرسال طلب الانضمام</button>
          </form>

          {providers.map(p => (
            <article className="item" key={p.id}>
              <b>{p.name}</b>
              <small>{p.status}</small>
            </article>
          ))}
        </section>
      )}

      <footer>
        إنجاز ENGAZ © 2026
        <p>من السودان إلى العالم</p>
        <p>النسخة التجريبية</p>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
