// src/components/pages/Onboarding.tsx
import React from "react";
import Panel from "../Panel";
import SectionShell from "../ui/SectionShell";
import { HOURS as HOURS_CONST, CANCELLED_MEMBERSHIPS_SHEET, CLEANING_NIGHTS } from "../../config/constants";

// Fallback to prevent runtime crashes if HOURS isn't defined
const HOURS = HOURS_CONST ?? {
  Monday: "10am–10pm",
  Tuesday: "6am–10pm",
  Wednesday: "10am–10pm",
  Thursday: "6am–10pm",
  Friday: "10am–10pm",
  Saturday: "10am–8pm",
  Sunday: "12pm–8pm",
};

// Housekeeping values used by the onboarding page
const HOUSEKEEPING = {
  billingRuns: "27th of each month",
  cleanersNights: CLEANING_NIGHTS,
  cancelPolicy:
    "Cancellations must be submitted through springsclimbingcenter.com; no phone or in-person cancellations. The website form ensures proper documentation.",
};

/**
 * ============================================================================
 * Onboarding: First-day and week-one checklist (SCC)
 * ----------------------------------------------------------------------------
 * Audience: New staff. Action-first. Minimal jargon.
 * ============================================================================
 */

export default function Onboarding() {
  return (
    <SectionShell
      toc={[
        { id: "overview", label: "Overview" },
        { id: "forms", label: "Employment Forms" },
        { id: "accounts", label: "Set Up Your Accounts" },
        { id: "rgp", label: "Rock Gym Pro (RGP) PIN" },
        { id: "rgp-quick", label: "Timeclock Troubleshooting" },
        { id: "expectations", label: "Front Desk Expectations" },
        { id: "shift-trading", label: "Shift Trading and Time Off" },
      ]}
      standard={
        <ul style={{ margin: "8px 0 0 18px" }}>
          <li>Safety and paper trail first; speed comes after correctness.</li>
          <li>
            When unsure: pause, ask, then act. Document in Slack if relevant.
          </li>
        </ul>
      }
    >
      {/* ===================== Overview ===================== */}
      <section id="overview">
        <h1>First-Day Onboarding</h1>
        
        <p className="muted">
          Start with your employment forms, then
          create your accounts, set your Rock Gym Pro PIN, and review front desk
          expectations.
        </p>

        <div className="grid2">
          <Panel title="What Happens Today">
            <ol>
              <li>Fill out employment forms with your manager.</li>
              <li>
                Set up Slack, 7Shifts, and Workforce access on your phone or the SCC PC.
              </li>
              <li>Create your Rock Gym Pro (RGP) clock in/out PIN.</li>
              <li>Shadow a front-desk open or close during week one.</li>
            </ol>
          </Panel>

          <Panel title="Operating Hours">
            <table className="spec">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Open</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(HOURS).map(([day, open]) => (
                  <tr key={day}>
                    <td>{day}</td>
                    <td>{open}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small">These are regular hours. Check <a href="#home">today’s hours and holiday exceptions on Home</a> before opening or closing.</p>
          </Panel>
        </div>
      </section>

      {/* ===================== Forms ===================== */}
      <section id="forms">
        <h2>Complete Employment Forms</h2>

        <div className="grid2">
          <Panel title="Complete with Manager Present">
            <ol>
              <li>
                <b>Form I-9</b>: Employment eligibility verification. Bring
                your required IDs.
              </li>
              <li>
                <b>Form W-4</b>: Federal tax withholding. <b>Note:</b> W-2 is
                the year-end wage statement; you don’t fill it out.
              </li>
              <li>
                <b>Employee Acknowledgement</b>: Policy & safety agreement;
                media consent if needed.
              </li>
              <li>
                <b>Direct Deposit</b> (optional but recommended): Provide
                routing and account numbers.
              </li>
            </ol>
          </Panel>

          <Panel title="Where to Get the Forms">
            <p>Request the current employment forms from your manager. The hub does not host verified copies of these documents.</p>
            <p>Complete and return the forms using the approved SCC process. Do not upload identification or banking details to this public hub.</p>
          </Panel>
        </div>
      </section>

      {/* ===================== Accounts ===================== */}
      <section id="accounts">
        <h2>Set Up Your Accounts</h2>

        <div className="grid2">
          <Panel title="Slack">
            <ul>
              <li>Provide your email address to Denver Heinz, who sends Slack invitations. Accept the invitation, then open the SCC workspace from Home.</li>
              <li>Install mobile or desktop; set notifications.</li>
              <li>
                Join relevant channels like <code>#desk-staff</code> or{" "}
                <code>#coaching</code>.
              </li>
              <li>Use threads; post screenshots for drawer or timer issues.</li>
            </ul>
          </Panel>

          <Panel title="7Shifts">
            <ul>
              <li>
                Accept your invite, finish your profile, and set availability.
              </li>
              <li>
                Submit time off in 7Shifts first for Denver to approve or deny. Also add it to the <b>Staff Requested Time Off</b> Google Calendar. <a href="#onboarding/shift-trading">View Time-Off Instructions</a>.
              </li>
            </ul>
          </Panel>
          <Panel title="Workforce"><p>Use Workforce to access your pay stubs and payroll information. Ask management for account access or assistance signing in.</p></Panel>
        </div>
      </section>

      {/* ===================== RGP PIN ===================== */}
      <section id="rgp">
        <h2>Set Up Your Rock Gym Pro Timeclock PIN</h2>

        <Panel title="What RGP Is">
          <p>
            <b>Rock Gym Pro (RGP)</b> is the gym’s point-of-sale and membership
            system. It handles check-ins, retail, waivers, and the timeclock.
            Your <b>PIN</b> lets you clock in/out at the desk.
          </p>
        </Panel>

        <Panel title="Create or Update Your PIN">
          <ol>
            <li>
              At the front desk, open <b>RGP</b>.
            </li>
            <li>
              Manager opens <b>Timeclock</b> under <b>Employees</b>.
            </li>
            <li>Find your employee record and set a 4–6 digit PIN.</li>
            <li>Test: enter it on the timeclock to confirm it works.</li>
          </ol>
        </Panel>
      </section>

      {/* ===================== RGP QUICK REF ===================== */}
      <section id="rgp-quick">
        <h2>Timeclock Troubleshooting</h2>

        <div className="grid2">
          <Panel title="Missed Punch / Wrong Time">
            <ol>
              <li>
                Message <b>Denver</b> or <b>Alex</b> with date, shift, and what
                happened.
              </li>
            </ol>
          </Panel>

          <Panel title="If Your PIN Doesn’t Work">
            <ul>
              <li>
                Confirm you’re on the timeclock screen (under <b>Data Entry</b>
                ).
              </li>
              <li>Retry your PIN carefully.</li>
              <li>Still not working? Contact Denver or Alex.</li>
            </ul>
          </Panel>
        </div>
      </section>

      {/* ===================== Expectations ===================== */}
      <section id="expectations">
        <h2>Front Desk Policies</h2><p><a href="#onboarding/overview">View operating hours</a></p>

        <div className="grid2">
          <Panel title="Billing Cadence">
            <p>
              Monthly billing runs on the <b>{HOUSEKEEPING.billingRuns}</b>.
              Review <a href={"https://drive.google.com/drive/u/0/search?q="+encodeURIComponent(CANCELLED_MEMBERSHIPS_SHEET)} target="_blank" rel="noreferrer">{CANCELLED_MEMBERSHIPS_SHEET}</a> and enter changes, cancellations, and freezes before billing.
            </p>
          </Panel>

          <Panel title="Membership Cancellations">
            <p>{HOUSEKEEPING.cancelPolicy}</p>
          </Panel>

          <Panel title="Cleaners">
            <p>
              Night cleaners are scheduled:{" "}
              <b>{HOUSEKEEPING.cleanersNights.slice(0,-1).join(", ") + ", and " + HOUSEKEEPING.cleanersNights[HOUSEKEEPING.cleanersNights.length-1]}</b>.
            </p>
          </Panel>
        </div>
      </section>

      {/* ===================== Shift Trading ===================== */}
      <section id="shift-trading">
        <h2>Shift Trading and Time Off</h2>
        <Panel title="How to Request Time Off">
          <ol>
            <li><strong>Submit the request in 7Shifts first.</strong> Select the dates and, if applicable, hours you need off. Denver approves or denies the request in 7Shifts.</li>
            <li>Open Google Calendar using the authorized SCC account. Create an event and select the calendar named <strong>Staff Requested Time Off</strong>.</li>
            <li>Title the event <strong>Name Off - MM/DD/YYYY</strong>, using the date you submitted the request. Example: <strong>Ti Off - 12/19/2026</strong>.</li>
            <li>Set the start and end dates to the actual requested time off. Choose All Day for full days, or enter the start and end times for partial days. For multiple days, include the entire requested range.</li>
            <li>Save the event. Check 7Shifts for Denver's decision, and update the calendar if your request changes or is denied. A calendar entry is not an approval.</li>
          </ol>
          <div className="link-row"><a className="btn" href="https://app.7shifts.com/" target="_blank" rel="noreferrer">Open 7Shifts</a><a className="btn" href="https://calendar.google.com/calendar/" target="_blank" rel="noreferrer">Open Google Calendar</a></div>
          <details className="source-details timeoff-example"><summary>View Google Calendar Example</summary>
            <figure><a href={process.env.PUBLIC_URL+"/timeoff-example.webp"} target="_blank" rel="noreferrer"><img src={process.env.PUBLIC_URL+"/timeoff-example.webp"} alt="Google Calendar example showing Ti Off - 12/19/2026, an all-day date range, and the Staff Requested Time Off calendar selected." loading="lazy"/></a><figcaption>Example only. The title records the request date; the event range records the actual time off.</figcaption></figure>
          </details>
        </Panel>

        <div className="grid2">
          <Panel title="Quick Policy">
            <ul>
              <li>
                <b>
                  If no one takes your shift, you’re still responsible for
                  working it.
                </b>
              </li>
              <li>
                All trades are finalized only after <b>Denver</b> approves them
                in <b>7Shifts</b>.
              </li>
              <li>
                Use Slack for visibility, but the official record is the request
                in 7Shifts.
              </li>
            </ul>
          </Panel>

          <Panel title="How to Request a Trade (7Shifts)">
            <ol>
              <li>Open 7Shifts and find the shift you want to trade.</li>
              <li>
                Choose <b>Offer Shift</b> (or <b>Swap</b>, if you’re proposing a
                direct swap).
              </li>
              <li>
                Add a short note (date/time + reason). Keep it professional and
                concise.
              </li>
              <li>
                Post in <code>#desk-staff</code> on Slack with the same details
                and @tag people who might be able to cover.
              </li>
              <li>
                When someone accepts, the request still needs{" "}
                <b>Denver’s approval in 7Shifts</b> to be official.
              </li>
            </ol>
          </Panel>

          <Panel title="If No One Picks It Up">
            <ul>
              <li>
                You remain scheduled. <b>Plan to work the shift</b> unless it is
                approved and reassigned in 7Shifts.
              </li>
              <li>
                If it’s an emergency and you still cannot make it, contact{" "}
                <b>Denver</b> directly.
              </li>
            </ul>
          </Panel>

          <Panel title="Manager Approval & Best Practices">
            <ul>
              <li>
                <b>Denver</b> (Gym Manager) final-approves trades in 7Shifts.{" "}
                <b>Alex</b> can help review edge cases or coverage conflicts.
              </li>
              <li>
                Request trades early (48–72 hours is ideal). Same-day trades may
                be denied if coverage is risky.
              </li>
              <li>
                Confirm after approval: verify your schedule in 7Shifts reflects
                the change.
              </li>
            </ul>
          </Panel>
        </div>
      </section>
    </SectionShell>
  );
}
