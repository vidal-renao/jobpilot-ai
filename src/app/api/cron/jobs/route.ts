import { timingSafeEqual } from "node:crypto";
import { refreshJobCatalogue } from "@/lib/domain/ingestion";
import { syncMailConnections } from "@/lib/domain/ingestion/mail-sync";
import { notifyUsers } from "@/lib/domain/notifications";
export const runtime="nodejs";
export const maxDuration=300;
export const dynamic="force-dynamic";
export async function GET(request:Request) {
  const secret=process.env.CRON_SECRET;
  const supplied=request.headers.get("authorization") ?? "";
  const expected=Buffer.from(`Bearer ${secret}`);
  const actual=Buffer.from(supplied);
  if(!secret || actual.length!==expected.length || !timingSafeEqual(actual,expected))return Response.json({error:"Unauthorized"},{status:401});
  // Independent sources: one failing must not block the other.
  const [catalogue,mail]=await Promise.allSettled([refreshJobCatalogue(),syncMailConnections()]);
  // Phone notifications run after ingestion so they count what this run added (approved service-role use, counts only).
  const [notify]=await Promise.allSettled([notifyUsers()]);
  const notificationFailures=notify.status==="fulfilled"?notify.value.filter(r=>r.error).length:0;
  const mailFailed=mail.status==="rejected" || (!mail.value.skipped && mail.value.connections.some(r=>r.error && r.error!=="SYNC_IN_PROGRESS"));
  const body={catalogue:catalogue.status==="fulfilled"?catalogue.value:{error:"Catalogue refresh failed"},mail:mail.status==="fulfilled"?mail.value:{error:"Mail sync failed"},notify:notify.status==="fulfilled"?{users:notify.value.length,sent:notify.value.filter(r=>r.sent).length,failed:notificationFailures}:{error:"Notifications failed"}};
  const failed=catalogue.status==="rejected" || mailFailed || notify.status==="rejected" || notificationFailures>0;
  return Response.json(body,{status:failed?503:200,headers:{"Cache-Control":"no-store"}});
}
