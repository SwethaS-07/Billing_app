import { useState } from "react";
import { App, Button, Card, Empty, Flex, Space, Spin, Tag, Typography } from "antd";
import { EditOutlined, PlusOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "@/api/client";
import type { Category } from "@/api/types";
import { PageBar } from "@/components/PageBar";
import { arrayMove, SortableArea, SortableItem } from "@/components/Sortable";

export default function CategoryList() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["categories"], queryFn: async () => (await api.get<Category[]>("/categories")).data });
  // Local order while dragging; null = use server order
  const [order, setOrder] = useState<Category[] | null>(null);
  const rows = order ?? data ?? [];

  const save = useMutation({
    mutationFn: (ids: number[]) => api.put("/categories/reorder", { ids }),
    onSuccess: () => {
      message.success("Order saved — menu, home grid and listings updated");
      void qc.invalidateQueries({ queryKey: ["categories"] }).then(() => setOrder(null));
    },
    onError: (e) => {
      message.error(errorMessage(e));
      setOrder(null);
    },
  });

  return (
    <>
      <PageBar
        title="Categories"
        subtitle="Drag to set the order shown in the menu, the home page grid and the category tabs."
        actions={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate("/categories/new")}>
            New category
          </Button>
        }
      />
      <Spin spinning={isLoading || save.isPending}>
        {rows.length === 0 && !isLoading ? (
          <Empty description="No categories yet" />
        ) : (
          <SortableArea
            ids={rows.map((c) => c.id)}
            onMove={(from, to) => {
              const next = arrayMove(rows, from, to);
              setOrder(next);
              save.mutate(next.map((c) => c.id));
            }}
          >
            {rows.map((c) => (
              <SortableItem key={c.id} id={c.id} style={{ marginBottom: 8 }}>
                {(handle) => (
                  <Card size="small" styles={{ body: { padding: 10 } }}>
                    <Flex align="center" gap={12} wrap>
                      {handle}
                      <div style={{ width: 56, height: 56, borderRadius: 4, overflow: "hidden", background: "#f2f1ef", flex: "none" }}>
                        {c.image && <img src={c.image.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${c.image.focalX}% ${c.image.focalY}%` }} />}
                      </div>
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <Space size={6} wrap>
                          <Link to={`/categories/${c.id}`}>
                            <Typography.Text strong>{c.name}</Typography.Text>
                          </Link>
                          {!c.active && <Tag>Hidden</Tag>}
                        </Space>
                        <div>
                          <Typography.Text type="secondary">
                            /collections/{c.slug} · {c.productCount ?? 0} products
                          </Typography.Text>
                        </div>
                        {c.subcategories.length > 0 && (
                          <Space size={4} wrap style={{ marginTop: 4 }}>
                            {c.subcategories.map((s) => (
                              <Tag key={s.id} color={s.active ? undefined : "default"} style={{ opacity: s.active ? 1 : 0.5 }}>
                                {s.name}
                              </Tag>
                            ))}
                          </Space>
                        )}
                      </div>
                      <Button icon={<EditOutlined />} onClick={() => navigate(`/categories/${c.id}`)}>
                        Edit
                      </Button>
                    </Flex>
                  </Card>
                )}
              </SortableItem>
            ))}
          </SortableArea>
        )}
      </Spin>
    </>
  );
}
