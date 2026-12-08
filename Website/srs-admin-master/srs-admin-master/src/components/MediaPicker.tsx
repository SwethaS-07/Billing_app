import { useState } from "react";
import { App, Button, Card, Empty, Image, Input, Modal, Pagination, Space, Spin, Tooltip, Typography, Upload } from "antd";
import { CheckCircleFilled, CloseOutlined, InboxOutlined, PictureOutlined } from "@ant-design/icons";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/api/client";
import type { Media, Paged } from "@/api/types";

/* ---------------------------------------------------------------- queries */

export function useMediaList(search: string, page: number, pageSize = 24) {
  return useQuery({
    queryKey: ["media", { search, page, pageSize }],
    queryFn: async () => (await api.get<Paged<Media>>("/media", { params: { search: search || undefined, page, pageSize } })).data,
    placeholderData: keepPreviousData,
  });
}

export function useMediaItem(id: number | null | undefined) {
  return useQuery({
    queryKey: ["media", id],
    queryFn: async () => (await api.get<Media>(`/media/${id}`)).data,
    enabled: typeof id === "number",
    staleTime: 60_000,
  });
}

type MediaUploadBatch = {
  uploaded: Media[];
  failed: { fileName: string; message: string }[];
};

export function useUpload() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (files: File[]) => {
      const form = new FormData();
      files.forEach((f) => form.append("files", f));
      const data = (
        await api.post<Media[] | MediaUploadBatch>("/media", form)
      ).data;
      return Array.isArray(data)
        ? { uploaded: data, failed: [] }
        : data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["media"] }),
  });
}

/* ----------------------------------------------------------- library modal */

type LibraryProps = {
  open: boolean;
  multiple?: boolean;
  onClose: () => void;
  onSelect: (items: Media[]) => void;
};

