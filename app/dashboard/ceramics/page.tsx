"use client";

import { useState } from "react";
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
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { IconPlus, IconEdit, IconTrash, IconSearch } from "@tabler/icons-react";
import api from "@/lib/api";
import type { CeramicItem, CreateCeramicItemDto, ProductType } from "@/types";
import ConfirmDeleteModal from "@/components/confirm-delete-modal";
import {
  formatCeramicDimensions,
  getPieceAreaM2,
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
  const payload: CreateCeramicItemDto = {
    title: form.title.trim(),
    quantity: toDecimal(form.quantity),
    bag: form.bag.trim(),
    bag_quantity: toDecimal(form.bag_quantity),
    sandouq_m2: toDecimal(form.sandouq_m2),
    width: toDecimal(form.width),
    height: toDecimal(form.height),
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
  price: "",
  main_price: "",
  type_id: undefined,
};

export default function CeramicsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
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
        message: "يرجى إدخال مساحة الطبلية (م²)",
        color: "orange",
      });
      return;
    }
    if (payload.width <= 0 || payload.height <= 0) {
      notifications.show({
        title: "تحقق",
        message: "يرجى إدخال العرض والارتفاع لحساب مساحة القطعة",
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

  const filtered = items.filter((item) => {
    const q = search.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      (item.bag || "").toLowerCase().includes(q)
    );
  });

  const piecePreview = getPieceAreaM2(
    Number(form.width) || 0,
    Number(form.height) || 0,
  );

  return (
    <Box>
      <Group justify="space-between" mb="md">
        <Title order={2}>منتجات السيراميك</Title>
        <Button leftSection={<IconPlus size={18} />} onClick={handleOpenCreate}>
          إضافة منتج سيراميك
        </Button>
      </Group>

      <Paper shadow="xs" p="md" radius="md" withBorder>
        <TextInput
          placeholder="البحث عن منتجات السيراميك..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          mb="md"
        />

        <Box pos="relative" mih={200}>
          <LoadingOverlay visible={isLoading} />
          <ScrollArea>
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>#</Table.Th>
                  <Table.Th>العنوان</Table.Th>
                  <Table.Th>المخزون (م²)</Table.Th>
                  <Table.Th>الطبلية (م²)</Table.Th>
                  <Table.Th>الصندوق (م²)</Table.Th>
                  <Table.Th>المقاس</Table.Th>
                  <Table.Th>مساحة القطعة</Table.Th>
                  <Table.Th>السعر/م²</Table.Th>
                  <Table.Th>سعر التكلفة/م²</Table.Th>
                  <Table.Th>الإجراءات</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filtered.length === 0 ? (
                  <Table.Tr>
                    <Table.Td colSpan={10}>
                      <Text ta="center" c="dimmed" py="xl">
                        {isLoading
                          ? "جاري التحميل..."
                          : "لا توجد منتجات سيراميك"}
                      </Text>
                    </Table.Td>
                  </Table.Tr>
                ) : (
                  filtered.map((item, idx) => (
                    <Table.Tr key={item.id}>
                      <Table.Td>{idx + 1}</Table.Td>
                      <Table.Td fw={500}>{item.title}</Table.Td>
                      <Table.Td>{Number(item.quantity).toFixed(2)}</Table.Td>
                      <Table.Td>{Number(item.bag_quantity).toFixed(2)}</Table.Td>
                      <Table.Td>
                        {Number(item.sandouq_m2 ?? 0).toFixed(2)}
                      </Table.Td>
                      <Table.Td>
                        {item.width}×{item.height} سم
                      </Table.Td>
                      <Table.Td>
                        {getPieceAreaM2(item.width, item.height).toFixed(2)} م²
                      </Table.Td>
                      <Table.Td>{Number(item.price).toFixed(2)}</Table.Td>
                      <Table.Td>{Number(item.main_price).toFixed(2)}</Table.Td>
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
                  ))
                )}
              </Table.Tbody>
            </Table>
          </ScrollArea>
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

            <Group grow>
              <NumberInput
                label="المخزون (م²)"
                placeholder="0.00"
                min={0}
                decimalScale={2}
                value={form.quantity}
                onChange={(val) => setForm({ ...form, quantity: val })}
              />
              <NumberInput
                label="مساحة الطبلية (م²)"
                placeholder="0.00"
                min={0}
                decimalScale={2}
                required
                value={form.bag_quantity}
                onChange={(val) => setForm({ ...form, bag_quantity: val })}
              />
              <NumberInput
                label="مساحة الصندوق (م²)"
                placeholder="0.00"
                min={0}
                decimalScale={2}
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
              <Text size="sm" c="dimmed">
                مساحة القطعة الواحدة: {piecePreview.toFixed(2)} م² —{" "}
                {formatCeramicDimensions(
                  Number(form.width) || 0,
                  Number(form.height) || 0,
                )}
              </Text>
            )}

            <Group grow>
              <NumberInput
                label="سعر البيع (للمتر²)"
                placeholder="0.00"
                decimalScale={2}
                min={0}
                value={form.price}
                onChange={(val) => setForm({ ...form, price: val })}
              />
              <NumberInput
                label="سعر التكلفة (للمتر²)"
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
