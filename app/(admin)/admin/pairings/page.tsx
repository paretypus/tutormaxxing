import { redirect } from "next/navigation";
import { ROUTES } from "@/src/shared/navigation/routes";

export default function AdminPairingsPage() {
  redirect(ROUTES.adminSessions);
}
