import React, { useEffect, useState } from "react";
import SectionShell from "../ui/SectionShell";

/**
 * ============================================================================
 * SCC Restore the Rock Gym Pro connection
 * Created by Ti Schwarz
 * ============================================================================
 *
 * FRONT DESK LAYOUT
 *
 * COMPUTER 1 = RIGHT computer
 *              Rock Gym Pro / MySQL database server
 *              Run SCC-RGP-Connection-Helper.ps1 here
 *
 * COMPUTER 2 = LEFT computer
 *              Rock Gym Pro front desk workstation
 *
 * STAFF WORKFLOW
 *
 * 1. If Check-In cannot connect, go to Computer 1 (RIGHT).
 * 2. Run SCC-RGP-Connection-Helper.ps1 in Windows PowerShell ISE.
 * 3. Press F5 / Run.
 * 4. Follow the helper.
 * 5. Only change Computer 2 if the helper directs you to.
 *
 * EXISTING DATABASE:
 * springsclimbingcenter
 *
 * DO NOT CREATE A NEW DATABASE.
 *
 * ============================================================================
 * SCRIPT PATH WHEN MOVING TO GITHUB PAGES
 * ============================================================================
 *
 * CodeSandbox:
 *   /SCC-RGP-Connection-Helper.ps1
 *
 * GitHub Pages:
 *   /Battle-of-Brawn-2025-Competition-System/SCC-RGP-Connection-Helper.ps1
 *
 * When moving this page to GitHub Pages:
 *
 * COMMENT OUT:
 * const SCRIPT_PATH = "/SCC-RGP-Connection-Helper.ps1";
 *
 * UNCOMMENT:
 * const SCRIPT_PATH =
 *   "/Battle-of-Brawn-2025-Competition-System/SCC-RGP-Connection-Helper.ps1";
 *
 * ============================================================================
 */

// CURRENT PATH — CODESANDBOX
// const SCRIPT_PATH = "/SCC-RGP-Connection-Helper.ps1";

// GITHUB PAGES PATH — UNCOMMENT WHEN MOVING TO GITHUB
const SCRIPT_PATH = (process.env.PUBLIC_URL || "") + "/SCC-RGP-Connection-Helper.ps1";

