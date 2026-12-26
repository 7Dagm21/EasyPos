import { Link } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/utils";
import type { ReportBestSeller } from "../-type";

export function BestSellers({ products }: { products: ReportBestSeller[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Best sellers</CardTitle>
        <CardDescription>The products that brought in the most money.</CardDescription>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <EmptyState icon={Package} title="Nothing was sold" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Units</TableHead>
                <TableHead className="text-right">Sales</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.product_id}>
                  <TableCell className="break-words whitespace-normal">
                    <Link
                      to="/dashboard/products/$productId"
                      params={{ productId: String(product.product_id) }}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {product.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {product.units_sold.toLocaleString("en-US")}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(product.revenue)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
