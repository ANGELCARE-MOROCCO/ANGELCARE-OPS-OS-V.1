import Link from "@/angelcare-marketplace/navigation-care-orbit/CareOrbitLink";
import {
  WalletCards,
  ArrowRight,
  ShieldCheck,
  Tag,
  Gift,
  ListChecks,
  Clock3,
} from "lucide-react";
import type { WalletSummary } from "../types";
import { WALLET_BUCKET_COPY } from "../content";
import { LiveExperienceSlot } from "../../live-experience-command/components/LiveExperienceSlot";
import { PageTitle, Panel, Metrics, Empty, Editorial, Help } from "./UI";
import { L, accountHref, amount, date, stateLabel, type Locale } from "./model";
import s from "./portal.module.css";
export function PortalWallet({
  data,
  locale: l,
}: {
  data: WalletSummary;
  locale: Locale;
}) {
  const w = data.account;
  return (
    <main className={s.page} data-ac-surface="wallet">
      <LiveExperienceSlot name="wallet_dashboard" />
      <LiveExperienceSlot name="price_panel" />
      <PageTitle
        title="AC Privilege Wallet"
        body={L(
          l,
          "Vos crédits internes, vos mouvements et vos avantages applicables.",
          "Your internal credits, activity and applicable benefits.",
          "أرصدة داخلية ومعاملات ومزايا قابلة للتطبيق.",
        )}
      />
      <section className={s.balance}>
        <div>
          <strong>
            {L(l, "Solde disponible", "Available balance", "الرصيد المتاح")}
          </strong>
          <b>{amount(w.available_balance, l, "AC")}</b>
        </div>
        <div>
          <span>
            {L(l, "Référence du compte", "Account reference", "مرجع الحساب")}
          </span>
          <strong>{w.public_reference}</strong>
          <small>
            {L(
              l,
              "Valeur d’achat interne",
              "Internal purchase value",
              "قيمة شراء داخلية",
            )}
          </small>
        </div>
        <div className={s.actions}>
          <Link className={s.button} href={accountHref(l, "wallet/top-up")}>
            {L(l, "Recharger", "Top up", "شحن الرصيد")}
          </Link>
          <Link
            className={s.outline}
            href={accountHref(l, "wallet/transactions")}
          >
            {L(l, "Historique", "History", "السجل")}
          </Link>
        </div>
      </section>
      <Metrics
        items={[
          {
            label: L(
              l,
              "Crédits achetés",
              "Purchased credits",
              "الأرصدة المشتراة",
            ),
            value: amount(w.purchased_balance, l, "AC"),
          },
          {
            label: L(
              l,
              "Bonus & privilèges",
              "Bonuses & privileges",
              "المكافآت والامتيازات",
            ),
            value: amount(w.bonus_balance, l, "AC"),
          },
          {
            label: L(
              l,
              "Crédits réservés",
              "Reserved credits",
              "الأرصدة المحجوزة",
            ),
            value: amount(w.reserved_balance, l, "AC"),
          },
          {
            label: L(
              l,
              "Crédits à échéance",
              "Expiring credits",
              "أرصدة تنتهي صلاحيتها",
            ),
            value: amount(w.expiring_balance, l, "AC"),
          },
          {
            label: L(
              l,
              "Économies cumulées",
              "Lifetime savings",
              "إجمالي التوفير",
            ),
            value: amount(w.lifetime_savings, l, "Dh"),
          },
        ]}
      />
      <div className={s.walletLayout}>
        <div>
          <Panel
            title={L(
              l,
              "Composition de mon Wallet",
              "My Wallet breakdown",
              "تفاصيل محفظتي",
            )}
          >
            <div className={s.tableScroll}>
              <table className={s.table}>
                <thead>
                  <tr>
                    {[
                      L(l, "Compartiment", "Bucket", "القسم"),
                      L(l, "Disponible", "Available", "المتاح"),
                      L(l, "Réservé", "Reserved", "المحجوز"),
                      L(l, "Échéance", "Expiry", "الصلاحية"),
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {w.buckets.map((b, i) => (
                    <tr key={`${b.bucket_kind}:${b.expires_at || i}`}>
                      <th>
                        {WALLET_BUCKET_COPY[b.bucket_kind]?.[l] ||
                          b.bucket_kind}
                      </th>
                      <td>{amount(b.available_amount, l, "AC")}</td>
                      <td>{amount(b.reserved_amount, l, "AC")}</td>
                      <td>{date(b.expires_at, l)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!w.buckets.length ? (
              <Empty>
                {L(
                  l,
                  "Aucun compartiment crédité.",
                  "No credited bucket.",
                  "لا يوجد قسم به رصيد.",
                )}
              </Empty>
            ) : null}
          </Panel>
          <Panel
            title={L(
              l,
              "Mouvements récents",
              "Recent activity",
              "المعاملات الأخيرة",
            )}
            action={
              <Link href={accountHref(l, "wallet/transactions")}>
                {L(l, "Relevé complet", "Full statement", "الكشف الكامل")}
                <ArrowRight size={12} />
              </Link>
            }
          >
            <div className={s.tableScroll}>
              <table className={s.table}>
                <thead>
                  <tr>
                    {[
                      L(l, "Date", "Date", "التاريخ"),
                      L(l, "Description", "Description", "الوصف"),
                      L(l, "Compartiment", "Bucket", "القسم"),
                      L(l, "Mouvement", "Movement", "المعاملة"),
                      L(l, "Solde", "Balance", "الرصيد"),
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.recentEntries.slice(0, 8).map((e) => (
                    <tr key={e.id}>
                      <td>{date(e.effective_at, l)}</td>
                      <th>
                        {e.description}
                        <small>{e.public_reference}</small>
                      </th>
                      <td>
                        {WALLET_BUCKET_COPY[e.bucket_kind]?.[l] ||
                          e.bucket_kind}
                      </td>
                      <td data-direction={e.direction}>
                        {e.direction === "credit" ? "+" : "−"}
                        {amount(e.amount, l, "AC")}
                      </td>
                      <td>{amount(e.balance_after, l, "AC")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!data.recentEntries.length ? (
              <Empty>
                {L(
                  l,
                  "Aucun mouvement enregistré.",
                  "No activity recorded.",
                  "لا توجد معاملات مسجلة.",
                )}
              </Empty>
            ) : null}
          </Panel>
        </div>
        <aside>
          <Panel
            title={L(
              l,
              "Mon statut & mes privilèges",
              "My status & privileges",
              "حالتي وامتيازاتي",
            )}
          >
            <div className={s.member}>
              <WalletCards size={19} />
              <strong>{w.membership?.tier_name || "AC Wallet"}</strong>
              <span className={s.badge}>{stateLabel(w.status, l)}</span>
            </div>
            {[
              {
                Icon: Tag,
                title: L(l, "Prix Wallet", "Wallet prices", "أسعار المحفظة"),
                body: L(
                  l,
                  "Comparaison quand une politique s’applique.",
                  "Comparison when an applicable policy exists.",
                  "المقارنة عند وجود سياسة قابلة للتطبيق.",
                ),
              },
              {
                Icon: Gift,
                title: L(
                  l,
                  "Offres éligibles",
                  "Eligible offers",
                  "العروض المؤهلة",
                ),
                body: L(
                  l,
                  "Selon les campagnes actives et votre éligibilité.",
                  "Subject to active campaigns and your eligibility.",
                  "حسب الحملات النشطة وأهليتكم.",
                ),
              },
              {
                Icon: ListChecks,
                title: L(
                  l,
                  "Historique & contrôle",
                  "History & control",
                  "السجل والمتابعة",
                ),
                body: L(
                  l,
                  "Réservations et remboursements tracés.",
                  "Traceable holds and refunds.",
                  "حجوزات واستردادات قابلة للتتبع.",
                ),
              },
            ].map(({ Icon, title, body }) => (
              <article className={s.privilege} key={title}>
                <Icon size={24} />
                <div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              </article>
            ))}
            <Link
              className={s.outline}
              href={accountHref(l, "wallet/privileges")}
            >
              {L(
                l,
                "Consulter les politiques publiées",
                "View published policies",
                "عرض السياسات المنشورة",
              )}
            </Link>
          </Panel>
        </aside>
      </div>
      {data.expiring.length ? (
        <Panel title={L(l, "À surveiller", "To watch", "للمتابعة")}>
          <div className={s.expiring}>
            {data.expiring.map((e, i) => (
              <span key={i}>
                <Clock3 size={15} />
                {amount(e.amount, l, "AC")} · {date(e.expiresAt, l)}
              </span>
            ))}
          </div>
        </Panel>
      ) : null}
      <Editorial locale={l} kind="wallet" />
      <Panel
        title={L(
          l,
          "Recharger en toute clarté",
          "Top up with clarity",
          "شحن الرصيد بوضوح",
        )}
      >
        <div className={s.threeColumns}>
          {[
            [
              L(l, "Choisir le montant", "Choose the amount", "اختيار المبلغ"),
              L(
                l,
                "Sélectionnez le montant de crédits souhaité.",
                "Select the amount of credits you need.",
                "اختاروا مبلغ الرصيد الذي تحتاجونه.",
              ),
            ],
            [
              L(
                l,
                "Moyen de paiement disponible",
                "Available payment method",
                "وسيلة الدفع المتاحة",
              ),
              L(
                l,
                "Utilisez un moyen proposé à l’étape de recharge.",
                "Use a method offered during the top-up step.",
                "استخدموا وسيلة معروضة أثناء الشحن.",
              ),
            ],
            [
              L(
                l,
                "Crédits après confirmation réelle",
                "Credits after actual confirmation",
                "الأرصدة بعد التأكيد الفعلي",
              ),
              L(
                l,
                "Les crédits sont disponibles après confirmation du paiement.",
                "Credits become available after payment is confirmed.",
                "تصبح الأرصدة متاحة بعد تأكيد الدفع.",
              ),
            ],
          ].map(([title, body], i) => (
            <article key={i}>
              <b>{i + 1}</b>
              <div>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </article>
          ))}
        </div>
      </Panel>
      <div className={s.quickTools}>
        <Link href={`/angelcare-marketplace/${l}/marketplace`}>
          <Tag size={22} />
          <strong>
            {L(
              l,
              "Comparez avant de payer",
              "Compare before paying",
              "قارنوا قبل الدفع",
            )}
          </strong>
          <ArrowRight size={13} />
        </Link>
        <Link href={accountHref(l, "settings")}>
          <ShieldCheck size={22} />
          <strong>
            {L(
              l,
              "Protégez votre compte",
              "Protect your account",
              "احموا حسابكم",
            )}
          </strong>
          <ArrowRight size={13} />
        </Link>
      </div>
      <Help locale={l} />
    </main>
  );
}
