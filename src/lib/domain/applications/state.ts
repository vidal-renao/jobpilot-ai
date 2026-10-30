export const SENT_APPLICATION_STATUSES = ["applied", "interview", "rejected", "offer"] as const;
export const isSentApplication = (status: string | null | undefined) => SENT_APPLICATION_STATUSES.some(value => value === status);
export const isActiveApplication = (status: string) => ["preparing", "applied", "interview"].includes(status);
export const applicationHref = (jobId: string) => "/applications?application=" + encodeURIComponent(jobId);
export function effectivePackageStatus(packageStatus: string, applicationStatus?: string | null) {
 return isSentApplication(applicationStatus) ? "sent" : packageStatus;
}
