
import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';

const STORAGE_KEY = 'engaz_saved_requests_v1';

const services = [
  { icon: '🏦', title: 'الخدمات الإلكترونية والمصرفية', description: 'المساعدة في المعاملات الإلكترونية والمصرفية وتحديث البيانات' },
  { icon: '🚗', title: 'التأمين والمركبات', description: 'خدمات تأمين المركبات ومتابعة إجراءات الترخيص' },
  { icon: '🎓', title: 'المنح الدراسية والتعليم', description: 'المساعدة في التقديم للمنح والفرص التعليمية' },
  { icon: '📦', title: 'الشحن والتوصيل', description: 'خدمات شحن الطرود والتوصيل' },
  { icon: '✈️', title: 'حجز الطيران', description: 'المساعدة في حجز تذاكر الطيران الداخلية والدولية' },
  { icon: '🏨', title: 'الفنادق والإقامة', description: 'البحث عن الفنادق وخيارات الإقامة والحجز' },
  { icon: '🛂', title: 'خدمات التأشيرات', description: 'المساعدة في إجراءات التأشيرات وتجهيز الطلبات' },
  { icon: '🚌', title: 'تذاكر السفر البري', description: 'المساعدة في حجز تذاكر السفر بين المدن' },
  { icon: '🛍️', title: 'التجارة والبيع والشراء', description: 'خدمات عرض المنتجات والبيع والشراء' },
  { icon: '☀️', title: 'الأجهزة الكهربائية والطاقة الشمسية', description: 'خدمات الأجهزة الكهربائية وأنظمة الطاقة الشمسية' },
  { icon: '🏠', title: 'العقارات', description: 'خدمات البيع والشراء والإيجار العقاري' },
  { icon: '💼', title: 'التوظيف', description: 'المساعدة في الوصول إلى فرص العمل والتقديم' },
  { icon: '🎨', title: 'التصميم والطباعة', description: 'التصميمات الإعلانية والمطبوعات' },
  { icon: '💻', title: 'صيانة الهواتف والحواسيب', description: 'خدمات صيانة الأجهزة والبرامج' },
  { icon: '🛠️', title: 'الخدمات المنزلية والمهنية', description: 'المساعدة في الوصول إلى مقدمي الخدمات' },
  { icon: '🩺', title: 'حجز المواعيد الطبية', description: 'المساعدة في حجز مواعيد لدى المؤسسات الطبية' },
  { icon: '📊', title: 'المحاسبة وخدمات الأعمال', description: 'الخدمات المحاسبية والإدارية وخدمات الأعمال' }
];

// قراءة الطلبات المحفوظة
function loadSavedRequests() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (!saved) return [];

    const parsed = JSON.parse(saved);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(item =>
      item &&
      typeof item.id === 'number' &&
      typeof item.name === 'string' &&
      typeof item.phone === 'string' &&
      typeof item.service === 'string'
    );
  } catch (error) {
    console.error('خطأ في قراءة الطلبات:', error);
    return [];
  }
}

