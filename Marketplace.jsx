import React, { useEffect, useMemo, useState } from "react";
import { createMarketplaceListing, fetchMarketplaceListings, fetchPublishedMarketplaceListings, getCurrentSession, isSupabaseConfigured, saveMarketplaceContact, signInWithEmail, signOut, signUpWithEmail, uploadMarketplaceListingMedia } from "./src/lib/supabaseMarketplace.js";

const MARKET_STORAGE_KEY = "engaz_marketplace_submissions_v1";

const initialForm = {
  kind: "vehicle",
  title: "",
  city: "الدامر",
  price: "",
  contact: "",
  details: "",
  make: "",
  model: "",
  year: "",
  vehicleType: "صالون",
  transmission: "أوتوماتيك",
  shopCategory: "مواد غذائية",
  address: "",
};

function readMarketSubmissions() {
  try {
    const value = localStorage.getItem(MARKET_STORAGE_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const styles = `
.engaz-market { color:#172b4d; }
.engaz-market * { box-sizing:border-box; }
.engaz-market .market-intro { background:linear-gradient(135deg,#102b50,#24527f);color:#fff;padding:22px;border-radius:16px;border-bottom:4px solid #d6ad55;margin-bottom:18px; }
.engaz-market .market-intro h2 { color:#f0ca75;margin:0 0 8px; }
.engaz-market .market-intro p { line-height:1.8;margin:0;color:#f3f6fb; }
.engaz-market .market-tabs { display:flex;flex-wrap:wrap;gap:8px;margin:16px 0; }
.engaz-market .market-tabs button { border:1px solid #d8e0ec;background:#fff;color:#102b50;border-radius:10px;padding:10px 14px;font-weight:700; }
.engaz-market .market-tabs button.active { background:#102b50;color:#fff;border-color:#102b50; }
.engaz-market .market-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px; }
.engaz-market .market-field { display:grid;gap:6px;min-width:0; }
.engaz-market .market-field label { font-weight:700;font-size:14px; }
.engaz-market .market-field input,.engaz-market .market-field select,.engaz-market .market-field textarea { width:100%;min-width:0;padding:12px;border:1px solid #cbd5e1;border-radius:9px;font:inherit;background:#fff;color:#172b4d; }
.engaz-market .market-field textarea { min-height:95px;resize:vertical; }
.engaz-market .market-full { grid-column:1/-1; }
.engaz-market .market-submit { margin-top:14px;background:#c69b45;color:#102b50;border:0;border-radius:10px;padding:13px 18px;font:inherit;font-weight:800;width:100%; }
.engaz-market .market-note { background:#fff8e8;border:1px solid #ead7a8;border-right:4px solid #c69b45;border-radius:10px;padding:12px;line-height:1.8;font-size:13px;margin:14px 0; }
.engaz-market .market-count { display:flex;justify-content:space-between;align-items:center;gap:10px;background:#f1f5f9;padding:13px;border-radius:10px;margin:14px 0; }
.engaz-market .market-submission { border:1px solid #e1e7f0;border-right:4px solid #c69b45;border-radius:12px;padding:14px;margin:10px 0;background:#fff; }
.engaz-market .market-submission h3 { margin:0 0 8px;color:#102b50; }
.engaz-market .market-submission p { margin:5px 0;line-height:1.7;overflow-wrap:anywhere; }
.engaz-market .market-photo-gallery { display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:10px 0; }\n.engaz-market .market-photo-gallery img { width:100%;height:120px;object-fit:cover;border-radius:10px;border:1px solid #d8e0ec;background:#f1f5f9; }\n.engaz-market .market-status { display:inline-block;background:#fff2cf;color:#79530b;border-radius:20px;padding:4px 10px;font-size:12px;font-weight:700;margin:5px 0; }
.engaz-market .market-empty { text-align:center;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:12px;padding:22px;color:#64748b;line-height:1.8; }
@media(max-width:560px){.engaz-market .market-grid{grid-template-columns:1fr}.engaz-market .market-full{grid-column:auto}}
`;

export default function Marketplace() {
  const [kind, setKind] = useState("vehicle");
  const [form, setForm] = useState(initialForm);
  const [submissions, setSubmissions] = useState(readMarketSubmissions);
  const [remoteListings, setRemoteListings] = useState([]);
  const [publishedListings, setPublishedListings] = useState([]);
  const [catalogueBusy, setCatalogueBusy] = useState(true);
  const [session, setSession] = useState(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMode, setAuthMode] = useState("signin");
  const [authBusy, setAuthBusy] = useState(false);
  const [pendingContactRetry, setPendingContactRetry] = useState(null);
  const [contactRetryBusy, setContactRetryBusy] = useState(false);
  const [selectedMedia, setSelectedMedia] = useState([]);
  const [pendingMediaRetry, setPendingMediaRetry] = useState(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [listingBusy, setListingBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isSupabaseConfigured()) return;
      try {
        const current = await getCurrentSession();
        if (!active) return;
        setSession(current);
        if (current) setRemoteListings(await fetchMarketplaceListings());
      } catch (error) {
        if (active) setNotice(error.message || "تعذر تحميل إعلانات السوق.");
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!isSupabaseConfigured()) {
        setCatalogueBusy(false);
        return;
      }
      try {
        const listings = await fetchPublishedMarketplaceListings();
        if (active) setPublishedListings(listings);
      } catch (error) {
        if (active) setNotice(error.message || "تعذر تحميل الإعلانات المنشورة.");
      } finally {
        if (active) setCatalogueBusy(false);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(MARKET_STORAGE_KEY, JSON.stringify(submissions));
    } catch {
      setNotice("تعذر حفظ طلب الإضافة على هذا الجهاز. تحقق من مساحة التخزين.");
    }
  }, [submissions]);

  const ownSubmissions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ar");
    return submissions.filter((item) => {
      const matchesKind = item.kind === kind;
      const haystack = [item.title, item.city, item.make, item.model, item.shopCategory]
        .filter(Boolean).join(" ").toLocaleLowerCase("ar");
      return matchesKind && (!query || haystack.includes(query));
    });
  }, [submissions, kind, search]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function changeKind(nextKind) {
    setKind(nextKind);
    setForm((current) => ({ ...initialForm, kind: nextKind, city: current.city || "الدامر" }));
    setSearch("");
    setNotice("");
  }

  async function handleAuth(event) {
    event.preventDefault();
    if (!isSupabaseConfigured()) {
      setNotice("لم يتم إعداد VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY في إعدادات البناء.");
      return;
    }
    if (!authEmail.trim() || authPassword.length < 8) {
      setNotice("أدخل بريداً إلكترونياً وكلمة مرور من 8 أحرف على الأقل.");
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === "signup") {
        const result = await signUpWithEmail(authEmail.trim(), authPassword);
        if (result.access_token) {
          const current = await getCurrentSession();
          setSession(current);
          setRemoteListings(await fetchMarketplaceListings());
          setNotice("تم إنشاء الحساب وتسجيل الدخول بنجاح.");
        } else {
          setNotice("تم إنشاء الحساب. راجع بريدك الإلكتروني لتأكيده، ثم سجّل الدخول.");
          setAuthMode("signin");
        }
      } else {
        await signInWithEmail(authEmail.trim(), authPassword);
        const current = await getCurrentSession();
        setSession(current);
        setRemoteListings(await fetchMarketplaceListings());
        setNotice("تم تسجيل الدخول بنجاح.");
      }
    } catch (error) {
      setNotice(error.message || "تعذر إكمال تسجيل الدخول.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    setSession(null);
    setRemoteListings([]);
    setPendingContactRetry(null);
    setNotice("تم تسجيل الخروج من سوق إنجاز.");
  }

  async function retryPrivateContact() {
    if (!pendingContactRetry) return;
    setContactRetryBusy(true);
    try {
      await saveMarketplaceContact(pendingContactRetry.listingId, pendingContactRetry.contactText);
      setPendingContactRetry(null);
      setNotice("تم حفظ وسيلة التواصل الخاصة بنجاح. الإعلان ما زال قيد المراجعة ولن يظهر للعامة قبل الاعتماد والنشر.");
    } catch (error) {
      setNotice(error.message || "لم تنجح إعادة المحاولة. بيانات التواصل ما زالت محفوظة مؤقتاً في هذه الشاشة.");
    } finally {
      setContactRetryBusy(false);
    }
  }

  async function retryMarketplaceMedia() {
    if (!pendingMediaRetry) return;
    setMediaBusy(true);
    try {
      const result = await uploadMarketplaceListingMedia(
        pendingMediaRetry.listingId,
        pendingMediaRetry.files,
      );
      if (result.failedFiles.length) {
        setPendingMediaRetry({ ...pendingMediaRetry, files: result.failedFiles });
        setNotice(`تم رفع ${result.uploaded} صورة، وما زالت ${result.failedFiles.length} صورة تحتاج إعادة المحاولة.`);
      } else {
        setPendingMediaRetry(null);
        setNotice(`اكتمل رفع ${result.uploaded} صورة إلى التخزين الخاص. الصور لا تظهر للعامة قبل اعتماد الإعلان ونشره.`);
      }
    } catch (error) {
      setNotice(error.message || "تعذرت إعادة محاولة رفع الصور.");
    } finally {
      setMediaBusy(false);
    }
  }

  async function submitListing(event) {
    event.preventDefault();
    const title = form.title.trim();
    const city = form.city.trim();
    const details = form.details.trim();

    if (!title || !city || !details) {
      setNotice("أكمل الاسم أو العنوان والمدينة والتفاصيل المطلوبة.");
      return;
    }
    if (kind === "vehicle" && (!form.make.trim() || !form.model.trim() || !form.year)) {
      setNotice("أدخل ماركة المركبة والموديل وسنة الصنع.");
      return;
    }
    if (kind === "shop" && !form.shopCategory.trim()) {
      setNotice("اختر نشاط المحل التجاري.");
      return;
    }

    const record = {
      id: `MKT-${Date.now().toString().slice(-9)}`,
      kind,
      title,
      city,
      price: form.price.trim(),
      contact: form.contact.trim(),
      details,
      make: form.make.trim(),
      model: form.model.trim(),
      year: form.year,
      vehicleType: form.vehicleType,
      transmission: form.transmission,
      shopCategory: form.shopCategory,
      address: form.address.trim(),
      status: "قيد المراجعة",
      createdAt: new Date().toLocaleString("ar-SD"),
    };

    if (selectedMedia.length > 5) {
      setNotice("يمكن إرفاق خمس صور كحد أقصى للإعلان.");
      return;
    }
    if (selectedMedia.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024)) {
      setNotice("اختر صور JPG أو PNG أو WEBP، على ألا يتجاوز حجم الصورة 10 ميجابايت.");
      return;
    }

    if (!isSupabaseConfigured()) {
      setNotice("اتصال Supabase غير مهيأ بعد. لم نرسل بياناتك ولم نحفظ هذا الإعلان محلياً.");
      return;
    }
    if (!session?.user?.id) {
      setNotice("سجّل الدخول أو أنشئ حساباً أولاً قبل إرسال الإعلان.");
      return;
    }
    setListingBusy(true);
    try {
      const saved = await createMarketplaceListing(record);
      const listing = saved.listing;
      setRemoteListings((current) => [{
        id: listing.id,
        listing_type: listing.listing_type,
        title: listing.title,
        city: listing.city,
        status: listing.status,
        created_at: listing.created_at,
      }, ...current]);
      setForm({ ...initialForm, kind, city: "الدامر" });
      setPendingContactRetry(!saved.contactSaved && record.contact
        ? { listingId: listing.id, contactText: record.contact }
        : null);
      setSelectedMedia([]);
      let mediaMessage = "";
      if (selectedMedia.length) {
        setMediaBusy(true);
        try {
          const mediaResult = await uploadMarketplaceListingMedia(listing.id, selectedMedia);
          if (mediaResult.failedFiles.length) {
            setPendingMediaRetry({ listingId: listing.id, files: mediaResult.failedFiles });
            mediaMessage = ` تم رفع ${mediaResult.uploaded} صورة، وتعذر رفع ${mediaResult.failedFiles.length} صورة؛ يمكنك إعادة المحاولة.`;
          } else {
            mediaMessage = ` تم رفع ${mediaResult.uploaded} صورة إلى التخزين الخاص.`;
          }
        } catch (mediaError) {
          setPendingMediaRetry({ listingId: listing.id, files: selectedMedia });
          mediaMessage = ` تم حفظ الإعلان، لكن رفع الصور تعثر: ${mediaError.message || "خطأ غير معروف"}.`;
        } finally {
          setMediaBusy(false);
        }
      }
      setNotice((saved.contactSaved
        ? "وصل إعلانك إلى خوادم إنجاز بنجاح، وبيانات التواصل محفوظة في سجل خاص. الإعلان قيد المراجعة ولن يظهر للعامة قبل الاعتماد والنشر."
        : "تم حفظ الإعلان، لكن تعذر حفظ وسيلة التواصل الخاصة. استخدم زر إعادة المحاولة أدناه؛ لن نكرر إنشاء الإعلان.")
        + mediaMessage);
    } catch (error) {
      setNotice(error.message || "تعذر إرسال الإعلان إلى إنجاز.");
    } finally {
      setListingBusy(false);
    }
  }

  return (
    <section className="engaz-market" aria-labelledby="engaz-market-title">
      <style>{styles}</style>
      <div className="market-intro">
        <h2 id="engaz-market-title">سوق إنجاز</h2>
        <p>دلالة السيارات والمحلات التجارية في مكان واحد. نبدأ بالدامر وعطبرة، ثم نتوسع تدريجياً.</p>
      </div>

      <section aria-labelledby="market-public-title" className="panel">
        <h3 id="market-public-title">الإعلانات المنشورة في سوق إنجاز</h3>
        <p className="muted">تظهر هنا الإعلانات التي اعتمدها فريق إنجاز ونشرها فقط. بيانات التواصل الخاصة لا تُعرض ضمن بطاقة الإعلان.</p>
        <div className="market-count">
          <strong>الإعلانات المتاحة للجميع</strong>
          <strong>{publishedListings.length}</strong>
        </div>
        {catalogueBusy ? (
          <div className="market-empty" role="status">جارٍ تحميل الإعلانات المنشورة...</div>
        ) : publishedListings.length ? publishedListings
          .filter((item) => {
            const query = search.trim().toLocaleLowerCase("ar");
            const haystack = [item.title, item.city, item.vehicle_make, item.vehicle_model, item.shop_category, item.details]
              .filter(Boolean).join(" ").toLocaleLowerCase("ar");
            return !query || haystack.includes(query);
          })
          .map((item) => (
            <article className="market-submission" key={item.id}>
              <h3>{item.title}</h3>
              <span className="market-status">منشور ومعتمد</span>
              {item.media?.length > 0 && (
                <div className="market-photo-gallery" aria-label="صور الإعلان">
                  {item.media.map((photo, index) => (
                    <img
                      key={photo.id}
                      src={photo.url}
                      alt={`صورة ${index + 1} من إعلان ${item.title}`}
                      loading="lazy"
                      decoding="async"
                    />
                  ))}
                </div>
              )}
              <p>المدينة: {item.city} · {item.listing_type === "vehicle" ? "دلالة سيارات" : "محل تجاري"}</p>
              {item.listing_type === "vehicle" ? (
                <p>{[item.vehicle_make, item.vehicle_model, item.vehicle_year, item.vehicle_type, item.transmission].filter(Boolean).join(" · ")}</p>
              ) : (
                <p>النشاط: {item.shop_category || "غير محدد"} · العنوان: {item.shop_address || "لم يحدد"}</p>
              )}
              {item.price_text && <p>السعر: {item.price_text}</p>}
              <p>{item.details}</p>
              <small>تاريخ النشر: {item.created_at ? new Date(item.created_at).toLocaleDateString("ar-SD") : "—"}</small>
            </article>
          )) : (
            <div className="market-empty">لا توجد إعلانات منشورة حالياً. الإعلانات الجديدة تمر بالمراجعة قبل ظهورها هنا.</div>
          )}
      </section>

      <div className="market-tabs" role="tablist" aria-label="نوع طلب الإضافة">
        <button type="button" className={kind === "vehicle" ? "active" : ""} onClick={() => changeKind("vehicle")} role="tab" aria-selected={kind === "vehicle"}>🚗 دلالة السيارات</button>
        <button type="button" className={kind === "shop" ? "active" : ""} onClick={() => changeKind("shop")} role="tab" aria-selected={kind === "shop"}>🏪 المحلات التجارية</button>
      </div>

      {notice && <div className="market-note" role="status">{notice}</div>}
      {pendingContactRetry && (
        <div className="market-note">
          <strong>وسيلة التواصل لم تُحفظ بعد.</strong>
          <p>احتفظنا بها مؤقتاً في هذه الشاشة. أعد المحاولة لحفظها في السجل الخاص للإعلان رقم {pendingContactRetry.listingId}.</p>
          <button type="button" onClick={retryPrivateContact} disabled={contactRetryBusy}>
            {contactRetryBusy ? "جارٍ إعادة المحاولة..." : "إعادة حفظ وسيلة التواصل"}
          </button>
        </div>
      )}

      {pendingMediaRetry && (
        <div className="market-note">
          <strong>هناك صور لم يكتمل رفعها.</strong>
          <p>الإعلان رقم {pendingMediaRetry.listingId} محفوظ وقيد المراجعة. أعد محاولة رفع الصور المتبقية.</p>
          <button type="button" onClick={retryMarketplaceMedia} disabled={mediaBusy}>
            {mediaBusy ? "جارٍ رفع الصور..." : `إعادة رفع ${pendingMediaRetry.files.length} صورة`}
          </button>
        </div>
      )}

      <div className="market-note">
        <strong>حالة الربط:</strong> {isSupabaseConfigured() ? "إعدادات Supabase موجودة." : "بانتظار إضافة إعدادات Supabase إلى بيئة البناء."}
        {session?.user?.email ? <span> الحساب الحالي: {session.user.email}</span> : null}
      </div>
      {session?.user ? (
        <div className="market-count">
          <strong>تم توثيق حسابك عبر Supabase</strong>
          <button type="button" onClick={handleSignOut}>تسجيل الخروج</button>
        </div>
      ) : (
        <div className="panel">
          <h3>{authMode === "signup" ? "إنشاء حساب جديد" : "تسجيل الدخول"}</h3>
          <p className="muted">يلزم حساب موثق لإرسال إعلان إلى قائمة مراجعة إنجاز.</p>
          <form onSubmit={handleAuth}>
            <div className="market-grid">
              <div className="market-field market-full">
                <label htmlFor="market-auth-email">البريد الإلكتروني</label>
                <input id="market-auth-email" type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required />
              </div>
              <div className="market-field market-full">
                <label htmlFor="market-auth-password">كلمة المرور</label>
                <input id="market-auth-password" type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} minLength={8} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} required />
              </div>
            </div>
            <button className="market-submit" type="submit" disabled={authBusy}>{authBusy ? "جارٍ التنفيذ..." : authMode === "signup" ? "إنشاء الحساب" : "تسجيل الدخول"}</button>
          </form>
          <button type="button" onClick={() => setAuthMode((value) => value === "signup" ? "signin" : "signup")}>
            {authMode === "signup" ? "لديك حساب؟ تسجيل الدخول" : "مستخدم جديد؟ إنشاء حساب"}
          </button>
        </div>
      )}

      <div className="panel">
        <h3>{kind === "vehicle" ? "طلب إضافة إعلان سيارة" : "طلب تسجيل محل تجاري"}</h3>
        <p className="muted">أرسل بيانات أولية للمراجعة في هذه النسخة التجريبية.</p>
        <form onSubmit={submitListing}>
          <div className="market-grid">
            <div className="market-field market-full">
              <label htmlFor="market-title">{kind === "vehicle" ? "عنوان الإعلان" : "اسم المحل التجاري"}</label>
              <input id="market-title" name="title" value={form.title} onChange={updateField} maxLength={90} required placeholder={kind === "vehicle" ? "مثال: تويوتا كورولا" : "اسم النشاط التجاري"} />
            </div>

            {kind === "vehicle" ? (
              <>
                <div className="market-field">
                  <label htmlFor="market-make">الماركة</label>
                  <input id="market-make" name="make" value={form.make} onChange={updateField} maxLength={40} required placeholder="تويوتا، هيونداي..." />
                </div>
                <div className="market-field">
                  <label htmlFor="market-model">الموديل</label>
                  <input id="market-model" name="model" value={form.model} onChange={updateField} maxLength={40} required />
                </div>
                <div className="market-field">
                  <label htmlFor="market-year">سنة الصنع</label>
                  <input id="market-year" name="year" type="number" min="1950" max="2027" value={form.year} onChange={updateField} required />
                </div>
                <div className="market-field">
                  <label htmlFor="market-vehicle-type">نوع المركبة</label>
                  <select id="market-vehicle-type" name="vehicleType" value={form.vehicleType} onChange={updateField}>
                    <option>صالون</option><option>دفع رباعي</option><option>بوكس</option><option>حافلة</option><option>شاحنة</option><option>أخرى</option>
                  </select>
                </div>
                <div className="market-field">
                  <label htmlFor="market-transmission">ناقل الحركة</label>
                  <select id="market-transmission" name="transmission" value={form.transmission} onChange={updateField}>
                    <option>أوتوماتيك</option><option>عادي</option><option>غير محدد</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="market-field">
                  <label htmlFor="market-category">نشاط المحل</label>
                  <select id="market-category" name="shopCategory" value={form.shopCategory} onChange={updateField}>
                    <option>مواد غذائية</option><option>ملابس وأحذية</option><option>أجهزة كهربائية</option><option>طاقة شمسية</option><option>قطع غيار</option><option>أثاث منزلي</option><option>مواد بناء</option><option>أخرى</option>
                  </select>
                </div>
                <div className="market-field">
                  <label htmlFor="market-address">العنوان</label>
                  <input id="market-address" name="address" value={form.address} onChange={updateField} maxLength={120} placeholder="الحي أو السوق أو الشارع" />
                </div>
              </>
            )}

            <div className="market-field">
              <label htmlFor="market-city">المدينة</label>
              <input id="market-city" name="city" value={form.city} onChange={updateField} maxLength={50} required placeholder="الدامر أو عطبرة" />
            </div>
            <div className="market-field">
              <label htmlFor="market-price">{kind === "vehicle" ? "السعر بالجنيه (اختياري)" : "نطاق الأسعار (اختياري)"}</label>
              <input id="market-price" name="price" value={form.price} onChange={updateField} maxLength={40} placeholder="يُحدد لاحقاً" />
            </div>
            <div className="market-field market-full">
              <label htmlFor="market-contact">وسيلة التواصل (اختياري)</label>
              <input id="market-contact" name="contact" value={form.contact} onChange={updateField} maxLength={40} placeholder="لن تظهر للعامة في هذه النسخة" />
            </div>
            <div className="market-field market-full">
              <label htmlFor="market-media">صور الإعلان (اختياري)</label>
              <input
                id="market-media"
                key={selectedMedia.length ? "media-selected" : "media-empty"}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(event) => {
                  const files = Array.from(event.target.files || []);
                  if (files.length > 5) {
                    setNotice("يمكن إرفاق خمس صور كحد أقصى.");
                    setSelectedMedia([]);
                    event.target.value = "";
                    return;
                  }
                  if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024)) {
                    setNotice("اختر صور JPG أو PNG أو WEBP، بحجم لا يتجاوز 10 ميجابايت للصورة.");
                    setSelectedMedia([]);
                    event.target.value = "";
                    return;
                  }
                  setSelectedMedia(files);
                  setNotice("");
                }}
              />
              <small>{selectedMedia.length ? `تم اختيار ${selectedMedia.length} صورة. ستبقى خاصة حتى اعتماد الإعلان ونشره.` : "حتى 5 صور؛ JPG أو PNG أو WEBP؛ 10 ميجابايت كحد أقصى للصورة."}</small>
            </div>
            <div className="market-field market-full">
              <label htmlFor="market-details">التفاصيل</label>
              <textarea id="market-details" name="details" value={form.details} onChange={updateField} maxLength={1200} required placeholder="أضف المعلومات التي تساعد فريق المراجعة على فهم الإعلان..." />
            </div>
          </div>
          <button className="market-submit" type="submit" disabled={listingBusy || mediaBusy}>{listingBusy ? "جارٍ حفظ الإعلان..." : mediaBusy ? "جارٍ رفع الصور..." : "حفظ طلب الإضافة"}</button>
        </form>
      </div>

      <div className="market-note">
        <strong>حماية وشفافية:</strong> الإعلانات الجديدة تُرسل إلى خوادم إنجاز بعد تسجيل الدخول وتظل قيد المراجعة حتى اعتمادها ونشرها. السجلات القديمة المحفوظة على هذا الجهاز تبقى محلية ولا تنتقل تلقائياً إلى الخادم. لا تدخل بيانات حساسة في وصف الإعلان، ولا تعتبر المنصة جهة فحص أو ضمان لحالة المركبات أو جودة المنتجات.
      </div>

      <div className="market-count">
        <strong>طلباتك على الخادم والسجلات القديمة بهذا الجهاز</strong>
        <strong>{remoteListings.length + ownSubmissions.length}</strong>
      </div>
      <div className="market-field">
        <label htmlFor="market-search">بحث في الطلبات المحفوظة بهذا المتصفح</label>
        <input id="market-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالاسم أو المدينة أو الماركة" />
      </div>
      {remoteListings.map((item) => (
        <article className="market-submission" key={item.id}>
          <h3>{item.title}</h3>
          <span className="market-status">{item.status === "published" ? "منشور" : item.status === "approved" ? "معتمد" : item.status === "rejected" ? "مرفوض" : "قيد المراجعة"}</span>
          <p>رقم الإعلان: {item.id} · المدينة: {item.city}</p>
          <small>تاريخ الإرسال: {item.created_at ? new Date(item.created_at).toLocaleString("ar-SD") : "—"}</small>
        </article>
      ))}
      {ownSubmissions.length ? ownSubmissions.map((item) => (
        <article className="market-submission" key={item.id}>
          <h3>{item.title}</h3>
          <span className="market-status">{item.status}</span>
          <p>رقم الطلب: {item.id} · المدينة: {item.city}</p>
          {item.kind === "vehicle" ? (
            <p>{item.make} {item.model} · سنة الصنع: {item.year} · {item.vehicleType} · {item.transmission}</p>
          ) : (
            <p>النشاط: {item.shopCategory} · العنوان: {item.address || "لم يحدد"}</p>
          )}
          {item.price && <p>السعر / النطاق: {item.price}</p>}
          <p>{item.details}</p>
          <small>تاريخ الحفظ: {item.createdAt}</small>
        </article>
      )) : (
        <div className="market-empty">لا توجد طلبات إضافة محلية لهذا القسم بعد. يمكنك تسجيل أول إعلان تجريبي من النموذج أعلاه.</div>
      )}
    </section>
  );
}
