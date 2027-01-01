import { redirect } from "next/navigation";
import { ROUTES } from "@/src/shared/navigation/routes";

export default function AdminAttendancePage() {
  redirect(ROUTES.adminSessions);
}
