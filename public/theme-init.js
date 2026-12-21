(function () {
  var root = document.documentElement;
  var theme = "system";
  var cookieMatch = document.cookie.match(/(?:^|;\s*)rozenx-locale=(en|ar)(?:;|$)/);
  var locale = cookieMatch ? cookieMatch[1] : /^ar/i.test(navigator.language) ? "ar" : "en";
  var reduced = false;
  try {
    var storedTheme = localStorage.getItem("rozenx-theme");
    if (storedTheme === "light" || storedTheme === "dark") theme = storedTheme;
    var storedLocale = localStorage.getItem("rozenx-locale");
    if (storedLocale === "en" || storedLocale === "ar") {
      locale = storedLocale;
      if (!cookieMatch) {
        var secure = location.protocol === "https:" ? "; Secure" : "";
        document.cookie =
          "rozenx-locale=" + storedLocale + "; Path=/; Max-Age=31536000; SameSite=Lax" + secure;
      }
    }
    reduced = localStorage.getItem("rozenx-reduced-motion") === "true";
  } catch (_) {}
  root.classList.toggle(
    "dark",
    theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches),
  );
  root.lang = locale;
  root.dir = locale === "ar" ? "rtl" : "ltr";
  root.dataset.reducedMotion = String(reduced);
})();
