import { RESOLUTION as R } from "../content/resolution.js";

export default function Resolution(props) {
  var go = props.go;
  return (
    <div className="page">
      <h1>Draft concurrent resolution</h1>
      <p className="lede">This draft was last revised on {R.revised}, has not been introduced, and is open to comments and corrections.</p>
      <p className="no-print">
        <a className="button" href="/sign-on" onClick={go("/sign-on")}>Sign on to this resolution</a>{" "}
        <button className="button secondary" type="button" onClick={function () { window.print(); }}>Print or save as PDF</button>
      </p>

      <article className="measure" aria-label="Text of the draft resolution">
        <p className="measure-draft">DRAFT</p>
        <div className="measure-head">
          <div>{R.chamber}<br />{R.legislature}<br />{R.state}</div>
          <div className="measure-number">{R.number} <span className="blank" aria-label="number not yet assigned"></span></div>
        </div>
        <h2 className="measure-kind">{R.kind}</h2>
        <p className="measure-caption">{R.caption}</p>
        {R.whereas.map(function (w, i) {
          var last = i === R.whereas.length - 1;
          return <p key={i} className="clause">WHEREAS, {w}; {last ? "now, therefore," : "and"}</p>;
        })}
        {R.resolved.map(function (c, i) {
          var last = i === R.resolved.length - 1;
          return <p key={i} className="clause">{c}{last ? "." : "; and"}</p>;
        })}
        <div className="measure-sign">
          <span>OFFERED BY:</span><span className="blank long" aria-hidden="true"></span>
        </div>
      </article>

      <section aria-labelledby="res-sources">
        <h2 id="res-sources">Sources for the figures</h2>
        <ul className="sources">
          {R.sources.map(function (s, i) { return <li key={i}><a href={s.url}>{s.label}</a></li>; })}
        </ul>
        <p className="fine">Acreage figures were transcribed from a scan of the 1969 report and are being checked against the printed tables, and the dollar estimate in the tenth clause is this office's calculation, with the method shown in <a href="/accounting" onClick={go("/accounting")}>the accounting</a>.</p>
      </section>
    </div>
  );
}
