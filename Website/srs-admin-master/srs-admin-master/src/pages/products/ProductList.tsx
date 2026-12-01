import { createContext, useContext, useMemo, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Alert, App, Button, Card, Dropdown, Flex, Input, Select, Space, Table, Tag, Typography } from "antd";
import { CopyOutlined, DownOutlined, EditOutlined, HolderOutlined, PlusOutlined } from "@ant-design/icons";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, errorMessage } from "@/api/client";
import type { Category, Paged, Product } from "@/api/types";
import { PageBar } from "@/components/PageBar";
import { arrayMove, SortableArea } from "@/components/Sortable";
import { formatINR } from "@/utils/slug";

export default function ProductList() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { message } = App.useApp();
  const [params, setParams] = useSearchParams();
  const categoryId = params.get("category") ? Number(params.get("category")) : undefined;
  const subcategoryId = params.get("sub") ?? undefined;
  const status = params.get("status") ?? "all";
  const search = params.get("q") ?? "";
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number[]>([]);
  const [order, setOrder] = useState<Product[] | null>(null);

  const setParam = (k: string, v?: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k === "category") next.delete("sub");
    setParams(next, { replace: true });
    setPage(1);
    setOrder(null);
  };

  const categories = useQuery({ queryKey: ["categories"], queryFn: async () => (await api.get<Category[]>("/categories")).data });
  // Ordering mode: one category, no search → load all its products so the whole list can be dragged
  const ordering = !!categoryId && !search && status === "all";
  const pageSize = ordering ? 500 : 50;
  const products = useQuery({
    queryKey: ["products", { categoryId, subcategoryId, status, search, page, pageSize }],
    queryFn: async () =>
      (await api.get<Paged<Product>>("/products", { params: { categoryId, subcategoryId, status, search: search || undefined, page, pageSize } })).data,
    placeholderData: keepPreviousData,
  });

  const rows = order ?? products.data?.items ?? [];
  const subs = useMemo(() => categories.data?.find((c) => c.id === categoryId)?.subcategories ?? [], [categories.data, categoryId]);

  const reorder = useMutation({
    mutationFn: (ids: number[]) => api.put("/products/reorder", { ids }),
    onSuccess: () => {
      message.success("Product order saved");
      void qc.invalidateQueries({ queryKey: ["products"] }).then(() => setOrder(null));
    },
    onError: (e) => (message.error(errorMessage(e)), setOrder(null)),
  });

  const bulk = useMutation({
    mutationFn: (changes: Partial<Pick<Product, "active" | "inStock" | "isNew">>) => api.patch("/products/bulk", { ids: selected, changes }),
    onSuccess: () => {
      message.success(`${selected.length} product(s) updated`);
      setSelected([]);
      void qc.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (e) => message.error(errorMessage(e)),
  });

  const duplicate = useMutation({
    mutationFn: async (id: number) => (await api.post<Product>(`/products/${id}/duplicate`)).data,
    onSuccess: (p) => {
      message.success("Copy created (hidden) — edit and publish it");
      navigate(`/products/${p.id}`);
    },
    onError: (e) => message.error(errorMessage(e)),
  });

  const columns = [
    {
      title: "",
      key: "img",
      width: 64,
      render: (_: unknown, p: Product) => {
        const m = p.images?.[0]?.media;
        return (
          <div style={{ width: 48, height: 48, background: "#f2f1ef", borderRadius: 4, overflow: "hidden" }}>
            {m && <img src={m.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${m.focalX}% ${m.focalY}%` }} />}
          </div>
        );
      },
    },
    {
      title: "Product",
      key: "name",
      render: (_: unknown, p: Product) => (
        <div>
          <Typography.Link onClick={() => navigate(`/products/${p.id}`)}>{p.name}</Typography.Link>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {p.sku} · {p.category?.name}
              {p.subcategory ? ` › ${p.subcategory.name}` : ""}
              {p.brand ? ` · ${p.brand.name}` : ""}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    { title: "Price", dataIndex: "price", key: "price", width: 140, render: (v: number) => formatINR(v) },
    {
      title: "Status",
      key: "status",
      width: 220,
      render: (_: unknown, p: Product) => (
        <Space size={4} wrap>
          {p.active ? <Tag color="green">Visible</Tag> : <Tag>Hidden</Tag>}
          {!p.inStock && <Tag color="orange">Sold out</Tag>}
          {p.isNew && <Tag color="blue">New</Tag>}
          {!p.images?.length && <Tag color="red">No image</Tag>}
        </Space>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 110,
      render: (_: unknown, p: Product) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/products/${p.id}`)} aria-label="Edit" />
          <Button size="small" icon={<CopyOutlined />} onClick={() => duplicate.mutate(p.id)} aria-label="Duplicate" />
        </Space>
      ),
    },
  ];

  return (
    <>
      <PageBar
        title="Products"
        subtitle={`${products.data?.total ?? 0} products`}
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate(`/products/new${categoryId ? `?category=${categoryId}` : ""}`)}>
            New product
          </Button>
        }
      />
      <Card style={{ marginBottom: 16 }}>
        <Flex gap={12} wrap>
          <Input.Search placeholder="Search name, SKU or URL" allowClear defaultValue={search} onSearch={(v) => setParam("q", v || undefined)} style={{ width: 260 }} />
          <Select
            allowClear
            placeholder="All categories"
            style={{ width: 220 }}
            value={categoryId}
            onChange={(v) => setParam("category", v ? String(v) : undefined)}
            options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          />
          {categoryId && subs.length > 0 && (
            <Select
              allowClear
              placeholder="All sub-categories"
              style={{ width: 200 }}
              value={subcategoryId}
              onChange={(v) => setParam("sub", v ? String(v) : undefined)}
              options={[{ value: "none", label: "— No sub-category —" }, ...subs.map((s) => ({ value: String(s.id), label: s.name }))]}
            />
          )}
          <Select
            style={{ width: 140 }}
            value={status}
            onChange={(v) => setParam("status", v === "all" ? undefined : v)}
            options={[
              { value: "all", label: "All" },
              { value: "active", label: "Visible" },
              { value: "inactive", label: "Hidden" },
            ]}
          />
          {selected.length > 0 && (
            <Dropdown
              menu={{
                items: [
                  { key: "show", label: "Show on website", onClick: () => bulk.mutate({ active: true }) },
                  { key: "hide", label: "Hide from website", onClick: () => bulk.mutate({ active: false }) },
                  { key: "in", label: "Mark in stock", onClick: () => bulk.mutate({ inStock: true }) },
                  { key: "out", label: "Mark sold out", onClick: () => bulk.mutate({ inStock: false }) },
                  { key: "new", label: "Mark as new", onClick: () => bulk.mutate({ isNew: true }) },
                  { key: "notnew", label: "Remove “new”", onClick: () => bulk.mutate({ isNew: false }) },
                ],
              }}
            >
              <Button loading={bulk.isPending}>
                {selected.length} selected <DownOutlined />
              </Button>
            </Dropdown>
          )}
        </Flex>
      </Card>

      {ordering ? (
        <>
          <Alert showIcon type="info" style={{ marginBottom: 12 }} title="Drag products to set their order on the website listing for this category." />
          <SortableArea
            ids={rows.map((p) => p.id)}
            onMove={(from, to) => {
              const next = arrayMove(rows, from, to);
              setOrder(next);
              reorder.mutate(next.map((p) => p.id));
            }}
          >
            <Table
              rowKey="id"
              loading={products.isFetching || reorder.isPending}
              dataSource={rows}
              pagination={false}
              rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]) }}
              columns={[{ title: "", key: "drag", width: 40, render: () => <DragHandle /> }, ...columns]}
              components={{
                body: {
                  row: (props: React.HTMLAttributes<HTMLTableRowElement> & { "data-row-key": number }) => <DraggableRow {...props} />,
                },
              }}
            />
          </SortableArea>
        </>
      ) : (
        <Table
          rowKey="id"
          loading={products.isFetching}
          dataSource={rows}
          columns={columns}
          rowSelection={{ selectedRowKeys: selected, onChange: (k) => setSelected(k as number[]) }}
          pagination={{ current: page, pageSize, total: products.data?.total, onChange: setPage, showSizeChanger: false }}
          footer={() => <Typography.Text type="secondary">Tip: choose a category to drag products into order.</Typography.Text>}
        />
      )}
    </>
  );
}

