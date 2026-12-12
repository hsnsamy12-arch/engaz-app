
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

const services = [
  {
    icon: '🏦',
    name: 'الخدمات الإلكترونية والمصرفية',
    desc: 'المساعدة في المعاملات الإلكترونية والمصرفية وتحديث البيانات.'
  },
  {
    icon: '🚗',
    name: 'التأمين وخدمات السيارات',
    desc: 'المساعدة في إجراءات تأمين المركبات وخدمات السيارات.'
  },
  {
    icon: '🎓',
    name: 'التقديم للمنح الدراسية والتعليم',
    desc: 'المساعدة في البحث والتقديم للمنح والفرص التعليمية.'
  },
  {
    icon: '📦',
    name: 'الطرود والشحن والتوصيل',
    desc: 'خدمات الشحن ونقل الطرود والتوصيل.'
  },
  {
    icon: '✈️',
    name: 'حجز تذاكر الطيران',
    desc: 'المساعدة في البحث عن رحلات الطيران وحجز التذاكر.'
  },
  {
    icon: '🏨',
    name: 'حجز الفنادق والسكن',
    desc: 'المساعدة في البحث عن الفنادق وأماكن الإقامة.'
  },
  {
    icon: '🛂',
    name: 'المساعدة في إجراءات التأشيرات',
    desc: 'المساعدة في معرفة متطلبات وإجراءات التأشيرات.'
  },
  {
    icon: '🚌',
    name: 'حجز تذاكر السفر البري',
    desc: 'المساعدة في حجز رحلات السفر البري.'
  },
  {
    icon: '🛍️',
    name: 'التجارة وبيع وشراء المنتجات',
    desc: 'عرض المنتجات وربط البائعين بالمشترين.'
  },
  {
    icon: '🔌',
    name: 'الأجهزة الكهربائية والطاقة الشمسية',
    desc: 'عرض الأجهزة الكهربائية ومنتجات وحلول الطاقة الشمسية.'
  },
  {
    icon: '🏠',
    name: 'العقارات',
    desc: 'عرض العقارات وخدمات البيع والإيجار.'
  },
  {
    icon: '💼',
    name: 'التوظيف',
    desc: 'عرض فرص العمل وربط الباحثين عن عمل بأصحاب الأعمال.'
  },
  {
    icon: '🎨',
    name: 'التصميم والطباعة',
    desc: 'خدمات التصميم والإعلانات والطباعة.'
  },
  {
    icon: '💻',
    name: 'صيانة الهواتف والحواسيب',
    desc: 'المساعدة في الوصول إلى خدمات الصيانة والدعم الفني.'
  },
  {
    icon: '🛠️',
    name: 'الخدمات المنزلية والمهنية',
    desc: 'ربط العملاء بمقدمي الخدمات المنزلية والمهنية.'
  },
  {
    icon: '🩺',
    name: 'حجز المواعيد الطبية',
    desc: 'المساعدة في الوصول إلى خدمات حجز المواعيد الطبية.'
  },
  {
    icon: '📊',
    name: 'خدمات المحاسبة والأعمال',
    desc: 'الخدمات المحاسبية والمساعدة في الأعمال.'
  }
];

