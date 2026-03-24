const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = process.env.EMAIL_FROM;

// Analysis Complete Email
const sendAnalysisCompleteEmail = async (userEmail, userName, jobData) => {
  if (!userEmail) return;

  try {
    const response = await resend.emails.send({
      from: FROM,
      to: userEmail,
      subject: "✅ Ihre CV-Analyse ist fertig!",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">

              <!-- Header -->
              <div style="background: #1E3A8A; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
                <p style="color: #93C5FD; margin: 8px 0 0 0; font-size: 14px;">Professionelle Lebenslaufanalyse</p>
              </div>

              <!-- Body -->
              <div style="padding: 40px;">
                <h2 style="color: #111827; margin: 0 0 16px 0;">
                  Hallo ${userName || "Sie"} 👋
                </h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0;">
                  Ihre CV-Analyse ist abgeschlossen! Hier ist eine kurze Zusammenfassung:
                </p>

                <!-- Score Card -->
                <div style="background: #F0F9FF; border: 1px solid #BAE6FD; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
                  <p style="color: #0369A1; font-size: 14px; margin: 0 0 8px 0; font-weight: bold;">GESAMTPUNKTZAHL</p>
                  <p style="color: #1E3A8A; font-size: 48px; font-weight: bold; margin: 0;">
                    ${jobData?.scores?.overall ?? "N/A"}%
                  </p>
                  <p style="color: #6B7280; font-size: 14px; margin: 8px 0 0 0;">
                    📄 ${jobData?.filename || "Ihr Lebenslauf"}
                  </p>
                </div>

                <!-- CTA Button -->
                <a href="${process.env?.FRONTEND_URL}/resume-details/${jobData?.resumeId}"
                   style="display: inline-block; background: #1E3A8A; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold;">
                  Vollständige Analyse anzeigen →
                </a>

                <p style="color: #9CA3AF; font-size: 13px; margin: 32px 0 0 0;">
                  Wenn Sie Fragen haben, antworten Sie auf diese E-Mail oder wenden Sie sich an unser Support-Team.
                </p>
              </div>

              <!-- Footer -->
              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. Alle Rechte vorbehalten.<br>
                  <a href="${process.env?.FRONTEND_URL}/unsubscribe" style="color: #9CA3AF;">Abmelden</a>
                </p>
              </div>

            </div>
          </body>
        </html>
      `,
    });
    if (response.error) {
      console.error("❌ Resend error:", response.error);
    }
  } catch (err) {
    console.error("❌ Email send failed:", err.message);
  }
};

// ReAnalysis Complete Email
const sendReAnalysisCompleteEmail = async (
  userEmail,
  userName,
  previousAnalysisScoreOverall,
  jobData,
) => {
  if (!userEmail) return;

  const prevScore = previousAnalysisScoreOverall ?? "N/A";
  const newScore = jobData?.scores?.overall ?? "N/A";
  const improved =
    typeof prevScore === "number" && typeof newScore === "number";
  const diff = improved ? newScore - prevScore : null;
  const diffLabel = diff !== null ? (diff >= 0 ? `+${diff}` : `${diff}`) : null;
  const diffColor = diff !== null && diff >= 0 ? "#166534" : "#991B1B";

  try {
    const response = await resend.emails.send({
      from: FROM,
      to: userEmail,
      subject: "✅ Ihre CV-Neuanalyse ist fertig!",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">

              <!-- Header -->
              <div style="background: #1E3A8A; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
                <p style="color: #93C5FD; margin: 8px 0 0 0; font-size: 14px;">Professionelle Lebenslaufanalyse</p>
              </div>

              <!-- Body -->
              <div style="padding: 40px;">
                <h2 style="color: #111827; margin: 0 0 8px 0;">Hallo ${userName || "Sie"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6; margin: 0 0 28px 0;">
                  Ihre CV-Neuanalyse ist abgeschlossen! So hat sich Ihre Punktzahl verändert:
                </p>

                <!-- Score Comparison -->
              <div style="margin-bottom: 24px;">

                    <!-- Previous Score -->
                    <div style="background: #FEF9C3; border: 1px solid #FDE047; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 12px;">
                      <p style="color: #713F12; font-size: 11px; font-weight: bold; letter-spacing: 1px; margin: 0 0 6px 0;">VORHERIGE PUNKTZAHL</p>
                      <p style="color: #92400E; font-size: 44px; font-weight: bold; margin: 0; line-height: 1;">${prevScore}${typeof prevScore === "number" ? "%" : ""}</p>
                      <p style="color: #A16207; font-size: 12px; margin: 6px 0 0 0;">v${(jobData?.version ?? 1) - 1}</p>
                    </div>

                    <!-- Arrow + Diff -->
                    <div style="text-align: center; margin: 12px 0;">
                      <div style="font-size: 22px; color: #6B7280;">↓</div>
                      ${diffLabel ? `<div style="font-size: 13px; font-weight: bold; color: ${diffColor}; margin-top: 4px;">${diffLabel}%</div>` : ""}
                    </div>

                    <!-- New Score -->
                    <div style="background: #F0FDF4; border: 1px solid #86EFAC; border-radius: 10px; padding: 20px; text-align: center; margin-bottom: 24px;">
                      <p style="color: #14532D; font-size: 11px; font-weight: bold; letter-spacing: 1px; margin: 0 0 6px 0;">NEUE PUNKTZAHL</p>
                      <p style="color: #166534; font-size: 44px; font-weight: bold; margin: 0; line-height: 1;">${newScore}${typeof newScore === "number" ? "%" : ""}</p>
                      <p style="color: #15803D; font-size: 12px; margin: 6px 0 0 0;">v${jobData?.version ?? "N/A"}</p>
                    </div>

                </div>

                <!-- File Info -->
                <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px 18px; margin-bottom: 28px;">
                  <p style="color: #64748B; font-size: 13px; margin: 0;">
                    📄 <strong>${jobData?.filename || "Ihr Lebenslauf"}</strong>
                  </p>
                </div>

                <!-- CTA -->
                <a href="${process.env?.FRONTEND_URL}/resume-details/${jobData?.resumeId}"
                   style="display: inline-block; background: #1E3A8A; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold;">
                  Vollständige Neuanalyse anzeigen →
                </a>

                <p style="color: #9CA3AF; font-size: 13px; margin: 32px 0 0 0;">
                  Wenn Sie Fragen haben, antworten Sie auf diese E-Mail oder wenden Sie sich an unser Support-Team.
                </p>
              </div>

              <!-- Footer -->
              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. Alle Rechte vorbehalten.<br>
                  <a href="${process.env?.FRONTEND_URL}/unsubscribe" style="color: #9CA3AF;">Abmelden</a>
                </p>
              </div>

            </div>
          </body>
        </html>
      `,
    });

    if (response.error) {
      console.error("❌ Resend error:", response.error);
    }
  } catch (err) {
    console.error("❌ ReAnalysis email send failed:", err.message);
  }
};

