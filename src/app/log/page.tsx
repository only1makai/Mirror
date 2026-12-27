import { redirect } from "next/navigation";

// The daily log now lives on Today. Kept so old links and bookmarks still land.
export default function LogPage() {
  redirect("/");
}
