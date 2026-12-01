import { useState } from "react";
import { App, Button, Form, Input, Modal, Popconfirm, Space, Switch, Table, Tag } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/api/client";
import type { Brand } from "@/api/types";
import { MediaPicker } from "@/components/MediaPicker";
import { PageBar } from "@/components/PageBar";
import { SLUG_PATTERN, slugify } from "@/utils/slug";

export default function BrandList() {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm();
  const [editing, setEditing] = useState<Brand | "new" | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["brands"], queryFn: async () => (await api.get<Brand[]>("/brands")).data });

  const save = useMutation({
    mutationFn: (v: Partial<Brand>) => (editing === "new" ? api.post("/brands", v) : api.put(`/brands/${(editing as Brand).id}`, v)),
    onSuccess: () => {
      message.success("Brand saved");
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ["brands"] });
    },
    onError: (e) => message.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/brands/${id}`),
    onSuccess: () => (message.success("Brand deleted"), void qc.invalidateQueries({ queryKey: ["brands"] })),
    onError: (e) => message.error(errorMessage(e)),
  });

  const open = (b: Brand | "new") => {
    setEditing(b);
    form.setFieldsValue(b === "new" ? { name: "", slug: "", description: "", imageId: null, active: true } : b);
  };

  return (
    <>
      <PageBar
        title="Brands"
        subtitle="Brands become image tiles on category pages (set per category under Categories → Brand tiles)."
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open("new")}>
            New brand
          </Button>
        }
      />
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={data}
        pagination={false}
        columns={[
          {
            title: "",
            key: "img",
            width: 64,
            render: (_: unknown, b: Brand) => <div style={{ width: 48, height: 48, background: "#f2f1ef", borderRadius: 4, overflow: "hidden" }}>{b.image && <img src={b.image.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}</div>,
          },
          { title: "Name", dataIndex: "name", key: "name" },
          { title: "URL key", dataIndex: "slug", key: "slug", render: (v: string) => <code>?brand={v}</code> },
          { title: "Products", dataIndex: "productCount", key: "count", width: 100 },
          { title: "Status", key: "active", width: 100, render: (_: unknown, b: Brand) => (b.active ? <Tag color="green">Visible</Tag> : <Tag>Hidden</Tag>) },
          {
            title: "",
            key: "actions",
            width: 110,
            render: (_: unknown, b: Brand) => (
              <Space>
                <Button size="small" icon={<EditOutlined />} onClick={() => open(b)} aria-label="Edit" />
                <Popconfirm title="Delete this brand?" description="Its products stay, without a brand." onConfirm={() => remove.mutate(b.id)}>
                  <Button size="small" danger icon={<DeleteOutlined />} aria-label="Delete" />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal open={!!editing} title={editing === "new" ? "New brand" : "Edit brand"} onCancel={() => setEditing(null)} onOk={() => form.submit()} confirmLoading={save.isPending} destroyOnHidden forceRender>
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate({ ...v, description: v.description ?? "", imageId: v.imageId ?? null })}>
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input onBlur={(e) => !form.getFieldValue("slug") && form.setFieldValue("slug", slugify(e.target.value))} />
          </Form.Item>
          <Form.Item name="slug" label="URL key" rules={[{ required: true }, { pattern: SLUG_PATTERN, message: "Lowercase letters, numbers and dashes" }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea autoSize={{ minRows: 2, maxRows: 6 }} />
          </Form.Item>
          <Form.Item name="imageId" label="Default tile image">
            <MediaPicker />
          </Form.Item>
          <Form.Item name="active" label="Visible" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
