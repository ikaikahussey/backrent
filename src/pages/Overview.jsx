import { LRB, TRUE_COST } from "../parcels.js";

function bn(n) { return "$" + (n / 1e9).toFixed(1) + " billion"; }
var YEARS = 66; // 1959 through 2025

export default function Overview(props) {
  var go = props.go;
  var acres = LRB.setAsideAfter1964;
  var low = acres * TRUE_COST.rentPerAcre.low * YEARS;
  var high = acres * TRUE_COST.rentPerAcre.high * YEARS;
  return (
    <div className="page">
      <h1>Rent owed on Crown and Government lands held for military use</h1>
      <p className="lede">For more than a century the United States has held Crown and Government lands in Hawaiʻi for military use, and the record shows rent of $1 per lease on some of those lands and none on the rest. This site publishes a draft concurrent resolution demanding an accounting and payment, shows the figures behind it, and invites community members and organizations to sign on.</p>

      <section aria-labelledby="statement">
        <h2 id="statement">Statement of account</h2>
        <div className="table-scroll">
          <table className="statement">
            <thead>
              <tr><th scope="col">Lands</th><th scope="col">Acres</th><th scope="col">Rent paid</th><th scope="col">Estimated rent unpaid</th></tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Set aside for federal use and still in federal ownership after 1964<span className="row-note">This includes 87,237 acres that the military held at statehood under a Territorial permit alone</span></th>
                <td data-label="Acres">{Math.round(acres).toLocaleString()}</td>
                <td data-label="Rent paid">None recorded</td>
                <td className="owed" data-label="Estimated rent unpaid">{bn(low)} to {bn(high)}<span className="row-note">1959 to 2025, in 2025 dollars</span></td>
              </tr>
              <tr>
                <th scope="row">Leased from the State in 1964 for sixty-five years<span className="row-note">These are the leases at Pōhakuloa, Mākua, Kawailoa-Poamoho, Kahuku and other sites, which end in 2029 and 2030</span></th>
                <td data-label="Acres">{Math.round(LRB.leasedBack1964).toLocaleString()}</td>
                <td data-label="Rent paid">$1 per lease</td>
                <td className="owed" data-label="Estimated rent unpaid">{bn(TRUE_COST.leasedBackRentLow)} to {bn(TRUE_COST.leasedBackRentHigh)}<span className="row-note">1964 to 2029, in 2025 dollars</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="fine">Acreage is from the Legislative Reference Bureau's <a href={LRB.url}>Public Land Policy in Hawaii: An Historical Analysis</a> (1969). The estimate for leased lands is from <a href={TRUE_COST.url}>The True Cost of the U.S. Military in Hawaiʻi</a> (Institute for Policy Studies, 2026), which prices 46,471 acres of leases and easements. The estimate for set-aside lands applies that report's lowest and highest per-acre rents to the Bureau's acreage. The two rows rest on different acreage counts, so they are not added together, and neither includes the cost of environmental cleanup.</p>
      </section>

      <section className="actions" aria-label="What you can do here">
        <div>
          <h2>Read the draft resolution</h2>
          <p>This is a draft House concurrent resolution for the 2027 Hawaiʻi legislative session.</p>
          <a className="button" href="/resolution" onClick={go("/resolution")}>Read the resolution</a>
        </div>
        <div>
          <h2>Sign on</h2>
          <p>Individuals and organizations can add their names in support, and each name is listed after this office reviews it.</p>
          <a className="button" href="/sign-on" onClick={go("/sign-on")}>Sign on</a>
        </div>
        <div>
          <h2>Check the figures</h2>
          <p>The accounting estimates the rent parcel by parcel, lets you change the rate and method, and gives a source for every number.</p>
          <a className="button secondary" href="/accounting" onClick={go("/accounting")}>Open the accounting</a>
        </div>
      </section>
    </div>
  );
}
