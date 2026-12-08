import { useEffect, useState } from "react";
import { Alert, App, Button, Card, Descriptions, Drawer, Empty, Form, Input, List, Pagination, Popconfirm, Space, Spin, Typography, Upload } from "antd";
import { CopyOutlined, DeleteOutlined, InboxOutlined, SwapOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dayjs from "dayjs";
import { api, errorMessage } from "@/api/client";
import type { Media } from "@/api/types";
import { useMediaList, useUpload } from "@/components/MediaPicker";
import { PageBar } from "@/components/PageBar";
import { formatBytes } from "@/utils/slug";

type Usage = { kind: string; id: number; label: string };

export default function MediaLibrary() {
  const { message } = App.useApp();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const list = useMediaList(search, page, 48);
  const upload = useUpload();

  return (
    <>
      <PageBar title="Media library" subtitle={`${list.data?.total ?? 0} images · stored in object storage, only the URL is saved in the database`} />
      <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
        <Upload.Dragger
          multiple
          accept="image/*"
          showUploadList={false}
          beforeUpload={(file, files) => {
            if (files.indexOf(file) !== 0) return false;
            upload.mutate(files as File[], {
              onSuccess: ({ uploaded, failed }) => {
                if (failed.length) {
                  message.warning(
                    `${uploaded.length} uploaded; ${failed.length} failed: ${failed.map((item) => item.fileName).join(", ")}`,
                    8,
                  );
                } else {
                  message.success(`${uploaded.length} image(s) uploaded`);
                }
              },
              onError: (e) => message.error(errorMessage(e)),
            });
            return false;
          }}
        >
          <p className="ant-upload-drag-icon">{upload.isPending ? <Spin /> : <InboxOutlined />}</p>
          <p className="ant-upload-text">Click or drag images here to upload</p>
          <p className="ant-upload-hint">Up to 20 at once, 20 MB each. Large images are resized to 2400px and converted to WebP.</p>
        </Upload.Dragger>
        <Input.Search placeholder="Search alt text, title or file name" allowClear onSearch={(v) => (setSearch(v), setPage(1))} style={{ maxWidth: 420 }} />
        <Spin spinning={list.isFetching}>
          {list.data?.items.length ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12 }}>
              {list.data.items.map((m) => (
                <Card key={m.id} hoverable size="small" onClick={() => setOpenId(m.id)} styles={{ body: { padding: 8 } }} cover={<Thumb m={m} />}>
                  <Typography.Text ellipsis style={{ fontSize: 12, display: "block" }}>
                    {m.alt || m.originalName || "Untitled"}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    {m.width}×{m.height} · {formatBytes(m.sizeBytes)}
                  </Typography.Text>
                </Card>
              ))}
            </div>
          ) : (
            <Empty description="No images" />
          )}
        </Spin>
        {(list.data?.total ?? 0) > 48 && <Pagination align="center" current={page} pageSize={48} total={list.data?.total} onChange={setPage} showSizeChanger={false} />}
      </Space>
      {/* keyed by image so the focal-point state starts fresh for each image */}
      <MediaDrawer key={openId ?? "none"} id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

