import { useEffect } from "react";
import { App, Button, Card, Col, Divider, Form, Input, Row, Select, Space, Spin, Tabs, Typography } from "antd";
import { DeleteOutlined, PlusOutlined, SaveOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/api/client";
import type { Settings } from "@/api/types";
import { LinkListEditor, linkRule } from "@/components/ListEditors";
import { MediaPicker } from "@/components/MediaPicker";
import { PageBar } from "@/components/PageBar";
import { SortableArea, SortableItem } from "@/components/Sortable";

type Key = keyof Settings;

/** One form per settings group, each saved independently. */
function useSettingsForm(key: Key, settings: Settings | undefined) {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm();
  useEffect(() => {
    if (settings) form.setFieldsValue(settings[key]);
  }, [settings, key, form]);
  const save = useMutation({
    mutationFn: (v: unknown) => api.put(`/settings/${key}`, v),
    onSuccess: () => (message.success("Saved — the website updates on next refresh"), void qc.invalidateQueries({ queryKey: ["settings"] })),
    onError: (e) => message.error(errorMessage(e), 8),
  });
  return { form, save };
}

const SaveButton = ({ loading }: { loading: boolean }) => (
  <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={loading}>
    Save
  </Button>
);

export default function SettingsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["settings"], queryFn: async () => (await api.get<Settings>("/settings")).data });
  const site = useSettingsForm("site", data);
  const nav = useSettingsForm("navigation", data);
  const footer = useSettingsForm("footer", data);
  const productPage = useSettingsForm("productPage", data);

  if (isLoading) return <Spin />;

  return (
    <>
      <PageBar title="Settings" subtitle="Site details, menus, footer and the text on every product page." />
      <Tabs
        items={[
          {
            key: "site",
            label: "Site",
            forceRender: true,
            children: (
              <Form form={site.form} layout="vertical" onFinish={(v) => site.save.mutate(v)}>
                <Card title="Brand" extra={<SaveButton loading={site.save.isPending} />} style={{ marginBottom: 16 }}>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="name" label="Short name (logo)" rules={[{ required: true }]}>
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item name="legalName" label="Full name" rules={[{ required: true }]}>
                        <Input />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Form.Item name="tagline" label="Tagline">
                    <Input />
                  </Form.Item>
                  <Form.Item name="description" label="Site description" extra="Default search-engine description">
                    <Input.TextArea maxLength={400} showCount autoSize={{ minRows: 2, maxRows: 5 }} />
                  </Form.Item>
                  <Form.Item name="homeTitle" label="Home page title (browser tab & Google)">
                    <Input maxLength={200} showCount />
                  </Form.Item>
                  <Form.Item name="keywords" label="Keywords">
                    <Select mode="tags" tokenSeparators={[","]} />
                  </Form.Item>
                  <Form.Item name="defaultShareImageId" label="Default share image" extra="Shown when a page is shared on WhatsApp, Facebook, etc.">
                    <MediaPicker />
                  </Form.Item>
                </Card>
                <Card title="Contact" style={{ marginBottom: 16 }}>
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="email" label="Email" rules={[{ type: "email" }]}>
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="phone" label="Phone">
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="hours" label="Opening hours">
                        <Input />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name={["address", "streetAddress"]} label="Street">
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item name={["address", "addressLocality"]} label="City">
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={6}>
                      <Form.Item name={["address", "addressRegion"]} label="State">
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={6}>
                      <Form.Item name={["address", "postalCode"]} label="PIN code">
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={6}>
                      <Form.Item name={["address", "addressCountry"]} label="Country code" rules={[{ len: 2 }]}>
                        <Input maxLength={2} style={{ textTransform: "uppercase" }} />
                      </Form.Item>
                    </Col>
                  </Row>
                </Card>
                <Card title="Social links & shipping" style={{ marginBottom: 16 }}>
                  <Form.List name="social">
                    {(fields, { add, remove, move }) => (
                      <Space orientation="vertical" style={{ width: "100%" }}>
                        <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
                          {fields.map((f) => (
                            <SortableItem key={f.key} id={f.key}>
                              {(handle) => (
                                <Space.Compact block>
                                  <span style={{ display: "flex", alignItems: "center", padding: "0 4px" }}>{handle}</span>
                                  <Form.Item name={[f.name, "name"]} noStyle rules={[{ required: true }]}>
                                    <Input placeholder="Instagram" style={{ width: "35%" }} />
                                  </Form.Item>
                                  <Form.Item name={[f.name, "href"]} noStyle rules={[{ required: true }, linkRule]}>
                                    <Input placeholder="https://instagram.com/…" />
                                  </Form.Item>
                                  <Button icon={<DeleteOutlined />} onClick={() => remove(f.name)} aria-label="Remove" />
                                </Space.Compact>
                              )}
                            </SortableItem>
                          ))}
                        </SortableArea>
                        <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ name: "", href: "" })}>
                          Add social link
                        </Button>
                      </Space>
                    )}
                  </Form.List>
                  <Divider />
                  <Form.Item name="shipsTo" label="Ships to (country codes)" extra="Used in Google product data, e.g. IN, US, GB">
                    <Select mode="tags" tokenSeparators={[",", " "]} />
                  </Form.Item>
                </Card>
              </Form>
            ),
          },
          {
            key: "navigation",
            label: "Navigation",
            forceRender: true,
            children: (
              <Form form={nav.form} layout="vertical" onFinish={(v) => nav.save.mutate(v)}>
                <Card title="Header & menu" extra={<SaveButton loading={nav.save.isPending} />}>
                  <Row gutter={16}>
                    <Col xs={24} md={8}>
                      <Form.Item name="headerContactLabel" label="Header link text" extra="Right side of the header (desktop). Empty hides it.">
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="headerContactHref" label="Header link" rules={[linkRule]}>
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={8}>
                      <Form.Item name="allCreationsLabel" label="“All products” menu label">
                        <Input />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Typography.Paragraph type="secondary">Categories in the menu follow the category order. Below are the extra links under them.</Typography.Paragraph>
                  <LinkListEditor name="menuLinks" addLabel="Add menu link" />
                  <Divider />
                  <Form.Item name="searchSuggestions" label="Trending searches" extra="Shown when the search panel opens">
                    <Select mode="tags" tokenSeparators={[","]} />
                  </Form.Item>
                </Card>
              </Form>
            ),
          },
          {
            key: "footer",
            label: "Footer",
            forceRender: true,
            children: (
              <Form form={footer.form} layout="vertical" onFinish={(v) => footer.save.mutate(v)}>
                <Card title="Footer columns" extra={<SaveButton loading={footer.save.isPending} />} style={{ marginBottom: 16 }}>
                  <Form.List name="columns">
                    {(fields, { add, remove, move }) => (
                      <>
                        <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
                          {fields.map((f) => (
                            <SortableItem key={f.key} id={f.key} style={{ marginBottom: 12 }}>
                              {(handle) => (
                                <Card
                                  size="small"
                                  title={
                                    <Space>
                                      {handle} Column
                                    </Space>
                                  }
                                  extra={<Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(f.name)} aria-label="Remove column" />}
                                >
                                  <Form.Item name={[f.name, "title"]} label="Heading" rules={[{ required: true }]}>
                                    <Input />
                                  </Form.Item>
                                  <Form.Item name={[f.name, "intro"]} label="Short text (optional)">
                                    <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} />
                                  </Form.Item>
                                  <LinkListEditor name={[f.name, "links"]} />
                                </Card>
                              )}
                            </SortableItem>
                          ))}
                        </SortableArea>
                        {fields.length < 6 && (
                          <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ title: "", intro: "", links: [] })}>
                            Add column
                          </Button>
                        )}
                      </>
                    )}
                  </Form.List>
                </Card>
                <Card title="Newsletter & copyright">
                  <Form.Item name="newsletterTitle" label="Sign-up heading">
                    <Input />
                  </Form.Item>
                  <Form.Item name="newsletterText" label="Sign-up text">
                    <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} />
                  </Form.Item>
                  <Form.Item name="copyright" label="Copyright line" extra="{year} and {legalName} are filled in automatically">
                    <Input />
                  </Form.Item>
                </Card>
              </Form>
            ),
          },
          {
            key: "productPage",
            label: "Product page",
            forceRender: true,
            children: (
              <Form form={productPage.form} layout="vertical" onFinish={(v) => productPage.save.mutate(v)}>
                <Card title="Shown on every product page" extra={<SaveButton loading={productPage.save.isPending} />}>
                  <Typography.Text strong>Benefits under “Add to Bag”</Typography.Text>
                  <Form.List name="perks">
                    {(fields, { add, remove, move }) => (
                      <Space orientation="vertical" style={{ width: "100%", margin: "8px 0 16px" }}>
                        <SortableArea ids={fields.map((f) => f.key)} onMove={move}>
                          {fields.map((f) => (
                            <SortableItem key={f.key} id={f.key}>
                              {(handle) => (
                                <Space.Compact block>
                                  <span style={{ display: "flex", alignItems: "center", padding: "0 4px" }}>{handle}</span>
                                  <Form.Item name={[f.name, "icon"]} noStyle>
                                    <Select style={{ width: 110 }} options={[{ value: "truck", label: "Delivery" }, { value: "gift", label: "Gift" }, { value: "chat", label: "Advisor" }]} />
                                  </Form.Item>
                                  <Form.Item name={[f.name, "text"]} noStyle rules={[{ required: true }]}>
                                    <Input placeholder="Text" />
                                  </Form.Item>
                                  <Form.Item name={[f.name, "href"]} noStyle rules={[{ pattern: /^$|^(\/|https?:\/\/)/, message: "Link" }]}>
                                    <Input placeholder="Link (optional)" style={{ width: "30%" }} />
                                  </Form.Item>
                                  <Button icon={<DeleteOutlined />} onClick={() => remove(f.name)} aria-label="Remove" />
                                </Space.Compact>
                              )}
                            </SortableItem>
                          ))}
                        </SortableArea>
                        <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ icon: "truck", text: "", href: "" })}>
                          Add benefit
                        </Button>
                      </Space>
                    )}
                  </Form.List>
                  <Form.Item name="deliveryTitle" label="Delivery section title">
                    <Input />
                  </Form.Item>
                  <Form.Item name="deliveryText" label="Delivery section text" extra="Supports [links](/shipping-returns)">
                    <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} />
                  </Form.Item>
                  <Form.Item name="naturalNote" label="Note under specifications">
                    <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} />
                  </Form.Item>
                </Card>
              </Form>
            ),
          },
        ]}
      />
    </>
  );
}
