import { notFound } from "next/navigation";
import { SmallBusinessPage } from "./small-business-page";
import { smallShelfIsOpen } from "@/lib/small-shelf";

export default function SmallBusinessRoute() {
  if (!smallShelfIsOpen()) notFound();
  return <SmallBusinessPage />;
}
