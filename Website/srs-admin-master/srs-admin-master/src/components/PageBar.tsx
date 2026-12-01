import type { ReactNode } from "react";
import { Button, Flex } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

/** Page title row with optional back link and action buttons; sticks below the header while editing. */
export function PageBar({ title, subtitle, back, actions, sticky = false }: { title: ReactNode; subtitle?: ReactNode; back?: string; actions?: ReactNode; sticky?: boolean }) {
  const navigate = useNavigate();
  return (
    <Flex
      align="center"
      justify="space-between"
      wrap
      gap={12}
      style={{
        marginBottom: 24,
        ...(sticky
          ? { position: "sticky", top: 60, zIndex: 15, background: "rgb(246 243 238 / 0.92)", backdropFilter: "blur(8px)", padding: "14px 0", marginTop: -14, borderBottom: "1px solid var(--line)" }
          : {}),
      }}
    >
      <Flex align="center" gap={10} style={{ minWidth: 0 }}>
        {back && <Button shape="circle" icon={<ArrowLeftOutlined />} onClick={() => navigate(back)} aria-label="Back" />}
        <div style={{ minWidth: 0 }}>
          <h1 className="page-title">{title}</h1>
          {subtitle && <div className="page-subtitle" style={{ marginTop: 4 }}>{subtitle}</div>}
        </div>
      </Flex>
      {actions && (
        <Flex gap={8} wrap>
          {actions}
        </Flex>
      )}
    </Flex>
  );
}
