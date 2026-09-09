"use client";

import { use, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Box,
  Button,
  Center,
  Divider,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Title,
  Image,
} from "@mantine/core";
import { IconArrowLeft, IconPrinter } from "@tabler/icons-react";
import api from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import {
  calculateCeramicPreparation,
  formatCeramicPreparation,
  formatSandouqCountLabel,
  getCeramicMeterUnitLabel,
  getEffectiveSandouqM2,
  getPieceCoverageMeters,
} from "@/lib/ceramic-m2";
import type { Invoice, InvoiceType } from "@/types";
import styles from "./page.module.css";

type PrintTemplate = "client" | "warehouse";

function formatMoney(n: number) {
  return Number(n || 0).toFixed(2);
}

function safeText(v: unknown) {
  if (v === null || v === undefined) return "";
  return String(v);
}

function formatInvoiceDate(value: string | Date) {
  return new Intl.DateTimeFormat("ar-IQ", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }).format(new Date(value));
}

function resolveUnitPrice(raw: Record<string, unknown>): number {
  const candidates = [
    raw.unit_price,
    raw.price,
    (raw.ceramicItem as Record<string, unknown> | undefined)?.price,
    (raw.healthyItem as Record<string, unknown> | undefined)?.price,
  ];

  for (const candidate of candidates) {
    const value = Number(candidate);
    if (Number.isFinite(value) && value >= 0) {
      return value;
    }
  }

  return 0;
}

