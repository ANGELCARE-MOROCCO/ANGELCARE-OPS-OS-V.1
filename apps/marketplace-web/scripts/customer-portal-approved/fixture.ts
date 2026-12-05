// Isolated QA records only. Never imported by production routes.
import type {
  CustomerPortfolio,
  WalletSummary,
  PaymentIntent,
  CustomerAddress,
} from "../../angelcare-marketplace/customer-commerce/types";
import type { FamilyDashboardData } from "../../angelcare-marketplace/family-experience/types";
import type { Locale } from "../../angelcare-marketplace/customer-commerce/approved-portal/model";
const types = [
  "product_order",
  "kit_order",
  "family_booking",
  "recurring_service",
  "academy_enrollment",
  "b2b_quotation",
  "partner_activation",
  "quality_assessment",
] as const;
export function fixture(l: Locale = "fr", empty = false) {
  const stamp = "2026-12-05T10:00:00Z",
    future = new Date(Date.now() + 86400000 * 2).toISOString();
  const account = {
    id: "qa-account",
    public_reference: "QA-CUSTOMER",
    account_kind: "individual",
    display_name: "QA Customer",
    email: "qa@example.invalid",
    phone: "0612345678",
    status: "active",
    email_verified_at: stamp,
    phone_verified_at: null,
  };
  const wallet = {
    id: "qa-wallet",
    public_reference: "QA-WALLET",
    customer_account_id: account.id,
    status: "active",
    currency_label: "AC",
    available_balance: 0,
    purchased_balance: 0,
    bonus_balance: 0,
    reserved_balance: 0,
    expiring_balance: 0,
    lifetime_funded: 0,
    lifetime_spent: 0,
    lifetime_savings: 0,
    buckets: empty
      ? []
      : [
          {
            bucket_kind: "purchased",
            available_amount: 0,
            reserved_amount: 0,
            expires_at: null,
          },
        ],
    membership: null,
    created_at: stamp,
    updated_at: stamp,
  };
  const journeys = empty
    ? []
    : types.map((type, i) => ({
        id: "qa-journey-" + i,
        public_reference: "QA-J-" + i,
        journey_type: type,
        status:
          i === 0
            ? "awaiting_customer"
            : i === 2
              ? "registered"
              : i === 3
                ? "scheduled"
                : "in_progress",
        locale: l,
        title: [
          "QA Kit Montessori",
          "QA Cartes visuelles",
          "QA Garde ponctuelle",
          "QA Garde récurrente",
          "QA Academy",
          "QA Devis",
          "QA Abonnement",
          "QA Quality Check",
        ][i],
        subtitle: "QA · isolated fixture",
        owner_user_id: null,
        customer_account_id: account.id,
        canonical_object_type: "catalog_item",
        canonical_object_id: "qa-item-" + i,
        territory_id: null,
        current_authority: "qa-authority",
        next_action_label: "QA prochaine action",
        risk_level: "low",
        completion_percent: 20,
        scheduled_start_at: i === 3 ? future : null,
        scheduled_end_at: null,
        financial_status: {
          total_amount: i === 0 ? 0 : 400,
          currency_label: "Dh",
        },
        fulfillment_status: {
          status: "awaiting_validation",
          provider_confirmed: false,
        },
        customer_context: { city: "QA City" },
        metadata: {},
        assisted_order_payload: {},
        events: [],
        actions:
          i === 0
            ? [
                {
                  id: "qa-action",
                  action_key: "qa",
                  title: "QA action à effectuer",
                  description: "QA action",
                  status: "open",
                  due_at: future,
                  action_url: null,
                  evidence: {},
                },
              ]
            : [],
        documents:
          i === 0
            ? [
                {
                  id: "qa-doc",
                  document_type: "invoice",
                  title: "QA Facture",
                  locale: l,
                  visibility: "customer",
                  download_url: "/qa-document.pdf",
                  expires_at: null,
                  status: "published",
                  published_at: stamp,
                },
              ]
            : [],
        notifications:
          i === 0
            ? [
                {
                  id: "qa-notification",
                  channel: "in_app",
                  title: "QA Notification",
                  message: "QA Message",
                  status: "delivered",
                  deep_link: null,
                  scheduled_at: stamp,
                },
              ]
            : [],
        change_requests: [],
        recovery_cases: [],
        created_at: stamp,
        updated_at: stamp,
      }));
  const catalogItems = Object.fromEntries(
    journeys.map((j, i) => [
      j.id,
      {
        id: "qa-item-" + i,
        slug: "qa-offer-" + i,
        name: j.title,
        kind: i < 2 ? "kit" : "service",
        media_url:
          "/angelcare-marketplace/families-world-r2/" +
          (i < 2 ? "kits" : "care") +
          ".jpg",
        price_mode: "starting_from",
        price_amount: i === 0 ? 0 : 400,
        currency_label: "Dh",
        availability_status: "available",
        category_title: "QA category",
        short_description: "QA catalogue description",
      },
    ]),
  );
  const payment = {
    id: "qa-pay",
    public_reference: "QA-PAY",
    customer_account_id: account.id,
    status: "pending",
    currency_label: "Dh",
    expected_amount: 400,
    due_now_amount: 400,
    due_later_amount: 0,
    captured_amount: 0,
    refunded_amount: 0,
    selected_method: "bank_transfer",
    canonical_object_type: "family_request",
    created_at: stamp,
    updated_at: stamp,
  } as unknown as PaymentIntent;
  const portfolio = {
    locale: l,
    account,
    wallet,
    journeys,
    filteredJourneys: journeys,
    filter: "all",
    counts: {},
    pendingPayments: empty ? [] : [payment],
    catalogItems,
  } as unknown as CustomerPortfolio;
  const entry = {
    id: "qa-entry",
    public_reference: "QA-ENTRY",
    wallet_account_id: "qa-wallet",
    entry_type: "topup_credit",
    bucket_kind: "purchased",
    direction: "credit",
    amount: 200,
    balance_after: 200,
    source_type: "qa",
    reason_code: "qa_topup",
    description: "QA Ledger entry",
    effective_at: stamp,
    created_at: stamp,
  };
  const summary = {
    account: wallet,
    recentEntries: empty ? [] : [entry],
    activePolicies: [],
    expiring: [],
    recommendations: [],
  } as unknown as WalletSummary;
  const family = {
    account: {
      ...account,
      app_user_id: "qa-user",
      city: "QA City",
      preferred_locale: l,
      onboarding_status: "in_progress",
      consent_status: "granted",
    },
    children: empty
      ? []
      : [
          {
            id: "qa-child",
            public_reference: "QA-CHILD",
            family_account_id: "qa-family",
            first_name: "QA Child",
            birth_date: "2020-01-01",
            age_group: "6-8",
            school_level: "QA school",
            languages: ["fr"],
            interests: [],
            allergies: "QA PRIVATE ALLERGY NEVER ON OVERVIEW",
            medical_boundaries: null,
            support_notes: null,
            status: "active",
          },
        ],
    requests: empty
      ? []
      : [
          {
            id: "qa-request",
            public_reference: "QA-REQUEST",
            service_family: "QA Garde ponctuelle",
            status: "submitted",
            requested_start_date: null,
            next_action: "QA next",
          },
        ],
    missions: [],
    reports: [],
    tickets: [],
    nextActions: [],
  } as unknown as FamilyDashboardData;
  const addresses = empty
    ? []
    : ([
        {
          id: "qa-address",
          label: "QA Home",
          address_type: "home",
          recipient_name: "QA Customer",
          city: "QA City",
          address_line: "QA Address",
          postal_code: "",
          phone: "0612345678",
          service_instructions: "",
          is_default: true,
          status: "active",
        },
      ] as CustomerAddress[]);
  return {
    portfolio,
    summary,
    family,
    addresses,
    payments: empty ? [] : [payment],
    items: empty ? [] : Object.values(catalogItems),
    session: {
      currentUserId: "qa-user",
      lastSignInAt: stamp,
      email: account.email,
      phone: account.phone,
    },
  };
}
