import { PageSkeleton } from "@/components/page-states";

/** Shown instantly while the next page's data loads. */
export default function Loading() {
  return <PageSkeleton />;
}
