import React, { useEffect, useState } from 'react';
createRoot(document.getElementById('root')).render(<App />);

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

                <p>الاسم: {r.name}</p>

                <p>الهاتف: {r.phone}</p>

                <small>الحالة: {r.status}</small>

                <small>
                  رقم الطلب: {String(r.id).slice(-6)}
                </small>

                {r.details && (
                  <p>التفاصيل: {r.details}</p>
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

                <p>الاسم: {trackedRequest.name}</p>

                <p>الحالة: {trackedRequest.status}</p>

                <p>
                  رقم الطلب:
                  {String(trackedRequest.id).slice(-6)}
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
