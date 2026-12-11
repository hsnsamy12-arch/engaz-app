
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
    const data = JSON.parse(localStorage.getItem(key));
    return Array.isArray(data) ? data : [];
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

  const [requests, setRequests] = useState(
    () => readData('engaz_requests')
  );

  const [provider, setProvider] = useState('');

  const [providers, setProviders] = useState(
    () => readData('engaz_providers')
  );

  const [message, setMessage] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(
        'engaz_requests',
        JSON.stringify(requests)
      );
    } catch {
      setMessage('تعذر حفظ الطلبات على هذا الجهاز.');
    }
  }, [requests]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'engaz_providers',
        JSON.stringify(providers)
      );
    } catch {
      setMessage('تعذر حفظ بيانات مقدمي الخدمات.');
    }
  }, [providers]);

  function goTo(nextPage) {
    setMessage('');
    setPage(nextPage);
  }

  function submitRequest(e) {
    e.preventDefault();

    if (!service || !name.trim() || !phone.trim()) {
      setMessage('يرجى إكمال البيانات المطلوبة.');
      return;
    }

    const id = Date.now();

    const newRequest = {
      id,
      name: name.trim(),
      phone: phone.trim(),
      service,
      details: details.trim(),
      status: 'قيد المراجعة',
      createdAt: new Date().toISOString()
    };

    setRequests(old => [...old, newRequest]);

    setTracking(String(id).slice(-6));
    setName('');
    setPhone('');
    setDetails('');
    setService('');

    setMessage(
      'تم تسجيل طلبك بنجاح. رقم الطلب: ' +
      String(id).slice(-6)
    );

    setPage('requests');
  }

  function applyProvider(e) {
    e.preventDefault();

    if (!provider.trim()) {
      setMessage('يرجى كتابة اسم مقدم الخدمة.');
      return;
    }

    const newProvider = {
      id: Date.now(),
      name: provider.trim(),
      status: 'بانتظار موافقة الإدارة',
      createdAt: new Date().toISOString()
    };

    setProviders(old => [...old, newProvider]);

    setProvider('');
    setMessage('تم إرسال طلب الانضمام بنجاح.');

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

        <button
          className="menu"
          onClick={() => goTo('home')}
        >
          الرئيسية
        </button>
      </header>

      {message && (
        <div className="notice" role="status">
          {message}
          <button
            type="button"
            onClick={() => setMessage('')}
          >
            إغلاق
          </button>
        </div>
      )}

      {page === 'home' && (
        <>
          <section className="hero">
            <small>منصة إنجاز للخدمات الرقمية</small>

            <h1>خدماتك في مكان واحد</h1>

            <p>
              اطلب خدماتك الإلكترونية بسهولة
              وتابع معاملاتك من أي مكان في السودان.
            </p>

            <button onClick={() => goTo('new')}>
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
                  goTo('new');
                }}
              >
                <b>
                  {String(i + 1).padStart(2, '0')}
                </b>

                {s}

                <small>اضغط لطلب الخدمة</small>
              </button>
            ))}
          </div>

          <div className="actions">
            <button onClick={() => goTo('requests')}>
              متابعة طلباتي
            </button>

            <button
              className="light"
              onClick={() => goTo('track')}
            >
              تتبع طلب برقم الطلب
            </button>

            <button
              className="light"
              onClick={() => goTo('provider')}
            >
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
                <option key={s} value={s}>
                  {s}
                </option>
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

            <button type="submit">
              إرسال الطلب
            </button>

            <button
              type="button"
              className="light"
              onClick={() => goTo('home')}
            >
              رجوع
            </button>
          </form>
        </section>
      )}

      {page === 'requests' && (
        <section className="panel">
          <h2>طلباتي</h2>

          {requests.length === 0 ? (
            <p>لا توجد طلبات مسجلة حتى الآن.</p>
          ) : (
            [...requests].reverse().map(r => (
              <article className="item" key={r.id}>
                <b>{r.service}</b>

                <p>
                  الاسم: {r.name}
                </p>

                <p>
                  الهاتف: {r.phone}
                </p>

                <small>
                  الحالة: {r.status}
                </small>

                <small>
                  رقم الطلب: {String(r.id).slice(-6)}
                </small>

                {r.details && (
                  <p>
                    التفاصيل: {r.details}
                  </p>
                )}
              </article>
            ))
          )}

          <p className="note">
            الطلبات محفوظة محلياً على هذا الجهاز
            في هذه النسخة التجريبية.
          </p>

          <button
            className="light"
            onClick={() => goTo('home')}
          >
            الرئيسية
          </button>
        </section>
      )}

      {page === 'track' && (
        <section className="panel">
          <h2>تتبع طلبك</h2>

          <form onSubmit={e => e.preventDefault()}>
            <label>
              أدخل آخر 6 أرقام من رقم الطلب
            </label>

            <input
              value={tracking}
              onChange={e =>
                setTracking(
                  e.target.value.replace(/\D/g, '').slice(0, 6)
                )
              }
              placeholder="مثال: 123456"
              maxLength={6}
              inputMode="numeric"
            />
          </form>

          {tracking.length === 6 && (
            trackedRequest ? (
              <article className="item">
                <b>{trackedRequest.service}</b>

                <p>
                  الاسم: {trackedRequest.name}
                </p>

                <p>
                  الحالة: {trackedRequest.status}
                </p>

                <p>
                  رقم الطلب: {String(trackedRequest.id).slice(-6)}
                </p>
              </article>
            ) : (
              <p>
                لم يتم العثور على طلب بهذا الرقم
                على هذا الجهاز.
              </p>
            )
          )}

          <button
            className="light"
            onClick={() => goTo('home')}
          >
            الرئيسية
          </button>
        </section>
      )}

      {page === 'provider' && (
        <section className="panel">
          <h2>التسجيل كمقدم خدمة</h2>

          <p>
            مرحباً بك في منصة إنجاز.
            جميع طلبات الانضمام تخضع لمراجعة
            الإدارة قبل التفعيل.
          </p>

          <form onSubmit={applyProvider}>
            <label>
              اسم مقدم الخدمة أو النشاط
            </label>

            <input
              required
              value={provider}
              onChange={e => setProvider(e.target.value)}
              placeholder="اسم النشاط أو الشركة"
            />

            <button type="submit">
              إرسال طلب الانضمام
            </button>
          </form>

          <h3>طلبات الانضمام المسجلة</h3>

          {providers.length === 0 ? (
            <p>لا توجد طلبات انضمام حتى الآن.</p>
          ) : (
            [...providers].reverse().map(p => (
              <article className="item" key={p.id}>
                <b>{p.name}</b>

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
        </section>
      )}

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
