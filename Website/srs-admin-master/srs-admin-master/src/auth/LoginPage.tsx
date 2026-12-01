import { useEffect, useState } from "react";
import { Alert, Button, Form, Input } from "antd";
import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { Navigate, useLocation } from "react-router-dom";
import { API_URL, errorMessage } from "@/api/client";
import { useAuth } from "./AuthContext";

/** Split-screen sign-in. The left image is the site's share image (Settings → Site), so it matches the storefront. */
export function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [art, setArt] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${API_URL}/api/v1/public/site`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { site?: { defaultShareImage?: { src: string } | null } } | null) => {
        const src = d?.site?.defaultShareImage?.src;
        if (src) setArt(src);
      })
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);

  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? "/"} replace />;

  return (
    <div className="login">
      <div className="login-art" style={art ? { backgroundImage: `url(${art})` } : undefined}>
        <div>
          <span className="eyebrow" style={{ color: "#e6cf9f" }}>
            Content studio
          </span>
          <h2>Everything the world sees, in your hands.</h2>
        </div>
      </div>
      <div className="login-panel">
        <div className="login-card">
          <div className="wordmark" style={{ fontSize: 26, marginBottom: 6 }}>
            Shankha
          </div>
          <div className="page-subtitle" style={{ marginBottom: 32, letterSpacing: "0.06em" }}>
            Sign in to manage the website
          </div>
          {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
          <Form
            layout="vertical"
            requiredMark={false}
            size="large"
            onFinish={async (v: { email: string; password: string }) => {
              setBusy(true);
              setError(null);
              try {
                await login(v.email, v.password);
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Form.Item name="email" label="Email" rules={[{ required: true, type: "email" }]}>
              <Input prefix={<MailOutlined style={{ color: "#aaa" }} />} autoComplete="username" autoFocus />
            </Form.Item>
            <Form.Item name="password" label="Password" rules={[{ required: true }]}>
              <Input.Password prefix={<LockOutlined style={{ color: "#aaa" }} />} autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={busy} style={{ height: 46, marginTop: 8 }}>
              Sign in
            </Button>
          </Form>
        </div>
      </div>
    </div>
  );
}