export default function StandalonePrintInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const invoiceId = Number(id);

  const router = useRouter();
  const searchParams = useSearchParams();

  const template = (searchParams.get("type") as PrintTemplate) || "client";
  const auto = searchParams.get("auto") === "1";

  const printedRef = useRef(false);
  const hydrateFromStorage = useAuthStore((s) => s.hydrateFromStorage);
  const hydrated = useAuthStore((s) => s.hydrated);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    hydrateFromStorage();
  }, [hydrateFromStorage]);

  const { data: invoice, isLoading, isError } = useQuery<Invoice>({
    queryKey: ["invoice", invoiceId, "print"],
    queryFn: async () => {
      const { data } = await api.get(`/invoices/${invoiceId}`);
      return data;
    },
    enabled:
      hydrated && !!token && Number.isFinite(invoiceId) && invoiceId > 0,
    retry: false,
  });

  const items = useMemo(() => {
    const list = invoice?.items ?? [];
    return list.map((it) => {
      const raw = it as unknown as Record<string, unknown>;
      const itemType = (raw.item_type as InvoiceType) || invoice?.type;
      const quantity = Number(raw.quantity) || 0;
      const unitPrice = resolveUnitPrice(raw);
      const isCeramic = itemType === "ceramic";

      let sandouqCapacityM2: number | null = null;
      let sandouqCountLabel = "-";
      let preparationLabel = "-";

      if (isCeramic) {
        const width = Number(raw.width) || 0;
        const height = Number(raw.height) || 0;
        const tabliyaM2 = Number(raw.bag_quantity) || 0;
        const meterByHeight = Boolean(raw.meter_by_height);
        sandouqCapacityM2 = getEffectiveSandouqM2(
          width,
          height,
          Number(raw.sandouq_m2) || 0,
          meterByHeight,
        );
        const pieceAreaM2 = getPieceCoverageMeters(
          width,
          height,
          meterByHeight,
        );
        sandouqCountLabel = formatSandouqCountLabel(
          quantity,
          sandouqCapacityM2 || 0,
          pieceAreaM2,
        );
        preparationLabel = formatCeramicPreparation(
          calculateCeramicPreparation(
            quantity,
            tabliyaM2,
            sandouqCapacityM2 || 0,
            pieceAreaM2,
            meterByHeight,
          ),
        );
      }

      return {
        item_type: itemType,
        title: safeText(raw.title) || "-",
        quantity,
        squareMetersLabel: isCeramic
          ? `${quantity.toFixed(2)} ${getCeramicMeterUnitLabel(Boolean(raw.meter_by_height))}`
          : String(quantity),
        place: safeText(raw.place) || "",
        preparationLabel,
        sandouqCapacityLabel:
          sandouqCapacityM2 != null && sandouqCapacityM2 > 0
            ? `${sandouqCapacityM2.toFixed(2)} ${getCeramicMeterUnitLabel(Boolean(raw.meter_by_height))}`
            : "-",
        sandouqCountLabel,
        unitPrice,
        lineTotal: unitPrice * quantity,
        isCeramic,
      };
    });
  }, [invoice]);

  const totals = useMemo(() => {
    const itemsSubtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const discount = Number(invoice?.discount) || 0;
    const deliveryPrice = Number(invoice?.delivery_price) || 0;
    const grandTotal = Math.max(itemsSubtotal - discount + deliveryPrice, 0);

    return {
      itemsSubtotal,
      discount,
      deliveryPrice,
      grandTotal,
    };
  }, [invoice, items]);

  const customerName = invoice?.customer
    ? `${invoice.customer.firstName} ${invoice.customer.lastName}`
    : "-";

  const customerPhone = invoice?.customer
    ? invoice.customer.phoneNumber1 || invoice.customer.phoneNumber2 || "-"
    : "-";

  const customerCity = invoice?.customer ? invoice.customer.city || "-" : "-";

  useEffect(() => {
    if (!auto) return;
    if (isLoading) return;
    if (!invoice) return;
    if (printedRef.current) return;

    printedRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 250);

    return () => window.clearTimeout(timer);
  }, [auto, isLoading, invoice]);

  const setTemplate = (next: PrintTemplate) => {
    const qs = new URLSearchParams(searchParams.toString());
    qs.set("type", next);
    router.replace(`/print/invoices/${invoiceId}?${qs.toString()}`);
  };

  if (!Number.isFinite(invoiceId) || invoiceId <= 0) {
    return (
      <Center py="xl">
        <Text c="dimmed">رقم فاتورة غير صالح</Text>
      </Center>
    );
  }

  if (isLoading || !invoice) {
    if (isError || (hydrated && !token)) {
      return (
        <Center py="xl">
          <Stack align="center" gap="sm">
            <Text c="red">تعذر تحميل الفاتورة للطباعة. يرجى تسجيل الدخول.</Text>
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
                onClick={() => router.push("/dashboard/invoices")}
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

            <SegmentedControl
              value={template}
              onChange={(v) => setTemplate(v as PrintTemplate)}
              data={[
                { label: "فاتورة العميل", value: "client" },
                { label: "كشف تجهيز", value: "warehouse" },
              ]}
            />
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
          <Stack gap="sm">
            <Group justify="space-between" align="flex-start">
              <Group gap="md" align="center">
                <Image
                  src="/assets/logo-ak.svg"
                  alt="Logo"
                  h={48}
                  w="auto"
                  style={{ flexShrink: 0 }}
                />
                <div>
                  <Group gap="sm" mb={8} align="center">
                    <Title order={2} c="gray.9" mb={0}>
                      {template === "client" ? "فاتورة" : "كشف تجهيز"}
                      {invoice.fake_invoice ? " (مسودة)" : ""}
                    </Title>
                    {invoice.fake_invoice && (
                      <Badge color="red" variant="filled" size="lg">
                        مسودة
                      </Badge>
                    )}
                  </Group>
                  <Text size="sm" c="dimmed" fw={500}>
                    رقم الفاتورة: {invoice.invoice_number}
                    {invoice.fake_invoice ? " — مسودة" : ""}
                  </Text>
                  <Text size="sm" c="dimmed" fw={500}>
                    التاريخ: {formatInvoiceDate(invoice.createdAt)}
                  </Text>
                </div>
              </Group>
            </Group>

            <Divider />

            <Group justify="space-between" wrap="wrap" gap="sm">
              <Text size="sm">
                <b>العميل:</b> {customerName}
              </Text>
              <Text size="sm">
                <b>الهاتف:</b> {customerPhone}
              </Text>
              <Text size="sm">
                <b>المدينة:</b> {customerCity}
              </Text>
            </Group>

            <Divider />

            {template === "client" ? (
              <table className={styles.printTable}>
                <thead>
                  <tr>
                    <th style={{ width: "10%" }}>رقم المنتج</th>
                    <th style={{ width: "10%" }}>متر مربع</th>
                    <th style={{ width: "18%" }}>مكان المنتج</th>
                    <th style={{ width: "12%" }}>سعة الصندوق m²</th>
                    <th style={{ width: "10%" }}>عدد الصناديق</th>
                    <th style={{ width: "12%" }}>السعر/م²</th>
                    <th style={{ width: "12%" }}>المجموع</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={`${idx}-${it.title}`}>
                      <td>{it.title}</td>
                      <td>{it.squareMetersLabel}</td>
                      <td>{it.place || "-"}</td>
                      <td>{it.sandouqCapacityLabel}</td>
                      <td>{it.sandouqCountLabel}</td>
                      <td>${formatMoney(it.unitPrice)}</td>
                      <td>${formatMoney(it.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className={styles.printTable}>
                <thead>
                  <tr>
                    <th style={{ width: "14%" }}>رقم المنتج</th>
                    <th style={{ width: "12%" }}>متر مربع</th>
                    <th style={{ width: "16%" }}>مكان المنتج</th>
                    <th style={{ width: "14%" }}>سعة الصندوق m²</th>
                    <th style={{ width: "44%" }}>عدد الصناديق لتجهيز</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={`${idx}-${it.title}`}>
                      <td>{it.title}</td>
                      <td>{it.squareMetersLabel}</td>
                      <td>{it.place || "-"}</td>
                      <td>{it.isCeramic ? it.sandouqCapacityLabel : "-"}</td>
                      <td>{it.isCeramic ? it.sandouqCountLabel : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {template === "client" && (
              <>
                <Divider />
                <Group justify="flex-end" wrap="wrap" gap="xs">
                  <Stack gap={2} style={{ minWidth: 280 }}>
                    <Group justify="space-between">
                      <Text size="sm" c="dimmed">
                        المجموع الفرعي
                      </Text>
                      <Text size="sm" fw={600}>
                        ${formatMoney(totals.itemsSubtotal)}
                      </Text>
                    </Group>
                    <Group justify="space-between">
                      <Text size="sm" c="dimmed">
                        الخصم
                      </Text>
                      <Text size="sm" fw={600}>
                        ${formatMoney(totals.discount)}
                      </Text>
                    </Group>
                    <Group justify="space-between">
                      <Text size="sm" c="dimmed">
                        سعر التوصيل
                      </Text>
                      <Text size="sm" fw={600}>
                        ${formatMoney(totals.deliveryPrice)}
                      </Text>
                    </Group>
                    <Divider my={4} />
                    <Group justify="space-between">
                      <Text size="md" fw={800}>
                        الإجمالي
                      </Text>
                      <Text size="md" fw={800}>
                        ${formatMoney(totals.grandTotal)}
                      </Text>
                    </Group>
                  </Stack>
                </Group>
              </>
            )}

            <Divider className={styles.noPrint} />

            <Text size="xs" c="dimmed" className={styles.noPrint}>
              ملاحظة: يمكنك تغيير نوع الطباعة من الأعلى (فاتورة العميل / كشف
              تجهيز).
            </Text>
          </Stack>
        </Paper>
      </Box>
    </>
  );
}
