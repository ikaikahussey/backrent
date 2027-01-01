import { useState, useEffect } from "react";
import App from "./App.jsx";
import Overview from "./pages/Overview.jsx";
import Resolution from "./pages/Resolution.jsx";
import SignOn from "./pages/SignOn.jsx";
import { OFFICE } from "./content/office.js";

var ROUTES = [
  { path: "/", label: "Overview", title: "Back rent on Crown and Government lands" },
  { path: "/resolution", label: "Draft resolution", title: "Draft concurrent resolution" },
  { path: "/sign-on", label: "Sign on", title: "Sign on to the resolution" },
  { path: "/accounting", label: "The accounting", title: "The accounting" },
];

function normalize(p) { var q = p.replace(/\/+$/, ""); return q === "" ? "/" : q; }

export default function Site() {
  var [path, setPath] = useState(normalize(window.location.pathname));

  useEffect(function () {
    var onPop = function () { setPath(normalize(window.location.pathname)); };
    window.addEventListener("popstate", onPop);
    return function () { window.removeEventListener("popstate", onPop); };
  }, []);

  var route = ROUTES.find(function (r) { return r.path === path; });

  useEffect(function () {
    document.title = (route ? route.title : "Page not found") + " | Office of " + OFFICE.member;
  }, [path]);

  var go = function (to) {
    return function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      if (to !== path) { history.pushState(null, "", to); setPath(to); }
      window.scrollTo(0, 0);
    };
  };

  var page;
  if (path === "/") page = <Overview go={go} />;
  else if (path === "/resolution") page = <Resolution go={go} />;
  else if (path === "/sign-on") page = <SignOn go={go} />;
  else if (path === "/accounting") page = <App />;
  else page = (
    <div className="page"><h1>Page not found</h1><p>This address does not match a page on this site. <a href="/" onClick={go("/")}>Return to the overview</a>.</p></div>
  );

  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <header className="masthead">
        <div className="office-band">
          <div className="wrap office-band-inner">
            <span className="office-name">Office of {OFFICE.member}</span>
            <span className="office-district">{OFFICE.district}, {OFFICE.chamber}</span>
          </div>
        </div>
        <div className="wrap masthead-main">
          <a className="site-title" href="/" onClick={go("/")}>Back rent on Crown and Government lands</a>
          <nav aria-label="Site">
            <ul className="site-nav">
              {ROUTES.map(function (r) {
                return <li key={r.path}><a href={r.path} onClick={go(r.path)} aria-current={r.path === path ? "page" : undefined}>{r.label}</a></li>;
              })}
            </ul>
          </nav>
        </div>
      </header>

      <main id="main">{page}</main>

      <footer className="site-footer">
        <div className="wrap footer-grid">
          <address>
            <strong>Office of {OFFICE.member}</strong><br />
            {OFFICE.district}: {OFFICE.districtAreas}<br />
            {OFFICE.addressLines.map(function (l, i) { return <span key={i}>{l}<br /></span>; })}
          </address>
          <div>
            <p>Phone <a href={"tel:+1" + OFFICE.phone.replace(/-/g, "")}>{OFFICE.phone}</a><br />
              Email <a href={"mailto:" + OFFICE.email}>{OFFICE.email}</a></p>
            <p>The resolution on this site is a draft for public comment that has not been introduced, and its figures are estimates under review.</p>
            <p>Corrections are welcome by email or as a <a href={OFFICE.repo}>pull request</a>.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
