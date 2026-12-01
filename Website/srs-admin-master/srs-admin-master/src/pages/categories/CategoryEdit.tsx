import { useEffect } from "react";
import { Alert, App, Button, Card, Col, Empty, Form, Input, Popconfirm, Row, Select, Space, Spin, Switch, Tabs, Tag, Typography } from "antd";
import { DeleteOutlined, ExportOutlined, PlusOutlined, SaveOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { api, errorMessage, WEB_URL } from "@/api/client";
import type { Brand, Category } from "@/api/types";
import { FaqListEditor } from "@/components/ListEditors";
import { MediaPicker } from "@/components/MediaPicker";
import { PageBar } from "@/components/PageBar";
import { SortableArea, SortableItem } from "@/components/Sortable";
import { SLUG_PATTERN, slugify } from "@/utils/slug";

const slugRule = { pattern: SLUG_PATTERN, message: "Lowercase letters, numbers and dashes only" };

const EMPTY = {
  name: "",
  slug: "",
  tagline: "",
  description: "",
  imageId: null,
  guideIntro: "",
  seoTitle: "",
  seoDescription: "",
  active: true,
  subcategories: [],
  brandTiles: [],
  faqs: [],
};

export default function CategoryEdit() {
  const { id } = useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { message } = App.useApp();
  const [form] = Form.useForm();

  const category = useQuery({ queryKey: ["category", id], queryFn: async () => (await api.get<Category>(`/categories/${id}`)).data, enabled: !isNew });
  const brands = useQuery({ queryKey: ["brands"], queryFn: async () => (await api.get<Brand[]>("/brands")).data });

  useEffect(() => {
    if (category.data) form.setFieldsValue(category.data);
    else if (isNew) form.setFieldsValue(EMPTY);
  }, [category.data, isNew, form]);

  const save = useMutation({
    mutationFn: async (values: Record<string, unknown>) =>
      isNew ? (await api.post<Category>("/categories", values)).data : (await api.put<Category>(`/categories/${id}`, values)).data,
    onSuccess: (saved) => {
      message.success("Saved — the website updates on next refresh");
      void qc.invalidateQueries({ queryKey: ["categories"] });
      void qc.invalidateQueries({ queryKey: ["category", String(saved.id)] });
      if (isNew) navigate(`/categories/${saved.id}`, { replace: true });
    },
    onError: (e) => message.error(errorMessage(e), 8),
  });

  const remove = useMutation({
    mutationFn: () => api.delete(`/categories/${id}`),
    onSuccess: () => {
      message.success("Category deleted");
      void qc.invalidateQueries({ queryKey: ["categories"] });
      navigate("/categories");
    },
    onError: (e) => message.error(errorMessage(e), 8),
  });

  const onFinish = () => {
    // onFinish only returns fields that have inputs; read the whole store so hidden ids are kept —
    // existing sub-categories must keep their id or their products would lose the link.
    const v = form.getFieldsValue(true) as Category;
    save.mutate({
      name: v.name,
      slug: v.slug,
      tagline: v.tagline ?? "",
      description: v.description ?? "",
      imageId: v.imageId ?? null,
      guideIntro: v.guideIntro ?? "",
      seoTitle: v.seoTitle ?? "",
      seoDescription: v.seoDescription ?? "",
      active: v.active,
      subcategories: (v.subcategories ?? []).map((s) => ({ id: s.id, name: s.name, slug: s.slug, description: s.description ?? "", active: s.active ?? true })),
      brandTiles: (v.brandTiles ?? []).map((t) => ({ id: t.id, brandId: t.brandId, imageId: t.imageId ?? null })),
      faqs: (v.faqs ?? []).map((f) => ({ id: f.id, question: f.question, answer: f.answer, active: f.active ?? true })),
    });
  };

  const slug = Form.useWatch("slug", form);
  if (!isNew && category.isLoading) return <Spin />;

  return (
    <Form form={form} layout="vertical" onFinish={onFinish} onFinishFailed={() => message.error("Please fix the highlighted fields (check every tab)")} scrollToFirstError>
      <PageBar
        sticky
        back="/categories"
        title={isNew ? "New category" : category.data?.name}
        actions={
          <>
            {!isNew && slug && (
              <Button icon={<ExportOutlined />} href={`${WEB_URL}/collections/${slug}`} target="_blank">
                View
              </Button>
            )}
            {!isNew && (
              <Popconfirm title="Delete this category?" description="Only possible when it has no products." onConfirm={() => remove.mutate()} okButtonProps={{ danger: true }}>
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
              <Card>
                <Row gutter={24}>
                  <Col xs={24} lg={16}>
                    <Form.Item name="name" label="Name" rules={[{ required: true }]}>
                      <Input
                        onBlur={(e) => {
                          if (isNew && !form.getFieldValue("slug")) form.setFieldValue("slug", slugify(e.target.value));
                        }}
                      />
                    </Form.Item>
                    <Form.Item name="slug" label="URL" rules={[{ required: true }, slugRule]} extra="The page address: /collections/<url>. Changing it breaks old links.">
                      <Input prefix={<span style={{ color: "#999" }}>/collections/</span>} />
                    </Form.Item>
                    <Form.Item name="tagline" label="Tagline" extra="Short line used on tiles and in menus">
                      <Input maxLength={200} showCount />
                    </Form.Item>
                    <Form.Item name="description" label="Description" extra="Answer-first summary used for search engines and AI answers">
                      <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} maxLength={5000} showCount />
                    </Form.Item>
                    <Form.Item name="active" label="Visible on the website" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                  </Col>
                  <Col xs={24} lg={8}>
                    <Form.Item name="imageId" label="Category image" extra="Shown on the home page grid and in search previews">
                      <MediaPicker width={240} />
                    </Form.Item>
                  </Col>
                </Row>
              </Card>
            ),
          },
          {
            key: "subs",
            label: "Sub-categories",
            forceRender: true,
            children: (
              <Card>
                <Alert
                  showIcon
                  type="info"
                  style={{ marginBottom: 16 }}
                  title="Optional. Sub-categories appear as tabs on the category page, in this order. Products can also sit directly under the category without one."
                />
                <Form.List name="subcategories">
                  {(fields, { add, remove: removeField, move }) => (
                    <>
                      {fields.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No sub-categories — products are listed directly under this category" />}
                      <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
                        {fields.map((field) => {
                          const count = form.getFieldValue(["subcategories", field.name, "productCount"]) as number | undefined;
                          return (
                            <SortableItem key={field.key} id={field.key} style={{ marginBottom: 8 }}>
                              {(handle) => (
                                <Card size="small">
                                  <Row gutter={12} align="middle">
                                    <Col flex="none">{handle}</Col>
                                    <Col flex="1 1 200px">
                                      <Form.Item name={[field.name, "name"]} rules={[{ required: true, message: "Name" }]} style={{ margin: 0 }}>
                                        <Input
                                          placeholder="Name, e.g. Gold Chains"
                                          onBlur={(e) => {
                                            const path = ["subcategories", field.name, "slug"];
                                            if (!form.getFieldValue(path)) form.setFieldValue(path, slugify(e.target.value));
                                          }}
                                        />
                                      </Form.Item>
                                    </Col>
                                    <Col flex="1 1 200px">
                                      <Form.Item name={[field.name, "slug"]} rules={[{ required: true, message: "URL" }, slugRule]} style={{ margin: 0 }}>
                                        <Input placeholder="gold-chains" prefix={<Typography.Text type="secondary">/{slug || "…"}/</Typography.Text>} />
                                      </Form.Item>
                                    </Col>
                                    <Col flex="none">
                                      <Space>
                                        {typeof count === "number" && <Tag>{count} products</Tag>}
                                        <Form.Item name={[field.name, "active"]} valuePropName="checked" noStyle>
                                          <Switch size="small" checkedChildren="Visible" unCheckedChildren="Hidden" />
                                        </Form.Item>
                                        <Popconfirm
                                          title="Remove this sub-category?"
                                          description={count ? `${count} product(s) will stay in the category without a sub-category.` : undefined}
                                          onConfirm={() => removeField(field.name)}
                                        >
                                          <Button type="text" danger icon={<DeleteOutlined />} aria-label="Remove sub-category" />
                                        </Popconfirm>
                                      </Space>
                                    </Col>
                                  </Row>
                                </Card>
                              )}
                            </SortableItem>
                          );
                        })}
                      </SortableArea>
                      <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ name: "", slug: "", description: "", active: true })}>
                        Add sub-category
                      </Button>
                    </>
                  )}
                </Form.List>
              </Card>
            ),
          },
          {
            key: "brands",
            label: "Brand tiles",
            forceRender: true,
            children: (
              <Card>
                <Alert showIcon type="info" style={{ marginBottom: 16 }} title="Image tiles shown under the tabs (e.g. Valampuri, Lakshmi). Visitors tap one to filter by that brand. Leave the image empty to use the brand's default image." />
                <Form.List name="brandTiles">
                  {(fields, { add, remove: removeField, move }) => (
                    <>
                      <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
                        {fields.map((field) => (
                          <SortableItem key={field.key} id={field.key} style={{ marginBottom: 8 }}>
                            {(handle) => (
                              <Card size="small">
                                <Row gutter={16} align="middle">
                                  <Col flex="none">{handle}</Col>
                                  <Col flex="1 1 220px">
                                    <Form.Item name={[field.name, "brandId"]} label="Brand" rules={[{ required: true }]}>
                                      <Select showSearch optionFilterProp="label" options={(brands.data ?? []).map((b) => ({ value: b.id, label: b.name }))} placeholder="Choose brand" />
                                    </Form.Item>
                                  </Col>
                                  <Col flex="none">
                                    <Form.Item name={[field.name, "imageId"]} label="Tile image">
                                      <MediaPicker width={120} />
                                    </Form.Item>
                                  </Col>
                                  <Col flex="none">
                                    <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeField(field.name)} aria-label="Remove tile" />
                                  </Col>
                                </Row>
                              </Card>
                            )}
                          </SortableItem>
                        ))}
                      </SortableArea>
                      <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ brandId: undefined, imageId: null })}>
                        Add brand tile
                      </Button>
                    </>
                  )}
                </Form.List>
              </Card>
            ),
          },
          {
            key: "guide",
            label: "Guide & questions",
            forceRender: true,
            children: (
              <Card>
                <Form.Item name="guideIntro" label="Guide text (under the products)" extra="Links: [Gold chains](/collections/womens-chains/gold-chains). Leave empty to use the description.">
                  <Input.TextArea autoSize={{ minRows: 4, maxRows: 14 }} />
                </Form.Item>
                <Typography.Title level={5}>Questions</Typography.Title>
                <FaqListEditor name="faqs" />
              </Card>
            ),
          },
          {
            key: "seo",
            label: "SEO",
            forceRender: true,
            children: (
              <Card>
                <Form.Item name="seoTitle" label="Search title" extra="Leave empty to use “Name — Tagline”">
                  <Input maxLength={200} showCount />
                </Form.Item>
                <Form.Item name="seoDescription" label="Search description" extra="About 150 characters. Leave empty to use the description.">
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
