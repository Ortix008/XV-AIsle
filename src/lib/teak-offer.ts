/** Contiguous US states. AK, HI, DC and territories stay out of the shipping region. */
export const LOWER_48_REGIONS = [
  "AL", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "ID", "IL", "IN", "IA", "KS", "KY", "LA",
  "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND",
  "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
] as const;

/** Offer fields shared by the aisle product page and the shop product page. */
export function andersonMerchantOffer(
  sku: { leadBusinessDays: number | null },
  pageUrl: string,
  priceCents: number,
  buyable: boolean,
) {
  return {
    "@type": "Offer",
    url: pageUrl,
    priceCurrency: "USD",
    price: (priceCents / 100).toFixed(2),
    availability: buyable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: "XV-AIsle" },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: "0", currency: "USD" },
      shippingDestination: {
        "@type": "DefinedRegion",
        addressCountry: "US",
        addressRegion: [...LOWER_48_REGIONS],
      },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: {
          "@type": "QuantitativeValue",
          minValue: sku.leadBusinessDays ?? 2,
          maxValue: sku.leadBusinessDays ?? 2,
          unitCode: "DAY",
        },
        transitTime: {
          "@type": "QuantitativeValue",
          minValue: 3,
          maxValue: 5,
          unitCode: "DAY",
        },
      },
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "US",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 14,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
    },
  };
}
