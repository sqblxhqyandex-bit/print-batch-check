import type { NativeRouteProps } from "@/components/native/registry";
import { LegalArticle } from "@/components/site/LegalArticle";

export function PrivacyPage(props: NativeRouteProps) {
  return <LegalArticle {...props} kind="privacy" />;
}
