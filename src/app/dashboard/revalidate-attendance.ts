import "server-only";
import { revalidatePath } from "next/cache";

// Company changes affect both the entry form and all readers of the register.
export function revalidateAttendance() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/monthly-attendance");
  revalidatePath("/dashboard/member");
  revalidatePath("/dashboard/operations");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/reports/companies");
}

export function revalidateCompanies() {
  revalidatePath("/dashboard/companies");
  revalidateAttendance();
}