const Thumb = ({ m }: { m: Media }) => (
  <div style={{ aspectRatio: "1", background: "#f2f1ef" }}>
    <img src={m.url} alt={m.alt} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${m.focalX}% ${m.focalY}%` }} />
  </div>
);

function MediaDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { message } = App.useApp();
  const qc = useQueryClient();
  const [form] = Form.useForm();
  const item = useQuery({
    queryKey: ["media", id, "detail"],
    queryFn: async () => (await api.get<Media & { usage: Usage[] }>(`/media/${id}`)).data,
    enabled: id !== null,
  });
  // Unsaved focal point; falls back to the stored one
  const [picked, setFocal] = useState<{ x: number; y: number } | null>(null);
  const focal = picked ?? { x: item.data?.focalX ?? 50, y: item.data?.focalY ?? 50 };

  useEffect(() => {
    if (item.data) form.setFieldsValue({ alt: item.data.alt, title: item.data.title, caption: item.data.caption });
  }, [item.data, form]);

  const refresh = () => void qc.invalidateQueries({ queryKey: ["media"] });

  const save = useMutation({
    mutationFn: (v: { alt: string; title: string; caption: string }) => api.patch(`/media/${id}`, { ...v, focalX: focal.x, focalY: focal.y }),
    onSuccess: () => (message.success("Image details saved"), refresh()),
    onError: (e) => message.error(errorMessage(e)),
  });
  const replace = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return api.post(`/media/${id}/replace`, fd);
    },
    onSuccess: () => (message.success("File replaced everywhere it is used"), refresh()),
    onError: (e) => message.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/media/${id}`),
    onSuccess: () => (message.success("Image deleted"), refresh(), onClose()),
    onError: (e) => message.error(errorMessage(e), 8),
  });

  const m = item.data;
  return (
    <Drawer open={id !== null} onClose={onClose} size={560} title="Image details" destroyOnHidden>
      {!m ? (
        <Spin />
      ) : (
        <Space orientation="vertical" size="large" style={{ width: "100%" }}>
          <div>
            <Typography.Text strong>Focal point</Typography.Text>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
              Click the most important part of the image. The website keeps it in view when the image is cropped (hero, tiles, cards).
            </Typography.Paragraph>
            <div
              role="button"
              tabIndex={0}
              aria-label="Set focal point"
              style={{ position: "relative", cursor: "crosshair", background: "#f2f1ef", lineHeight: 0 }}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setFocal({ x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) });
              }}
            >
              <img src={m.url} alt={m.alt} style={{ width: "100%", height: "auto" }} />
              <span
                style={{
                  position: "absolute",
                  left: `${focal.x}%`,
                  top: `${focal.y}%`,
                  width: 28,
                  height: 28,
                  marginLeft: -14,
                  marginTop: -14,
                  borderRadius: "50%",
                  border: "2px solid #fff",
                  boxShadow: "0 0 0 2px #19110b, 0 2px 8px rgba(0,0,0,.4)",
                  pointerEvents: "none",
                }}
              />
            </div>
            <Space style={{ marginTop: 8 }} wrap>
              <Typography.Text type="secondary">Crop previews:</Typography.Text>
              {[
                ["Square", "1 / 1"],
                ["Portrait", "3 / 4"],
                ["Wide", "16 / 7"],
              ].map(([label, ratio]) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <div style={{ width: 90, aspectRatio: ratio, overflow: "hidden", background: "#f2f1ef" }}>
                    <img src={m.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${focal.x}% ${focal.y}%` }} />
                  </div>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    {label}
                  </Typography.Text>
                </div>
              ))}
            </Space>
          </div>

          <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
            <Form.Item name="alt" label="Alt text" extra="Describe what the image shows — read aloud by screen readers and used by search engines." rules={[{ max: 300 }]}>
              <Input />
            </Form.Item>
            <Form.Item name="title" label="Title" extra="Shown on hover and in image search." rules={[{ max: 300 }]}>
              <Input />
            </Form.Item>
            <Form.Item name="caption" label="Caption / notes">
              <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={save.isPending}>
              Save details
            </Button>
          </Form>

          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="Size">
              {m.width}×{m.height} · {formatBytes(m.sizeBytes)} · {m.mime}
            </Descriptions.Item>
            <Descriptions.Item label="Uploaded">{dayjs(m.createdAt).format("D MMM YYYY, HH:mm")}</Descriptions.Item>
            <Descriptions.Item label="URL">
              <Space>
                <Typography.Text ellipsis style={{ maxWidth: 300 }}>
                  {m.url}
                </Typography.Text>
                <Button size="small" icon={<CopyOutlined />} onClick={() => void navigator.clipboard.writeText(m.url).then(() => message.success("URL copied"))} aria-label="Copy URL" />
              </Space>
            </Descriptions.Item>
          </Descriptions>

          <div>
            <Typography.Text strong>Used in</Typography.Text>
            {m.usage.length ? (
              <List size="small" dataSource={m.usage} renderItem={(u) => <List.Item>{u.label}</List.Item>} />
            ) : (
              <Typography.Paragraph type="secondary">Not used anywhere yet.</Typography.Paragraph>
            )}
          </div>

          <Space wrap>
            <Upload
              accept="image/*"
              showUploadList={false}
              beforeUpload={(file) => {
                replace.mutate(file);
                return false;
              }}
            >
              <Button icon={<SwapOutlined />} loading={replace.isPending}>
                Replace file
              </Button>
            </Upload>
            <Popconfirm title="Delete this image?" onConfirm={() => remove.mutate()} disabled={m.usage.length > 0}>
              <Button danger icon={<DeleteOutlined />} loading={remove.isPending} disabled={m.usage.length > 0}>
                Delete
              </Button>
            </Popconfirm>
          </Space>
          {m.usage.length > 0 && <Alert type="info" showIcon title="Images that are in use cannot be deleted. Replace the file instead, or remove it from the places listed above." />}
        </Space>
      )}
    </Drawer>
  );
}
