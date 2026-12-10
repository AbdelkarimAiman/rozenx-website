(function () {
  var root = document.documentElement;
  var theme = "system";
  var locale = /^ar/i.test(navigator.language) ? "ar" : "en";
  var reduced = false;
  try {
    var storedTheme = localStorage.getItem("rozenx-theme");
    if (storedTheme === "light" || storedTheme === "dark") theme = storedTheme;
    var storedLocale = localStorage.getItem("rozenx-locale");
    if (storedLocale === "en" || storedLocale === "ar") locale = storedLocale;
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
