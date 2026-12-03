import { purchaseEmail } from "@/lib/email/templates";
import { siteUrl } from "@/lib/email/send-email";
import { productPath } from "@/lib/products";

// Produtos antigos usam chave; produtos server: true entram pela conta do site.
export function buildLicenseEmail({ customerEmail, licenseKey, orderNumber, product, expiresAt, downloadUrl, productUrl, maxMachines }) {
  return purchaseEmail({
    base: siteUrl(),
    email: customerEmail,
    licenseKey,
    orderNumber,
    product,
    expiresAt,
    maxMachines: maxMachines || 1,
    downloadUrl: downloadUrl || `${siteUrl()}/api/download/${product.id}`,
    productUrl: productUrl || downloadUrl || `${siteUrl()}${productPath(product.id)}`
  });
}