function App() {
  const [page, setPage] = useState('home');
  const [service, setService] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [details, setDetails] = useState('');
  const [requests, setRequests] = useState(loadSavedRequests);

  // حفظ الطلبات تلقائياً
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(requests)
      );
    } catch (error) {
      console.error('تعذر حفظ الطلبات:', error);
    }
  }, [requests]);

  // تسجيل طلب جديد
  const submitRequest = (e) => {
    e.preventDefault();

    if (
      !name.trim() ||
      !phone.trim() ||
      !service ||
      !details.trim()
    ) {
      alert('يرجى إكمال جميع البيانات');
      return;
    }

    const now = new Date();
    const requestId = Date.now();

    const newRequest = {
      id: requestId,
      reference: 'ENG-' + requestId,
      name: name.trim(),
      phone: phone.trim(),
      service,
      details: details.trim(),
      date: now.toLocaleDateString('ar-EG'),
      time: now.toLocaleTimeString('ar-EG'),
      status: 'طلب جديد - قيد المراجعة'
    };

    setRequests(previous => [
      newRequest,
      ...previous
    ]);

    setName('');
    setPhone('');
    setService('');
    setDetails('');

    alert('تم تسجيل طلبك بنجاح وحفظه على هذا الجهاز');

    setPage('requests');
  };

  // حذف طلب واحد
  const deleteRequest = (id) => {
    const confirmed = window.confirm(
      'هل أنت متأكد من حذف هذا الطلب؟'
    );

    if (!confirmed) return;

    setRequests(previous =>
      previous.filter(item => item.id !== id)
    );

    alert('تم حذف الطلب');
  };

  // حذف جميع الطلبات
  const deleteAllRequests = () => {
    if (requests.length === 0) return;

    const confirmed = window.confirm(
      'تحذير: هل تريد حذف جميع الطلبات المحفوظة على هذا الجهاز؟'
    );

    if (!confirmed) return;

    setRequests([]);
    alert('تم حذف جميع الطلبات');
  };

  // فتح نموذج الطلب
  const openRequestPage = (selectedService = '') => {
    setService(selectedService);
    setPage('request');
  };

  const styles = {
    page: {
      minHeight: '100vh',
      background: '#f4f6fa',
      direction: 'rtl',
      fontFamily: 'Tahoma, Arial, sans-serif',
      color: '#102b50'
    },
    header: {
      background: '#102b50',
      color: '#fff',
      padding: '18px 15px',
      textAlign: 'center',
      borderBottom: '4px solid #d6ad55'
    },
    logo: {
      fontSize: '30px',
      fontWeight: 'bold',
      color: '#f4d17b',
      margin: '0 0 5px'
    },
    subtitle: {
      margin: 0,
      fontSize: '14px'
    },
    nav: {
      display: 'flex',
      justifyContent: 'center',
      flexWrap: 'wrap',
      gap: '7px',
      padding: '12px 8px',
      background: '#fff',
      boxShadow: '0 2px 6px #00000012'
    },
    navButton: {
      border: '1px solid #d6ad55',
      background: '#fff',
      color: '#102b50',
      padding: '9px 12px',
      borderRadius: '7px',
      fontWeight: 'bold',
      cursor: 'pointer',
      fontSize: '13px'
    },
    activeNav: {
      background: '#102b50',
      color: '#fff'
    },
    container: {
      maxWidth: '950px',
      margin: 'auto',
      padding: '20px 14px'
    },
    hero: {
      background: 'linear-gradient(135deg, #102b50, #194879)',
      color: '#fff',
      borderRadius: '14px',
      padding: '35px 20px',
      textAlign: 'center',
      borderBottom: '4px solid #d6ad55'
    },
    button: {
      background: '#d6ad55',
      color: '#102b50',
      border: 'none',
      padding: '12px 22px',
      borderRadius: '8px',
      fontWeight: 'bold',
      cursor: 'pointer',
      fontSize: '15px',
      margin: '5px'
    },
    card: {
      background: '#fff',
      border: '1px solid #e2e6ed',
      borderRadius: '12px',
      padding: '17px',
      boxShadow: '0 3px 10px #00000008'
    },
    input: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '12px',
      marginTop: '7px',
      marginBottom: '15px',
      border: '1px solid #ccd3df',
      borderRadius: '7px',
      fontSize: '15px',
      background: '#fff'
    },
    label: {
      fontWeight: 'bold',
      display: 'block',
      color: '#102b50'
    },
    footer: {
      background: '#102b50',
      color: '#fff',
      textAlign: 'center',
      padding: '22px 12px',
      marginTop: '30px',
      borderTop: '4px solid #d6ad55'
    },
    deleteButton: {
      background: '#b42318',
      color: '#fff',
      border: 'none',
      padding: '10px 17px',
      borderRadius: '7px',
      fontWeight: 'bold',
      cursor: 'pointer',
      marginTop: '8px'
    }
  };

  const navItems = [
    ['home', 'الرئيسية'],
    ['services', 'الخدمات'],
    ['request', 'اطلب خدمة'],
    ['requests', `طلباتي (${requests.length})`],
    ['contact', 'تواصل معنا']
  ];

  return (
    <div style={styles.page}>

      <header style={styles.header}>
        <div style={styles.logo}>إنجاز | ENGAZ</div>
        <p style={styles.subtitle}>
          من السودان إلى العالم 🌍
        </p>
      </header>

      <nav style={styles.nav}>
        {navItems.map(([key, label]) => (
          <button
            key={key}
            style={{
              ...styles.navButton,
              ...(page === key ? styles.activeNav : {})
            }}
            onClick={() => setPage(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      <main style={styles.container}>

        {page === 'home' && (
          <section style={styles.hero}>
            <div style={{ fontSize: '48px', marginBottom: '10px' }}>
              🌍
            </div>

            <h1 style={{
              color: '#f4d17b',
              margin: '5px 0 12px'
            }}>
              مرحباً بك في إنجاز
            </h1>

            <p style={{ lineHeight: 1.9 }}>
              منصة للخدمات الرقمية، تربط العملاء بمقدمي الخدمات
              وتساعدك في الوصول إلى احتياجاتك بسهولة.
            </p>

            <p style={{ lineHeight: 1.8 }}>
              خدمات إلكترونية ومصرفية، سفر، شحن، تعليم، تأمين
              وخدمات مهنية متنوعة.
            </p>

            <button
              style={styles.button}
              onClick={() => setPage('services')}
            >
              استكشف الخدمات
            </button>

            <button
              style={{ ...styles.button, background: '#fff' }}
              onClick={() => openRequestPage()}
            >
              اطلب خدمة الآن
            </button>
          </section>
        )}

        {page === 'services' && (
          <section>
            <h2 style={{
              textAlign: 'center',
              marginBottom: '22px'
            }}>
              مجالات خدمات إنجاز
            </h2>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '14px'
            }}>
              {services.map((item, index) => (
                <div key={index} style={styles.card}>
                  <div style={{ fontSize: '32px' }}>
                    {item.icon}
                  </div>

                  <h3 style={{
                    margin: '10px 0',
                    fontSize: '17px'
                  }}>
                    {item.title}
                  </h3>

                  <p style={{
                    color: '#5c6878',
                    lineHeight: 1.7,
                    fontSize: '14px'
                  }}>
                    {item.description}
                  </p>

                  <button
                    style={styles.button}
                    onClick={() => openRequestPage(item.title)}
                  >
                    اطلب الخدمة
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {page === 'request' && (
          <section style={styles.card}>
            <h2 style={{ textAlign: 'center' }}>
              تقديم طلب خدمة
            </h2>

            <p style={{
              color: '#64748b',
              textAlign: 'center'
            }}>
              أدخل بياناتك وسنتابع طلبك.
            </p>

            <form onSubmit={submitRequest}>
              <label style={styles.label}>
                الاسم الكامل
              </label>

              <input
                style={styles.input}
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="اكتب اسمك"
                required
              />

              <label style={styles.label}>
                رقم الهاتف
              </label>

              <input
                style={styles.input}
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="أدخل رقم الهاتف"
                type="tel"
                required
              />

              <label style={styles.label}>
                نوع الخدمة
              </label>

              <select
                style={styles.input}
                value={service}
                onChange={e => setService(e.target.value)}
                required
              >
                <option value="">اختر الخدمة</option>

                {services.map((item, index) => (
                  <option key={index} value={item.title}>
                    {item.title}
                  </option>
                ))}
              </select>

              <label style={styles.label}>
                تفاصيل الطلب
              </label>

              <textarea
                style={{
                  ...styles.input,
                  minHeight: '110px',
                  resize: 'vertical'
                }}
                value={details}
                onChange={e => setDetails(e.target.value)}
                placeholder="اكتب تفاصيل الخدمة المطلوبة"
                required
              />

              <button
                type="submit"
                style={{
                  ...styles.button,
                  width: '100%'
                }}
              >
                إرسال الطلب
              </button>
            </form>
          </section>
        )}

        {page === 'requests' && (
          <section>
            <h2 style={{ textAlign: 'center' }}>
              طلباتي
            </h2>

            <p style={{
              textAlign: 'center',
              color: '#64748b'
            }}>
              عدد الطلبات المسجلة على هذا الجهاز: {requests.length}
            </p>

            {requests.length === 0 ? (
              <div style={{
                ...styles.card,
                textAlign: 'center',
                padding: '35px 15px'
              }}>
                <div style={{ fontSize: '40px' }}>
                  📋
                </div>

                <h3>لا توجد طلبات حتى الآن</h3>

                <button
                  style={styles.button}
                  onClick={() => setPage('services')}
                >
                  استعرض الخدمات
                </button>
              </div>
            ) : (
              <>
                <div style={{
                  textAlign: 'left',
                  marginBottom: '12px'
                }}>
                  <button
                    style={styles.deleteButton}
                    onClick={deleteAllRequests}
                  >
                    حذف جميع الطلبات
                  </button>
                </div>

                <div style={{
                  display: 'grid',
                  gap: '13px'
                }}>
                  {requests.map(item => (
                    <div key={item.id} style={styles.card}>
                      <h3 style={{ marginTop: 0 }}>
                        {item.service}
                      </h3>

                      <p>
                        <strong>رقم الطلب:</strong> {item.reference}
                      </p>

                      <p>
                        <strong>الاسم:</strong> {item.name}
                      </p>

                      <p>
                        <strong>الهاتف:</strong> {item.phone}
                      </p>

                      <p>
                        <strong>التفاصيل:</strong> {item.details}
                      </p>

                      <p>
                        <strong>التاريخ:</strong> {item.date}
                      </p>

                      <p>
                        <strong>الوقت:</strong> {item.time}
                      </p>

                      <p style={{
                        color: '#9a6b13',
                        fontWeight: 'bold'
                      }}>
                        الحالة: {item.status}
                      </p>

                      <button
                        style={styles.deleteButton}
                        onClick={() => deleteRequest(item.id)}
                      >
                        حذف هذا الطلب
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {page === 'contact' && (
          <section style={styles.card}>
            <h2 style={{ textAlign: 'center' }}>
              تواصل معنا
            </h2>

            <p style={{
              textAlign: 'center',
              lineHeight: 1.9,
              color: '#536174'
            }}>
              نحن هنا لمساعدتك والإجابة عن استفساراتك.
              تواصل معنا عبر الواتساب.
            </p>

            <div style={{
              display: 'grid',
              gap: '13px',
              marginTop: '20px'
            }}>
              <a
                href="https://wa.me/249963932268"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'block',
                  background: '#128c4a',
                  color: '#fff',
                  textDecoration: 'none',
                  padding: '15px',
                  textAlign: 'center',
                  borderRadius: '8px',
                  fontWeight: 'bold'
                }}
              >
                واتساب: 0963932268
              </a>

              <a
                href="https://wa.me/249125506969"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'block',
                  background: '#128c4a',
                  color: '#fff',
                  textDecoration: 'none',
                  padding: '15px',
                  textAlign: 'center',
                  borderRadius: '8px',
                  fontWeight: 'bold'
                }}
              >
                واتساب: 0125506969
              </a>
            </div>

            <p style={{
              textAlign: 'center',
              marginTop: '25px',
              color: '#64748b'
            }}>
              إنجاز منصة خدمات رقمية خاصة، ولسنا جهة حكومية.
            </p>
          </section>
        )}

      </main>

      <footer style={styles.footer}>
        <div style={{
          color: '#f4d17b',
          fontSize: '21px',
          fontWeight: 'bold'
        }}>
          إنجاز ENGAZ
        </div>

        <p>من السودان إلى العالم 🌍</p>
        <p>النسخة التجريبية © 2026</p>
        <small>جميع الحقوق محفوظة</small>
      </footer>

    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
