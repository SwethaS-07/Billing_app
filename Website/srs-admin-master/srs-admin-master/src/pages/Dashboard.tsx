import { App, Button, Card, Col, Row, Skeleton, Tag } from "antd";
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  CheckCircleFilled,
  CloudSyncOutlined,
  EditOutlined,
  ExclamationCircleFilled,
  QuestionCircleOutlined,
  PictureOutlined,
  PlusOutlined,
  ShoppingOutlined,
  TagsOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";

dayjs.extend(relativeTime);

type Stats = {
  counts: Record<"categories" | "subcategories" | "products" | "activeProducts" | "outOfStock" | "brands" | "media" | "faqs", number>;
  lastRevalidation: { at: string; ok: boolean; status?: number } | null;
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function Dashboard() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const stats = useQuery({ queryKey: ["dashboard"], queryFn: async () => (await api.get<Stats>("/dashboard")).data, refetchInterval: 30_000 });
  const publish = useMutation({
    mutationFn: async () => (await api.post<{ ok: boolean; reason?: string; status?: number }>("/revalidate")).data,
    onSuccess: (r) => {
      if (r.ok) message.success("Website refreshed — changes are live");
      else message.error(`Website did not confirm the refresh${r.reason ? `: ${r.reason}` : r.status ? ` (HTTP ${r.status})` : ""}`);
      void stats.refetch();
    },
    onError: (e) => message.error(errorMessage(e)),
  });

  const c = stats.data?.counts;
  const last = stats.data?.lastRevalidation;
  const tiles = [
    { label: "Categories", value: c?.categories, note: `${c?.subcategories ?? 0} sub-cats`, to: "/categories", icon: <AppstoreOutlined /> },
    { label: "Products", value: c?.products, note: `${c?.activeProducts ?? 0} visible`, to: "/products", icon: <ShoppingOutlined /> },
    { label: "Brands", value: c?.brands, note: "Brand tiles", to: "/brands", icon: <TagsOutlined /> },
    { label: "Questions", value: c?.faqs, note: "Q&A page", to: "/faqs", icon: <QuestionCircleOutlined /> },
    { label: "Images", value: c?.media, note: "Library", to: "/media", icon: <PictureOutlined /> },
  ];

  const quick = [
    { label: "Add a product", hint: "Photos, price, details", icon: <PlusOutlined />, to: "/products/new" },
    { label: "Add a category", hint: "With optional sub-categories", icon: <AppstoreOutlined />, to: "/categories/new" },
    { label: "Edit questions", hint: "Q&A page and home page", icon: <EditOutlined />, to: "/faqs" },
    { label: "Upload images", hint: "Alt text and focal point", icon: <PictureOutlined />, to: "/media" },
  ];

  return (
    <>
      <div className="hero-band" style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          <div>
            <span className="eyebrow">{dayjs().format("dddd, D MMMM")}</span>
            <h2>
              {greeting()}, {user?.name.split(" ")[0]}
            </h2>
            <p>Every change you save is published to the website on its next refresh.</p>
          </div>
          <Button size="large" icon={<CloudSyncOutlined />} loading={publish.isPending} onClick={() => publish.mutate()} style={{ background: "transparent", color: "#f7efe0", borderColor: "rgb(247 239 224 / 0.4)" }}>
            Refresh website now
          </Button>
        </div>
      </div>

      <div className="stat-grid">
        {tiles.map((t) => (
          <Link key={t.label} to={t.to} style={{ display: "block" }}>
            <Card hoverable style={{ height: "100%" }} styles={{ body: { padding: 20 } }}>
              {stats.isLoading ? (
                <Skeleton active paragraph={{ rows: 1 }} title={false} />
              ) : (
                <div className="stat">
                  <div className="stat-icon">{t.icon}</div>
                  <div style={{ minWidth: 0 }}>
                    <div className="stat-num">{t.value ?? 0}</div>
                    <div className="stat-label">{t.label}</div>
                    <div className="page-subtitle" style={{ fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {t.note}
                    </div>
                  </div>
                </div>
              )}
            </Card>
          </Link>
        ))}
      </div>

      <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
        <Col xs={24} lg={16}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>
            Quick actions
          </div>
          <Row gutter={[12, 12]}>
            {quick.map((q) => (
              <Col xs={24} sm={12} key={q.label}>
                <a className="quick" onClick={() => navigate(q.to)} role="link" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && navigate(q.to)}>
                  {q.icon}
                  <span style={{ flex: 1 }}>
                    <strong style={{ display: "block", fontWeight: 600 }}>{q.label}</strong>
                    <span className="page-subtitle">{q.hint}</span>
                  </span>
                  <ArrowRightOutlined style={{ background: "transparent", width: "auto" }} />
                </a>
              </Col>
            ))}
          </Row>
        </Col>
        <Col xs={24} lg={8}>
          <div className="eyebrow" style={{ marginBottom: 12 }}>
            Website status
          </div>
          <Card styles={{ body: { padding: 20 } }}>
            {stats.isLoading ? (
              <Skeleton active paragraph={{ rows: 2 }} title={false} />
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  {!last || last.ok ? <CheckCircleFilled style={{ color: "var(--success)", fontSize: 20 }} /> : <ExclamationCircleFilled style={{ color: "var(--danger)", fontSize: 20 }} />}
                  <div>
                    <strong>{!last ? "Ready" : last.ok ? "Live and up to date" : "Website did not respond"}</strong>
                    <div className="page-subtitle">{last ? `Last refresh ${dayjs(last.at).fromNow()}` : "A refresh happens after your next save"}</div>
                  </div>
                </div>
                {(c?.outOfStock ?? 0) > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>Out-of-stock products</span>
                    <Link to="/products?status=active&inventory=out">
                      <Tag color="orange" style={{ margin: 0 }}>
                        {c?.outOfStock}
                      </Tag>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </>
  );
}
