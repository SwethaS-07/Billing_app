import { useEffect, useMemo, useState } from "react";
import { App, Button, Card, Checkbox, Col, Empty, Form, Input, InputNumber, Popconfirm, Row, Select, Space, Spin, Switch, Tabs, Tag, Typography } from "antd";
import { CopyOutlined, DeleteOutlined, ExportOutlined, PictureOutlined, PlusOutlined, SaveOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api, errorMessage, WEB_URL } from "@/api/client";
import type { Brand, Category, Media, Product } from "@/api/types";
import { FaqListEditor } from "@/components/ListEditors";
import { MediaLibraryModal } from "@/components/MediaPicker";
import { PageBar } from "@/components/PageBar";
import { SortableArea, SortableItem } from "@/components/Sortable";
import { SLUG_PATTERN, slugify } from "@/utils/slug";

type GalleryItem = { id?: number; mediaId: number; alt: string; media?: Media };

export default function ProductEdit() {
  const { id } = useParams();
  const isNew = id === "new";
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [pickerOpen, setPickerOpen] = useState(false);

  const product = useQuery({ queryKey: ["product", id], queryFn: async () => (await api.get<Product>(`/products/${id}`)).data, enabled: !isNew });
  const categories = useQuery({ queryKey: ["categories"], queryFn: async () => (await api.get<Category[]>("/categories")).data });
  const brands = useQuery({ queryKey: ["brands"], queryFn: async () => (await api.get<Brand[]>("/brands")).data });

  useEffect(() => {
    if (product.data) form.setFieldsValue(product.data);
    else if (isNew)
      form.setFieldsValue({
        name: "",
        slug: "",
        sku: "",
        categoryId: params.get("category") ? Number(params.get("category")) : undefined,
        subcategoryId: null,
        brandId: null,
        price: undefined,
        stock: 0,
        isNew: true,
        showOnWebsite: true,
        showInApp: true,
        images: [],
        specs: [],
        faqs: [],
      });
  }, [product.data, isNew, form, params]);

  const categoryId = Form.useWatch("categoryId", form) as number | undefined;
  const slug = Form.useWatch("slug", form) as string | undefined;
  const subOptions = useMemo(() => categories.data?.find((c) => c.id === categoryId)?.subcategories ?? [], [categories.data, categoryId]);

  const save = useMutation({
    mutationFn: async (v: Record<string, unknown>) => (isNew ? (await api.post<Product>("/products", v)).data : (await api.put<Product>(`/products/${id}`, v)).data),
    onSuccess: (p) => {
      message.success("Saved — platform visibility updates on refresh");
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["product", String(p.id)] });
      if (isNew) navigate(`/products/${p.id}`, { replace: true });
    },
    onError: (e) => message.error(errorMessage(e), 8),
  });

  const remove = useMutation({
    mutationFn: () => api.delete(`/products/${id}`),
    onSuccess: () => {
      message.success("Product deleted");
      void qc.invalidateQueries({ queryKey: ["products"] });
      navigate("/products");
    },
    onError: (e) => message.error(errorMessage(e)),
  });

  const duplicate = useMutation({
    mutationFn: async () => (await api.post<Product>(`/products/${id}/duplicate`)).data,
    onSuccess: (p) => {
      message.success("Copy created (hidden on both platforms)");
      navigate(`/products/${p.id}`);
    },
    onError: (e) => message.error(errorMessage(e)),
  });

  const onFinish = () => {
    // Whole store, not just inputs: keeps image media ids and row ids
    const v = form.getFieldsValue(true) as Product;
    save.mutate({
      name: v.name,
      slug: v.slug,
      sku: typeof v.sku === "string" && v.sku.trim() ? v.sku.trim() : null,
      categoryId: v.categoryId,
      subcategoryId: v.subcategoryId ?? null,
      brandId: v.brandId ?? null,
      price: Number(v.price),
      stock: Number(v.stock),
      shortDescription: v.shortDescription ?? "",
      description: v.description ?? "",
      isNew: v.isNew,
      showOnWebsite: v.showOnWebsite ?? true,
      showInApp: v.showInApp ?? true,
      seoTitle: v.seoTitle ?? "",
      seoDescription: v.seoDescription ?? "",
      images: (v.images ?? []).map((i) => ({ id: i.id, mediaId: i.mediaId, alt: i.alt ?? "" })),
      specs: (v.specs ?? []).map((s) => ({ id: s.id, label: s.label, value: s.value })),
      faqs: (v.faqs ?? []).map((f) => ({ id: f.id, question: f.question, answer: f.answer, active: f.active ?? true })),
    });
  };

  if (!isNew && product.isLoading) return <Spin />;

  return (
    <Form form={form} layout="vertical" onFinish={onFinish} onFinishFailed={() => message.error("Please fix the highlighted fields (check every tab)")} scrollToFirstError>
      <PageBar
        sticky
        back="/products"
        title={isNew ? "New product" : product.data?.name}
        actions={
          <>
            {!isNew && slug && (
              <Button icon={<ExportOutlined />} href={`${WEB_URL}/products/${slug}`} target="_blank">
                View
              </Button>
            )}
            {!isNew && (
              <Button icon={<CopyOutlined />} loading={duplicate.isPending} onClick={() => duplicate.mutate()}>
                Duplicate
              </Button>
            )}
            {!isNew && (
              <Popconfirm title="Delete this product permanently?" onConfirm={() => remove.mutate()} okButtonProps={{ danger: true }}>
                <Button danger icon={<DeleteOutlined />} loading={remove.isPending}>
                  Delete
                </Button>
              </Popconfirm>
            )}
            <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={save.isPending}>
              Save
            </Button>
          </>
        }
      />
      <Tabs
        items={[
          {
            key: "details",
            label: "Details",
            forceRender: true,
            children: (
              <Row gutter={16}>
                <Col xs={24} lg={16}>
                  <Card style={{ marginBottom: 16 }}>
                    <Form.Item name="name" label="Name" rules={[{ required: true }]}>
                      <Input
                        onBlur={(e) => {
                          if (isNew && !form.getFieldValue("slug")) form.setFieldValue("slug", slugify(e.target.value));
                        }}
                      />
                    </Form.Item>
                    <Row gutter={12}>
                      <Col xs={24} md={14}>
                        <Form.Item name="slug" label="URL" rules={[{ required: true }, { pattern: SLUG_PATTERN, message: "Lowercase letters, numbers and dashes" }]}>
                          <Input prefix={<span style={{ color: "#999" }}>/products/</span>} />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={10}>
                        <Form.Item name="sku" label="SKU (optional)">
                          <Input allowClear />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Form.Item name="shortDescription" label="Short description" extra="One line under the product name">
                      <Input maxLength={500} showCount />
                    </Form.Item>
                    <Form.Item name="description" label="Full description" extra="Blank line = new paragraph · “- ” = bullet · **bold** · [link](/path)">
                      <Input.TextArea autoSize={{ minRows: 5, maxRows: 16 }} />
                    </Form.Item>
                  </Card>
                </Col>
                <Col xs={24} lg={8}>
                  <Card style={{ marginBottom: 16 }}>
                    <Form.Item name="categoryId" label="Category" rules={[{ required: true }]}>
                      <Select
                        showSearch
                        optionFilterProp="label"
                        options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
                        onChange={() => form.setFieldValue("subcategoryId", null)}
                      />
                    </Form.Item>
                    <Form.Item name="subcategoryId" label="Sub-category" extra={subOptions.length ? "Optional" : "This category has no sub-categories"}>
                      <Select allowClear disabled={!subOptions.length} placeholder="None" options={subOptions.map((s) => ({ value: s.id, label: s.name }))} />
                    </Form.Item>
                    <Form.Item name="brandId" label="Brand" extra="Optional — links the product to a brand tile">
                      <Select allowClear showSearch optionFilterProp="label" placeholder="None" options={(brands.data ?? []).map((b) => ({ value: b.id, label: b.name }))} />
                    </Form.Item>
                    <Form.Item name="price" label="Price (INR)" rules={[{ required: true }]}>
                      <InputNumber<number>
                        min={0}
                        step={100}
                        style={{ width: "100%" }}
                        prefix="₹"
                        formatter={(v) => (v === undefined || v === null ? "" : new Intl.NumberFormat("en-IN").format(Number(v)))}
                        parser={(v) => Number(String(v ?? "").replace(/[^\d.]/g, ""))}
                      />
                    </Form.Item>
                    <Form.Item
                      name="stock"
                      label="Stock quantity"
                      rules={[
                        { required: true, message: "Enter a stock quantity" },
                        { type: "number", min: 0, max: 2_147_483_647, message: "Enter a whole quantity of 0 or more" },
                      ]}
                    >
                      <InputNumber<number> min={0} max={2_147_483_647} precision={0} step={1} style={{ width: "100%" }} />
                    </Form.Item>
                    <Space orientation="vertical">
                      <Form.Item name="showOnWebsite" valuePropName="checked" noStyle>
                        <Checkbox>Customer Website</Checkbox>
                      </Form.Item>
                      <Form.Item name="showInApp" valuePropName="checked" noStyle>
                        <Checkbox>Flutter Billing App</Checkbox>
                      </Form.Item>
                      <Form.Item name="isNew" valuePropName="checked" noStyle>
                        <Switch checkedChildren="New" unCheckedChildren="Not new" />
                      </Form.Item>
                    </Space>
                  </Card>
                </Col>
              </Row>
            ),
          },
          {
            key: "images",
            label: "Images",
            forceRender: true,
            children: (
              <Card>
                <Typography.Paragraph type="secondary">Drag to reorder — the first image is used on listings. Alt text describes the image for search engines and screen readers.</Typography.Paragraph>
                <Form.List name="images" rules={[{ validator: async (_r, v: unknown[]) => (v?.length ? undefined : Promise.reject(new Error("Add at least one image — products without images are not shown"))) }]}>
                  {(fields, { add, remove: removeField, move }, { errors }) => (
                    <>
                      {fields.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No images yet" />}
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
                        <SortableArea grid ids={fields.map((f) => f.key)} onMove={move}>
                          {fields.map((field, i) => {
                            const item = form.getFieldValue(["images", field.name]) as GalleryItem;
                            const m = item?.media;
                            return (
                              <SortableItem key={field.key} id={field.key}>
                                {(handle) => (
                                  <Card
                                    size="small"
                                    cover={
                                      <div style={{ aspectRatio: "1", background: "#f2f1ef" }}>
                                        {m && <img src={m.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${m.focalX}% ${m.focalY}%` }} />}
                                      </div>
                                    }
                                  >
                                    <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 6 }}>
                                      <span>
                                        {handle} {i === 0 && <Tag color="gold">Main</Tag>}
                                      </span>
                                      <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => removeField(field.name)} aria-label="Remove image" />
                                    </Space>
                                    <Form.Item name={[field.name, "alt"]} style={{ margin: 0 }}>
                                      <Input size="small" placeholder={m?.alt || "Alt text"} />
                                    </Form.Item>
                                  </Card>
                                )}
                              </SortableItem>
                            );
                          })}
                        </SortableArea>
                        <Button type="dashed" style={{ minHeight: 200 }} icon={<PictureOutlined />} onClick={() => setPickerOpen(true)}>
                          Add images
                        </Button>
                      </div>
                      <Form.ErrorList errors={errors} />
                      <MediaLibraryModal
                        open={pickerOpen}
                        multiple
                        onClose={() => setPickerOpen(false)}
                        onSelect={(items) => items.forEach((m) => add({ mediaId: m.id, alt: "", media: m } satisfies GalleryItem))}
                      />
                    </>
                  )}
                </Form.List>
              </Card>
            ),
          },
          {
            key: "specs",
            label: "Specifications",
            forceRender: true,
            children: (
              <Card>
                <Form.List name="specs">
                  {(fields, { add, remove: removeField, move }) => (
                    <>
                      <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
                        {fields.map((field) => (
                          <SortableItem key={field.key} id={field.key} style={{ marginBottom: 8 }}>
                            {(handle) => (
                              <Row gutter={8} align="middle">
                                <Col flex="none">{handle}</Col>
                                <Col flex="1 1 160px">
                                  <Form.Item name={[field.name, "label"]} rules={[{ required: true, message: "Label" }]} style={{ margin: 0 }}>
                                    <Input placeholder="Label, e.g. Length" />
                                  </Form.Item>
                                </Col>
                                <Col flex="2 1 240px">
                                  <Form.Item name={[field.name, "value"]} rules={[{ required: true, message: "Value" }]} style={{ margin: 0 }}>
                                    <Input placeholder="Value, e.g. approx. 24 cm" />
                                  </Form.Item>
                                </Col>
                                <Col flex="none">
                                  <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeField(field.name)} aria-label="Remove" />
                                </Col>
                              </Row>
                            )}
                          </SortableItem>
                        ))}
                      </SortableArea>
                      <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ label: "", value: "" })}>
                        Add specification
                      </Button>
                    </>
                  )}
                </Form.List>
              </Card>
            ),
          },
          { key: "faqs", label: "Questions", forceRender: true, children: <Card><FaqListEditor name="faqs" /></Card> },
          {
            key: "seo",
            label: "SEO",
            forceRender: true,
            children: (
              <Card>
                <Form.Item name="seoTitle" label="Search title" extra="Leave empty to use the product name">
                  <Input maxLength={200} showCount />
                </Form.Item>
                <Form.Item name="seoDescription" label="Search description" extra="About 150 characters. Leave empty to use the short + full description.">
                  <Input.TextArea maxLength={320} showCount autoSize={{ minRows: 2, maxRows: 5 }} />
                </Form.Item>
              </Card>
            ),
          },
        ]}
      />
    </Form>
  );
}