function App() {
  const [page, setPage] = useState('home');
  const [service, setService] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [details, setDetails] = useState('');
  const [requests, setRequests] = useState([]);

  const goTo = (pageName) => {
    setPage(pageName);
    window.scrollTo(0, 0);
  };

  const submitRequest = (event) => {
    event.preventDefault();

    if (!name.trim() || !phone.trim() || !service) {
      alert('يرجى إدخال البيانات المطلوبة.');
      return;
    }

    const newRequest = {
      id: Date.now(),
      name: name.trim(),
      phone: phone.trim(),
      service,
      details: details.trim(),
      date: new Date().toLocaleDateString('ar')
    };

    setRequests((previous) => [newRequest, ...previous]);

    alert('تم تسجيل طلبك بنجاح في هذه النسخة التجريبية.');

    setName('');
    setPhone('');
    setService('');
    setDetails('');

    goTo('requests');
  };

  const openWhatsApp = (number) => {
    window.open(`https://wa.me/${number}`, '_blank');
  };

  const styles = {
    app: {
      minHeight: '100vh',
      background: '#f4f7fb',
      color: '#17243b',
      direction: 'rtl',
      fontFamily: 'Arial, sans-serif'
    },
    header: {
      background: '#092c55',
      color: '#fff',
      padding: '18px 15px',
      textAlign: 'center'
    },
    logo: {
      fontSize: '34px',
      fontWeight: 'bold',
      color: '#e4bd66',
      margin: '0 0 6px'
    },
    slogan: {
      margin: 0,
      fontSize: '14px',
      color: '#fff'
    },
    nav: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: '8px',
      padding: '12px 8px',
      background: '#fff',
      boxShadow: '0 2px 8px #00000012'
    },
    navButton: {
      border: 'none',
      borderRadius: '8px',
      padding: '10px 13px',
      background: '#eaf0f7',
      color: '#092c55',
      fontWeight: 'bold',
      cursor: 'pointer'
    },
    content: {
      width: '92%',
      maxWidth: '850px',
      margin: '22px auto',
      paddingBottom: '30px'
    },
    hero: {
      background: 'linear-gradient(135deg, #092c55, #145b8e)',
      color: '#fff',
      borderRadius: '16px',
      padding: '35px 20px',
      textAlign: 'center',
      marginBottom: '22px'
    },
    heading: {
      color: '#092c55',
      textAlign: 'center',
      marginBottom: '18px'
    },
    card: {
      background: '#fff',
      borderRadius: '12px',
      padding: '18px',
      marginBottom: '13px',
      boxShadow: '0 3px 12px #0000000c',
      border: '1px solid #e8edf3'
    },
    serviceGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
      gap: '12px'
    },
    serviceCard: {
      background: '#fff',
      borderRadius: '12px',
      padding: '17px',
      border: '1px solid #e3eaf2',
      boxShadow: '0 3px 10px #00000009'
    },
    input: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '13px',
      border: '1px solid #ccd5df',
      borderRadius: '8px',
      marginTop: '7px',
      marginBottom: '15px',
      fontSize: '15px',
      background: '#fff'
    },
    primaryButton: {
      width: '100%',
      padding: '14px',
      border: 'none',
      borderRadius: '9px',
      background: '#c99b3b',
      color: '#102c4c',
      fontWeight: 'bold',
      fontSize: '16px',
      cursor: 'pointer'
    },
    secondaryButton: {
      padding: '12px 18px',
      border: 'none',
      borderRadius: '8px',
      background: '#c99b3b',
      color: '#102c4c',
      fontWeight: 'bold',
      cursor: 'pointer',
      margin: '5px'
    },
    footer: {
      background: '#092c55',
      color: '#fff',
      textAlign: 'center',
      padding: '22px 12px',
      marginTop: '35px',
      lineHeight: '1.8'
    }
  };

  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <div style={styles.logo}>إنجاز</div>
        <p style={styles.slogan}>من السودان إلى العالم</p>
      </header>

      <nav style={styles.nav}>
        <button style={styles.navButton} onClick={() => goTo('home')}>
          الرئيسية
        </button>
        <button style={styles.navButton} onClick={() => goTo('services')}>
          الخدمات
        </button>
        <button style={styles.navButton} onClick={() => goTo('request')}>
          اطلب خدمة
        </button>
        <button style={styles.navButton} onClick={() => goTo('requests')}>
          طلباتي
        </button>
        <button style={styles.navButton} onClick={() => goTo('contact')}>
          تواصل معنا
        </button>
      </nav>

      <main style={styles.content}>
        {page === 'home' && (
          <>
            <section style={styles.hero}>
              <h1>مرحباً بك في منصة إنجاز</h1>
              <p>
                وجهتك للخدمات الإلكترونية والخدمات المتنوعة
                في مكان واحد.
              </p>
              <p>نسعى لربط العملاء بمقدمي الخدمات في السودان والعالم.</p>
              <button
                style={styles.secondaryButton}
                onClick={() => goTo('services')}
              >
                استكشف الخدمات
              </button>
              <button
                style={styles.secondaryButton}
                onClick={() => goTo('request')}
              >
                ابدأ طلبك الآن
              </button>
            </section>

            <h2 style={styles.heading}>خدماتنا</h2>
            <div style={styles.serviceGrid}>
              {services.slice(0, 6).map((item) => (
                <div key={item.name} style={styles.serviceCard}>
                  <div style={{ fontSize: '30px' }}>{item.icon}</div>
                  <h3>{item.name}</h3>
                  <p>{item.desc}</p>
                </div>
              ))}
            </div>

            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <button
                style={styles.secondaryButton}
                onClick={() => goTo('services')}
              >
                عرض جميع الخدمات
              </button>
            </div>
          </>
        )}

        {page === 'services' && (
          <>
            <h2 style={styles.heading}>مجالات خدمات إنجاز</h2>
            <div style={styles.serviceGrid}>
              {services.map((item) => (
                <div key={item.name} style={styles.serviceCard}>
                  <div style={{ fontSize: '32px' }}>{item.icon}</div>
                  <h3>{item.name}</h3>
                  <p>{item.desc}</p>
                  <button
                    style={styles.secondaryButton}
                    onClick={() => {
                      setService(item.name);
                      goTo('request');
                    }}
                  >
                    اطلب هذه الخدمة
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {page === 'request' && (
          <>
            <h2 style={styles.heading}>تقديم طلب خدمة</h2>
            <div style={styles.card}>
              <form onSubmit={submitRequest}>
                <label>الاسم الكامل</label>
                <input
                  style={styles.input}
                  type="text"
                  placeholder="أدخل اسمك"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                />

                <label>رقم الهاتف</label>
                <input
                  style={styles.input}
                  type="tel"
                  placeholder="أدخل رقم الهاتف"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  required
                />

                <label>اختر الخدمة</label>
                <select
                  style={styles.input}
                  value={service}
                  onChange={(event) => setService(event.target.value)}
                  required
                >
                  <option value="">-- اختر الخدمة المطلوبة --</option>
                  {services.map((item) => (
                    <option key={item.name} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>

                <label>تفاصيل الطلب</label>
                <textarea
                  style={{ ...styles.input, minHeight: '110px' }}
                  placeholder="اكتب تفاصيل طلبك هنا"
                  value={details}
                  onChange={(event) => setDetails(event.target.value)}
                />

                <p style={{ fontSize: '13px', color: '#68778a' }}>
                  لا ترسل كلمات المرور أو بيانات الحسابات المصرفية أو صور
                  المستندات الحساسة عبر هذا النموذج التجريبي.
                </p>

                <button type="submit" style={styles.primaryButton}>
                  إرسال الطلب
                </button>
              </form>
            </div>
          </>
        )}

        {page === 'requests' && (
          <>
            <h2 style={styles.heading}>طلباتي</h2>

            {requests.length === 0 ? (
              <div style={styles.card}>
                <p style={{ textAlign: 'center' }}>
                  لا توجد طلبات مسجلة حالياً.
                </p>
                <button
                  style={styles.primaryButton}
                  onClick={() => goTo('request')}
                >
                  تقديم طلب جديد
                </button>
              </div>
            ) : (
              requests.map((item) => (
                <div key={item.id} style={styles.card}>
                  <h3>{item.service}</h3>
                  <p><strong>الاسم:</strong> {item.name}</p>
                  <p><strong>الهاتف:</strong> {item.phone}</p>
                  <p><strong>التاريخ:</strong> {item.date}</p>
                  <p><strong>التفاصيل:</strong> {item.details || 'لا توجد تفاصيل إضافية'}</p>
                  <p style={{ color: '#b17c20' }}>الحالة: طلب مسجل محلياً</p>
                </div>
              ))
            )}
          </>
        )}

        {page === 'contact' && (
          <>
            <h2 style={styles.heading}>تواصل معنا</h2>
            <div style={styles.card}>
              <h3>نحن هنا لمساعدتك</h3>
              <p>يمكنك التواصل معنا عبر واتساب على أحد الرقمين التاليين:</p>

              <button
                style={styles.primaryButton}
                onClick={() => openWhatsApp('249963932268')}
              >
                واتساب: 0963932268
              </button>

              <div style={{ height: '12px' }} />

              <button
                style={styles.primaryButton}
                onClick={() => openWhatsApp('249125506969')}
              >
                واتساب: 0125506969
              </button>
            </div>
          </>
        )}
      </main>

      <footer style={styles.footer}>
        <h2 style={{ color: '#e4bd66', margin: '0 0 8px' }}>إنجاز ENGAZ</h2>
        <p>من السودان إلى العالم</p>
        <p>منصة تهدف إلى تسهيل الوصول إلى الخدمات.</p>
        <p>© {new Date().getFullYear()} إنجاز - جميع الحقوق محفوظة</p>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
