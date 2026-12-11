ame}</b>
                <small>{p.status}</small>
              </artic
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
