/**
 * JobPilot AI — Gmail → /api/inbound/email bridge (Google Apps Script).
 *
 * Runs in YOUR Google account (script.google.com), every 15 minutes.
 * Sends each job-alert email labelled "jobpilot-alerts" to JobPilot once,
 * then labels it "jobpilot-done". No mailbox password or token leaves Google.
 *
 * Setup: see docs/EMAIL_INGESTION.md. Script property required:
 *   INBOUND_EMAIL_SECRET = same value as the Vercel env var.
 */
const ENDPOINT = 'https://jobpilot-ai-lake.vercel.app/api/inbound/email';
const TODO_LABEL = 'jobpilot-alerts';
const DONE_LABEL = 'jobpilot-done';

function processJobAlerts() {
  const secret = PropertiesService.getScriptProperties().getProperty('INBOUND_EMAIL_SECRET');
  if (!secret) throw new Error('Missing script property INBOUND_EMAIL_SECRET');
  const done = GmailApp.getUserLabelByName(DONE_LABEL) || GmailApp.createLabel(DONE_LABEL);
  const threads = GmailApp.search('label:' + TODO_LABEL + ' -label:' + DONE_LABEL + ' newer_than:14d', 0, 25);
  threads.forEach(function (thread) {
    let delivered = true;
    thread.getMessages().forEach(function (message) {
      const payload = {
        messageId: message.getId(),
        from: message.getFrom(),
        subject: message.getSubject().slice(0, 1000),
        html: message.getBody().slice(0, 1500000),
        text: message.getPlainBody().slice(0, 200000),
        receivedAt: message.getDate().toISOString(),
      };
      const response = UrlFetchApp.fetch(ENDPOINT, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + secret },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
      });
      const code = response.getResponseCode();
      // 200 = stored, 202 = not a recognised alert (ignored). Anything else retries next run.
      if (code !== 200 && code !== 202) {
        delivered = false;
        console.warn('JobPilot rejected ' + payload.messageId + ': HTTP ' + code);
      }
    });
    if (delivered) thread.addLabel(done);
  });
}

/** Run once by hand to create the 15-minute trigger. */
function installTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'processJobAlerts') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('processJobAlerts').timeBased().everyMinutes(15).create();
}