export default function RGPMySQL() {
  const [scriptText, setScriptText] = useState("");
  const [wrapScript, setWrapScript] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(SCRIPT_PATH)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Could not load PowerShell script.");
        }

        return response.text();
      })
      .then((text) => {
        setScriptText(text);
      })
      .catch(() => {
        setScriptText(
          "Unable to display SCC-RGP-Connection-Helper.ps1. " +
            "Use the Download .ps1 button instead."
        );
      });
  }, []);

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(scriptText);
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      setCopied(false);
    }
  };

  /**
   * SectionShell expects `toc`, not `sections`.
   * This creates the links in the left "ON THIS PAGE" menu.
   */
  const toc = [
    { id: "overview", label: "Overview" },
    { id: "computers", label: "Identify the Computers" },
    { id: "rainmeter", label: "Desktop Status Widget" },
    { id: "run-helper", label: "Run the Connection Helper" },
    { id: "what-it-does", label: "What the Helper Checks" },
    { id: "rgp", label: "Update Computer 2 If Directed" },
    { id: "fallback", label: "Manual Check-in Fallback" },
    { id: "script", label: "Download and Source" },
  ];

  return (
    <SectionShell toc={toc}>
      {/* ================================================================ */}
      {/* OVERVIEW                                                         */}
      {/* ================================================================ */}

      <section id="overview">
        <h1>Restore the Rock Gym Pro Connection</h1>

        <p>
          Use this page when <strong>Rock Gym Pro Check-In</strong> on
          Computer 2 cannot connect to the SCC database.
        </p>

        <div className="card">
          <h3>Start on Computer 1</h3>

          <p>
            Go to <strong>Computer 1</strong>, the{" "}
            <strong>RIGHT computer at the front desk</strong>.
          </p>

          <p>
            Run the <strong>RGP Connection Helper</strong>. It checks Computer
            1, finds its current server address, and tells you what to do next.
          </p>

          <p>
            <strong>Do not guess an IP address.</strong>
          </p>
          <p><a className="btn primary" href="#mysql/run-helper">Run the Connection Helper</a></p>
        </div>

        <div
          className="card"
          style={{
            marginTop: "16px",
            borderColor: "rgba(239, 68, 68, 0.55)",
          }}
        >
          <h3>Do Not Create a New Database</h3>

          <p>The SCC Rock Gym Pro database already exists.</p>

          <p>Always use:</p>

          <pre>
            <code>springsclimbingcenter</code>
          </pre>
        </div>
      </section>

      {/* ================================================================ */}
      {/* COMPUTER IDENTIFICATION                                          */}
      {/* ================================================================ */}

      <section id="computers">
        <h2>Identify the Computers</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: "16px",
          }}
        >
          <div className="card">
            <h3>Computer 1</h3>

            <p>
              <strong>RIGHT computer at the front desk</strong>
            </p>

            <p>
              This computer hosts the Rock Gym Pro / MySQL database.
            </p>

            <p>
              <strong>Run the RGP Connection Helper here.</strong>
            </p>
          </div>

          <div className="card">
            <h3>Computer 2</h3>

            <p>
              <strong>LEFT computer at the front desk</strong>
            </p>

            <p>
              This is the Rock Gym Pro workstation that connects to Computer
              1.
            </p>

            <p>
              Only change its database connection if the helper directs you
              to.
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* RAINMETER DESKTOP STATUS                                         */}
      {/* ================================================================ */}

      <section id="rainmeter">
        <h2>Check the Desktop Status Widget</h2>

        <p>
          The <strong>MySQL Connection</strong> widget on the desktop checks
          whether this computer can reach the database service on Computer 1.
          It runs a check every 30 seconds, so staff can see a connection
          problem without opening PowerShell.
        </p>

        <div className="card">
          <h3>What the Status Means</h3>
          <ul>
            <li>
              <strong>CONNECTED:</strong> The database port on Computer 1 is
              reachable from this computer.
            </li>
            <li>
              <strong>DISCONNECTED:</strong> The database port cannot be reached.
              Check the network and use the RGP Connection Helper below.
            </li>
            <li>
              <strong>NOT CONFIGURED:</strong> The database computer has not been
              set in the widget. Enter the SCC host in the widget settings.
            </li>
            <li>
              <strong>CHECK ERROR:</strong> The widget could not complete its
              check. Refresh it, then use the helper if the error remains.
            </li>
          </ul>
          <p className="muted small">
            CONNECTED only confirms network access to MySQL on TCP port 3306.
            It does not confirm that Rock Gym Pro can sign in or use the database.
            Outside the SCC network, DISCONNECTED may simply mean the server
            cannot be reached from that location.
          </p>
        </div>

        <div className="card" style={{ marginTop: "16px" }}>
          <h3>Using the Widget</h3>
          <ol>
            <li>
              Look for <strong>MYSQL CONNECTION</strong> on the desktop.
            </li>
            <li>
              Check the status. Use the <strong>R</strong> control to refresh
              the check if needed.
            </li>
            <li>
              If it shows <strong>DISCONNECTED</strong> or
              <strong> CHECK ERROR</strong>, click the troubleshooting link to
              open this page and follow the RGP Connection Helper steps.
            </li>
            <li>
              If the widget is missing, open Rainmeter and load the MySQL skin
              under <code>SCC-Widgets → MySQL</code>.
            </li>
          </ol>
        </div>

        <div className="card" style={{ marginTop: "16px" }}>
          <h3>Widget Setup and Notes</h3>
          <ul>
            <li>
              The widget is configured to check host <code>SCC_PC</code> on
              TCP port <code>3306</code>. That name must resolve on the SCC
              network.
            </li>
            <li>
              Rainmeter must be installed and the <code>SCC-Widgets</code>
              skin folder must be present on the computer.
            </li>
            <li>
              The separate <strong>SOP HUB</strong> widget links to the staff
              instructions and has a button to open the local Drawer Counter.
            </li>
            <li>
              Both widgets can be loaded, moved, resized, or unloaded
              separately. Right-click a widget for Rainmeter settings.
            </li>
          </ul>
          <p className="muted small">
            This is a status indicator, not a repair tool. If RGP cannot
            connect, start with Computer 1 and run the helper below before
            changing any database settings.
          </p>
        </div>
      </section>

      {/* ================================================================ */}
      {/* RUN HELPER                                                       */}
      {/* ================================================================ */}

      <section id="run-helper">
        <h2>Run the RGP Connection Helper</h2>

        <div className="card">
          <h3>Computer 1 (Right): Run the Helper</h3>

          <ol>
            <li>
              Download <a href={SCRIPT_PATH} download>SCC-RGP-Connection-Helper.ps1</a>.
            </li>

            <li>
              Open <strong>Windows PowerShell ISE</strong>.
            </li>

            <li>
              Open:
              <pre>
                <code>SCC-RGP-Connection-Helper.ps1</code>
              </pre>
            </li>

            <li>
              Press the <strong>green Run button</strong> or press{" "}
              <strong>F5</strong>.
            </li>

            <li>
              The <strong>RGP Connection Helper</strong> will open.
            </li>

            <li>Follow the instructions shown in the helper.</li>
          </ol>
        </div>

        <p className="muted">
          The helper does the connection checks for you. You should not need
          to manually run network commands or remember an old IP address.
        </p>
      </section>

      {/* ================================================================ */}
      {/* CHECKS                                                           */}
      {/* ================================================================ */}

      <section id="what-it-does">
        <h2>What the Helper Checks</h2>

        <p>
          Before anything is changed on Computer 2, the helper checks Computer
          1.
        </p>

        <div className="card">
          <ul>
            <li>Checks that Computer 1 has an active network connection.</li>

            <li>Finds Computer 1's current IPv4 address.</li>

            <li>Checks for the Rock Gym Pro / MySQL database service.</li>

            <li>
              Checks whether the MySQL database connection on{" "}
              <strong>TCP port 3306</strong> is available.
            </li>

            <li>
              Shows the server address Computer 2 should use when appropriate.
            </li>

            <li>
              Provides the Rock Gym Pro Configuration Wizard instructions.
            </li>
          </ul>
        </div>

        <p>
          If one of the Computer 1 checks fails, follow the message shown by
          the helper instead of immediately changing Computer 2.
        </p>
      </section>

      {/* ================================================================ */}
      {/* RGP CONFIGURATION                                                */}
      {/* ================================================================ */}

      <section id="rgp">
        <h2>If the Helper Tells You to Update Computer 2</h2>

        <p>
          The helper will show the current Computer 1 IP address. Use that
          address in the Rock Gym Pro Configuration Wizard.
        </p>

        <div className="card">
          <h3>Computer 2 (Left): Update the Connection</h3>

          <ol>
            <li>
              Close <strong>Rock Gym Pro</strong> if it is open.
            </li>

            <li>
              Open the{" "}
              <strong>Rock Gym Pro Database Configuration Wizard</strong>.
            </li>

            <li>
              On the welcome screen, click <strong>Next</strong>.
              <br />
              <strong>Do not use Advanced Setup.</strong>
            </li>

            <li>
              On{" "}
              <strong>
                Compatible MySQL Server 5 Database Location
              </strong>
              , choose:
              <br />
              <br />
              <strong>
                I am adding a new workstation to an existing RGP deployment
                and my database server is running on another computer on my
                network.
              </strong>
            </li>

            <li>
              Find <strong>Fixed IP Address / Server Name</strong>.
              <br />
              <br />
              Enter the IP address shown by the RGP Connection Helper on
              Computer 1.
            </li>

            <li>
              On <strong>Database Server Username and Password</strong>, keep
              the existing SCC database credentials.
            </li>

            <li>
              On <strong>Rock Gym Pro Database Selection</strong>, choose:
              <br />
              <br />
              <strong>
                I already created a Rock Gym Pro database.
              </strong>
            </li>

            <li>
              Select:
              <pre>
                <code>springsclimbingcenter</code>
              </pre>
            </li>

            <li>
              If the <strong>Master Encryption Key</strong> screen appears,
              use the <strong>existing SCC encryption key</strong>.
              <br />
              <br />
              <strong>Do not create or guess a new encryption key.</strong>
            </li>

            <li>
              On <strong>Configuration Complete</strong>, verify:
              <ul>
                <li>
                  <strong>Database Server</strong> matches the IP address shown
                  by the helper.
                </li>

                <li>
                  <strong>Database Name</strong> is{" "}
                  <code>springsclimbingcenter</code>.
                </li>
              </ul>
            </li>

            <li>
              If both are correct, click <strong>Start</strong>.
            </li>
          </ol>
        </div>

        <div
          className="card"
          style={{
            marginTop: "16px",
            borderColor: "rgba(239, 68, 68, 0.55)",
          }}
        >
          <h3>If Your Screen Does Not Match These Instructions, Stop.</h3>

          <p>
            Do not guess database settings, passwords, encryption keys, or IP
            addresses.
          </p>

          <p>
            <strong>Never create a new Rock Gym Pro database.</strong>
          </p>
        </div>
      </section>

               {/* ================================================================ */}
        {/* TEMPORARY MANUAL CHECK-IN FALLBACK                               */}
        {/* ================================================================ */}

        <section id="fallback"><h2>Manual Check-in Fallback</h2><div className="card"><h3 className="notepad-heading"><img src={process.env.PUBLIC_URL+"/notepad.svg"} width={24} height={24} alt=""/>Record Scans in Notepad</h3>

          <p>
            If Computer 2 still cannot connect to Rock Gym Pro, you can
            temporarily record member scans and check them in from Computer 1.
          </p>

          <ol>
            <li>
              On <strong>Computer 2 (LEFT)</strong>, open{" "}
              <strong>Notepad</strong>.
            </li>

            <li>
              Click inside the blank Notepad document so the cursor is ready for
              typing.
            </li>

            <li>
              Have members <strong>scan their cards normally</strong>. The
              scanner reads the barcode as the member ID, so each scan will be
              entered into Notepad.
            </li>

            <li>
              Keep Notepad open so you have a running list of the member IDs
              that scanned in.
            </li>

            <li>
              On <strong>Computer 1 (RIGHT / host)</strong>, open Rock Gym Pro
              Check-In and manually enter each recorded member ID.
            </li>
          </ol>

          <p className="muted">
            This is only a temporary fallback so member check-ins can still be
            recorded while the Computer 2 connection is unavailable.
          </p>
        </div></section>

      {/* ================================================================ */}
      {/* POWERSHELL SCRIPT                                                */}
      {/* ================================================================ */}

      <section id="script">
        <h2>RGP Connection Helper</h2>

        <p>
          Run this on <strong>Computer 1</strong>, the{" "}
          <strong>RIGHT computer at the front desk</strong>.
        </p>

        <div className="card">
          <h3>Download / View PowerShell Build</h3>

          <p>
            <strong>SCC-RGP-Connection-Helper.ps1</strong>
          </p>

          <a
            className="btn"
            href={SCRIPT_PATH}
            download="SCC-RGP-Connection-Helper.ps1"
          >
            Download SCC-RGP-Connection-Helper.ps1
          </a>
        </div>

        {/* ============================================================ */}
        {/* FULL SOURCE VIEWER                                           */}
        {/* ============================================================ */}

        <details className="source-details"><summary>View, Copy, or Download the Full Source</summary><div
          className="card"
          style={{
            marginTop: "24px",
            padding: 0,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              padding: "20px 20px 16px",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <h3
              style={{
                margin: "0 0 8px",
              }}
            >
              Developer Script (Full Source, RGP Connection Helper)
            </h3>

            <p
              className="muted"
              style={{
                marginBottom: "16px",
              }}
            >
              View the script in the browser, copy the full source, or
              download the ready-to-run PowerShell file.
            </p>

            <div
              style={{
                display: "flex",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                className="btn"
                onClick={() => setWrapScript((current) => !current)}
              >
                {wrapScript ? "Disable wrap" : "Enable wrap"}
              </button>

              <button
                type="button"
                className="btn"
                onClick={copyScript}
                disabled={!scriptText}
              >
                {copied ? "Copied!" : "Copy all"}
              </button>

              <a
                className="btn"
                href={SCRIPT_PATH}
                download="SCC-RGP-Connection-Helper.ps1"
              >
                Download .ps1
              </a>
            </div>
          </div>

          <pre
            style={{
              margin: 0,
              padding: "18px",
              maxHeight: "650px",
              overflow: "auto",
              whiteSpace: wrapScript ? "pre-wrap" : "pre",
              overflowWrap: wrapScript ? "anywhere" : "normal",
              borderRadius: 0,
            }}
          >
            <code>
              {scriptText ||
                "Loading SCC-RGP-Connection-Helper.ps1..."}
            </code>
          </pre>
        </div></details>

        <p
          className="muted"
          style={{
            marginTop: "16px",
          }}
        >
          RGP Connection Helper created by Ti Schwarz for Springs Climbing
          Center.
        </p>
      </section>
    </SectionShell>
  );
}
