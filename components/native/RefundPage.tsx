import type { NativeRouteProps } from "@/components/native/registry";
import { LegalArticle } from "@/components/site/LegalArticle";

export function RefundPage(props: NativeRouteProps) {
  return <LegalArticle {...props} kind="refund" />;
}
