import type { Text } from '../lib/i18n';

/** The headline price block's texts (decision 10). `{price}` is replaced with the formatted amount. */
export const PRICE = {
  plusShipping: { el: '+ μεταφορικά (δεν αναφέρονται)', en: '+ shipping (not listed)' },
  productPrice: { el: 'τιμή προϊόντος {price}', en: 'product price {price}' },
  shipping: { el: 'μεταφορικά {price}', en: 'shipping {price}' },
  freeShipping: { el: 'δωρεάν μεταφορικά', en: 'free shipping' },
  finalPrice: { el: 'τελική τιμή', en: 'final price' },
  discount: { el: 'έκπτωση {n}%', en: '{n}% off' },
} satisfies Record<string, Text>;
