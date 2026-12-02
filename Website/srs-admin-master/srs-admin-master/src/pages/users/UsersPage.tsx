import { useState } from "react";
import { App, Button, Form, Input, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Typography } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined, SafetyOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { api, errorMessage } from "@/api/client";
import type { PosDevice, User } from "@/api/types";
import { PageBar } from "@/components/PageBar";
import { useAuth } from "@/auth/AuthContext";

export default function UsersPage() {
  const { message } = App.useApp();
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [form] = Form.useForm();
  const [deviceForm] = Form.useForm();
  const [editing, setEditing] = useState<User | "new" | null>(null);
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ["users"], queryFn: async () => (await api.get<User[]>("/users")).data });
  const devices = useQuery({ queryKey: ["pos-devices"], queryFn: async () => (await api.get<PosDevice[]>("/pos-devices")).data });

  const save = useMutation({
    mutationFn: (v: Record<string, unknown>) => (editing === "new" ? api.post("/users", v) : api.put(`/users/${(editing as User).id}`, v)),
    onSuccess: () => (message.success("User saved"), setEditing(null), void qc.invalidateQueries({ queryKey: ["users"] })),
    onError: (e) => message.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/users/${id}`),
    onSuccess: () => (message.success("User deleted"), void qc.invalidateQueries({ queryKey: ["users"] })),
    onError: (e) => message.error(errorMessage(e)),
  });
  const issueDevice = useMutation({
    mutationFn: async (name: string) => (await api.post<{ device: PosDevice; token: string }>("/pos-devices", { name })).data,
    onSuccess: ({ token }) => {
      setIssuedToken(token);
      setDeviceModalOpen(false);
      deviceForm.resetFields();
      message.success("POS device token issued. Copy it now; it will not be shown again.");
      void qc.invalidateQueries({ queryKey: ["pos-devices"] });
    },
    onError: (e) => message.error(errorMessage(e)),
  });
  const revokeDevice = useMutation({
    mutationFn: (id: number) => api.delete(`/pos-devices/${id}`),
    onSuccess: () => (message.success("POS device revoked"), void qc.invalidateQueries({ queryKey: ["pos-devices"] })),
    onError: (e) => message.error(errorMessage(e)),
  });

  const open = (u: User | "new") => {
    setEditing(u);
    form.setFieldsValue(u === "new" ? { name: "", email: "", role: "editor", active: true, password: "" } : { ...u, password: "" });
  };

  return (
    <>
      <PageBar
        title="Users"
        subtitle="Editors manage content; administrators can also manage users."
        actions={
          <Space wrap>
            <Button icon={<SafetyOutlined />} onClick={() => setDeviceModalOpen(true)}>
              Issue POS device
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => open("new")}>
              New user
            </Button>
          </Space>
        }
      />
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={data}
        pagination={false}
        columns={[
          { title: "Name", dataIndex: "name", key: "name" },
          { title: "Email", dataIndex: "email", key: "email" },
          { title: "Role", dataIndex: "role", key: "role", render: (r: string) => <Tag color={r === "admin" ? "gold" : undefined}>{r === "admin" ? "Administrator" : "Editor"}</Tag> },
          { title: "Status", dataIndex: "active", key: "active", render: (a: boolean) => (a ? <Tag color="green">Active</Tag> : <Tag>Disabled</Tag>) },
          { title: "Last sign-in", dataIndex: "lastLoginAt", key: "last", render: (d: string | null) => (d ? dayjs(d).format("D MMM YYYY, HH:mm") : "Never") },
          {
            title: "",
            key: "actions",
            width: 110,
            render: (_: unknown, u: User) => (
              <Space>
                <Button size="small" icon={<EditOutlined />} onClick={() => open(u)} aria-label="Edit" />
                {u.id !== me?.id && (
                  <Popconfirm title="Delete this user?" onConfirm={() => remove.mutate(u.id)}>
                    <Button size="small" danger icon={<DeleteOutlined />} aria-label="Delete" />
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />
      <PageBar title="POS devices" subtitle="Issue one-time tokens for Flutter billing devices and revoke access when needed." />
      <Table
        rowKey="id"
        loading={devices.isLoading}
        dataSource={devices.data}
        pagination={false}
        columns={[
          { title: "Device", dataIndex: "name", key: "name" },
          { title: "Status", dataIndex: "active", key: "active", render: (active: boolean) => active ? <Tag color="green">Active</Tag> : <Tag>Revoked</Tag> },
          { title: "Last used", dataIndex: "lastUsedAt", key: "lastUsedAt", render: (date: string | null) => date ? dayjs(date).format("D MMM YYYY, HH:mm") : "Never" },
          { title: "Created", dataIndex: "createdAt", key: "createdAt", render: (date: string) => dayjs(date).format("D MMM YYYY, HH:mm") },
          {
            title: "",
            key: "actions",
            render: (_: unknown, device: PosDevice) => device.active && (
              <Popconfirm title={`Revoke ${device.name}?`} onConfirm={() => revokeDevice.mutate(device.id)}>
                <Button size="small" danger icon={<DeleteOutlined />} aria-label={`Revoke ${device.name}`} />
              </Popconfirm>
            ),
          },
        ]}
      />
      <Modal
        open={deviceModalOpen}
        title="Issue POS device"
        onCancel={() => setDeviceModalOpen(false)}
        onOk={() => deviceForm.submit()}
        confirmLoading={issueDevice.isPending}
        destroyOnHidden
      >
        <Form form={deviceForm} layout="vertical" onFinish={(values: { name: string }) => issueDevice.mutate(values.name)}>
          <Form.Item name="name" label="Device name" rules={[{ required: true, whitespace: true, max: 120 }]}>
            <Input placeholder="e.g. Front counter tablet" />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={issuedToken !== null}
        title="Copy device token"
        footer={<Button type="primary" onClick={() => setIssuedToken(null)}>Done</Button>}
        onCancel={() => setIssuedToken(null)}
      >
        <Typography.Paragraph>
          This token is shown only once. Enter it in the Flutter app under Settings &gt; POS device token.
        </Typography.Paragraph>
        <Input.TextArea value={issuedToken ?? ""} readOnly autoSize={{ minRows: 2, maxRows: 4 }} />
      </Modal>
      <Modal open={!!editing} title={editing === "new" ? "New user" : "Edit user"} onCancel={() => setEditing(null)} onOk={() => form.submit()} confirmLoading={save.isPending} destroyOnHidden forceRender>
        <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
          <Form.Item name="name" label="Name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
            <Input autoComplete="off" />
          </Form.Item>
          <Form.Item name="role" label="Role" rules={[{ required: true }]}>
            <Select options={[{ value: "editor", label: "Editor" }, { value: "admin", label: "Administrator" }]} />
          </Form.Item>
          <Form.Item
            name="password"
            label={editing === "new" ? "Password" : "New password"}
            extra={editing === "new" ? "At least 10 characters" : "Leave empty to keep the current password"}
            rules={editing === "new" ? [{ required: true, min: 10 }] : [{ min: 10 }]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="active" label="Can sign in" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
