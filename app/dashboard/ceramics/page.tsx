"use client";

import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Title,
  Button,
  Group,
  Table,
  TextInput,
  NumberInput,
  Modal,
  Stack,
  ActionIcon,
  Text,
  Paper,
  LoadingOverlay,
  Box,
  ScrollArea,
  Select,
  Badge,
  SimpleGrid,
  Switch,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconPlus,
  IconEdit,
  IconTrash,
  IconSearch,
  IconFilter,
  IconX,
  IconPrinter,
} from "@tabler/icons-react";
import api from "@/lib/api";
import type { CeramicItem, CreateCeramicItemDto, ProductType } from "@/types";
import ConfirmDeleteModal from "@/components/confirm-delete-modal";
import {
  formatCeramicDimensions,
  formatCeramicStockMetersSummary,
  formatMeterByHeightHint,
  getCeramicMeterUnitLabel,
  getPieceCoverageMeters,
  sumCeramicStockMeters,
} from "@/lib/ceramic-m2";

function getApiErrorMessage(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: unknown } } };
  const message = err.response?.data?.message;
  if (Array.isArray(message)) return message.join(", ");
  if (typeof message === "string" && message.trim()) return message;
  return fallback;
}

type CeramicFormState = {
  title: string;
  quantity: number | string;
  bag: string;
  bag_quantity: number | string;
  sandouq_m2: number | string;
  width: number | string;
  height: number | string;
  meter_by_height: boolean;
  price: number | string;
  main_price: number | string;
  type_id?: number;
};

function toDecimal(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Number(parsed.toFixed(2));
}

function toCeramicPayload(form: CeramicFormState): CreateCeramicItemDto {
  const width = toDecimal(form.width);
  const height = toDecimal(form.height);
  const payload: CreateCeramicItemDto = {
    title: form.title.trim(),
    quantity: toDecimal(form.quantity),
    bag: form.bag.trim(),
    bag_quantity: toDecimal(form.bag_quantity),
    sandouq_m2: toDecimal(form.sandouq_m2),
    width,
    height,
    meter_by_height: Boolean(form.meter_by_height),
    price: toDecimal(form.price),
    main_price: toDecimal(form.main_price),
  };

  if (form.type_id != null && Number(form.type_id) > 0) {
    payload.type_id = Math.trunc(Number(form.type_id));
  }

  return payload;
}

const emptyForm: CeramicFormState = {
  title: "",
  quantity: "",
  bag: "",
  bag_quantity: "",
  sandouq_m2: "",
  width: "",
  height: "",
  meter_by_height: false,
  price: "",
  main_price: "",
  type_id: undefined,
};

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

