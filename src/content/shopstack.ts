/**
 * Fictional ShopStack platform constants. Every lesson uses these so the story stays consistent.
 * Addressing follows the project rules: 10.60.0.0/21 private, RFC 5737 public, .example domains.
 */
export const SHOPSTACK = {
  name: 'ShopStack',
  domain: 'shopstack.example',
  apiDomain: 'api.shopstack.example',
  adminDomain: 'admin.shopstack.example',
  ingress: { prod: '203.0.113.20', staging: '203.0.113.21' },
  sampleClient: '198.51.100.42',
  subnets: {
    edge: '10.60.0.0/24',
    app: '10.60.1.0/24',
    data: '10.60.2.0/24',
    cache: '10.60.3.0/24',
    pods: '10.60.4.0/22',
  },
  hosts: {
    'app-01': '10.60.1.11',
    'app-02': '10.60.1.12',
    pgbouncer: '10.60.2.5',
    'orders-db-primary': '10.60.2.10',
    'orders-db-replica': '10.60.2.11',
    'session-cache': '10.60.3.10',
  },
  services: ['storefront', 'catalog-svc', 'cart-svc', 'orders-svc', 'payments-svc'],
  placeholderSecret: 'EXAMPLE-NOT-A-SECRET-001',
} as const;
