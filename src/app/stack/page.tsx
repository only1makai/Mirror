import { redirect } from "next/navigation";

// Stack now lives under You. Kept so old links and bookmarks still land.
export default function StackPage() {
  redirect("/you");
}
