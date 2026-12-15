import * as React from "react";
import { useTranslation } from "react-i18next";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";

export function DataTable<T>({
  label,
  columns,
  rows,
  getKey,
  renderRow,
  hasMore,
  onLoadMore,
  loadingMore,
  loadMoreLabel,
  loadingLabel,
}: {
  label: string;
  columns: string[];
  rows: T[];
  getKey: (r: T) => string;
  renderRow: (r: T) => React.ReactNode[];
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  /** Explicit label wins; defaults to the keyed `adminLoadMore` string. */
  loadMoreLabel?: string;
  /** Explicit loading label wins; defaults to the keyed `adminLoading` string. */
  loadingLabel?: string;
}) {
  const { t } = useTranslation();
  return (
    <div>
      <div
        tabIndex={0}
        role="region"
        aria-label={label}
        className="max-h-[60vh] overflow-auto rounded-lg border"
      >
        <Table>
          <TableHeader className="sticky top-0 bg-background">
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c} scope="col">
                  {c}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={getKey(r)}>
                {renderRow(r).map((cell, i) => (
                  <TableCell key={i}>{cell}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {hasMore ? (
        <div className="mt-2">
          <Button variant="outline" onClick={onLoadMore} disabled={loadingMore}>
            {loadingMore
              ? (loadingLabel ?? t("adminLoading"))
              : (loadMoreLabel ?? t("adminLoadMore"))}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
