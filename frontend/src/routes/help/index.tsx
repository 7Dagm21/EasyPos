import { createFileRoute, Link, type LinkProps } from "@tanstack/react-router";
import {
  Banknote,
  Boxes,
  ChartColumn,
  type LucideIcon,
  PackagePlus,
  ReceiptText,
  ShoppingCart,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/help/")({
  component: HelpPage,
});

interface Topic {
  icon: LucideIcon;
  title: string;
  steps: readonly string[];
  link: { to: LinkProps["to"]; label: string };
}

const SELLING: readonly Topic[] = [
  {
    icon: ShoppingCart,
    title: "Make a sale",
    steps: [
      "Scan a barcode, or search for a product and press Add.",
      "Check the cart, and change the quantities if you need to.",
      "Choose cash, card, or mobile money, then press Charge.",
      "Print the receipt if the customer wants one, and press New sale.",
    ],
    link: { to: "/dashboard/checkout", label: "Open point of sale" },
  },
  {
    icon: Banknote,
    title: "Check your cash with a shift",
    steps: [
      "Before you sell, open a shift with the cash you already have for giving change.",
      "Sell as usual. EasyPOS adds up your cash sales.",
      "When you finish, count all the cash and close the shift. You see if any is missing.",
    ],
    link: { to: "/dashboard/shifts", label: "Open shifts" },
  },
  {
    icon: ReceiptText,
    title: "Find or print an old receipt",
    steps: [
      "Search by receipt number, customer, or cashier, or choose the dates.",
      "Open the receipt and press Print receipt.",
    ],
    link: { to: "/dashboard/receipts", label: "Open receipts" },
  },
];

const MANAGING: readonly Topic[] = [
  {
    icon: PackagePlus,
    title: "Add a product",
    steps: [
      "Press Add product, and enter its name, price, category, and SKU (your own product code).",
      "Add the barcode if it has one, so it can be scanned.",
      "Enter how many you have, and when you want to be warned that stock is low.",
    ],
    link: { to: "/dashboard/products", label: "Open products" },
  },
  {
    icon: Boxes,
    title: "Record a delivery or fix the stock",
    steps: [
      "Find the product and press Update stock.",
      "Choose what happened, such as a delivery, damaged units, or a count of the shelf.",
      "Enter the number of units. The change is saved in the history.",
    ],
    link: { to: "/dashboard/inventory", label: "Open inventory" },
  },
  {
    icon: ChartColumn,
    title: "See how the store is doing",
    steps: [
      "Choose the days, such as the last 7.",
      "See the total, the best sellers, and how people paid.",
      "Press Export CSV to open the sales in Excel.",
    ],
    link: { to: "/dashboard/reports", label: "Open reports" },
  },
  {
    icon: UserPlus,
    title: "Add someone to your team",
    steps: [
      "Add the person with their email, a username, and a first password.",
      "They sign in with the email and password. Ask them to change it under Security.",
      "If they leave, deactivate or remove them. Their past sales are kept.",
    ],
    link: { to: "/settings/team", label: "Open team" },
  },
];

const PROBLEMS = [
  [
    "A product can't be added to the cart",
    "It is sold out. If you do have it, an owner or manager can update its stock.",
  ],
  ["A page or button is missing", "Your role may not include it. Ask the owner of your store."],
  [
    "Can't reach the server",
    "Check your internet connection. Sales can't be saved until the message is gone.",
  ],
  [
    "Someone may know your password",
    "Open Account Settings from the menu at the top right, then change it under Security. Your other devices are signed out.",
  ],
] as const;

function HelpPage() {
  const { user } = useAuth();
  const topics = canManageStore(user) ? [...SELLING, ...MANAGING] : SELLING;

  return (
    <div className="space-y-6">
      <PageHeader title="Help" description="How to do the most common tasks." />
      <div className="grid gap-4 md:grid-cols-2">
        {topics.map((topic) => (
          <TopicCard key={topic.title} topic={topic} />
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>When something doesn&apos;t work</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 md:grid-cols-2">
            {PROBLEMS.map(([problem, answer]) => (
              <div key={problem}>
                <dt className="font-medium">{problem}</dt>
                <dd className="mt-1 text-muted-foreground">{answer}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}

function TopicCard({ topic: { icon: Icon, title, steps, link } }: { topic: Topic }) {
  return (
    <Card>
      <CardHeader className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-brand">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <ol className="list-decimal space-y-1.5 pl-5">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <Link
          to={link.to}
          className="mt-auto font-medium text-primary underline-offset-4 hover:underline"
        >
          {link.label}
        </Link>
      </CardContent>
    </Card>
  );
}
