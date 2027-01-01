import { useState } from "react";
import { SIGNATORIES } from "../content/signatories.js";
import { OFFICE } from "../content/office.js";

var EMPTY = { sign_as: "Individual", name: "", organization: "", title: "", community: "", email: "", list_publicly: true, comment: "", "bot-field": "" };

export default function SignOn(props) {
  var go = props.go;
  var [f, setF] = useState(EMPTY);
  var [state, setState] = useState("idle"); // idle | sending | sent | failed
  var [problems, setProblems] = useState({});
  var isOrg = f.sign_as === "Organization";

  var set = function (k) { return function (e) { var v = e.target.type === "checkbox" ? e.target.checked : e.target.value; setF(Object.assign({}, f, { [k]: v })); }; };

  var submit = function (e) {
    e.preventDefault();
    var p = {};
    if (!f.name.trim()) p.name = "Enter your name.";
    if (isOrg && !f.organization.trim()) p.organization = "Enter the organization's name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) p.email = "Enter an email address, for example name@example.org.";
    setProblems(p);
    if (Object.keys(p).length) { var first = document.getElementById("f-" + Object.keys(p)[0]); if (first) first.focus(); return; }
    setState("sending");
    var body = new URLSearchParams(Object.assign({ "form-name": "sign-on" }, f, { list_publicly: f.list_publicly ? "yes" : "no" })).toString();
    fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); setState("sent"); })
      .catch(function () { setState("failed"); });
  };

  var orgs = SIGNATORIES.filter(function (s) { return s.type === "organization"; });
  var people = SIGNATORIES.filter(function (s) { return s.type !== "organization"; });

  return (
    <div className="page">
      <h1>Sign on to the resolution</h1>
      <p className="lede">Add your name, or your organization's, in support of the <a href="/resolution" onClick={go("/resolution")}>draft concurrent resolution</a> demanding an accounting and payment of back rent on Crown and Government lands.</p>

      {state === "sent" ? (
        <div className="notice" role="status">
          <h2>Your sign-on was received</h2>
          <p>Thank you, {f.name.trim()}. This office reviews each sign-on before listing it{f.list_publicly ? "" : ", and because you asked not to be listed publicly, your name will not appear"}.</p>
          <p><a href="/resolution" onClick={go("/resolution")}>Return to the resolution</a></p>
        </div>
      ) : (
        <form className="signon" name="sign-on" method="POST" onSubmit={submit} noValidate>
          <input type="hidden" name="form-name" value="sign-on" />
          <p className="hp" aria-hidden="true"><label>Leave this field empty <input name="bot-field" tabIndex={-1} autoComplete="off" value={f["bot-field"]} onChange={set("bot-field")} /></label></p>

          <fieldset>
            <legend>I am signing as</legend>
            <label className="choice"><input type="radio" name="sign_as" value="Individual" checked={!isOrg} onChange={set("sign_as")} /> An individual</label>
            <label className="choice"><input type="radio" name="sign_as" value="Organization" checked={isOrg} onChange={set("sign_as")} /> An organization</label>
          </fieldset>

          <div className="field">
            <label htmlFor="f-name">{isOrg ? "Your name (the person signing for the organization)" : "Your name"}</label>
            <input id="f-name" name="name" autoComplete="name" value={f.name} onChange={set("name")} aria-invalid={!!problems.name} aria-describedby={problems.name ? "e-name" : undefined} />
            {problems.name && <p className="error" id="e-name">{problems.name}</p>}
          </div>

          <div className="field">
            <label htmlFor="f-organization">{isOrg ? "Organization" : "Organization or affiliation (optional)"}</label>
            <input id="f-organization" name="organization" autoComplete="organization" value={f.organization} onChange={set("organization")} aria-invalid={!!problems.organization} aria-describedby={problems.organization ? "e-organization" : undefined} />
            {problems.organization && <p className="error" id="e-organization">{problems.organization}</p>}
          </div>

          {isOrg && <div className="field">
            <label htmlFor="f-title">Your title or role</label>
            <input id="f-title" name="title" autoComplete="organization-title" value={f.title} onChange={set("title")} />
          </div>}

          <div className="field">
            <label htmlFor="f-community">Community and island (optional)</label>
            <input id="f-community" name="community" value={f.community} onChange={set("community")} />
          </div>

          <div className="field">
            <label htmlFor="f-email">Email</label>
            <p className="hint" id="h-email">Your email is not published; this office uses it to confirm your sign-on and to contact you about this resolution.</p>
            <input id="f-email" name="email" type="email" autoComplete="email" value={f.email} onChange={set("email")} aria-invalid={!!problems.email} aria-describedby={"h-email" + (problems.email ? " e-email" : "")} />
            {problems.email && <p className="error" id="e-email">{problems.email}</p>}
          </div>

          <div className="field">
            <label htmlFor="f-comment">Comment (optional)</label>
            <textarea id="f-comment" name="comment" rows={4} value={f.comment} onChange={set("comment")} />
          </div>

          <label className="choice"><input type="checkbox" name="list_publicly" checked={f.list_publicly} onChange={set("list_publicly")} /> List {isOrg ? "the organization" : "my name"} publicly on this page</label>

          {state === "failed" && <p className="error" role="alert">Your sign-on was not sent, so please check your connection and try again, or email <a href={"mailto:" + OFFICE.email}>{OFFICE.email}</a>.</p>}
          <p><button className="button" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Sign on"}</button></p>
        </form>
      )}

      <section aria-labelledby="signers">
        <h2 id="signers">Who has signed</h2>
        {SIGNATORIES.length === 0 ? (
          <p>No names are listed yet because this office reviews each sign-on before it appears here.</p>
        ) : (
          <div>
            {orgs.length > 0 && <div><h3>Organizations ({orgs.length})</h3><ul className="signers">{orgs.map(function (s, i) { return <li key={i}>{s.organization || s.name}{s.community ? ", " + s.community : ""}</li>; })}</ul></div>}
            {people.length > 0 && <div><h3>Individuals ({people.length})</h3><ul className="signers">{people.map(function (s, i) { return <li key={i}>{s.name}{s.organization ? ", " + s.organization : ""}{s.community ? ", " + s.community : ""}</li>; })}</ul></div>}
          </div>
        )}
      </section>
    </div>
  );
}