/** Pick from the library or upload new images (uploads are selected automatically). */
export function MediaLibraryModal({ open, multiple = false, onClose, onSelect }: LibraryProps) {
  const { message } = App.useApp();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Media[]>([]);
  const list = useMediaList(search, page);
  const upload = useUpload();

  const toggle = (m: Media) => {
    if (!multiple) {
      onSelect([m]);
      onClose();
      return;
    }
    setPicked((p) => (p.some((x) => x.id === m.id) ? p.filter((x) => x.id !== m.id) : [...p, m]));
  };

  const close = () => {
    setPicked([]);
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={close}
      title="Choose image"
      width={980}
      destroyOnHidden
      okText={multiple ? `Add ${picked.length || ""} selected` : "Close"}
      okButtonProps={{ disabled: multiple && picked.length === 0 }}
      onOk={() => {
        if (multiple) onSelect(picked);
        close();
      }}
      cancelButtonProps={{ style: multiple ? undefined : { display: "none" } }}
    >
      <Space orientation="vertical" style={{ width: "100%" }} size="middle">
        <Upload.Dragger
          multiple={multiple}
          accept="image/*"
          showUploadList={false}
          beforeUpload={(_file, files) => {
            // antd calls this once per file; upload the whole batch on the first call only
            if (files.indexOf(_file) !== 0) return false;
            upload.mutate(files as File[], {
              onSuccess: ({ uploaded, failed }) => {
                if (failed.length) {
                  const failures = failed
                    .map((item) => item.fileName)
                    .join(", ");
                  message.warning(
                    `${uploaded.length} uploaded; ${failed.length} failed: ${failures}`,
                    8,
                  );
                } else {
                  message.success(`${uploaded.length} image(s) uploaded`);
                }
                if (!uploaded.length) return;
                if (!multiple) {
                  onSelect([uploaded[0]]);
                  close();
                } else setPicked((p) => [...p, ...uploaded]);
              },
              onError: (e) => message.error(errorMessage(e)),
            });
            return false;
          }}
        >
          <p className="ant-upload-drag-icon">{upload.isPending ? <Spin /> : <InboxOutlined />}</p>
          <p className="ant-upload-text">Click or drag images here to upload</p>
          <p className="ant-upload-hint">JPG, PNG, WebP or AVIF up to 20 MB. Images are optimised and stored in object storage.</p>
        </Upload.Dragger>

        <Input.Search placeholder="Search by alt text, title or file name" allowClear onSearch={(v) => (setSearch(v), setPage(1))} />

        <Spin spinning={list.isFetching}>
          {list.data?.items.length ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10 }}>
              {list.data.items.map((m) => {
                const on = picked.some((x) => x.id === m.id);
                return (
                  <Tooltip key={m.id} title={m.alt || m.originalName}>
                    <Card
                      hoverable
                      size="small"
                      onClick={() => toggle(m)}
                      styles={{ body: { padding: 0 } }}
                      style={{ borderColor: on ? "#19110b" : undefined, borderWidth: on ? 2 : 1, overflow: "hidden" }}
                    >
                      <div style={{ position: "relative", aspectRatio: "1", background: "#f2f1ef" }}>
                        <img src={m.url} alt={m.alt} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${m.focalX}% ${m.focalY}%` }} />
                        {on && <CheckCircleFilled style={{ position: "absolute", top: 6, right: 6, fontSize: 20, color: "#19110b", background: "#fff", borderRadius: "50%" }} />}
                      </div>
                    </Card>
                  </Tooltip>
                );
              })}
            </div>
          ) : (
            <Empty description="No images yet — upload one above" />
          )}
        </Spin>
        {(list.data?.total ?? 0) > 24 && <Pagination align="center" current={page} pageSize={24} total={list.data?.total} onChange={setPage} showSizeChanger={false} />}
      </Space>
    </Modal>
  );
}

/* ------------------------------------------------------------ form control */

type PickerProps = {
  value?: number | null;
  onChange?: (id: number | null) => void;
  /** Hint shown under the thumbnail, e.g. "Landscape, at least 2000px wide" */
  hint?: string;
  width?: number;
  allowClear?: boolean;
};

/** Form control storing a media id. Works inside antd Form.Item. */
export function MediaPicker({ value, onChange, hint, width = 180, allowClear = true }: PickerProps) {
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useMediaItem(value);

  return (
    <div>
      <div style={{ width, display: "grid", gap: 8 }}>
        <div
          style={{ width, aspectRatio: "4 / 3", background: "#f2f1ef", border: "1px dashed #d9d9d9", borderRadius: 6, overflow: "hidden", display: "grid", placeItems: "center", cursor: "pointer", position: "relative" }}
          onClick={() => setOpen(true)}
        >
          {value && isLoading ? (
            <Spin size="small" />
          ) : value && data ? (
            <Image src={data.url} alt={data.alt} preview={false} style={{ width, height: "100%", objectFit: "cover", objectPosition: `${data.focalX}% ${data.focalY}%` }} />
          ) : (
            <Typography.Text type="secondary">
              <PictureOutlined /> Choose image
            </Typography.Text>
          )}
        </div>
        <Space size={4} wrap>
          <Button size="small" onClick={() => setOpen(true)}>
            {value ? "Change" : "Choose"}
          </Button>
          {value && allowClear && (
            <Button size="small" icon={<CloseOutlined />} onClick={() => onChange?.(null)}>
              Remove
            </Button>
          )}
        </Space>
        {data && (
          <Typography.Text type="secondary" style={{ fontSize: 12 }} ellipsis={{ tooltip: data.alt }}>
            {data.width}×{data.height} · {data.alt || "no alt text"}
          </Typography.Text>
        )}
        {hint && (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {hint}
          </Typography.Text>
        )}
      </div>
      <MediaLibraryModal open={open} onClose={() => setOpen(false)} onSelect={(items) => onChange?.(items[0]?.id ?? null)} />
    </div>
  );
}
