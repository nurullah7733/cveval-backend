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
      subject: "✅ Your CV Analysis is Ready!",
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
                <p style="color: #93C5FD; margin: 8px 0 0 0; font-size: 14px;">Professional Resume Analysis</p>
              </div>

              <!-- Body -->
              <div style="padding: 40px;">
                <h2 style="color: #111827; margin: 0 0 16px 0;">
                  Hi ${userName || "there"} 👋
                </h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0;">
                  Your CV analysis is complete! Here's a quick summary:
                </p>

                <!-- Score Card -->
                <div style="background: #F0F9FF; border: 1px solid #BAE6FD; border-radius: 8px; padding: 24px; margin-bottom: 24px;">
                  <p style="color: #0369A1; font-size: 14px; margin: 0 0 8px 0; font-weight: bold;">OVERALL SCORE</p>
                  <p style="color: #1E3A8A; font-size: 48px; font-weight: bold; margin: 0;">
                    ${jobData?.scores?.overall ?? "N/A"}%
                  </p>
                  <p style="color: #6B7280; font-size: 14px; margin: 8px 0 0 0;">
                    📄 ${jobData?.filename || "Your CV"}
                  </p>
                </div>

                <!-- CTA Button -->
                <a href="${process.env?.FRONTEND_URL}/resume-details/${jobData?.resumeId}" 
                   style="display: inline-block; background: #1E3A8A; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold;">
                  View Full Analysis →
                </a>

                <p style="color: #9CA3AF; font-size: 13px; margin: 32px 0 0 0;">
                  If you have any questions, reply to this email or contact our support team.
                </p>
              </div>

              <!-- Footer -->
              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. All rights reserved.<br>
                  <a href="${process.env?.FRONTEND_URL}/unsubscribe" style="color: #9CA3AF;">Unsubscribe</a>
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
const sendReAnalysisCompleteEmail = async (userEmail, userName, jobData) => {
  if (!userEmail) return;

  console.log("sendReAnalysisCompleteEmail to jobData:", jobData);

  try {
    const response = await resend.emails.send({
      from: FROM,
      to: userEmail,
      subject: "✅ Your CV Re-Analysis is Ready!",
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
              
              <div style="background: #1E3A8A; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
                <p style="color: #93C5FD; margin: 8px 0 0 0;">Professional Resume Analysis</p>
              </div>

              <div style="padding: 40px;">
                <h2 style="color: #111827; margin: 0 0 16px 0;">Hi ${userName || "there"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0;">
                  Your CV re-analysis is complete! Here's how you improved:
                </p>

                <!-- Score Comparison -->
                <div style="display: flex; gap: 16px; margin-bottom: 24px;">
                  
                  <div style="flex: 1; background: #FEF3C7; border: 1px solid #FCD34D; border-radius: 8px; padding: 20px; text-align: center;">
                    <p style="color: #92400E; font-size: 12px; margin: 0 0 4px 0; font-weight: bold;">PREVIOUS</p>
                    <p style="color: #92400E; font-size: 36px; font-weight: bold; margin: 0;">
                      ${jobData?.scores?.overall ?? "N/A"}%
                    </p>
                  </div>

                  <div style="flex: 1; background: #F0FDF4; border: 1px solid #86EFAC; border-radius: 8px; padding: 20px; text-align: center;">
                    <p style="color: #166534; font-size: 12px; margin: 0 0 4px 0; font-weight: bold;">NEW VERSION</p>
                    <p style="color: #166534; font-size: 36px; font-weight: bold; margin: 0;">
                      v${jobData?.version ?? "N/A"}
                    </p>
                  </div>

                </div>

                <a href="${process.env?.FRONTEND_URL}/resume-details/${jobData?.resumeId}" 
                   style="display: inline-block; background: #1E3A8A; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold;">
                  View Full Analysis →
                </a>
              </div>

              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. All rights reserved.<br>
                  <a href="${process.env.FRONTEND_URL}/unsubscribe" style="color: #9CA3AF;">Unsubscribe</a>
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
      subject: "❌ CV Analysis Failed — Please Try Again",
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden;">
              
              <div style="background: #1E3A8A; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
              </div>

              <div style="padding: 40px;">
                <h2 style="color: #111827;">Hi ${userName || "there"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6;">
                  Unfortunately, your CV analysis for <strong>${filename || "your CV"}</strong> failed. 
                  This can happen due to a temporary issue. Please try again.
                </p>

                <a href="${process.env.FRONTEND_URL}"
                   style="display: inline-block; background: #DC2626; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold;">
                  Try Again →
                </a>
              </div>

              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. All rights reserved.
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
  expiresAt,
) => {
  if (!userEmail) return;
  try {
    const confirmUrl = `${process.env.FRONTEND_URL}/gdpr/confirm-deletion?code=${confirmationCode}`;
    const response = await resend.emails.send({
      from: FROM,
      to: userEmail,
      subject: "⚠️ Confirm Your Account Deletion Request",
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.08);">
              <div style="background: #DC2626; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
                <p style="color: #FCA5A5; margin: 8px 0 0 0;">Account Deletion Request</p>
              </div>
              <div style="padding: 40px;">
                <h2 style="color: #111827;">Hi ${userName || "there"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6;">
                  We received a request to permanently delete your account and anonymize all your personal data.
                </p>
                <p style="color: #DC2626; font-weight: bold;">
                  ⚠️ This action is IRREVERSIBLE. All your CVs, analyses, and personal information will be anonymized.
                </p>
                <a href="${confirmUrl}"
                   style="display: inline-block; background: #DC2626; color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-size: 16px; font-weight: bold; margin: 24px 0;">
                  Confirm Deletion →
                </a>
                <p style="color: #9CA3AF; font-size: 13px;">
                  This link expires on ${new Date(expiresAt).toLocaleDateString("de-DE")}.<br>
                  If you did not request this, ignore this email — your account is safe.
                </p>
              </div>
              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. GDPR Article 17 — Right to Erasure.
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
      subject: "✅ Your Data Has Been Deleted",
      html: `
        <!DOCTYPE html>
        <html>
          <body style="font-family: Arial, sans-serif; background: #f9fafb; margin: 0; padding: 0;">
            <div style="max-width: 600px; margin: 40px auto; background: white; border-radius: 12px; overflow: hidden;">
              <div style="background: #1E3A8A; padding: 32px 40px;">
                <h1 style="color: white; margin: 0; font-size: 24px;">CV Evaluator AI</h1>
              </div>
              <div style="padding: 40px;">
                <h2 style="color: #111827;">Hi ${userName || "there"} 👋</h2>
                <p style="color: #6B7280; font-size: 16px; line-height: 1.6;">
                  Your account deletion request has been processed. All your personal data has been anonymized in compliance with GDPR Article 17.
                </p>
                <div style="background: #F0FDF4; border: 1px solid #86EFAC; border-radius: 8px; padding: 20px; margin: 24px 0;">
                  <p style="color: #166534; margin: 0; font-weight: bold;">✅ What was anonymized:</p>
                  <ul style="color: #166534; margin: 8px 0 0 0;">
                    <li>Personal information (name, email, phone)</li>
                    <li>Resume content</li>
                    <li>Account profile</li>
                  </ul>
                </div>
                <p style="color: #9CA3AF; font-size: 13px;">
                  Audit logs are retained for 7 years as required by German law (HGB §257).
                </p>
              </div>
              <div style="background: #F9FAFB; padding: 24px 40px; border-top: 1px solid #E5E7EB;">
                <p style="color: #9CA3AF; font-size: 12px; margin: 0; text-align: center;">
                  © ${new Date().getFullYear()} CV Evaluator AI. GDPR Compliant.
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