// Analysis Failed Email
const sendAnalysisFailedEmail = async (userEmail, userName, filename) => {
  if (!userEmail) return;

  try {
    const response = await resend.emails.send({
      from: FROM,
      to: userEmail,
      subject: "❌ CV-Analyse fehlgeschlagen — Bitte versuchen Sie es erneut",
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden;">

              <div style="background: #1E3A8A; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
              </div>

              <div style="padding: 40px;">
                <h2 style="color: #111827;">Hallo ${userName || "Sie"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6;">
                  Leider ist Ihre CV-Analyse für <strong>${filename || "Ihren Lebenslauf"}</strong> fehlgeschlagen.
                  Dies kann aufgrund eines vorübergehenden Problems passieren. Bitte versuchen Sie es erneut.
                </p>

                <a href="${process.env.FRONTEND_URL}"
                   style="display: inline-block; background: #DC2626; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold;">
                  Erneut versuchen →
                </a>
              </div>

              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. Alle Rechte vorbehalten.
                </p>
              </div>

            </div>
          </body>
        </html>
      `,
    });
    if (response.error) {
      console.error("❌ Resend error:", response.error);
    }
  } catch (err) {
    console.error("❌ Failed email send failed:", err.message);
  }
};

// GDPR Confirmation Email
const sendGdprConfirmationEmail = async (
  userEmail,
  userName,
  confirmationCode,
  shortCode,
  expiresAt,
) => {
  if (!userEmail) return;
  try {
    const confirmUrl = `${process.env.FRONTEND_URL}/gdpr/confirm-deletion?code=${confirmationCode}`;
    const response = await resend.emails.send({
      from: FROM,
      to: userEmail,
      subject: "⚠️ Bestätigen Sie Ihre Kontolöschungsanfrage",
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
              <div style="background: #DC2626; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
                <p style="color: #FCA5A5; margin: 8px 0 0 0;">Kontolöschungsanfrage</p>
              </div>
              <div style="padding: 40px;">
                <h2 style="color: #111827;">Hallo ${userName || "Sie"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6;">
                  Wir haben eine Anfrage erhalten, Ihr Konto dauerhaft zu löschen und alle Ihre persönlichen Daten zu anonymisieren.
                </p>
                <p style="color: #DC2626; font-weight: bold;">
                  ⚠️ Diese Aktion ist UNWIDERRUFLICH. Alle Ihre Lebensläufe, Analysen und persönlichen Informationen werden anonymisiert.
                </p>
                <a href="${confirmUrl}"
                   style="display: inline-block; background: #DC2626; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold; margin: 24px 0;">
                  Löschung bestätigen →
                </a>
                <p style="color: #6B7280; font-size: 13px; margin-top: 16px;">
                  Oder geben Sie diesen Bestätigungscode manuell ein:
                </p>
                <div style="background: #F3F4F6; border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; text-align: center; margin-bottom: 24px;">
                  <span style="font-family: monospace; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #111827;">${shortCode}</span>
                </div>
                <p style="color: #9CA3AF; font-size: 13px;">
                  Dieser Link läuft ab am ${new Date(expiresAt).toLocaleDateString("de-DE")}.<br>
                  Wenn Sie dies nicht angefordert haben, ignorieren Sie diese E-Mail — Ihr Konto ist sicher.
                </p>
              </div>
              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. DSGVO Artikel 17 — Recht auf Löschung.
                </p>
              </div>
            </div>
          </body>
        </html>
      `,
    });
    if (response.error) {
      console.error("❌ Resend error:", response.error);
    }
  } catch (err) {
    console.error("❌ GDPR confirmation email failed:", err.message);
  }
};

// GDPR Deletion Complete Email
const sendGdprDeletionCompleteEmail = async (userEmail, userName) => {
  if (!userEmail) return;
  try {
    const response = await resend.emails.send({
      from: FROM,
      to: userEmail,
      subject: "✅ Ihre Daten wurden gelöscht",
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden;">
              <div style="background: #1E3A8A; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
              </div>
              <div style="padding: 40px;">
                <h2 style="color: #111827;">Hallo ${userName || "Sie"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6;">
                  Ihre Kontolöschungsanfrage wurde verarbeitet. Alle Ihre persönlichen Daten wurden gemäß DSGVO Artikel 17 anonymisiert.
                </p>
                <div style="background: #F0FDF4; border: 1px solid #86EFAC; border-radius: 8px; padding: 20px; margin: 24px 0;">
                  <p style="color: #166534; margin: 0; font-weight: bold;">✅ Was anonymisiert wurde:</p>
                  <ul style="color: #166534; margin: 8px 0 0 0;">
                    <li>Persönliche Informationen (Name, E-Mail, Telefon)</li>
                    <li>Lebenslaufinhalt</li>
                    <li>Kontoprofil</li>
                  </ul>
                </div>
                <p style="color: #9CA3AF; font-size: 13px;">
                  Prüfprotokolle werden 7 Jahre lang aufbewahrt, wie vom deutschen Recht (HGB §257) vorgeschrieben.
                </p>
              </div>
              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. DSGVO-konform.
                </p>
              </div>
            </div>
          </body>
        </html>
      `,
    });
    if (response.error) {
      console.error("❌ Resend error:", response.error);
    }
  } catch (err) {
    console.error("❌ GDPR deletion complete email failed:", err.message);
  }
};

module.exports = {
  sendAnalysisCompleteEmail,
  sendReAnalysisCompleteEmail,
  sendAnalysisFailedEmail,
  sendGdprConfirmationEmail,
  sendGdprDeletionCompleteEmail,
};