export default function CeramicsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterTypeId, setFilterTypeId] = useState<string | null>(null);
  const [filterWidth, setFilterWidth] = useState<string | null>(null);
  const [filterHeight, setFilterHeight] = useState<string | null>(null);
  const [filterSize, setFilterSize] = useState<string | null>(null);
  const [formOpened, { open: openForm, close: closeForm }] =
    useDisclosure(false);
  const [deleteOpened, { open: openDelete, close: closeDelete }] =
    useDisclosure(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [form, setForm] = useState<CeramicFormState>(emptyForm);

  const { data: items = [], isLoading } = useQuery<CeramicItem[]>({
    queryKey: ["ceramic-items"],
    queryFn: async () => {
      const { data } = await api.get("/items/ceramic");
      return data;
    },
  });

  const { data: productTypes = [] } = useQuery<ProductType[]>({
    queryKey: ["product-types"],
    queryFn: async () => {
      const { data } = await api.get("/product-types");
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: (dto: CreateCeramicItemDto) => api.post("/items/ceramic", dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ceramic-items"] });
      notifications.show({
        title: "نجاح",
        message: "تم إنشاء منتج السيراميك",
        color: "green",
      });
      handleCloseForm();
    },
    onError: (error: unknown) => {
      notifications.show({
        title: "خطأ",
        message: getApiErrorMessage(error, "فشل في إنشاء منتج السيراميك"),
        color: "red",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      dto,
    }: {
      id: number;
      dto: Partial<CreateCeramicItemDto>;
    }) => api.patch(`/items/ceramic/${id}`, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ceramic-items"] });
      notifications.show({
        title: "نجاح",
        message: "تم تحديث منتج السيراميك",
        color: "green",
      });
      handleCloseForm();
    },
    onError: (error: unknown) => {
      notifications.show({
        title: "خطأ",
        message: getApiErrorMessage(error, "فشل في تحديث منتج السيراميك"),
        color: "red",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/items/ceramic/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ceramic-items"] });
      notifications.show({
        title: "نجاح",
        message: "تم حذف منتج السيراميك",
        color: "green",
      });
      closeDelete();
      setDeletingId(null);
    },
    onError: () => {
      notifications.show({
        title: "خطأ",
        message: "فشل في حذف منتج السيراميك",
        color: "red",
      });
    },
  });

  const handleOpenCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    openForm();
  };

  const handleOpenEdit = (item: CeramicItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      quantity: Number(item.quantity),
      bag: item.bag || "",
      bag_quantity: Number(item.bag_quantity),
      sandouq_m2: Number(item.sandouq_m2 ?? 0),
      width: Number(item.width),
      height: Number(item.height),
      meter_by_height: Boolean(item.meter_by_height),
      price: Number(item.price),
      main_price: Number(item.main_price),
      type_id: item.type_id,
    });
    openForm();
  };

  const handleCloseForm = () => {
    closeForm();
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = toCeramicPayload(form);
    if (!payload.title) {
      notifications.show({
        title: "تحقق",
        message: "يرجى إدخال عنوان المنتج",
        color: "orange",
      });
      return;
    }
    if (payload.bag_quantity <= 0) {
      notifications.show({
        title: "تحقق",
        message: form.meter_by_height
          ? "يرجى إدخال سعة الطبلية (م طولي)"
          : "يرجى إدخال مساحة الطبلية (م²)",
        color: "orange",
      });
      return;
    }
    if (payload.width <= 0 || payload.height <= 0) {
      notifications.show({
        title: "تحقق",
        message: "يرجى إدخال العرض والارتفاع",
        color: "orange",
      });
      return;
    }
    if (payload.sandouq_m2 <= 0) {
      notifications.show({
        title: "تحقق",
        message: form.meter_by_height
          ? "يرجى إدخال سعة الصندوق (م طولي)"
          : "يرجى إدخال مساحة الصندوق (م²)",
        color: "orange",
      });
      return;
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, dto: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleOpenDelete = (id: number) => {
    setDeletingId(id);
    openDelete();
  };

  const typeFilterOptions = useMemo(
    () =>
      productTypes.map((pt) => ({
        value: String(pt.id),
        label: pt.name,
      })),
    [productTypes],
  );

  const widthFilterOptions = useMemo(() => {
    const widths = [
      ...new Set(
        items
          .map((item) => Number(item.width))
          .filter((value) => Number.isFinite(value) && value > 0),
      ),
    ].sort((a, b) => a - b);

    return widths.map((width) => ({
      value: String(width),
      label: `${width.toFixed(2)} سم`,
    }));
  }, [items]);

  const heightFilterOptions = useMemo(() => {
    const heights = [
      ...new Set(
        items
          .map((item) => Number(item.height))
          .filter((value) => Number.isFinite(value) && value > 0),
      ),
    ].sort((a, b) => a - b);

    return heights.map((height) => ({
      value: String(height),
      label: `${height.toFixed(2)} سم`,
    }));
  }, [items]);

  const sizeFilterOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { value: string; label: string }[] = [];

    for (const item of items) {
      const width = Number(item.width);
      const height = Number(item.height);
      if (!Number.isFinite(width) || !Number.isFinite(height)) continue;
      if (width <= 0 || height <= 0) continue;

      const key = `${width.toFixed(2)}x${height.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({
        value: key,
        label: formatSizeLabel(width, height),
      });
    }

    return options.sort((a, b) => a.label.localeCompare(b.label, "ar"));
  }, [items]);

  const hasActiveFilters =
    !!search.trim() ||
    !!filterTypeId ||
    !!filterWidth ||
    !!filterHeight ||
    !!filterSize;

  const clearFilters = () => {
    setSearch("");
    setFilterTypeId(null);
    setFilterWidth(null);
    setFilterHeight(null);
    setFilterSize(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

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

      if (filterTypeId && String(item.type_id ?? "") !== filterTypeId) {
        return false;
      }

      if (filterSize) {
        const [sizeWidth, sizeHeight] = filterSize.split("x").map(Number);
        if (itemWidth !== sizeWidth || itemHeight !== sizeHeight) return false;
      } else {
        if (filterWidth && itemWidth !== Number(filterWidth)) return false;
        if (filterHeight && itemHeight !== Number(filterHeight)) return false;
      }

      return true;
    });
  }, [
    items,
    search,
    filterTypeId,
    filterWidth,
    filterHeight,
    filterSize,
    productTypes,
  ]);

  const filteredStockMeters = useMemo(
    () => sumCeramicStockMeters(filtered),
    [filtered],
  );

  const handleSizeFilterChange = (value: string | null) => {
    setFilterSize(value);
    if (!value) return;

    const [width, height] = value.split("x");
    setFilterWidth(width);
    setFilterHeight(height);
  };

  const handleWidthFilterChange = (value: string | null) => {
    setFilterWidth(value);
    setFilterSize(null);
  };

  const handleHeightFilterChange = (value: string | null) => {
    setFilterHeight(value);
    setFilterSize(null);
  };

  const handlePrintFiltered = () => {
    if (filtered.length === 0) {
      notifications.show({
        title: "لا توجد منتجات",
        message: "لا يمكن الطباعة لأنه لا توجد منتجات مطابقة حالياً",
        color: "orange",
      });
      return;
    }

    const params = new URLSearchParams();
    params.set("auto", "1");
    if (search.trim()) params.set("search", search.trim());
    if (filterTypeId) params.set("type", filterTypeId);
    if (filterSize) {
      params.set("size", filterSize);
    } else {
      if (filterWidth) params.set("width", filterWidth);
      if (filterHeight) params.set("height", filterHeight);
    }

    window.open(`/print/ceramics?${params.toString()}`, "_blank", "noopener,noreferrer");
  };

  const piecePreview = getPieceCoverageMeters(
    Number(form.width) || 0,
    Number(form.height) || 0,
    form.meter_by_height,
  );
  const meterUnit = getCeramicMeterUnitLabel(form.meter_by_height);
  const heightHint = form.meter_by_height
    ? formatMeterByHeightHint(Number(form.height) || 0)
    : "";

  return (
    <Box>
      <Group justify="space-between" mb="md" wrap="wrap">
        <Title order={2}>منتجات السيراميك</Title>
        <Group gap="sm">
          <Button
            variant="light"
            color="gray"
            leftSection={<IconPrinter size={18} />}
            onClick={handlePrintFiltered}
            disabled={isLoading || filtered.length === 0}
          >
            طباعة القائمة
            {hasActiveFilters ? ` (${filtered.length})` : ""}
          </Button>
          <Button leftSection={<IconPlus size={18} />} onClick={handleOpenCreate}>
            إضافة منتج سيراميك
          </Button>
        </Group>
      </Group>

      <Paper shadow="xs" p="md" radius="md" withBorder mb="md">
        <Group justify="space-between" mb="sm" wrap="wrap" gap="sm">
          <Group gap="xs">
            <IconFilter size={18} />
            <Text fw={600}>تصفية المنتجات</Text>
          </Group>
          <Group gap="xs">
            <Badge variant="light" color="violet" size="lg">
              {filtered.length} / {items.length} منتج
            </Badge>
            {hasActiveFilters && (
              <Button
                variant="subtle"
                color="gray"
                size="xs"
                leftSection={<IconX size={14} />}
                onClick={clearFilters}
              >
                مسح التصفية
              </Button>
            )}
          </Group>
        </Group>

        <SimpleGrid cols={{ base: 1, xs: 2, md: 3, lg: 5 }} spacing="sm">
          <Select
            label="نوع المنتج"
            placeholder="كل الأنواع"
            data={typeFilterOptions}
            value={filterTypeId}
            onChange={setFilterTypeId}
            clearable
            searchable
            nothingFoundMessage="لا توجد أنواع"
          />
          <Select
            label="المقاس الكامل"
            placeholder="كل المقاسات"
            data={sizeFilterOptions}
            value={filterSize}
            onChange={handleSizeFilterChange}
            clearable
            searchable
            nothingFoundMessage="لا توجد مقاسات"
          />
          <Select
            label="العرض (سم)"
            placeholder="كل الأعراض"
            data={widthFilterOptions}
            value={filterWidth}
            onChange={handleWidthFilterChange}
            clearable
            searchable
            nothingFoundMessage="لا توجد أعراض"
            disabled={!!filterSize}
          />
          <Select
            label="الارتفاع (سم)"
            placeholder="كل الارتفاعات"
            data={heightFilterOptions}
            value={filterHeight}
            onChange={handleHeightFilterChange}
            clearable
            searchable
            nothingFoundMessage="لا توجد ارتفاعات"
            disabled={!!filterSize}
          />
          <TextInput
            label="بحث"
            placeholder="العنوان، النوع، المقاس..."
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
        </SimpleGrid>
      </Paper>

      <Paper shadow="xs" p="md" radius="md" withBorder>
        <Box pos="relative" mih={200}>
          <LoadingOverlay visible={isLoading} />
          <ScrollArea>
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>#</Table.Th>
                  <Table.Th>العنوان</Table.Th>
                  <Table.Th>النوع</Table.Th>
                  <Table.Th>المخزون</Table.Th>
                  <Table.Th>الطبلية</Table.Th>
                  <Table.Th>الصندوق</Table.Th>
                  <Table.Th>المقاس</Table.Th>
                  <Table.Th>القطعة / الوضع</Table.Th>
                  <Table.Th>السعر</Table.Th>
                  <Table.Th>التكلفة</Table.Th>
                  <Table.Th>الإجراءات</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filtered.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={11}>
                      <Text ta="center" c="dimmed" py="xl">
                        {isLoading
                          ? "جاري التحميل..."
                          : hasActiveFilters
                            ? "لا توجد منتجات مطابقة للتصفية"
                            : "لا توجد منتجات سيراميك"}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : (
                  filtered.map((item, idx) => {
                    const byHeight = Boolean(item.meter_by_height);
                    const unit = getCeramicMeterUnitLabel(byHeight);
                    const pieceCoverage = getPieceCoverageMeters(
                      Number(item.width) || 0,
                      Number(item.height) || 0,
                      byHeight,
                    );
                    return (
                    <Table.Tr key={item.id}>
                      <Table.Td>{idx + 1}</Table.Td>
                      <Table.Td fw={500}>{item.title}</Table.Td>
                      <Table.Td>
                        {getProductTypeName(item.type_id, productTypes)}
                      </Table.Td>
                      <Table.Td>
                        {Number(item.quantity).toFixed(2)} {unit}
                      </Table.Td>
                      <Table.Td>
                        {Number(item.bag_quantity).toFixed(2)} {unit}
                      </Table.Td>
                      <Table.Td>
                        {Number(item.sandouq_m2 ?? 0).toFixed(2)} {unit}
                      </Table.Td>
                      <Table.Td>
                        {item.width}×{item.height} سم
                      </Table.Td>
                      <Table.Td>
                        <Stack gap={2}>
                          <Text size="sm">
                            {pieceCoverage.toFixed(2)} {unit}/قطعة
                          </Text>
                          <Badge
                            size="xs"
                            variant="light"
                            color={byHeight ? "teal" : "gray"}
                          >
                            {byHeight ? "حسب الارتفاع" : "م² عادي"}
                          </Badge>
                        </Stack>
                      </Table.Td>
                      <Table.Td>
                        {Number(item.price).toFixed(2)} /{unit}
                      </Table.Td>
                      <Table.Td>
                        {Number(item.main_price).toFixed(2)} /{unit}
                      </Table.Td>
                      <Table.Td>
                        <Group gap="xs">
                          <ActionIcon
                            variant="light"
                            color="blue"
                            onClick={() => handleOpenEdit(item)}
                          >
                            <IconEdit size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="light"
                            color="red"
                            onClick={() => handleOpenDelete(item.id)}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                    );
                  })
                )}
              </Table.Tbody>
            </Table>
          </ScrollArea>

          <Paper
            mt="md"
            p="md"
            radius="md"
            withBorder
            style={{
              background:
                "linear-gradient(90deg, rgba(139,92,246,0.08) 0%, rgba(255,255,255,0.9) 55%)",
              borderColor: "var(--mantine-color-violet-2)",
            }}
          >
            <Group justify="space-between" align="center" wrap="wrap" gap="sm">
              <Stack gap={2}>
                <Text size="sm" c="dimmed" fw={600}>
                  إجمالي الأمتار في المخزون
                  {hasActiveFilters ? " (حسب التصفية)" : ""}
                </Text>
                <Text fw={800} size="xl" c="violet.8">
                  {formatCeramicStockMetersSummary(filteredStockMeters)}
                </Text>
              </Stack>
              <Group gap="sm" wrap="wrap">
                <Badge size="lg" variant="light" color="violet">
                  {filteredStockMeters.products} منتج
                </Badge>
                {filteredStockMeters.m2 > 0 && (
                  <Badge size="lg" variant="outline" color="gray">
                    {filteredStockMeters.m2.toFixed(2)} م²
                  </Badge>
                )}
                {filteredStockMeters.linear > 0 && (
                  <Badge size="lg" variant="outline" color="teal">
                    {filteredStockMeters.linear.toFixed(2)} م طولي
                  </Badge>
                )}
              </Group>
            </Group>
          </Paper>
        </Box>
      </Paper>

      <Modal
        opened={formOpened}
        onClose={handleCloseForm}
        title={editingId ? "تعديل منتج سيراميك" : "إضافة منتج سيراميك"}
        centered
        size="lg"
      >
        <form onSubmit={handleSubmit}>
          <Stack gap="sm">
            <TextInput
              label="العنوان"
              placeholder="بلاط سيراميك أبيض"
              required
              value={form.title}
              onChange={(e) =>
                setForm({ ...form, title: e.currentTarget.value })
              }
            />

            <Switch
              label="المتر حسب الارتفاع (meter_by_height)"
              description="عند التفعيل يُحسب المتر من الارتفاع فقط: ارتفاع 50 سم → كل قطعتين = 1 متر"
              checked={form.meter_by_height}
              onChange={(e) =>
                setForm({
                  ...form,
                  meter_by_height: e.currentTarget.checked,
                })
              }
            />

            <Group grow>
              <NumberInput
                label={`المخزون (${meterUnit})`}
                placeholder="0.00"
                min={0}
                decimalScale={2}
                value={form.quantity}
                onChange={(val) => setForm({ ...form, quantity: val })}
              />
              <NumberInput
                label={`سعة الطبلية (${meterUnit})`}
                placeholder="0.00"
                min={0}
                decimalScale={2}
                required
                value={form.bag_quantity}
                onChange={(val) => setForm({ ...form, bag_quantity: val })}
              />
              <NumberInput
                label={`سعة الصندوق (${meterUnit})`}
                placeholder="0.00"
                min={0}
                decimalScale={2}
                required
                value={form.sandouq_m2}
                onChange={(val) => setForm({ ...form, sandouq_m2: val })}
              />
            </Group>

            <TextInput
              label="ملاحظة الطبلية (اختياري)"
              placeholder="مثال: طبلية كبيرة"
              value={form.bag}
              onChange={(e) => setForm({ ...form, bag: e.currentTarget.value })}
            />

            <Group grow>
              <NumberInput
                label="العرض (سم)"
                placeholder="0.00"
                min={0}
                decimalScale={2}
                value={form.width}
                onChange={(val) => setForm({ ...form, width: val })}
              />
              <NumberInput
                label="الارتفاع (سم)"
                placeholder="0.00"
                min={0}
                decimalScale={2}
                value={form.height}
                onChange={(val) => setForm({ ...form, height: val })}
              />
            </Group>

            {piecePreview > 0 && (
              <Stack gap={2}>
                <Text size="sm" c="dimmed">
                  تغطية القطعة: {piecePreview.toFixed(2)} {meterUnit} —{" "}
                  {formatCeramicDimensions(
                    Number(form.width) || 0,
                    Number(form.height) || 0,
                  )}
                </Text>
                {heightHint ? (
                  <Text size="sm" c="teal">
                    {heightHint}
                  </Text>
                ) : null}
              </Stack>
            )}

            <Group grow>
              <NumberInput
                label={`سعر البيع (${meterUnit})`}
                placeholder="0.00"
                decimalScale={2}
                min={0}
                value={form.price}
                onChange={(val) => setForm({ ...form, price: val })}
              />
              <NumberInput
                label={`سعر التكلفة (${meterUnit})`}
                placeholder="0.00"
                decimalScale={2}
                min={0}
                value={form.main_price}
                onChange={(val) => setForm({ ...form, main_price: val })}
              />
            </Group>

            <Select
              label="نوع المنتج"
              placeholder="اختر نوع المنتج"
              data={productTypes.map((pt) => ({
                value: String(pt.id),
                label: pt.name,
              }))}
              value={form.type_id ? String(form.type_id) : null}
              onChange={(val) =>
                setForm({ ...form, type_id: val ? Number(val) : undefined })
              }
              clearable
            />

            <Group justify="flex-end" mt="md">
              <Button variant="default" onClick={handleCloseForm}>
                إلغاء
              </Button>
              <Button
                type="submit"
                loading={createMutation.isPending || updateMutation.isPending}
              >
                {editingId ? "تحديث" : "إنشاء"}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <ConfirmDeleteModal
        opened={deleteOpened}
        onClose={() => {
          closeDelete();
          setDeletingId(null);
        }}
        onConfirm={() => deletingId && deleteMutation.mutate(deletingId)}
        loading={deleteMutation.isPending}
        message="هل أنت متأكد من حذف هذا المنتج؟"
      />
    </Box>
  );
}
