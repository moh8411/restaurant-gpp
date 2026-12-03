import { UtensilsCrossed } from "lucide-react";

export function Brand() {
  return (
    <>
      <span className="brand-mark" aria-hidden="true"><UtensilsCrossed size={18} strokeWidth={2.25} /></span>
      <span className="brand-wordmark" translate="no">Restaurant GPP</span>
    </>
  );
}