/* ---- drag-and-drop table rows (antd pattern: the row is the sortable node, a handle cell reads its listeners) ---- */

type Sortable = ReturnType<typeof useSortable>;
type RowCtx = { setActivatorNodeRef?: Sortable["setActivatorNodeRef"]; listeners?: Sortable["listeners"]; attributes?: Sortable["attributes"] };
const RowContext = createContext<RowCtx>({});

function DragHandle() {
  const { setActivatorNodeRef, listeners, attributes } = useContext(RowContext);
  return (
    <span ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label="Drag to reorder" style={{ cursor: "grab", color: "#999", touchAction: "none", padding: 4 }}>
      <HolderOutlined />
    </span>
  );
}

function DraggableRow(props: React.HTMLAttributes<HTMLTableRowElement> & { "data-row-key": number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: props["data-row-key"] });
  const style: React.CSSProperties = {
    ...props.style,
    transform: CSS.Translate.toString(transform),
    transition,
    ...(isDragging ? { position: "relative", zIndex: 9, background: "#fafafa" } : {}),
  };
  const ctx = useMemo(() => ({ setActivatorNodeRef, listeners, attributes }), [setActivatorNodeRef, listeners, attributes]);
  return (
    <RowContext.Provider value={ctx}>
      <tr {...props} ref={setNodeRef} style={style} />
    </RowContext.Provider>
  );
}
