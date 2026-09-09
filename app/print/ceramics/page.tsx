"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Box,
  Button,
  Center,
  Divider,
  Group,
  Image,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { IconArrowLeft, IconPrinter } from "@tabler/icons-react";
import api from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import {
  formatCeramicDimensions,
  getCeramicMeterUnitLabel,
  getPieceCoverageMeters,
} from "@/lib/ceramic-m2";
import type { CeramicItem, ProductType } from "@/types";
import styles from "./page.module.css";

function formatMoney(value: number) {
  return Number(value || 0).toFixed(2);
}

function formatM2(value: number) {
  return Number(value || 0).toFixed(2);
}

function formatPrintDate(value = new Date()) {
  return new Intl.DateTimeFormat("ar-IQ", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(value);
}

function formatSizeLabel(width: number, height: number): string {
  return `${Number(width).toFixed(2)} × ${Number(height).toFixed(2)} سم`;
}

function getProductTypeName(
  typeId: number | undefined,
  productTypes: ProductType[],
): string {
  if (!typeId) return "—";
  return productTypes.find((pt) => pt.id === typeId)?.name ?? "—";
}

function filterCeramicItems(
  items: CeramicItem[],
  productTypes: ProductType[],
  params: {
    search: string;
    typeId: string | null;
    width: string | null;
    height: string | null;
    size: string | null;
  },
): CeramicItem[] {
  const q = params.search.trim().toLowerCase();

  return items.filter((item) => {
    const itemWidth = Number(item.width);
    const itemHeight = Number(item.height);

    if (q) {
      const typeName = getProductTypeName(item.type_id, productTypes).toLowerCase();
      const matchesSearch =
        item.title.toLowerCase().includes(q) ||
        (item.bag || "").toLowerCase().includes(q) ||
        typeName.includes(q) ||
        formatSizeLabel(itemWidth, itemHeight).includes(q);
      if (!matchesSearch) return false;
    }

    if (params.typeId && String(item.type_id ?? "") !== params.typeId) {
      return false;
    }

    if (params.size) {
      const [sizeWidth, sizeHeight] = params.size.split("x").map(Number);
      if (itemWidth !== sizeWidth || itemHeight !== sizeHeight) return false;
    } else {
      if (params.width && itemWidth !== Number(params.width)) return false;
      if (params.height && itemHeight !== Number(params.height)) return false;
    }

    return true;
  });
}

export default function PrintCeramicsPage() {
  return (
    <Suspense
      fallback={
        <Center py="xl">
          <Loader size="lg" />
        </Center>
      }
    >
      <PrintCeramicsContent />
    </Suspense>
  );
}

function PrintCeramicsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const auto = searchParams.get("auto") === "1";
  const printedRef = useRef(false);

  const hydrateFromStorage = useAuthStore((s) => s.hydrateFromStorage);
  const hydrated = useAuthStore((s) => s.hydrated);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  const filterParams = useMemo(
    () => ({
      search: searchParams.get("search") ?? "",
      typeId: searchParams.get("type") || null,
      width: searchParams.get("width") || null,
      height: searchParams.get("height") || null,
      size: searchParams.get("size") || null,
    }),
    [searchParams],
  );

  const { data: items = [], isLoading, isError } = useQuery<CeramicItem[]>({
    queryKey: ["ceramic-items", "print"],
    queryFn: async () => {
      const { data } = await api.get("/items/ceramic");
      return data;
    },
    enabled: hydrated && !!token,
    retry: false,
  });

  const { data: productTypes = [] } = useQuery<ProductType[]>({
    queryKey: ["product-types", "print"],
    queryFn: async () => {
      const { data } = await api.get("/product-types");
      return data;
    },
    enabled: hydrated && !!token,
    retry: false,
  });

  const filtered = useMemo(
    () => filterCeramicItems(items, productTypes, filterParams),
    [items, productTypes, filterParams],
  );

  const hasActiveFilters =
    !!filterParams.search.trim() ||
    !!filterParams.typeId ||
    !!filterParams.width ||
    !!filterParams.height ||
    !!filterParams.size;

  const filterLabels = useMemo(() => {
    const labels: string[] = [];

    if (filterParams.typeId) {
      const typeName =
        productTypes.find((pt) => String(pt.id) === filterParams.typeId)?.name ??
        filterParams.typeId;
      labels.push(`النوع: ${typeName}`);
    }
    if (filterParams.size) {
      const [w, h] = filterParams.size.split("x").map(Number);
      labels.push(`المقاس: ${formatSizeLabel(w, h)}`);
    } else {
      if (filterParams.width) {
        labels.push(`العرض: ${Number(filterParams.width).toFixed(2)} سم`);
      }
      if (filterParams.height) {
        labels.push(`الارتفاع: ${Number(filterParams.height).toFixed(2)} سم`);
      }
    }
    if (filterParams.search.trim()) {
      labels.push(`بحث: ${filterParams.search.trim()}`);
    }

    return labels;
  }, [filterParams, productTypes]);

  const totals = useMemo(() => {
    const stockM2 = filtered.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0),
      0,
    );
    return {
      count: filtered.length,
      stockM2,
    };
  }, [filtered]);

  useEffect(() => {
    if (!auto) return;
    if (isLoading) return;
    if (!hydrated || !token) return;
    if (printedRef.current) return;

    printedRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 300);

    return () => window.clearTimeout(timer);
  }, [auto, isLoading, hydrated, token]);

  if (isLoading || !hydrated) {
    if (isError || (hydrated && !token)) {
      return (
        <Center py="xl">
          <Stack align="center" gap="sm">
            <Text c="red">تعذر تحميل منتجات السيراميك. يرجى تسجيل الدخول.</Text>
            <Button onClick={() => router.push("/login")}>تسجيل الدخول</Button>
          </Stack>
        </Center>
      );
    }

    return (
      <Center py="xl">
        <Loader size="lg" />
      </Center>
    );
  }

  return (
    <>
      <Box className={styles.printPage} p="md">
        <Paper
          withBorder
          shadow="xs"
          radius="md"
          p="md"
          className={styles.noPrint}
        >
          <Group justify="space-between" wrap="wrap">
            <Group>
              <Button
                variant="subtle"
                leftSection={<IconArrowLeft size={16} />}
                onClick={() => router.push("/dashboard/ceramics")}
              >
                رجوع
              </Button>
              <Button
                leftSection={<IconPrinter size={16} />}
                onClick={() => window.print()}
              >
                طباعة
              </Button>
            </Group>
            <Text size="sm" c="dimmed">
              {totals.count} منتج معروض
            </Text>
          </Group>
        </Paper>

        <Paper
          withBorder
          shadow="sm"
          radius="md"
          p="lg"
          mt="md"
          className={styles.printCard}
        >
          <Group justify="space-between" align="flex-start" wrap="wrap">
            <Group gap="md" align="center">
              <Image
                src="/assets/logo-ak.svg"
                alt="Logo"
                h={48}
                w="auto"
                style={{ flexShrink: 0 }}
              />
              <div>
                <Title order={2} mb={4} c="gray.9">
                  كشف منتجات السيراميك
                </Title>
                <div className={styles.headerMeta}>
                  <Text size="sm" c="dimmed" fw={500}>
                    التاريخ: {formatPrintDate()}
                  </Text>
                  <Text size="sm" c="dimmed" fw={500}>
                    {hasActiveFilters
                      ? "عرض حسب التصفية الحالية"
                      : "عرض كل المنتجات"}
                  </Text>
                </div>
              </div>
            </Group>
          </Group>

          <Divider my="md" />

          {hasActiveFilters && (
            <Group gap={8} mb="sm">
              {filterLabels.map((label) => (
                <span key={label} className={styles.filterChip}>
                  {label}
                </span>
              ))}
            </Group>
          )}

          <div className={styles.summaryBar}>
            <Text size="sm">
              <b>عدد المنتجات:</b> {totals.count}
            </Text>
            <Text size="sm">
              <b>إجمالي المخزون:</b> {formatM2(totals.stockM2)} م²
            </Text>
            <Text size="sm">
              <b>من أصل:</b> {items.length} منتج
            </Text>
          </div>

          {filtered.length === 0 ? (
            <div className={styles.emptyState}>
              لا توجد منتجات مطابقة للتصفية الحالية
            </div>
          ) : (
            <table className={styles.printTable}>
              <thead>
                <tr>
                  <th style={{ width: "4%" }}>#</th>
                  <th style={{ width: "15%" }}>المنتج</th>
                  <th style={{ width: "9%" }}>النوع</th>
                  <th style={{ width: "8%" }}>الوضع</th>
                  <th style={{ width: "9%" }}>المخزون</th>
                  <th style={{ width: "9%" }}>الطبلية</th>
                  <th style={{ width: "9%" }}>الصندوق</th>
                  <th style={{ width: "10%" }}>المقاس</th>
                  <th style={{ width: "9%" }}>القطعة</th>
                  <th style={{ width: "9%" }}>السعر</th>
                  <th style={{ width: "9%" }}>التكلفة</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, idx) => {
                  const byHeight = Boolean(item.meter_by_height);
                  const unit = getCeramicMeterUnitLabel(byHeight);
                  const pieceArea = getPieceCoverageMeters(
                    Number(item.width) || 0,
                    Number(item.height) || 0,
                    byHeight,
                  );
                  return (
                    <tr key={item.id}>
                      <td className={styles.num}>{idx + 1}</td>
                      <td>{item.title}</td>
                      <td>{getProductTypeName(item.type_id, productTypes)}</td>
                      <td className={styles.num}>
                        {byHeight ? "حسب الارتفاع" : "م²"}
                      </td>
                      <td className={styles.num}>
                        {formatM2(Number(item.quantity))} {unit}
                      </td>
                      <td className={styles.num}>
                        {formatM2(Number(item.bag_quantity))} {unit}
                      </td>
                      <td className={styles.num}>
                        {formatM2(Number(item.sandouq_m2 ?? 0))} {unit}
                      </td>
                      <td className={styles.num}>
                        {formatCeramicDimensions(
                          Number(item.width) || 0,
                          Number(item.height) || 0,
                        )}
                      </td>
                      <td className={styles.num}>
                        {formatM2(pieceArea)} {unit}
                      </td>
                      <td className={styles.num}>
                        ${formatMoney(Number(item.price))}
                      </td>
                      <td className={styles.num}>
                        ${formatMoney(Number(item.main_price))}
                      </td>
                    </tr>
                  );
                })}
                <tr className={styles.totalsRow}>
                  <td colSpan={4}>الإجمالي</td>
                  <td className={styles.num}>{formatM2(totals.stockM2)}</td>
                  <td colSpan={6} />
                </tr>
              </tbody>
            </table>
          )}

          <Text className={styles.footerNote}>
            تم إنشاء هذا الكشف من شاشة منتجات السيراميك
            {hasActiveFilters ? " مع تطبيق التصفية الحالية." : " بدون تصفية."}
          </Text>
        </Paper>
      </Box>
    </>
  );
}
