// The public site and the authenticated console have independent styles and entry points.
if (location.pathname === "/" || location.pathname === "/index.html") {
  void import("./landing/main");
} else {
  void import("./main");
}
